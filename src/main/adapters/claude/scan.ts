import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { TConversation, TProfile } from '../../../shared/types';
import { resolveAllowed } from '../../security/paths';
import { readLines } from './lines';
import { summarize, type TSummary } from './parse';

/** File không đổi (cùng thời gian sửa và dung lượng) thì không đọc lại. */
const cache = new Map<string, { stamp: string; summary: TSummary }>();

async function entries(root: string, dir: string) {
  try {
    return await readdir(await resolveAllowed([root], dir), { withFileTypes: true });
  } catch {
    return []; // chưa có thư mục, hoặc không được phép
  }
}

async function readConversation(
  profile: TProfile,
  projectId: string,
  name: string
): Promise<TConversation | null> {
  try {
    const file = await resolveAllowed(
      [profile.dir],
      path.join(profile.dir, 'projects', projectId, name)
    );
    const info = await stat(file);
    const stamp = `${info.mtimeMs}:${info.size}`;
    let hit = cache.get(file);
    if (hit?.stamp !== stamp) {
      hit = { stamp, summary: await summarize(readLines(file)) };
      cache.set(file, hit);
    }
    const id = name.slice(0, -'.jsonl'.length);
    return {
      id,
      profileId: profile.id,
      projectId,
      project: hit.summary.cwd ?? projectId,
      title: hit.summary.title || '(chưa có tiêu đề)',
      messages: hit.summary.messages,
      bytes: info.size,
      updatedAt: info.mtimeMs,
    };
  } catch {
    return null; // file vừa bị xoá hoặc không đọc được
  }
}

/** Mọi conversation của các profile đã cho phép, mới nhất trước. */
export async function listConversations(profiles: TProfile[]): Promise<TConversation[]> {
  const found: TConversation[] = [];
  for (const profile of profiles) {
    const projectsDir = path.join(profile.dir, 'projects');
    for (const project of await entries(profile.dir, projectsDir)) {
      if (!project.isDirectory()) continue;
      // đọc lần lượt để không mở quá nhiều file cùng lúc
      for (const file of await entries(profile.dir, path.join(projectsDir, project.name))) {
        if (!file.isFile() || !file.name.endsWith('.jsonl')) continue;
        const conversation = await readConversation(profile, project.name, file.name);
        if (conversation) found.push(conversation);
      }
    }
  }
  return found.sort((a, b) => b.updatedAt - a.updatedAt);
}
