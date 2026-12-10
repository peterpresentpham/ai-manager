import { t } from '../../../shared/i18n';
import { open } from 'node:fs/promises';
import { locate } from './locate';

const MAX_TITLE = 160;

/**
 * Renames by appending 2 lines to the file, like Claude Code does. Existing content is not
 * rewritten.
 */
export async function renameConversation(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  title: unknown
): Promise<void> {
  const name = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
  if (!name || name.length > MAX_TITLE)
    throw new Error(
      `${t('Tên phải dài từ 1 đến', 'The name must be 1 to')} ${MAX_TITLE} ${t('ký tự', 'characters long')}`
    );
  const target = await locate(root, projectId, conversationId);
  const sessionId = target.conversationId;
  const lines = [
    { type: 'custom-title', customTitle: name, sessionId },
    { type: 'agent-name', agentName: name, sessionId },
  ]
    .map((record) => `${JSON.stringify(record)}\n`)
    .join('');

  const handle = await open(target.file, 'a+');
  try {
    const { size } = await handle.stat();
    const last = Buffer.alloc(1);
    if (size > 0) await handle.read(last, 0, 1, size - 1);
    // add a newline if the file does not end with one, so we do not glue onto the last line
    await handle.appendFile(size > 0 && last[0] !== 10 ? `\n${lines}` : lines);
  } finally {
    await handle.close();
  }
}
