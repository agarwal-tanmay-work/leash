"use client";

import { useState } from "react";
import { verifyChain, type AuditEntry } from "@/lib/leash/audit";

export function AuditPanel({ entries, onTamper }: { entries: AuditEntry[]; onTamper: () => void }) {
  const [result, setResult] = useState<{ broken: number; size: number } | null>(null);

  const verify = async () => setResult({ broken: await verifyChain(entries), size: entries.length });
  const stale = result && result.size !== entries.length;

  return (
    <div className="flex flex-col gap-5">
      <section className="rounded-3xl bg-white p-6 shadow-[0_8px_24px_-12px_rgba(22,21,43,0.12)]">
        <h2 className="text-lg font-semibold">Tamper-proof log</h2>
        <p className="mt-1 text-sm text-muted">
          Every check is written here. Each entry holds the SHA-256 hash of the one before it, so editing any past entry breaks the chain.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button onClick={verify} disabled={!entries.length} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
            Verify chain
          </button>
          <button
            onClick={() => {
              onTamper();
              setResult(null);
            }}
            disabled={entries.length < 3}
            className="rounded-full bg-paper px-5 py-2.5 text-sm font-semibold disabled:opacity-40"
          >
            Try to tamper
          </button>
          {result && !stale && (
            <span className={`rounded-full px-3 py-1.5 text-sm font-semibold ${result.broken < 0 ? "bg-allow-soft text-allow" : "bg-block-soft text-block"}`}>
              {result.broken < 0 ? `All ${result.size} entries intact` : `Entry #${result.broken} was changed`}
            </span>
          )}
        </div>
      </section>

      {entries.length === 0 ? (
        <p className="px-2 text-sm text-muted">Run the agent to fill the log.</p>
      ) : (
        <ol className="flex flex-col gap-2">
          {entries.map((e) => (
            <li key={e.index} className="rounded-2xl bg-white px-5 py-3.5 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="font-semibold">
                  #{e.index} · <span className="font-mono font-normal">{e.tool}</span>
                </span>
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{e.decision}</span>
              </div>
              <p className="mt-1 truncate text-muted">{e.summary}</p>
              <p className="mt-1.5 truncate font-mono text-[11px] text-muted/70">
                prev {e.prevHash.slice(0, 16)}… → hash {e.hash.slice(0, 16)}…
              </p>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
