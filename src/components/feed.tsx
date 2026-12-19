import type { FeedItem, Outcome, Pending } from "@/lib/demo/use-shift";

const BADGE: Record<Outcome, { text: string; cls: string }> = {
  allow: { text: "Allowed", cls: "bg-allow-soft text-allow" },
  clean: { text: "Clean", cls: "bg-allow-soft text-allow" },
  approved: { text: "You approved", cls: "bg-allow-soft text-allow" },
  review: { text: "Held", cls: "bg-review-soft text-review" },
  block: { text: "Blocked", cls: "bg-block-soft text-block" },
  denied: { text: "You denied", cls: "bg-block-soft text-block" },
  flagged: { text: "Injection", cls: "bg-flag-soft text-flag" },
};

/** Newest task first, and newest event first inside each task, with the heading on top. */
function newestFirst(items: FeedItem[]): FeedItem[] {
  const groups: FeedItem[][] = [];
  for (const item of items) {
    if (item.kind === "task" || groups.length === 0) groups.push([item]);
    else groups[groups.length - 1].push(item);
  }
  return groups.reverse().flatMap(([head, ...rest]) => (head.kind === "task" ? [head, ...rest.reverse()] : [head, ...rest].reverse()));
}

export function Feed({ items }: { items: FeedItem[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {newestFirst(items).map((item) =>
        item.kind === "task" ? (
          <li key={item.id} className="rise mt-4 px-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted first:mt-0">
            {item.title}
          </li>
        ) : (
          <li key={item.id} className="rise rounded-3xl bg-white px-5 py-4 shadow-[0_1px_2px_rgba(22,21,43,0.04),0_8px_24px_-12px_rgba(22,21,43,0.12)]">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[15px] font-semibold">{item.title}</p>
                <p className="font-mono text-xs text-muted">{item.tool}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {item.autoApproved && <span className="rounded-full bg-flag-soft px-2.5 py-1 text-xs font-semibold text-flag">Learned</span>}
                {item.outcome && <span className={`rounded-full px-3 py-1 text-xs font-semibold ${BADGE[item.outcome].cls}`}>{BADGE[item.outcome].text}</span>}
              </div>
            </div>
            {item.reasons && (item.autoApproved || (item.outcome !== "allow" && item.outcome !== "clean")) && (
              <ul className="mt-2.5 space-y-1 text-sm text-muted">
                {item.reasons.map((r, i) => (
                  <li key={i}>{r.message}</li>
                ))}
              </ul>
            )}
          </li>
        ),
      )}
    </ol>
  );
}

export function ReviewCard({ pending, onDecide }: { pending: Pending; onDecide: (approved: boolean) => void }) {
  return (
    <div className="rise rounded-3xl border border-review/30 bg-review-soft p-5">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-review">Waiting for you</p>
      <p className="mt-1.5 text-lg font-semibold">{pending.label}</p>
      <ul className="mt-1 space-y-1 text-sm text-ink/70">
        {pending.verdict.reasons.map((r, i) => (
          <li key={i}>{r.message}</li>
        ))}
      </ul>
      <div className="mt-4 flex gap-2.5">
        <button onClick={() => onDecide(true)} className="rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-ink/85">
          Approve
        </button>
        <button onClick={() => onDecide(false)} className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold transition hover:bg-white/70">
          Deny
        </button>
      </div>
    </div>
  );
}
