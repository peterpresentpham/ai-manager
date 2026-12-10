// Two languages, written side by side where they are used: t('Huỷ', 'Cancel').
// The main process and the UI each keep a copy; the UI tells main which language is selected.
export type TLanguage = 'vi' | 'en';

let current: TLanguage = 'vi';

export const language = () => current;

/** Unknown values fall back to Vietnamese. */
export function setLanguage(value: unknown): void {
  current = value === 'en' ? 'en' : 'vi';
}

export const t = (vi: string, en: string) => (current === 'en' ? en : vi);
