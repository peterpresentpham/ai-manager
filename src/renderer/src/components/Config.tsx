import { t } from '../../../shared/i18n';
import { RotateCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { TConfig, TProfile } from '../../../shared/types';
import { searchConfig } from '../lib/search';
import { useStoredState } from '../lib/useStoredState';
import { Extensions } from './Extensions';
import { SearchBox } from './SearchBox';
import { Settings } from './Settings';
import { SECTIONS, type TSection } from './Sidebar';
import { Button } from './ui/button';

const KIND = {
  allow: 'bg-green-500/15 text-green-700 dark:text-green-400',
  ask: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  deny: 'bg-red-500/15 text-red-700 dark:text-red-400',
  trusted: 'bg-green-500/15 text-green-700 dark:text-green-400',
  untrusted: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
};

const KIND_LABEL = {
  allow: 'allow',
  ask: 'ask',
  deny: 'deny',
  trusted: t('dự án tin cậy', 'trusted project'),
  untrusted: t('dự án không tin cậy', 'untrusted project'),
};

const FOOTER = {
  claude: t(
    'Chỉ đọc cấu hình cấp user. Cấu hình riêng của từng dự án và hook do plugin thêm vào không hiện ở đây.',
    'Only user-level config is read. Per-project config and hooks added by plugins are not shown.'
  ),
  codex: t(
    'Chỉ đọc config.toml và thư mục rules. Cấu hình riêng nằm trong từng dự án không hiện ở đây.',
    'Only config.toml and the rules folder are read. Config inside individual projects is not shown.'
  ),
};

const Badge = ({
  children,
  className = 'bg-muted text-muted-foreground',
}: {
  children: ReactNode;
  className?: string;
}) => (
  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[11px] font-medium ${className}`}>
    {children}
  </span>
);

function Card({
  title,
  badge,
  note,
  code,
}: {
  title: string;
  badge?: ReactNode;
  note: string;
  code?: string;
}) {
  return (
    <div className="rounded-lg border p-3">
      <div className="flex items-center gap-2">
        {badge}
        <span className="min-w-0 flex-1 font-medium break-words">{title}</span>
        <span className="shrink-0 text-xs text-muted-foreground">{note}</span>
      </div>
      {code && (
        <pre className="mt-2 rounded-md bg-muted px-2.5 py-2 font-mono text-xs break-all whitespace-pre-wrap">
          {code}
        </pre>
      )}
    </div>
  );
}

type TCardSection = Exclude<TSection, 'conversations' | 'settings' | 'agents' | 'skills'>;

const SEARCH_LABEL: Record<TCardSection, string> = {
  hooks: t('Tìm theo sự kiện, lệnh', 'Search event, command'),
  mcp: t('Tìm theo tên, lệnh, URL', 'Search name, command, URL'),
  plugins: t('Tìm theo tên plugin', 'Search plugin name'),
  permissions: t('Tìm theo quy tắc, allow/ask/deny', 'Search rule, allow/ask/deny'),
};

/** One section shown as cards, with a search field above them. */
function CardList({ section, config }: { section: TCardSection; config: TConfig }) {
  const [query, setQuery] = useState('');
  const filtered = searchConfig(config, query);
  const found = filtered[section];
  return (
    <div className="space-y-2">
      <SearchBox
        query={query}
        onQuery={setQuery}
        label={SEARCH_LABEL[section]}
        found={found.length}
        total={config[section].length}
      />
      {found.length === 0 && (
        <p className="py-8 text-center text-muted-foreground">
          {t('Không tìm thấy.', 'No matches.')}
        </p>
      )}
      {cards(section, filtered)}
    </div>
  );
}

function cards(section: TCardSection, config: TConfig) {
  switch (section) {
    case 'hooks':
      return config.hooks.map((h, i) => (
        <Card
          key={i}
          title={h.event}
          badge={h.matcher && <Badge>{h.matcher}</Badge>}
          note={h.file}
          code={h.command}
        />
      ));
    case 'mcp':
      return config.mcp.map((s, i) => (
        <Card
          key={i}
          title={s.name}
          note={s.scope}
          code={[s.target, ...s.secretKeys.map((k) => `${k}=••••`)].join('\n')}
        />
      ));
    case 'plugins':
      return config.plugins.map((p, i) => (
        <Card
          key={i}
          title={p.name}
          badge={
            <Badge className={p.enabled ? KIND.allow : undefined}>
              {p.enabled ? t('Bật', 'On') : t('Tắt', 'Off')}
            </Badge>
          }
          note={p.file}
        />
      ));
    case 'permissions':
      return config.permissions.map((p, i) => (
        <Card
          key={i}
          title={p.rule}
          badge={<Badge className={KIND[p.kind]}>{KIND_LABEL[p.kind]}</Badge>}
          note={p.file}
        />
      ));
  }
}

export function Config({
  section,
  profile,
  config,
  error,
  onReload,
  onAllowHomeState,
  onAllowLinks,
}: {
  section: Exclude<TSection, 'conversations'>;
  profile: TProfile;
  /** null while loading. */
  config: TConfig | null;
  error: string;
  onReload: () => void;
  onAllowHomeState: () => void;
  onAllowLinks: () => void;
}) {
  // remember the view mode across sections and restarts
  const [mode, setMode] = useStoredState<string>('settingsView', 'visual');
  const list = !config
    ? []
    : section === 'agents' || section === 'skills'
      ? config[section].length
        ? [
            <Extensions
              // search and page start over for another account or section
              key={`${profile.id}-${section}`}
              items={config[section]}
              onAllow={onAllowLinks}
            />,
          ]
        : []
      : section !== 'settings'
        ? config[section].length
          ? [<CardList key={`${profile.id}-${section}`} section={section} config={config} />]
          : []
        : config.settingsFiles.length
          ? [
              <Settings
                key={`${profile.id}-settings`}
                settings={config.settings}
                files={config.settingsFiles}
                mode={mode}
                onMode={setMode}
              />,
            ]
          : [];

  return (
    <div className="flex min-h-0 min-w-0 flex-col">
      <header className="drag flex h-12 shrink-0 items-center gap-2 border-b px-4">
        <h1 className="min-w-0 flex-1 truncate">
          <span className="font-semibold">{SECTIONS[section].label}</span>
          <span className="text-muted-foreground">
            {' '}
            {t('của', 'of')} {profile.name}
          </span>
        </h1>
        <Button
          variant="ghost"
          size="icon"
          title={t('Tải lại', 'Reload')}
          aria-label={t('Tải lại', 'Reload')}
          onClick={onReload}
        >
          <RotateCw className="size-4" />
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto select-text">
        <div className="mx-auto max-w-3xl space-y-2 p-5">
          {error && <p className="text-destructive">{error}</p>}
          {config?.problems.map((p) => (
            <p key={p} className="text-destructive">
              {p}
            </p>
          ))}
          {!config ? (
            !error && (
              <p className="text-center text-muted-foreground">{t('Đang đọc…', 'Loading…')}</p>
            )
          ) : section === 'mcp' && config.needsHomeState ? (
            <div className="rounded-lg border p-4 text-center">
              <p className="mb-3 text-muted-foreground">
                {t(
                  'Tài khoản này lưu MCP ở ~/.claude.json, nằm ngoài thư mục đã cho phép.',
                  'This account keeps MCP in ~/.claude.json, outside the allowed folder.'
                )}
              </p>
              <Button onClick={onAllowHomeState}>{t('Cho phép đọc', 'Allow reading')}</Button>
            </div>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">{t('Không có.', 'None.')}</p>
          ) : (
            list
          )}
          <p className="pt-4 text-xs text-muted-foreground">
            {t('Chỉ xem, không sửa file.', 'Read-only, no files are changed.')}{' '}
            {FOOTER[profile.kind]}
          </p>
        </div>
      </div>
    </div>
  );
}
