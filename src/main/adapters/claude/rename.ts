import { open } from 'node:fs/promises';
import { locate } from './locate';

const MAX_TITLE = 160;

/**
 * Đổi tên bằng cách thêm 2 dòng vào cuối file, giống Claude Code. Không viết lại nội dung cũ.
 */
export async function renameConversation(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  title: unknown
): Promise<void> {
  const name = typeof title === 'string' ? title.replace(/\s+/g, ' ').trim() : '';
  if (!name || name.length > MAX_TITLE) throw new Error(`Tên phải dài từ 1 đến ${MAX_TITLE} ký tự`);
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
    // file chưa kết thúc bằng xuống dòng thì thêm, để không dính vào dòng cuối
    await handle.appendFile(size > 0 && last[0] !== 10 ? `\n${lines}` : lines);
  } finally {
    await handle.close();
  }
}
