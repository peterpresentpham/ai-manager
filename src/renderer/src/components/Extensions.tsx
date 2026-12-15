import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { useRef, useState } from 'react';
import { t } from '../../../shared/i18n';
import type { TExtension } from '../../../shared/types';
import { pageOf, searchExtensions } from '../lib/extensions';
import { Markdown } from './Markdown';
import { SearchBox } from './SearchBox';
import { Button } from './ui/button';

const badge = 'shrink-0 rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground';

/** The agents or skills of an account, searchable and paged. Click one to read its content. */
export function Extensions({ items, onAllow }: { items: TExtension[]; onAllow: () => void }) {
  const [query, setQuery] = useState('');
  const [wanted, setWanted] = useState(1);
  const top = useRef<HTMLDivElement>(null);
  const locked = items.filter((e) => e.body === null).length;
  const matched = searchExtensions(items, query);
  const { page, pages, shown } = pageOf(matched, wanted);
  const go = (to: number) => {
    setWanted(to);
    top.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <div ref={top} className="scroll-mt-5 space-y-2">
      <SearchBox
        query={query}
        onQuery={(q) => {
          setQuery(q);
          setWanted(1);
        }}
        label={t('Tìm theo tên, mô tả, nguồn', 'Search name, description, source')}
        found={matched.length}
        total={items.length}
      />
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
      {matched.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">
          {t('Không tìm thấy.', 'No matches.')}
        </p>
      )}
      {shown.map((item) =>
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
      {pages > 1 && (
        <nav
          aria-label={t('Phân trang', 'Pagination')}
          className="flex items-center justify-center gap-3 pt-2 select-none"
        >
          <Button variant="ghost" disabled={page === 1} onClick={() => go(page - 1)}>
            <ChevronLeft className="size-4" /> {t('Trước', 'Previous')}
          </Button>
          <span className="text-muted-foreground tabular-nums">
            {t('Trang', 'Page')} {page}/{pages}
          </span>
          <Button variant="ghost" disabled={page === pages} onClick={() => go(page + 1)}>
            {t('Sau', 'Next')} <ChevronRight className="size-4" />
          </Button>
        </nav>
      )}
    </div>
  );
}
