import type { TMessage } from '../../../shared/types';

const DAY = 86_400_000;

/** Nhãn nhóm theo ngày, tính theo ngày lịch của máy. */
export function dateLabel(time: number, now = Date.now()): string {
  const startOfDay = (t: number) => new Date(t).setHours(0, 0, 0, 0);
  // làm tròn để không lệch khi đổi giờ mùa hè
  const days = Math.round((startOfDay(now) - startOfDay(time)) / DAY);
  if (days <= 0) return 'Hôm nay';
  if (days === 1) return 'Hôm qua';
  if (days <= 7) return '7 ngày qua';
  if (days <= 30) return '30 ngày qua';
  return 'Cũ hơn';
}

export type TBlock =
  | { role: 'user'; text: string }
  | { role: 'assistant'; text: string }
  | { role: 'tools'; names: string[] };

/** Gộp các lần gọi tool liên tiếp thành một khối. */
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
