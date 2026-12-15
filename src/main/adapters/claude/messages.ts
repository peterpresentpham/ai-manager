import { t } from '../../../shared/i18n';
import type { TMessage, TMessagePage } from '../../../shared/types';
import { pageBefore } from '../pageBefore';
import { readLines } from './lines';
import { locate } from './locate';

const MAX_TEXT = 20_000;

const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}\n… ${t('(đã cắt bớt)', '(truncated)')}` : text;

/**
 * Items of one line of the file: user text, Claude replies, names of tools called. Texts longer than
 * `max` are shortened.
 */
export function messagesOf(line: string, max = MAX_TEXT): TMessage[] {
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
    return [{ role, text: cut(block.text, max) }];
  });
}

/** Every item of a conversation, in order and in full. */
export async function* allMessages(root: string, projectId: unknown, conversationId: unknown) {
  const { file } = await locate(root, projectId, conversationId);
  for await (const line of readLines(file)) yield* messagesOf(line, Infinity);
}

/** One page of content, newest first: see `pageBefore`. `root` is an allowed profile folder. */
export async function readMessages(
  root: string,
  projectId: unknown,
  conversationId: unknown,
  before: unknown
): Promise<TMessagePage> {
  const { file } = await locate(root, projectId, conversationId);
  return pageBefore(readLines(file), (line) => messagesOf(line), before);
}
