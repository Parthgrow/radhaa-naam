import Link from "next/link";
import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { findUserByInviteCode } from "@/lib/kv/friends";
import InviteAccept from "./InviteAccept";

export const metadata: Metadata = {
  title: "Join my Saangh — Radhe Radhe",
  description: "You've been invited to do naam jaap together on Radhe Radhe.",
};

export default async function InvitePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const [inviter, session] = await Promise.all([
    findUserByInviteCode(code),
    auth(),
  ]);

  const inviterName = inviter
    ? inviter.name || inviter.username || "A friend"
    : null;
  const isSelf = !!inviter && session?.user?.id === inviter.id;

  return (
    <main className="flex min-h-svh items-center justify-center px-4">
      <div className="w-full max-w-md rounded-2xl bg-surface p-8 text-center ring-1 ring-ring/40">
        <div className="mb-4 text-4xl">🪷</div>
        {!inviterName ? (
          <>
            <h1 className="mb-2 text-xl font-semibold text-foreground">
              Invite link not valid
            </h1>
            <p className="mb-6 text-sm text-muted">
              Ask your friend to share their link again.
            </p>
            <Link href="/" className="text-sm font-medium text-primary">
              Go to app
            </Link>
          </>
        ) : (
          <>
            <h1 className="mb-2 text-xl font-semibold text-foreground">
              {inviterName} invited you to their Saangh
            </h1>
            <p className="mb-6 text-sm text-muted">
              Do naam jaap together and see each other&apos;s weekly beads.
            </p>
            <InviteAccept
              code={code}
              isLoggedIn={!!session?.user?.id}
              isSelf={isSelf}
            />
          </>
        )}
      </div>
    </main>
  );
}
