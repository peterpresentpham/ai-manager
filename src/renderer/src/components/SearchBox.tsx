import { Search } from 'lucide-react';
import { t } from '../../../shared/i18n';

/** Search field with the number of matching items next to it. */
export function SearchBox({
  query,
  onQuery,
  label,
  found,
  total,
}: {
  query: string;
  onQuery: (query: string) => void;
  label: string;
  found: number;
  total: number;
}) {
  return (
    <div className="flex items-center gap-3 select-none">
      <label className="relative flex-1">
        <Search className="absolute top-2 left-2 size-4 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder={label}
          aria-label={label}
          className="h-8 w-full rounded-md bg-muted pr-2 pl-8 outline-none focus:ring-2 focus:ring-primary"
        />
      </label>
      <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
        {query.trim() ? `${found}/${total}` : total} {t('mục', 'items')}
      </span>
    </div>
  );
}
