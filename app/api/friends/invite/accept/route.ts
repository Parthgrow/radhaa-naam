import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-config";
import { acceptInvite } from "@/lib/kv/friends";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => ({}));
  const { code } = body as { code?: unknown };
  if (!code || typeof code !== "string") {
    return Response.json({ error: "Invite code required" }, { status: 400 });
  }

  try {
    const { status } = await acceptInvite(code, session.user.id);
    if (status === "invalid") {
      return Response.json({ error: "This invite link is not valid" }, { status: 404 });
    }
    if (status === "self") {
      return Response.json({ error: "This is your own invite link" }, { status: 400 });
    }
    return Response.json({ status });
  } catch (error) {
    console.error("Error accepting invite:", error);
    return Response.json({ error: "Failed to accept invite" }, { status: 500 });
  }
}
