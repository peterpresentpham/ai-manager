import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { MessageBoxOptions } from 'electron';
import { t } from '../shared/i18n';
import type { TMessage, TRef } from '../shared/types';
import { reasonOf, shortList } from './refs';

/** A file name that is valid everywhere and cannot leave the folder. */
export function fileName(title: string): string {
  const safe = title
    // eslint-disable-next-line no-control-regex
    .replace(/[/\\:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[. ]+/, '')
    .slice(0, 60)
    .trim();
  return safe || 'conversation';
}

export async function toMarkdown(
  title: string,
  messages: AsyncIterable<TMessage>
): Promise<string> {
  const parts = [`# ${title}`];
  let speaker = '';
  for await (const { role, text } of messages) {
    const next = role === 'user' ? t('Bạn', 'You') : 'AI';
    if (next !== speaker) parts.push(`## ${next}`);
    speaker = next;
    parts.push(role === 'tool' ? `> Tool: ${text}` : text);
  }
  return `${parts.join('\n\n')}\n`;
}

/** Writes without ever replacing an existing file. */
async function writeNew(dir: string, name: string, content: string): Promise<void> {
  for (let n = 1; ; n++) {
    const file = path.join(dir, n === 1 ? `${name}.md` : `${name} (${n}).md`);
    try {
      return await writeFile(file, content, { flag: 'wx' });
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
    }
  }
}

/** Saves each conversation into `dir` and returns the report to show. */
export async function exportConversations(
  dir: string,
  refs: TRef[],
  read: (ref: TRef) => AsyncIterable<TMessage>
): Promise<MessageBoxOptions> {
  const failed: string[] = [];
  for (const ref of refs) {
    try {
      await writeNew(dir, fileName(ref.title), await toMarkdown(ref.title, read(ref)));
    } catch (e) {
      failed.push(`${ref.title} (${reasonOf(e)})`);
    }
  }
  const done = refs.length - failed.length;
  return {
    type: failed.length ? 'error' : 'info',
    message: t(`Đã xuất ${done}/${refs.length} conversation`, `Exported ${done} of ${refs.length}`),
    detail: [
      `${t('Thư mục', 'Folder')}: ${dir}`,
      failed.length && `${t('Chưa xuất được:', 'Not exported:')}\n${shortList(failed)}`,
    ]
      .filter(Boolean)
      .join('\n\n'),
  };
}
