import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import { getOrCreateInviteCode } from "@/lib/kv/friends";

/** Returns the signed-in user's personal invite code (created on first call). */
export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const code = await getOrCreateInviteCode(session.user.id);
    return Response.json({ code });
  } catch (error) {
    console.error("Error getting invite code:", error);
    return Response.json({ error: "Could not create invite link" }, { status: 500 });
  }
}
