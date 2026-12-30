const KEEP_MS = 10 * 60_000;
const MAX_KEPT = 20;
const kept = new Map();

/**
 * What was already read from the database under `key`, or whatever `read` brings now.
 * The data only changes through this server, which calls `forget` after every write (after a seed, wait ten minutes).
 */
export function remembered(key, read) {
  const found = kept.get(key);
  if (found && found.until > Date.now()) return found.answer;
  const answer = read();
  kept.delete(key);
  kept.set(key, { answer, until: Date.now() + KEEP_MS });
  if (kept.size > MAX_KEPT) kept.delete(kept.keys().next().value);
  // A failed read is not worth remembering.
  answer.catch(() => kept.get(key)?.answer === answer && kept.delete(key));
  return answer;
}

export const forget = () => kept.clear();
