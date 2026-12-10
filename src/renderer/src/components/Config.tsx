import { RotateCw } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { TConfig, TProfile } from '../../../shared/types';
import { Settings } from './Settings';
import { SECTIONS, type TSection } from './Sidebar';
import { Button } from './ui/button';

const KIND = {
  allow: 'bg-green-500/15 text-green-700 dark:text-green-400',
  ask: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
  deny: 'bg-red-500/15 text-red-700 dark:text-red-400',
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

function cards(section: Exclude<TSection, 'conversations' | 'settings'>, config: TConfig) {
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
              {p.enabled ? 'Bật' : 'Tắt'}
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
          badge={<Badge className={KIND[p.kind]}>{p.kind}</Badge>}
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
}: {
  section: Exclude<TSection, 'conversations'>;
  profile: TProfile;
  /** null khi đang đọc. */
  config: TConfig | null;
  error: string;
  onReload: () => void;
  onAllowHomeState: () => void;
}) {
  // nhớ kiểu hiển thị khi chuyển qua lại giữa các mục
  const [mode, setMode] = useState('visual');
  const list = !config
    ? []
    : section !== 'settings'
      ? cards(section, config)
      : config.settingsFiles.length
        ? [
            <Settings
              key="settings"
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
          <span className="text-muted-foreground"> của {profile.name}</span>
        </h1>
        <Button variant="ghost" size="icon" title="Tải lại" aria-label="Tải lại" onClick={onReload}>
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
            !error && <p className="text-center text-muted-foreground">Đang đọc…</p>
          ) : section === 'mcp' && config.needsHomeState ? (
            <div className="rounded-lg border p-4 text-center">
              <p className="mb-3 text-muted-foreground">
                Tài khoản này lưu MCP ở ~/.claude.json, nằm ngoài thư mục đã cho phép.
              </p>
              <Button onClick={onAllowHomeState}>Cho phép đọc</Button>
            </div>
          ) : list.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Không có.</p>
          ) : (
            list
          )}
          <p className="pt-4 text-xs text-muted-foreground">
            Chỉ xem, không sửa file. Chỉ đọc cấu hình cấp user. Cấu hình riêng của từng dự án và
            hook do plugin thêm vào không hiện ở đây.
          </p>
        </div>
      </div>
    </div>
  );
}
