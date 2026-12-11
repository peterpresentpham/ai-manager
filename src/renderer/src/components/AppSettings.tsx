import { t } from '../../../shared/i18n';
import { LanguageSwitch } from './LanguageSwitch';

/** Settings of this app, not of any account. */
export function AppSettings() {
  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <header className="drag flex h-12 shrink-0 items-center border-b px-4">
        <h1 className="truncate font-semibold">{t('Cài đặt app', 'App settings')}</h1>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-3xl p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3">
            <div>
              <h2 className="font-medium">{t('Ngôn ngữ', 'Language')}</h2>
              <p className="text-xs text-muted-foreground">
                {t('Ngôn ngữ hiển thị của app.', 'The language the app is shown in.')}
              </p>
            </div>
            <div className="w-52">
              <LanguageSwitch />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
