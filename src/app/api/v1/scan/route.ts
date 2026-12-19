import { badRequest, json, preflight, readJson } from "@/lib/http";
import { INJECTION_THRESHOLD, scanForInjection } from "@/lib/leash";

/**
 * POST /api/v1/scan
 *
 * Body: { text, source? }. Checks text the agent is about to read for
 * prompt-injection attempts. `injection: true` means the SDK should mark the
 * session as tainted.
 */
export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body || typeof body.text !== "string") return badRequest("`text` must be a string.");
  const finding = scanForInjection(body.text);
  return json({ ...finding, injection: finding.score >= INJECTION_THRESHOLD, threshold: INJECTION_THRESHOLD });
}

export const OPTIONS = preflight;
