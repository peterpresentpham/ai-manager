import { t } from '../shared/i18n';
import type { TRef } from '../shared/types';

/** Checks a list sent by the UI and drops duplicates. The ids are validated when files are located. */
export function toRefs(value: unknown): TRef[] {
  if (!Array.isArray(value) || !value.length)
    throw new Error(t('Chưa chọn conversation nào', 'No conversation selected'));
  const refs = new Map<string, TRef>();
  for (const item of value) {
    const { projectId, id, title } = (item ?? {}) as Record<string, unknown>;
    if (typeof projectId !== 'string' || typeof id !== 'string')
      throw new Error(t('Id không hợp lệ', 'Invalid id'));
    refs.set(`${projectId}/${id}`, { projectId, id, title: String(title).slice(0, 160) });
  }
  return [...refs.values()];
}

/** At most `max` lines, then how many were left out. */
export function shortList(lines: string[], max = 8): string {
  const shown = lines.slice(0, max).map((line) => `• ${line}`);
  if (lines.length > max)
    shown.push(t(`… và ${lines.length - max} mục khác`, `… and ${lines.length - max} more`));
  return shown.join('\n');
}

export const reasonOf = (error: unknown) =>
  error instanceof Error ? error.message : String(error);
