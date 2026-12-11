import { t } from '../../../shared/i18n';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { TConversation, TProfile } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { cached } from '../summaryCache';
import { summarize, type TSummary } from './parse';
import { retentionDays } from './retention';

const DAY = 24 * 60 * 60 * 1000;

async function entries(root: string, dir: string) {
  try {
    return await readdir(await resolveAllowed([root], dir), { withFileTypes: true });
  } catch {
    return []; // the folder does not exist yet, or is not allowed
  }
}

async function readConversation(
  profile: TProfile,
  projectId: string,
  name: string,
  keepDays: number | null
): Promise<TConversation | null> {
  try {
    const file = await resolveAllowed(
      [profile.dir],
      path.join(profile.dir, 'projects', projectId, name)
    );
    const info = await stat(file);
    const stamp = `${info.mtimeMs}:${info.size}`;
    const summary = await cached<TSummary>(file, stamp, () => summarize(file, info.size));
    const id = name.slice(0, -'.jsonl'.length);
    return {
      id,
      profileId: profile.id,
      projectId,
      project: summary.cwd ?? projectId,
      title: summary.title || t('(chưa có tiêu đề)', '(untitled)'),
      bytes: info.size,
      createdAt: summary.createdAt ?? info.birthtimeMs,
      updatedAt: info.mtimeMs,
      expiresAt: keepDays === null ? null : info.mtimeMs + keepDays * DAY,
    };
  } catch {
    return null; // the file was just deleted or cannot be read
  }
}

/** All conversations of the allowed profiles, newest first. */
export async function listConversations(profiles: TProfile[]): Promise<TConversation[]> {
  const found: TConversation[] = [];
  for (const profile of profiles) {
    const projectsDir = path.join(profile.dir, 'projects');
    const keepDays = await retentionDays(profile.dir);
    for (const project of await entries(profile.dir, projectsDir)) {
      if (!project.isDirectory()) continue;
      // read one at a time to avoid opening too many files at once
      for (const file of await entries(profile.dir, path.join(projectsDir, project.name))) {
        if (!file.isFile() || !file.name.endsWith('.jsonl')) continue;
        const conversation = await readConversation(profile, project.name, file.name, keepDays);
        if (conversation) found.push(conversation);
      }
    }
  }
  return found.sort((a, b) => b.updatedAt - a.updatedAt);
}
