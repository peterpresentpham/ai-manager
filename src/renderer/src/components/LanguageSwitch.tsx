import { language, t } from '../../../shared/i18n';
import { changeLanguage } from '../lib/language';
import { cn } from '../lib/utils';

const LANGUAGES = [
  ['vi', 'Tiếng Việt'],
  ['en', 'English'],
] as const;

export function LanguageSwitch() {
  return (
    <div
      role="group"
      aria-label={t('Ngôn ngữ', 'Language')}
      className="no-drag flex gap-1 rounded-lg bg-muted p-1"
    >
      {LANGUAGES.map(([code, name]) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language() === code}
          onClick={() => language() !== code && changeLanguage(code)}
          className={cn(
            'flex-1 rounded-md px-2 py-1 text-xs font-medium',
            language() === code ? 'bg-background shadow-sm' : 'text-muted-foreground'
          )}
        >
          {name}
        </button>
      ))}
    </div>
  );
}
