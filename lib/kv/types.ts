export interface User {
  id: string;
  name: string | null;
  email: string;
  username: string | null;
  allowRecommendations: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WeeklySync {
  userId: string;
  weekStart: string;
  totalBeads: number;
  totalMalas: number;
  syncedAt: string;
}

export interface FriendRequest {
  id: string;
  fromUserId: string;
  toUserId: string;
  status: "pending" | "accepted";
  createdAt: string;
}

export interface Session {
  sessionToken: string;
  userId: string;
  expires: string;
}

export interface JWTPayload {
  userId?: string;
  iat?: number;
  exp?: number;
}

/** Legacy day record (radha:daily:*), read-only since day totals moved to a hash. */
export interface DailyJaap {
  userId: string;
  date: string;          // YYYY-MM-DD
  beads: number;
  malas: number;
  lastSyncedAt: string;  // ISO timestamp for conflict resolution
}

export interface DayTotals {
  beads: number;
  malas: number;
}

export interface UserSettings {
  userId: string;
  naam: string;
  transliteration: string;
  beadsPerMala: number;
  malaGoal: number;
  haptics: boolean;
  sound: boolean;
  theme: "lotus" | "dark" | "auto";
  updatedAt: string;
}

export type NotificationType =
  | "friend_request_received"
  | "friend_request_accepted"
  | "friend_invite_accepted";

export interface Notification {
  id: string;
  userId: string;
  type: NotificationType;
  relatedEntityId: string;
  relatedUserId: string;
  read: boolean;
  createdAt: string;
  dismissedAt?: string;
}
