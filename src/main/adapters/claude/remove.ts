import { lstat, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { resolveAllowed } from '../../security/paths';
import { locate } from './locate';

/** A file written within this window means the conversation may be open. */
const ACTIVE_MS = 5 * 60 * 1000;

export async function isRecentlyActive(
  root: string,
  projectId: unknown,
  conversationId: unknown
): Promise<boolean> {
  const { file } = await locate(root, projectId, conversationId);
  return Date.now() - (await stat(file)).mtimeMs < ACTIVE_MS;
}

/**
 * One thing that belongs to a conversation. `chat` is the `.jsonl` file, `sidecar` the folder of the
 * same name next to it; the other two live elsewhere in the profile and the user may keep them.
 */
export type TTarget = { kind: 'fileHistory' | 'sessionEnv' | 'sidecar' | 'chat'; path: string };

export const isExtra = ({ kind }: TTarget) => kind === 'fileHistory' || kind === 'sessionEnv';

/** The real path of a folder inside `root`. `null` when it is missing, a symlink or outside. */
async function folder(root: string, dir: string): Promise<string | null> {
  try {
    return (await lstat(dir)).isDirectory() ? await resolveAllowed([root], dir) : null;
  } catch {
    return null;
  }
}

/** Whether another project holds a conversation with the same id, so they share the extra data. */
async function sharesId(root: string, projectId: string, id: string): Promise<boolean> {
  for (const other of await readdir(path.join(root, 'projects'))) {
    if (other === projectId) continue;
    if (await lstat(path.join(root, 'projects', other, `${id}.jsonl`)).catch(() => null))
      return true;
  }
  return false;
}

/**
 * Everything to move to the Trash for a conversation. The `.jsonl` file comes last: if something
 * fails midway, the conversation stays listed and can be deleted again.
 */
export async function planRemoval(
  root: string,
  projectId: unknown,
  conversationId: unknown
): Promise<TTarget[]> {
  const { file, conversationId: id } = await locate(root, projectId, conversationId);
  const targets: TTarget[] = [];
  const add = async (kind: TTarget['kind'], dir: string) => {
    const found = await folder(root, dir);
    if (found) targets.push({ kind, path: found });
  };

  if (!(await sharesId(root, projectId as string, id))) {
    await add('fileHistory', path.join(root, 'file-history', id));
    await add('sessionEnv', path.join(root, 'session-env', id));
  }
  await add('sidecar', file.slice(0, -'.jsonl'.length));
  targets.push({ kind: 'chat', path: file });
  return targets;
}

/**
 * Moves the targets to the Trash in order and stops at the first failure. It never falls back to
 * permanent deletion.
 */
export async function removeTargets(
  root: string,
  targets: TTarget[],
  trash: (target: string) => Promise<void>
): Promise<{ moved: TTarget[]; left: TTarget[]; error: unknown }> {
  for (const [i, target] of targets.entries()) {
    try {
      // check again: the disk may have changed while the dialog was open
      await trash(await resolveAllowed([root], target.path));
    } catch (error) {
      return { moved: targets.slice(0, i), left: targets.slice(i), error };
    }
  }
  return { moved: targets, left: [], error: null };
}
