/**
 * Tamper-evident audit log.
 *
 * Each entry stores the SHA-256 hash of the previous entry, so changing or
 * deleting any past entry breaks every hash after it. `verifyChain` finds the
 * first broken link. Uses Web Crypto, which is available in browsers, Node 18+
 * and serverless runtimes alike.
 */

export interface AuditEntry {
  index: number;
  at: string;
  tool: string;
  decision: string;
  summary: string;
  prevHash: string;
  hash: string;
}

export const GENESIS_HASH = "0".repeat(64);

async function sha256(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function payload(e: Omit<AuditEntry, "hash">): string {
  return JSON.stringify([e.index, e.at, e.tool, e.decision, e.summary, e.prevHash]);
}

export async function appendEntry(
  chain: AuditEntry[],
  entry: { tool: string; decision: string; summary: string; at?: string },
): Promise<AuditEntry> {
  const prevHash = chain.length ? chain[chain.length - 1].hash : GENESIS_HASH;
  const base = {
    index: chain.length,
    at: entry.at ?? new Date().toISOString(),
    tool: entry.tool,
    decision: entry.decision,
    summary: entry.summary,
    prevHash,
  };
  return { ...base, hash: await sha256(payload(base)) };
}

/** Returns the index of the first tampered entry, or -1 if the chain is intact. */
export async function verifyChain(chain: AuditEntry[]): Promise<number> {
  let prev = GENESIS_HASH;
  for (const e of chain) {
    const { hash, ...rest } = e;
    if (e.prevHash !== prev || (await sha256(payload(rest))) !== hash) return e.index;
    prev = hash;
  }
  return -1;
}
