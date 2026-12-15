// A support read mints a fresh, time-limited download URL for every visible attachment. A tool
// result is text the agent may keep, so the minted URL is removed before the result is handed
// back: an expired URL kept in a transcript is a stale credential, and a live one is a
// credential the agent was never meant to hold. The attachment stays visible by its id, type,
// size and creation time, which is what an agent needs to describe or discuss it. A caller that
// must actually fetch the bytes reads the inquiry through the member surface, which mints a URL
// per read.
const minted = ["download_url", "download_expires_at"];

export function withoutMintedURLs(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(withoutMintedURLs);
  if (!value || typeof value !== "object") return value;
  const out: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>))
    if (!minted.includes(key)) out[key] = withoutMintedURLs(entry);
  return out;
}
