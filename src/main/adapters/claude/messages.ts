import { t } from '../../../shared/i18n';
import type { TMessage, TMessagePage } from '../../../shared/types';
import { readLines } from './lines';
import { locate } from './locate';

const PAGE_SIZE = 100;
const MAX_TEXT = 20_000;

const cut = (text: string) =>
  text.length > MAX_TEXT
    ? `${text.slice(0, MAX_TEXT)}\n… ${t('(đã cắt bớt)', '(truncated)')}`
    : text;

/** Items to display for one line of the file: user text, Claude replies, names of tools called. */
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
    // system content injected on the user side starts with a tag
    if (role === 'user' && block.text.trimStart().startsWith('<')) return [];
    return [{ role, text: cut(block.text) }];
  });
}

/** Every item of a conversation, in order. */
export async function* allMessages(root: string, projectId: unknown, conversationId: unknown) {
  const { file } = await locate(root, projectId, conversationId);
  for await (const line of readLines(file)) yield* messagesOf(line);
}

/** One page of content starting at item `offset`. `root` is an allowed profile folder. */
export async function readMessages(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  offset: unknown
): Promise<TMessagePage> {
  if (typeof offset !== 'number' || !Number.isInteger(offset) || offset < 0)
    throw new Error(t('Vị trí không hợp lệ', 'Invalid position'));
  const { file } = await locate(root, projectId, conversationId);

  const messages: TMessage[] = [];
  let index = 0;
  for await (const line of readLines(file)) {
    for (const message of messagesOf(line)) {
      if (index++ < offset) continue;
      // reaching item PAGE_SIZE + 1 means there is another page
      if (messages.length === PAGE_SIZE) return { messages, nextOffset: offset + PAGE_SIZE };
      messages.push(message);
    }
  }
  return { messages, nextOffset: null };
}
