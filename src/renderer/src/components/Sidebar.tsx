import { t } from '../../../shared/i18n';
import {
  Bot,
  Check,
  ChevronsUpDown,
  FolderPlus,
  MessageSquare,
  Plug,
  Puzzle,
  Settings as Gear,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Webhook,
  X,
  type LucideIcon,
} from 'lucide-react';
import { DropdownMenu } from 'radix-ui';
import type { TProfile } from '../../../shared/types';
import { cn, menuItem } from '../lib/utils';

export const SECTIONS = {
  conversations: { label: 'Conversations', icon: MessageSquare },
  settings: { label: 'Settings', icon: SlidersHorizontal },
  agents: { label: 'Agents', icon: Bot },
  skills: { label: 'Skills', icon: Sparkles },
  hooks: { label: 'Hooks', icon: Webhook },
  mcp: { label: 'MCP', icon: Plug },
  plugins: { label: 'Plugins', icon: Puzzle },
  permissions: { label: 'Permissions', icon: ShieldCheck },
} satisfies Record<string, { label: string; icon: LucideIcon }>;

export type TSection = keyof typeof SECTIONS;

/** A section of the selected account, or `app` for the settings of this app. */
export type TPage = TSection | 'app';

const KINDS = { claude: 'Claude Code', codex: 'Codex' };

/** Sections each tool has. */
export const SECTIONS_OF: Record<TProfile['kind'], TSection[]> = {
  claude: Object.keys(SECTIONS) as TSection[],
  codex: ['conversations', 'settings', 'mcp', 'plugins', 'permissions'],
};

export function Sidebar({
  profiles,
  profile,
  section,
  counts,
  onProfile,
  onSection,
  onAdd,
  onRemove,
}: {
  profiles: TProfile[];
  profile: TProfile;
  section: TPage;
  /** A missing count means that section has not finished loading. */
  counts: Partial<Record<TSection, number>>;
  onProfile: (id: string) => void;
  onSection: (section: TPage) => void;
  onAdd: () => void;
  onRemove: (profile: TProfile) => void;
}) {
  return (
    <aside className="flex min-h-0 flex-col border-r bg-sidebar">
      {/* leave room for the macOS close and minimize buttons */}
      <div className="drag h-12 shrink-0" />

      <div className="px-2">
        <DropdownMenu.Root modal={false}>
          <DropdownMenu.Trigger
            title={profile.dir}
            className="flex w-full items-center gap-2 rounded-lg border bg-background px-2.5 py-2 text-left shadow-sm outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[11px] text-muted-foreground">
                {t('Tài khoản', 'Account:')} {KINDS[profile.kind]}
              </span>
              <span className="block truncate font-semibold">{profile.name}</span>
            </span>
            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="start"
              sideOffset={4}
              className="w-72 rounded-lg border bg-background p-1 shadow-lg"
            >
              <DropdownMenu.RadioGroup value={profile.id} onValueChange={onProfile}>
                {profiles.map((p) => (
                  <DropdownMenu.RadioItem key={p.id} value={p.id} className={menuItem}>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {KINDS[p.kind]} · {p.dir}
                      </span>
                    </span>
                    <DropdownMenu.ItemIndicator>
                      <Check className="size-4" />
                    </DropdownMenu.ItemIndicator>
                  </DropdownMenu.RadioItem>
                ))}
              </DropdownMenu.RadioGroup>
              <DropdownMenu.Separator className="my-1 border-t" />
              <DropdownMenu.Item className={menuItem} onSelect={onAdd}>
                <FolderPlus /> {t('Thêm thư mục…', 'Add folder…')}
              </DropdownMenu.Item>
              <DropdownMenu.Item
                className={cn(menuItem, 'text-destructive')}
                onSelect={() => onRemove(profile)}
              >
                <X /> {t('Gỡ quyền đọc', 'Remove access to')} “{profile.name}”…
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </div>

      <nav className="mt-3 min-h-0 flex-1 space-y-0.5 overflow-y-auto px-2 pb-2">
        {SECTIONS_OF[profile.kind].map((key) => {
          const { label, icon: Icon } = SECTIONS[key];
          const active = key === section;
          return (
            <button
              key={key}
              type="button"
              aria-current={active || undefined}
              onClick={() => onSection(key)}
              className={cn(
                'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left',
                active ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
              )}
            >
              <Icon className="size-4 shrink-0" />
              <span className="flex-1 truncate">{label}</span>
              <span className="text-xs tabular-nums opacity-60">{counts[key]}</span>
            </button>
          );
        })}
      </nav>

      <div className="shrink-0 p-2">
        <button
          type="button"
          aria-current={section === 'app' || undefined}
          onClick={() => onSection('app')}
          className={cn(
            'flex h-8 w-full items-center gap-2 rounded-md px-2 text-left',
            section === 'app' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
          )}
        >
          <Gear className="size-4 shrink-0" />
          <span className="flex-1 truncate">{t('Cài đặt app', 'App settings')}</span>
        </button>
      </div>
    </aside>
  );
}
