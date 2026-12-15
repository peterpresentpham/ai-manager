import { t } from '../../../shared/i18n';
import { Tabs } from 'radix-ui';
import { useState } from 'react';
import type { TConfig, TSettingValue } from '../../../shared/types';
import { matches, valueTexts } from '../lib/search';
import { SearchBox } from './SearchBox';

/** Friendly names and explanations of common settings. Others are shown by their raw key. */
const KNOWN: Record<string, [label: string, help: string]> = {
  model: ['Model', t('Model mặc định cho phiên mới.', 'Default model for new sessions.')],
  model_reasoning_effort: [
    t('Mức suy nghĩ', 'Reasoning effort'),
    t(
      'Model bỏ ra bao nhiêu công sức cho mỗi câu trả lời.',
      'How much effort the model puts into each answer.'
    ),
  ],
  model_provider: [
    t('Nhà cung cấp model', 'Model provider'),
    t('Dịch vụ Codex gọi tới.', 'The service Codex calls.'),
  ],
  approval_policy: [
    t('Khi nào hỏi trước', 'Approval policy'),
    t('Codex có hỏi trước khi chạy lệnh hay không.', 'Whether Codex asks before running commands.'),
  ],
  sandbox_mode: [
    'Sandbox',
    t('Lệnh Codex chạy được đụng tới những gì.', 'What commands run by Codex can touch.'),
  ],
  notify: [
    t('Lệnh thông báo', 'Notify command'),
    t('Lệnh Codex chạy để báo cho bạn.', 'Command Codex runs to notify you.'),
  ],
  desktop: [
    t('App desktop', 'Desktop app'),
    t('Tuỳ chọn của Codex desktop app.', 'Options of the Codex desktop app.'),
  ],
  marketplaces: [
    t('Kho plugin', 'Plugin marketplaces'),
    t('Các nguồn plugin.', 'Sources of plugins.'),
  ],
  effortLevel: [
    t('Mức suy nghĩ', 'Effort level'),
    t(
      'Model bỏ ra bao nhiêu công sức cho mỗi câu trả lời.',
      'How much effort the model puts into each answer.'
    ),
  ],
  alwaysThinkingEnabled: [
    t('Luôn bật suy nghĩ', 'Always think'),
    t('Bật chế độ suy nghĩ cho mọi phiên.', 'Turn on thinking for every session.'),
  ],
  theme: [t('Giao diện', 'Theme'), t('Bảng màu trong terminal.', 'Color scheme in the terminal.')],
  language: [
    t('Ngôn ngữ', 'Language'),
    t('Ngôn ngữ Claude dùng để trả lời.', 'Language Claude replies in.'),
  ],
  outputStyle: [
    t('Kiểu trả lời', 'Output style'),
    t('Cách Claude trình bày câu trả lời.', 'How Claude formats its answers.'),
  ],
  env: [
    t('Biến môi trường', 'Environment variables'),
    t('Được đặt cho mỗi phiên Claude Code.', 'Set for every Claude Code session.'),
  ],
  statusLine: [
    t('Dòng trạng thái', 'Status line'),
    t(
      'Lệnh tạo dòng thông tin ở cuối màn hình.',
      'Command that builds the info line at the bottom.'
    ),
  ],
  includeCoAuthoredBy: [
    t('Ghi Claude là đồng tác giả', 'Credit Claude as co-author'),
    t('Thêm dòng Co-Authored-By vào commit.', 'Adds a Co-Authored-By line to commits.'),
  ],
  attribution: [
    t('Dòng ghi công', 'Attribution'),
    t('Nội dung thêm vào commit và pull request.', 'Text added to commits and pull requests.'),
  ],
  cleanupPeriodDays: [
    t('Số ngày giữ conversation', 'Days to keep conversations'),
    t(
      'Conversation cũ hơn sẽ bị Claude Code tự xoá.',
      'Claude Code deletes conversations older than this.'
    ),
  ],
  apiKeyHelper: [
    t('Lệnh lấy API key', 'API key helper'),
    t(
      'Lệnh Claude Code chạy để lấy khoá truy cập.',
      'Command Claude Code runs to get an access key.'
    ),
  ],
  autoUpdatesChannel: [
    t('Kênh cập nhật', 'Update channel'),
    t('Nhận bản mới sớm hay bản ổn định.', 'Get new releases early or stable ones.'),
  ],
  disableAllHooks: [
    t('Tắt mọi hook', 'Disable all hooks'),
    t('Khi bật, không hook nào được chạy.', 'When on, no hook runs.'),
  ],
  enableAllProjectMcpServers: [
    t('Tự bật MCP của dự án', 'Auto-enable project MCP'),
    t(
      'Chấp nhận mọi MCP server khai báo trong dự án mà không hỏi.',
      'Accepts every MCP server declared in a project without asking.'
    ),
  ],
  extraKnownMarketplaces: [
    t('Kho plugin thêm', 'Extra plugin marketplaces'),
    t('Các nguồn plugin ngoài kho mặc định.', 'Plugin sources besides the default one.'),
  ],
  'permissions.defaultMode': [
    t('Chế độ quyền mặc định', 'Default permission mode'),
    t('Claude có hỏi trước khi làm hay không.', 'Whether Claude asks before acting.'),
  ],
  'permissions.additionalDirectories': [
    t('Thư mục được truy cập thêm', 'Additional directories'),
    t(
      'Thư mục ngoài dự án mà Claude được dùng.',
      'Folders outside the project that Claude may use.'
    ),
  ],
};

