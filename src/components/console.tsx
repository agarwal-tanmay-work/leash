"use client";

import { useMemo, useState } from "react";
import { useShift, type Status } from "@/lib/demo/use-shift";
import { compilePolicy, DEFAULT_POLICY_TEXT } from "@/lib/leash/policy";
import { AuditPanel } from "./audit-panel";
import { Feed, ReviewCard } from "./feed";
import { Backdrop, Flower } from "./flower";
import { RulesPanel } from "./rules-panel";

type View = "live" | "rules" | "audit";

const ORB: Record<Status, string[]> = {
  idle: ["#c7ccff", "#aab2ff", "#c2c8ff", "#9ea6fb"],
  running: ["#c7ccff", "#aab2ff", "#c2c8ff", "#9ea6fb"],
  waiting: ["#fde2b5", "#f8c77d", "#fbd9a3", "#f2b45c"],
  done: ["#cdeccf", "#a9dcae", "#c3e8c6", "#8fcf96"],
};

const HEADLINE: Record<Status, string> = {
  idle: "Your agent, on a leash.",
  running: "Watching every action.",
  waiting: "One action needs you.",
  done: "Shift over. Nothing slipped.",
};

export function Console() {
  const [view, setView] = useState<View>("live");
  const [policyText, setPolicyText] = useState(DEFAULT_POLICY_TEXT);
  const policy = useMemo(() => compilePolicy(policyText), [policyText]);
  const shift = useShift(policy);

  const events = shift.feed.filter((f) => f.kind === "event");
  const blocked = events.filter((e) => e.outcome === "block" || e.outcome === "denied" || e.outcome === "flagged").length;
  const learned = events.filter((e) => e.autoApproved).length;
  const busy = shift.status === "running" || shift.status === "waiting";

  return (
    <main className="relative mx-auto flex min-h-screen max-w-2xl flex-col px-5 pb-40 pt-8">
      <Backdrop />

      <header className="flex items-center justify-between">
        <div className="flex size-12 items-center justify-center rounded-full bg-white shadow-sm" aria-hidden>
          <LeashMark />
        </div>
        <p className="text-xl font-bold tracking-tight">
          Leash <span className="font-normal text-muted">for agents</span>
        </p>
        <a
          href="https://github.com/agarwal-tanmay-work/leash"
          className="flex size-12 items-center justify-center rounded-full bg-white text-sm font-semibold shadow-sm transition hover:scale-105"
          aria-label="Source code on GitHub"
        >
          <GithubIcon />
        </a>
      </header>

      <div className="mx-auto mt-6 flex items-center gap-1 rounded-full bg-white/80 p-1.5 text-sm shadow-sm backdrop-blur">
        <Stat label="checked" value={events.length} />
        <Stat label="stopped" value={blocked} tone="text-block" />
        <Stat label="learned" value={learned} tone="text-flag" />
        <Stat label="spent" value={`₹${(shift.spentPaise / 100).toFixed(2)}`} />
      </div>

      {view === "live" && (
        <>
          <section className={`flex flex-col items-center text-center transition-all ${shift.feed.length ? "mt-6" : "mt-16"}`}>
            <div className={shift.status === "waiting" ? "breathe" : ""}>
              <Flower size={shift.feed.length ? 120 : 250} petals={12} colors={ORB[shift.status]} className="orb-spin transition-all duration-500" />
            </div>
            <h1 className="mt-6 text-3xl font-bold tracking-tight sm:text-4xl">{HEADLINE[shift.status]}</h1>
            {shift.status === "idle" && (
              <p className="mt-3 max-w-md text-[15px] leading-relaxed text-muted">
                Leash checks every action an AI agent takes <em>before</em> it runs. Press play to watch a support agent work a shift at a
                fictional store.
              </p>
            )}
          </section>

          <div className="mt-8 flex flex-col gap-3">
            {shift.pending && <ReviewCard pending={shift.pending} onDecide={shift.decide} />}
            <Feed items={shift.feed} />
          </div>
        </>
      )}

      {view === "rules" && (
        <div className="mt-8">
          <RulesPanel text={policyText} policy={policy} onChange={setPolicyText} />
        </div>
      )}

      {view === "audit" && (
        <div className="mt-8">
          <AuditPanel entries={shift.audit} onTamper={shift.tamper} />
        </div>
      )}

      <nav className="fixed inset-x-0 bottom-5 z-10 mx-auto flex w-[min(92vw,560px)] items-center justify-around rounded-[2rem] bg-white/90 px-6 py-3 shadow-[0_10px_40px_-12px_rgba(22,21,43,0.25)] backdrop-blur">
        <DockButton label="Rules" active={view === "rules"} onClick={() => setView(view === "rules" ? "live" : "rules")} tint="bg-[#e3f3dc]">
          <RulesIcon />
        </DockButton>
        <button
          onClick={() => {
            setView("live");
            if (!busy) shift.run();
          }}
          disabled={busy}
          aria-label={busy ? "Agent running" : "Run the agent"}
          className="-mt-10 flex size-20 items-center justify-center rounded-full bg-ink text-white ring-8 ring-paper transition hover:scale-105 disabled:cursor-default disabled:hover:scale-100"
        >
          {busy ? <span className="size-3 animate-pulse rounded-full bg-white" /> : <PlayIcon />}
        </button>
        <DockButton label="Audit" active={view === "audit"} onClick={() => setView(view === "audit" ? "live" : "audit")} tint="bg-[#fde6cc]">
          <ShieldIcon />
        </DockButton>
      </nav>
    </main>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: number | string; tone?: string }) {
  return (
    <span className="rounded-full px-3.5 py-2">
      <span className={`font-semibold tabular-nums ${tone}`}>{value}</span> <span className="text-muted">{label}</span>
    </span>
  );
}

function DockButton({ label, active, onClick, tint, children }: { label: string; active: boolean; onClick: () => void; tint: string; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5 text-sm font-semibold">
      <span className={`flex size-12 items-center justify-center rounded-full transition ${tint} ${active ? "ring-2 ring-ink" : ""}`}>{children}</span>
      {label}
    </button>
  );
}

function LeashMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <circle cx="7" cy="7" r="3.5" />
      <path d="M9.5 9.5c3 3 4 4.5 6 6.5" />
      <circle cx="17.5" cy="17.5" r="2.5" fill="currentColor" />
    </svg>
  );
}

function PlayIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.5-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" />
    </svg>
  );
}

function RulesIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2f7a3d" strokeWidth="2" strokeLinecap="round" aria-hidden>
      <path d="M8 6h12M8 12h12M8 18h8M4 6h.01M4 12h.01M4 18h.01" />
    </svg>
  );
}

function ShieldIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#b4621a" strokeWidth="2" strokeLinejoin="round" aria-hidden>
      <path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" />
      <path d="m9 12 2 2 4-4" strokeLinecap="round" />
    </svg>
  );
}

function GithubIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.7 5.4-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}
