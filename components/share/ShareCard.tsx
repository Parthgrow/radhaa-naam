"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { useSession } from "next-auth/react";
import { useJaapCount } from "@/lib/useJaapCount";
import { currentStreak, todayKey } from "@/lib/date";
import { QUOTES, quoteIndexForDay } from "@/lib/quotes";

const SHOW_COUNT_KEY = "radha:share-card:show-count";
const INVITE_LINE = "मेरे साथ राधा नाम जपिए";
const SITE_LABEL = "radhaajaap.com";

/**
 * The card is laid out on a 360×640 grid (a 1080×1920 story at 3×) and scaled
 * to the screen with container units, so it looks the same on every phone.
 */
const u = (px: number) => `${(px / 3.6).toFixed(3)}cqw`;

const deva = new Intl.NumberFormat("hi-IN-u-nu-deva");

/** Full-screen share card. Mount it only while open, so each opening starts fresh on today's quote. */
export default function ShareCard({ onClose }: { onClose: () => void }) {
  const { data } = useJaapCount();
  const { data: session } = useSession();
  const [index, setIndex] = useState(() => quoteIndexForDay(todayKey()));
  const [controlsVisible, setControlsVisible] = useState(true);
  const [showCount, setShowCount] = useState(
    () => typeof window !== "undefined" && localStorage.getItem(SHOW_COUNT_KEY) === "1"
  );
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [status, setStatus] = useState("");

  // Load the invite link up front: iOS only opens the share sheet if
  // navigator.share is called straight from the tap, with no wait before it.
  useEffect(() => {
    if (inviteLink || !session?.user?.id) return;
    fetch("/api/friends/invite")
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { code?: string } | null) => {
        if (body?.code) setInviteLink(`${window.location.origin}/invite/${body.code}`);
      })
      .catch(() => {});
  }, [inviteLink, session?.user?.id]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);

  const countLine = useMemo(() => {
    const byDate: Record<string, number> = {};
    Object.entries(data.history).forEach(([date, r]) => (byDate[date] = r.beads));
    if (data.todayBeads > 0) byDate[data.todayDate] = data.todayBeads;
    const streak = currentStreak(byDate);

    const parts: string[] = [];
    if (data.todayMalas > 0) parts.push(`आज ${deva.format(data.todayMalas)} माला`);
    else if (data.todayBeads > 0) parts.push(`आज ${deva.format(data.todayBeads)} नाम`);
    if (streak >= 2) parts.push(`${deva.format(streak)} दिन से लगातार`);
    return parts.join(" · ");
  }, [data.history, data.todayBeads, data.todayDate, data.todayMalas]);

  const quote = QUOTES[index];
  const step = (by: number) => setIndex((i) => (i + by + QUOTES.length) % QUOTES.length);

  function toggleCount() {
    const next = !showCount;
    setShowCount(next);
    localStorage.setItem(SHOW_COUNT_KEY, next ? "1" : "0");
  }

  async function share() {
    const link = inviteLink ?? window.location.origin;
    const text = [
      quote.text,
      quote.source ? `— ${quote.source}` : null,
      "",
      `${INVITE_LINE} 🙏`,
      link,
    ]
      .filter((line) => line !== null)
      .join("\n");

    try {
      if (navigator.share) {
        await navigator.share({ text });
        return;
      }
    } catch (e) {
      if ((e as Error).name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setStatus("Quote and link copied");
    } catch {
      setStatus("Couldn't copy the quote");
    }
    setTimeout(() => setStatus(""), 2500);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Share a quote"
      className="fixed inset-0 z-50 overflow-hidden text-foreground"
      style={{
        background: `radial-gradient(ellipse 80% 45% at 50% 0%, var(--primary-soft) 0%, transparent 70%),
          radial-gradient(ellipse 90% 40% at 50% 100%, var(--accent-soft) 0%, transparent 70%),
          linear-gradient(180deg, var(--background) 0%, var(--background-end) 100%)`,
      }}
    >
      {/* Tapping the card hides the buttons so the screenshot is clean */}
      <div
        onClick={() => setControlsVisible((v) => !v)}
        className="absolute inset-0 flex items-center justify-center"
      >
        <div
          className="relative font-deva"
          style={{
            width: "min(100vw, calc(100svh * 9 / 16))",
            aspectRatio: "9 / 16",
            containerType: "inline-size",
          }}
        >
          <Card quoteText={quote.text} source={quote.source} countLine={showCount ? countLine : ""} />
        </div>
      </div>

      {controlsVisible && (
        <>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 rounded-full bg-surface-strong/90 px-3 py-1.5 font-sans text-sm text-muted shadow ring-1 ring-ring/40 hover:text-foreground"
          >
            Close
          </button>

          <div className="absolute inset-x-0 bottom-0 bg-surface-strong/95 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 font-sans shadow-[0_-10px_30px_-15px_rgba(0,0,0,0.25)] ring-1 ring-ring/30 backdrop-blur">
            <div className="mx-auto w-full max-w-md">
              <p className="mb-3 text-center text-xs text-muted">
                {status || "Tap the card to hide these buttons, then take a screenshot"}
              </p>
              <div className="flex items-center gap-2">
                <RoundBtn onClick={() => step(-1)} label="Previous quote">‹</RoundBtn>
                <button
                  type="button"
                  onClick={share}
                  className="flex-1 rounded-full bg-primary py-2.5 text-sm font-medium text-white shadow-[var(--shadow)] transition active:scale-[0.98]"
                >
                  Share
                </button>
                <RoundBtn onClick={() => step(1)} label="Next quote">›</RoundBtn>
              </div>
              <label className="mt-3 flex items-center gap-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={showCount}
                  onChange={toggleCount}
                  className="h-4 w-4 accent-[var(--primary)]"
                />
                Show my jaap count
                {showCount && !countLine && (
                  <span className="text-xs text-muted">· nothing to show yet today</span>
                )}
              </label>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Card({ quoteText, source, countLine }: { quoteText: string; source?: string; countLine: string }) {
  const lines = quoteText.split("\n");
  return (
    <>
      <div
        className="absolute inset-x-0 text-center text-primary"
        style={{ top: u(92), fontSize: u(15), letterSpacing: "0.06em" }}
      >
        ॥ श्री राधे ॥
      </div>

      <div className="absolute" style={{ top: u(122), left: u(34), width: u(292), height: u(330) }}>
        {/* Ogee arch, after the jharokha windows of the temples of Barsana */}
        <svg viewBox="0 0 292 330" className="absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          <path
            d="M8 330 V150 C8 92 112 74 146 8 C180 74 284 92 284 150 V330"
            fill="var(--surface)"
            stroke="var(--accent)"
            strokeWidth="1.4"
          />
          <path
            d="M18 330 V154 C18 104 116 86 146 26 C176 86 274 104 274 154 V330"
            fill="none"
            stroke="var(--accent)"
            strokeWidth="0.7"
            opacity="0.7"
          />
          <circle cx="146" cy="0" r="3" fill="var(--primary)" />
          <line x1="0" y1="330" x2="292" y2="330" stroke="var(--accent)" strokeWidth="1.4" />
        </svg>

        <div
          className="absolute flex flex-col items-center justify-center text-center"
          style={{ left: u(22), right: u(22), top: u(80), bottom: u(26) }}
        >
          <p className="m-0 [text-wrap:balance]" style={quoteStyle(quoteText)}>
            {lines.map((line, i) => (
              <span key={i}>
                {i > 0 && <br />}
                {line}
              </span>
            ))}
          </p>
          {source && (
            <>
              <div className="bg-accent" style={{ width: u(36), height: 1, margin: `${u(16)} auto ${u(10)}` }} />
              <div className="italic text-muted" style={{ fontSize: u(13) }}>
                — {source}
              </div>
            </>
          )}
        </div>
      </div>

      {countLine && (
        <div className="absolute inset-x-0 text-center text-primary" style={{ top: u(462), fontSize: u(14) }}>
          {countLine}
        </div>
      )}

      <div className="absolute inset-x-0 text-center" style={{ top: u(486) }}>
        <div style={{ fontSize: u(17) }}>{INVITE_LINE}</div>
        <div
          className="font-sans font-medium text-primary"
          style={{ marginTop: u(4), fontSize: u(12), letterSpacing: "0.08em" }}
        >
          <svg
            viewBox="0 0 24 20"
            aria-hidden
            className="inline-block"
            style={{ width: u(14), height: u(12), marginRight: u(4), verticalAlign: u(-2) }}
          >
            <path
              d="M12 2c2.5 3 3.5 6 3.5 9S14 17 12 18c-2-1-3.5-4-3.5-7S9.5 5 12 2Z M2 9c4 0 7 2.5 9 8.5C6 18 3 14 2 9Z M22 9c-1 5-4 9-9 8.5C15 11.5 18 9 22 9Z"
              fill="currentColor"
            />
          </svg>
          {SITE_LABEL}
        </div>
      </div>
    </>
  );
}

/** Shorter quotes get larger type. Four-line verses are sized by their longest line. */
function quoteStyle(text: string): CSSProperties {
  const lines = text.split("\n");
  const letters = (s: string) => s.replace(/\s/g, "").length;
  const n = lines.length >= 4 ? Math.max(...lines.map(letters)) * 3 : letters(text);

  if (n <= 22) return { fontSize: u(30), lineHeight: 1.55 };
  if (n <= 34) return { fontSize: u(24), lineHeight: 1.75 };
  if (n <= 60) return { fontSize: u(22), lineHeight: 1.75 };
  if (n <= 80) return { fontSize: u(20), lineHeight: 1.75 };
  return { fontSize: u(17), lineHeight: 1.7 };
}

function RoundBtn({ onClick, label, children }: { onClick: () => void; label: string; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="h-10 w-10 rounded-full bg-surface-strong text-lg text-foreground ring-1 ring-ring/60 transition hover:bg-ring/30"
    >
      {children}
    </button>
  );
}
