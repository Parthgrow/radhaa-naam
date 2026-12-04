import { randomBytes } from "crypto";
import { v4 as uuid } from "uuid";
import { kv } from "./client";
import type { FriendRequest, User } from "./types";
import { getUser } from "./users";
import { createNotification } from "./notifications";

const PROJECT_PREFIX = "radha";

function getFriendRequestKey(requestId: string): string {
  return `${PROJECT_PREFIX}:friendreq:${requestId}`;
}

function getFriendsKey(userId: string): string {
  return `${PROJECT_PREFIX}:friends:${userId}`;
}

function getPendingIncomingKey(userId: string): string {
  return `${PROJECT_PREFIX}:pending:incoming:${userId}`;
}

function getPendingOutgoingKey(userId: string): string {
  return `${PROJECT_PREFIX}:pending:outgoing:${userId}`;
}

// Invite links: each user has one stable, unguessable code.
// radha:invite:<code> -> userId   and   radha:invitecode:<userId> -> code
function getInviteKey(code: string): string {
  return `${PROJECT_PREFIX}:invite:${code}`;
}

function getInviteCodeKey(userId: string): string {
  return `${PROJECT_PREFIX}:invitecode:${userId}`;
}

export async function getOrCreateInviteCode(userId: string): Promise<string> {
  const existing = await kv.get<string>(getInviteCodeKey(userId));
  if (existing) return existing;

  const code = randomBytes(9).toString("base64url"); // 12 url-safe chars
  await kv.set(getInviteKey(code), userId);
  // nx guards against two concurrent first requests each minting a code.
  const claimed = await kv.set(getInviteCodeKey(userId), code, { nx: true });
  if (!claimed) {
    await kv.del(getInviteKey(code));
    const winner = await kv.get<string>(getInviteCodeKey(userId));
    if (winner) return winner;
    throw new Error("Failed to create invite code");
  }
  return code;
}

export async function findUserByInviteCode(code: string): Promise<User | null> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(code)) return null;
  const userId = await kv.get<string>(getInviteKey(code));
  if (!userId) return null;
  return getUser(userId);
}

export type InviteAcceptStatus = "added" | "already_friends" | "self" | "invalid";

/**
 * Accept an invite link: the inviter consented by sharing the link, so the
 * two users become friends directly (no pending request step). Any pending
 * requests between them in either direction are cleared.
 */
export async function acceptInvite(
  code: string,
  userId: string
): Promise<{ status: InviteAcceptStatus; inviter: User | null }> {
  const inviter = await findUserByInviteCode(code);
  if (!inviter) return { status: "invalid", inviter: null };
  if (inviter.id === userId) return { status: "self", inviter };

  const alreadyFriends = await kv.sismember(getFriendsKey(userId), inviter.id);
  if (alreadyFriends) return { status: "already_friends", inviter };

  await clearPendingBetween(userId, inviter.id);

  await kv.sadd(getFriendsKey(userId), inviter.id);
  await kv.sadd(getFriendsKey(inviter.id), userId);

  await createNotification(inviter.id, "friend_invite_accepted", code, userId);

  return { status: "added", inviter };
}

async function clearPendingBetween(a: string, b: string): Promise<void> {
  const ids = new Set([
    ...(await kv.smembers<string[]>(getPendingOutgoingKey(a))),
    ...(await kv.smembers<string[]>(getPendingIncomingKey(a))),
  ]);

  for (const reqId of ids) {
    const req = await kv.get<FriendRequest>(getFriendRequestKey(reqId));
    if (!req) continue;
    const between =
      (req.fromUserId === a && req.toUserId === b) ||
      (req.fromUserId === b && req.toUserId === a);
    if (!between) continue;

    await kv.del(getFriendRequestKey(reqId));
    await kv.srem(getPendingOutgoingKey(req.fromUserId), reqId);
    await kv.srem(getPendingIncomingKey(req.toUserId), reqId);
  }
}

export async function sendFriendRequest(
  fromUserId: string,
  toUserId: string
): Promise<FriendRequest | null> {
  try {
    if (fromUserId === toUserId) return null;

    const toUser = await getUser(toUserId);
    if (!toUser) return null;

    const existing = await kv.sismember(getFriendsKey(fromUserId), toUserId);
    if (existing) return null;

    const outgoing = await kv.smembers<string[]>(getPendingOutgoingKey(fromUserId));
    for (const reqId of outgoing) {
      const req = await kv.get<FriendRequest>(getFriendRequestKey(reqId));
      if (req) {
        if (req.toUserId === toUserId && req.status === "pending") {
          return null;
        }
      }
    }

    const requestId = uuid();
    const now = new Date().toISOString();
    const request: FriendRequest = {
      id: requestId,
      fromUserId,
      toUserId,
      status: "pending",
      createdAt: now,
    };

    await kv.set(getFriendRequestKey(requestId), request);
    await kv.sadd(getPendingOutgoingKey(fromUserId), requestId);
    await kv.sadd(getPendingIncomingKey(toUserId), requestId);

    await createNotification(toUserId, "friend_request_received", requestId, fromUserId);

    return request;
  } catch (error) {
    console.error("Error sending friend request:", error);
    return null;
  }
}

