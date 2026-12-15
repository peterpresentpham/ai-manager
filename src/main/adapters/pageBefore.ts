import { t } from '../../shared/i18n';
import type { TMessage, TMessagePage } from '../../shared/types';

export const PAGE_SIZE = 100;

/**
 * The page of items just before position `before`, or the newest page when it is `null`. Positions
 * count from the start, so they stay valid while a running session appends to the file.
 */
export async function pageBefore(
  lines: AsyncIterable<string>,
  messagesOf: (line: string) => TMessage[],
  before: unknown
): Promise<TMessagePage> {
  if (before !== null && !(typeof before === 'number' && Number.isInteger(before) && before > 0))
    throw new Error(t('Vị trí không hợp lệ', 'Invalid position'));
  const end = before ?? Infinity;

  let kept: TMessage[] = [];
  let count = 0;
  reading: for await (const line of lines) {
    for (const message of messagesOf(line)) {
      if (count >= end) break reading;
      count++;
      kept.push(message);
      // trim now and then so a long conversation is never held in memory at once
      if (kept.length === PAGE_SIZE * 2) kept = kept.slice(PAGE_SIZE);
    }
  }
  const messages = kept.slice(-PAGE_SIZE);
  const start = count - messages.length;
  return { messages, nextBefore: start > 0 ? start : null };
}
