"use client";

import Link from "next/link";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

type Props = { code: string; isLoggedIn: boolean; isSelf: boolean };

export default function InviteAccept({ code, isLoggedIn, isSelf }: Props) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [message, setMessage] = useState("");

  if (isSelf) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted">
          This is your own invite link — share it with friends.
        </p>
        <Link href="/" className="text-sm font-medium text-primary">
          Go to app
        </Link>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <button
        onClick={() => signIn("google", { callbackUrl: `/invite/${code}` })}
        className="w-full rounded-lg bg-primary px-4 py-3 font-medium text-white"
      >
        Sign in with Google to join
      </button>
    );
  }

  const accept = async () => {
    setState("loading");
    try {
      const res = await fetch("/api/friends/invite/accept", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setState("error");
        setMessage(data.error || "Something went wrong");
        return;
      }
      setState("done");
      setMessage(
        data.status === "already_friends"
          ? "You're already friends 🙏"
          : "You're now friends. Radhe Radhe 🙏"
      );
    } catch {
      setState("error");
      setMessage("Something went wrong");
    }
  };

  if (state === "done") {
    return (
      <div className="space-y-4">
        <p className="text-sm text-foreground">{message}</p>
        <button
          onClick={() => router.push("/")}
          className="w-full rounded-lg bg-primary px-4 py-3 font-medium text-white"
        >
          Start chanting
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <button
        onClick={accept}
        disabled={state === "loading"}
        className="w-full rounded-lg bg-primary px-4 py-3 font-medium text-white disabled:opacity-60"
      >
        {state === "loading" ? "Adding…" : "Accept & add friend"}
      </button>
      {state === "error" && <p className="text-xs text-red-600">{message}</p>}
    </div>
  );
}