const mono = 'font-mono text-xs break-all whitespace-pre-wrap';

function Value({ value }: { value: TSettingValue }) {
  if (typeof value === 'boolean') {
    return (
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${value ? 'bg-green-500/15 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground'}`}
      >
        {value ? t('Bật', 'On') : t('Tắt', 'Off')}
      </span>
    );
  }
  if (typeof value !== 'object')
    return <span className={`rounded-md bg-muted px-2 py-1 ${mono}`}>{value}</span>;
  if (value.length === 0)
    return <span className="text-muted-foreground">{t('Trống', 'Empty')}</span>;
  return (
    <dl className="w-full divide-y rounded-md bg-muted px-2.5">
      {value.map((item, i) =>
        typeof item === 'string' ? (
          <dd key={i} className={`py-1.5 ${mono}`}>
            {item}
          </dd>
        ) : (
          <div
            key={item.name}
            className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-1.5"
          >
            <dt className={`text-muted-foreground ${mono}`}>{item.name}</dt>
            <dd className={mono}>{item.value}</dd>
          </div>
        )
      )}
    </dl>
  );
}

function Visual({ settings: all }: { settings: TConfig['settings'] }) {
  const [query, setQuery] = useState('');
  if (all.length === 0)
    return (
      <p className="py-8 text-center text-muted-foreground">
        {t('Không có mục nào.', 'Nothing here.')}
      </p>
    );
  const settings = all.filter(({ key, value }) =>
    matches(query, key, ...(KNOWN[key] ?? []), ...valueTexts(value))
  );
  const sections = [...new Set(settings.map((s) => s.file))].map((file) => (
    <section key={file} className="pb-3">
      <h2 className="mb-1.5 text-xs font-semibold text-muted-foreground">{file}</h2>
      <div className="divide-y rounded-lg border">
        {settings
          .filter((s) => s.file === file)
          .map(({ key, value }) => {
            const [label, help] = KNOWN[key] ?? [key, ''];
            return (
              <div
                key={key}
                className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 p-3"
              >
                <div className="min-w-0">
                  <div className="font-medium">{label}</div>
                  {help && <div className="text-xs text-muted-foreground">{help}</div>}
                  {label !== key && (
                    <div className="font-mono text-[11px] text-muted-foreground">{key}</div>
                  )}
                </div>
                <Value value={value} />
              </div>
            );
          })}
      </div>
    </section>
  ));
  return (
    <div className="space-y-3">
      <SearchBox
        query={query}
        onQuery={setQuery}
        label={t('Tìm theo tên mục, giá trị', 'Search setting, value')}
        found={settings.length}
        total={all.length}
      />
      {settings.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {t('Không tìm thấy.', 'No matches.')}
        </p>
      ) : (
        <div>{sections}</div>
      )}
    </div>
  );
}

const tab =
  'rounded-md px-3 py-1 font-medium text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm';

export function Settings({
  settings,
  files,
  mode,
  onMode,
}: {
  settings: TConfig['settings'];
  files: TConfig['settingsFiles'];
  mode: string;
  onMode: (mode: string) => void;
}) {
  return (
    <Tabs.Root value={mode} onValueChange={onMode}>
      <Tabs.List
        aria-label={t('Kiểu hiển thị', 'View')}
        className="mb-4 inline-flex gap-1 rounded-lg bg-muted p-1 select-none"
      >
        <Tabs.Trigger value="visual" className={tab}>
          {t('Trực quan', 'Visual')}
        </Tabs.Trigger>
        <Tabs.Trigger value="json" className={tab}>
          JSON
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="visual" className="outline-none">
        <Visual settings={settings} />
      </Tabs.Content>
      <Tabs.Content value="json" className="space-y-4 outline-none">
        {files.map(({ file, json }) => (
          <section key={file}>
            <h2 className="mb-1.5 text-xs font-semibold text-muted-foreground">{file}</h2>
            <pre className={`rounded-lg border bg-muted p-3 ${mono}`}>{json}</pre>
          </section>
        ))}
      </Tabs.Content>
    </Tabs.Root>
  );
}
