import { describe, expect, it } from 'vitest';
import { dateLabel, groupTools } from '../src/renderer/src/lib/group';

describe('dateLabel', () => {
  const now = new Date(2026, 11, 10, 9, 0).getTime();
  it.each([
    [new Date(2026, 11, 10, 0, 1), 'Hôm nay'],
    [new Date(2026, 11, 9, 23, 59), 'Hôm qua'],
    [new Date(2026, 11, 3), '7 ngày qua'],
    [new Date(2026, 10, 15), '30 ngày qua'],
    [new Date(2026, 8, 1), 'Cũ hơn'],
  ])('%s là %s', (date, label) => {
    expect(dateLabel(date.getTime(), now)).toBe(label);
  });
});

describe('groupTools', () => {
  it('gộp các tool liên tiếp', () => {
    expect(
      groupTools([
        { role: 'user', text: 'a' },
        { role: 'tool', text: 'Read' },
        { role: 'tool', text: 'Bash' },
        { role: 'assistant', text: 'b' },
        { role: 'tool', text: 'Edit' },
      ])
    ).toEqual([
      { role: 'user', text: 'a' },
      { role: 'tools', names: ['Read', 'Bash'] },
      { role: 'assistant', text: 'b' },
      { role: 'tools', names: ['Edit'] },
    ]);
  });
});
