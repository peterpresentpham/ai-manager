import type { TMessage, TMessagePage } from '../../../shared/types';
import { readLines } from './lines';
import { locate } from './locate';

const PAGE_SIZE = 100;
const MAX_TEXT = 20_000;

const cut = (text: string) =>
  text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n… (đã cắt bớt)` : text;

/** Các mục hiển thị của một dòng trong file: chữ người dùng gõ, chữ Claude trả lời, tên tool đã gọi. */
export function messagesOf(line: string): TMessage[] {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    return [];
  }
  const role = record?.type;
  if (
    (role !== 'user' && role !== 'assistant') ||
    record.isMeta === true ||
    record.isSidechain === true
  )
    return [];
  const content = record.message?.content;
  const blocks =
    typeof content === 'string'
      ? [{ type: 'text', text: content }]
      : Array.isArray(content)
        ? content
        : [];

  return blocks.flatMap((block): TMessage[] => {
    if (block?.type === 'tool_use' && typeof block.name === 'string')
      return [{ role: 'tool', text: block.name }];
    if (block?.type !== 'text' || typeof block.text !== 'string' || !block.text.trim()) return [];
    // nội dung hệ thống chèn vào phía người dùng bắt đầu bằng thẻ
    if (role === 'user' && block.text.trimStart().startsWith('<')) return [];
    return [{ role, text: cut(block.text) }];
  });
}

/** Một trang nội dung, bắt đầu từ mục thứ `offset`. `root` là thư mục profile đã được cho phép. */
export async function readMessages(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  offset: unknown
): Promise<TMessagePage> {
  if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0)
    throw new Error('Vị trí không hợp lệ');
  const { file } = await locate(root, projectId, conversationId);

  const messages: TMessage[] = [];
  let index = 0;
  for await (const line of readLines(file)) {
    for (const message of messagesOf(line)) {
      if (index++ < offset) continue;
      // gặp mục thứ PAGE_SIZE + 1 thì biết còn trang sau
      if (messages.length === PAGE_SIZE) return { messages, nextOffset: offset + PAGE_SIZE };
      messages.push(message);
    }
  }
  return { messages, nextOffset: null };
}