export async function acceptFriendRequest(
  requestId: string,
  actingUserId: string
): Promise<boolean> {
  try {
    const reqData = await kv.get<FriendRequest>(getFriendRequestKey(requestId));
    if (!reqData) return false;

    const req = reqData;
    if (req.toUserId !== actingUserId || req.status !== "pending") return false;

    const updatedReq: FriendRequest = { ...req, status: "accepted" };

    await kv.set(getFriendRequestKey(requestId), updatedReq);
    await kv.sadd(getFriendsKey(req.fromUserId), req.toUserId);
    await kv.sadd(getFriendsKey(req.toUserId), req.fromUserId);
    await kv.srem(getPendingIncomingKey(actingUserId), requestId);
    await kv.srem(getPendingOutgoingKey(req.fromUserId), requestId);

    await createNotification(req.fromUserId, "friend_request_accepted", requestId, actingUserId);

    return true;
  } catch (error) {
    console.error("Error accepting friend request:", error);
    return false;
  }
}

export async function declineFriendRequest(
  requestId: string,
  actingUserId: string
): Promise<boolean> {
  try {
    const reqData = await kv.get<FriendRequest>(getFriendRequestKey(requestId));
    if (!reqData) return false;

    const req = reqData;
    if (req.toUserId !== actingUserId || req.status !== "pending") return false;

    await kv.del(getFriendRequestKey(requestId));
    await kv.srem(getPendingIncomingKey(actingUserId), requestId);
    await kv.srem(getPendingOutgoingKey(req.fromUserId), requestId);

    return true;
  } catch (error) {
    console.error("Error declining friend request:", error);
    return false;
  }
}

export async function getFriends(userId: string): Promise<User[]> {
  try {
    const friendIds = await kv.smembers<string[]>(getFriendsKey(userId));
    const friends: User[] = [];

    for (const friendId of friendIds) {
      const user = await getUser(friendId);
      if (user) friends.push(user);
    }

    return friends;
  } catch (error) {
    console.error("Error getting friends:", error);
    return [];
  }
}

export async function getPendingRequests(
  userId: string
): Promise<Array<{ request: FriendRequest; from: User }>> {
  try {
    const requestIds = await kv.smembers<string[]>(getPendingIncomingKey(userId));
    const pending: Array<{ request: FriendRequest; from: User }> = [];

    for (const reqId of requestIds) {
      const reqData = await kv.get<FriendRequest>(getFriendRequestKey(reqId));
      if (reqData) {
        const req = reqData;
        const from = await getUser(req.fromUserId);
        if (from) {
          pending.push({ request: req, from });
        }
      }
    }

    return pending;
  } catch (error) {
    console.error("Error getting pending requests:", error);
    return [];
  }
}

export async function getPendingSentRequests(
  userId: string
): Promise<Array<{ request: FriendRequest; to: User }>> {
  try {
    const requestIds = await kv.smembers<string[]>(getPendingOutgoingKey(userId));
    const pending: Array<{ request: FriendRequest; to: User }> = [];

    for (const reqId of requestIds) {
      const reqData = await kv.get<FriendRequest>(getFriendRequestKey(reqId));
      if (reqData) {
        const req = reqData;
        const to = await getUser(req.toUserId);
        if (to) {
          pending.push({ request: req, to });
        }
      }
    }

    return pending;
  } catch (error) {
    console.error("Error getting pending sent requests:", error);
    return [];
  }
}

export async function getRandomRecommendations(
  userId: string,
  count: number = 4
): Promise<User[]> {
  try {
    const allUserIds = await kv.smembers<string[]>(`${PROJECT_PREFIX}:users:all`);
    const friendIds = await kv.smembers<string[]>(getFriendsKey(userId));
    const friendSet = new Set(friendIds);

    const outgoing = await kv.smembers<string[]>(getPendingOutgoingKey(userId));
    const incoming = await kv.smembers<string[]>(getPendingIncomingKey(userId));
    const pendingRequestIds = new Set([...outgoing, ...incoming]);

    const pendingUserIds = new Set<string>();
    for (const reqId of pendingRequestIds) {
      const reqData = await kv.get<FriendRequest>(getFriendRequestKey(reqId));
      if (reqData) {
        const req = reqData;
        pendingUserIds.add(req.fromUserId);
        pendingUserIds.add(req.toUserId);
      }
    }

    const candidates = allUserIds.filter(
      (id) =>
        id !== userId &&
        !friendSet.has(id) &&
        !pendingUserIds.has(id)
    );

    const shuffled = candidates.sort(() => Math.random() - 0.5);
    const selected = shuffled.slice(0, count);

    const recommendations: User[] = [];
    for (const userId of selected) {
      const user = await getUser(userId);
      if (user && user.allowRecommendations) {
        recommendations.push(user);
      }
    }

    return recommendations;
  } catch (error) {
    console.error("Error getting random recommendations:", error);
    return [];
  }
}
