import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { resolveAllowed } from '../../security/paths';
import { asObject } from '../values';

/** What Claude Code uses when `cleanupPeriodDays` is not set. */
const DEFAULT_DAYS = 30;

/**
 * Days Claude Code keeps a conversation after its last write. `null` when the settings cannot be
 * understood, so the app does not guess a delete date.
 */
export async function retentionDays(root: string): Promise<number | null> {
  try {
    const file = await resolveAllowed([root], path.join(root, 'settings.json'));
    const days = asObject(JSON.parse(await readFile(file, 'utf8'))).cleanupPeriodDays;
    if (days === undefined) return DEFAULT_DAYS;
    return typeof days === 'number' && days > 0 ? days : null;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'ENOENT' ? DEFAULT_DAYS : null;
  }
}
