import { t } from '../../../shared/i18n';
import type { TMessage } from '../../../shared/types';

const DAY = 86_400_000;

/** Date group label, based on the machine's calendar days. */
export function dateLabel(time: number, now = Date.now()): string {
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  // round so daylight saving changes do not shift the result
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (days <= 0) return t('Hôm nay', 'Today');
  if (days === 1) return t('Hôm qua', 'Yesterday');
  if (days <= 7) return t('7 ngày qua', 'Previous 7 days');
  if (days <= 30) return t('30 ngày qua', 'Previous 30 days');
  return t('Cũ hơn', 'Older');
}

export type TBlock =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string }
  | { role: 'tools'; names: string[] };

/** Merges consecutive tool calls into one block. */
export function groupTools(messages: TMessage[]): TBlock[] {
  const blocks: TBlock[] = [];
  for (const { role, text } of messages) {
    const last = blocks.at(-1);
    if (role === 'user') blocks.push({ role, text });
    else if (role === 'assistant') blocks.push({ role, text });
    else if (last?.role === 'tools') last.names.push(text);
    else blocks.push({ role: 'tools', names: [text] });
  }
  return blocks;
}
