import { ChevronRight, Lock } from 'lucide-react';
import { t } from '../../../shared/i18n';
import type { TExtension } from '../../../shared/types';
import { Markdown } from './Markdown';
import { Button } from './ui/button';

const badge = 'shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground';

/** The agents or skills of an account. Click one to read its content. */
export function Extensions({ items, onAllow }: { items: TExtension[]; onAllow: () => void }) {
  const locked = items.filter((e) => e.body === null).length;
  return (
    <div className="space-y-2">
      {locked > 0 && (
        <div className="rounded-lg border p-4 text-center">
          <p className="mb-3 text-muted-foreground">
            {t(
              `${locked} mục là link trỏ ra ngoài thư mục đã cho phép, nên app chưa đọc nội dung.`,
              `${locked} item(s) link outside the allowed folder, so their content has not been read.`
            )}
          </p>
          <Button onClick={onAllow}>{t('Cho phép đọc…', 'Allow reading…')}</Button>
        </div>
      )}
      {items.map((item) =>
        item.body === null ? (
          <div key={item.path} className="rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Lock className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
              <span className={badge}>{item.source}</span>
            </div>
            <p className="mt-1 font-mono text-xs break-all text-muted-foreground">{item.path}</p>
          </div>
        ) : (
          <details key={item.path} className="group rounded-lg border">
            <summary className="cursor-pointer list-none p-3 select-none">
              <div className="flex items-center gap-2">
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-open:rotate-90" />
                <span className="min-w-0 flex-1 truncate font-medium">{item.name}</span>
                <span className={badge}>{item.source}</span>
              </div>
              {item.description && (
                <p className="mt-1 line-clamp-2 text-muted-foreground group-open:line-clamp-none">
                  {item.description}
                </p>
              )}
            </summary>
            <div className="border-t p-3">
              <p className="mb-3 font-mono text-xs break-all text-muted-foreground">{item.path}</p>
              <Markdown text={item.body} />
            </div>
          </details>
        )
      )}
    </div>
  );
}
