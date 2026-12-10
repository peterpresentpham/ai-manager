// Remembers the summary of each conversation file, across restarts, so unchanged files are not read
// again.
import { readFile, rename, writeFile } from 'node:fs/promises';

/** Bump this when the way files are summarized changes, to drop old results. */
const VERSION = 3;

type TEntry = { stamp: string; summary: unknown };

let entries = new Map<string, TEntry>();
/** Files asked for since the last save. */
const used = new Set<string>();
let changed = false;

/**
 * Returns the cached result if `stamp` (modification time and size) still matches, otherwise calls
 * `read`.
 */
export async function cached<T>(file: string, stamp: string, read: () => Promise<T>): Promise<T> {
  used.add(file);
  const hit = entries.get(file);
  if (hit?.stamp === stamp) return hit.summary as T;
  const summary = await read();
  entries.set(file, { stamp, summary });
  changed = true;
  return summary;
}

export async function loadCache(store: string): Promise<void> {
  entries = new Map();
  used.clear();
  changed = false;
  try {
    const saved = JSON.parse(await readFile(store, 'utf8'));
    if (saved.version === VERSION) entries = new Map(Object.entries(saved.entries));
  } catch {
    // missing or broken: read everything again
  }
}

/**
 * Call after all conversations have been listed. Files nobody asked for (deleted, or in a folder
 * whose access was removed) are dropped from the cache.
 */
export async function saveCache(store: string): Promise<void> {
  for (const file of entries.keys()) {
    if (!used.has(file)) changed = entries.delete(file);
  }
  used.clear();
  if (!changed) return;
  changed = false;
  const data = JSON.stringify({ version: VERSION, entries: Object.fromEntries(entries) });
  // write to a temp file then rename, so quitting midway does not corrupt the file
  await writeFile(`${store}.tmp`, data, { mode: 0o600 });
  await rename(`${store}.tmp`, store);
}
