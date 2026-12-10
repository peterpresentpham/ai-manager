import { Tabs } from 'radix-ui';
import type { TConfig, TSettingValue } from '../../../shared/types';

/** Tên dễ hiểu và giải thích của các mục hay gặp. Mục không có ở đây hiện đúng tên gốc. */
const KNOWN: Record<string, [label: string, help: string]> = {
  model: ['Model', 'Model mặc định khi mở Claude Code.'],
  effortLevel: ['Mức suy nghĩ', 'Model bỏ ra bao nhiêu công sức cho mỗi câu trả lời.'],
  alwaysThinkingEnabled: ['Luôn bật suy nghĩ', 'Bật chế độ suy nghĩ cho mọi phiên.'],
  theme: ['Giao diện', 'Bảng màu trong terminal.'],
  language: ['Ngôn ngữ', 'Ngôn ngữ Claude dùng để trả lời.'],
  outputStyle: ['Kiểu trả lời', 'Cách Claude trình bày câu trả lời.'],
  env: ['Biến môi trường', 'Được đặt cho mỗi phiên Claude Code.'],
  statusLine: ['Dòng trạng thái', 'Lệnh tạo dòng thông tin ở cuối màn hình.'],
  includeCoAuthoredBy: ['Ghi Claude là đồng tác giả', 'Thêm dòng Co-Authored-By vào commit.'],
  attribution: ['Dòng ghi công', 'Nội dung thêm vào commit và pull request.'],
  cleanupPeriodDays: ['Số ngày giữ conversation', 'Conversation cũ hơn sẽ bị Claude Code tự xoá.'],
  apiKeyHelper: ['Lệnh lấy API key', 'Lệnh Claude Code chạy để lấy khoá truy cập.'],
  autoUpdatesChannel: ['Kênh cập nhật', 'Nhận bản mới sớm hay bản ổn định.'],
  disableAllHooks: ['Tắt mọi hook', 'Khi bật, không hook nào được chạy.'],
  enableAllProjectMcpServers: [
    'Tự bật MCP của dự án',
    'Chấp nhận mọi MCP server khai báo trong dự án mà không hỏi.',
  ],
  extraKnownMarketplaces: ['Kho plugin thêm', 'Các nguồn plugin ngoài kho mặc định.'],
  'permissions.defaultMode': ['Chế độ quyền mặc định', 'Claude có hỏi trước khi làm hay không.'],
  'permissions.additionalDirectories': [
    'Thư mục được truy cập thêm',
    'Thư mục ngoài dự án mà Claude được dùng.',
  ],
};

const mono = 'font-mono text-xs break-all whitespace-pre-wrap';

function Value({ value }: { value: TSettingValue }) {
  if (typeof value === 'boolean') {
    return (
      <span
        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${value ? 'bg-green-500/15 text-green-700 dark:text-green-400' : 'bg-muted text-muted-foreground'}`}
      >
        {value ? 'Bật' : 'Tắt'}
      </span>
    );
  }
  if (typeof value !== 'object')
    return <span className={`rounded-md bg-muted px-2 py-1 ${mono}`}>{value}</span>;
  if (value.length === 0) return <span className="text-muted-foreground">Trống</span>;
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

function Visual({ settings }: { settings: TConfig['settings'] }) {
  if (settings.length === 0)
    return <p className="py-8 text-center text-muted-foreground">Không có mục nào.</p>;
  return [...new Set(settings.map((s) => s.file))].map((file) => (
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
        aria-label="Kiểu hiển thị"
        className="mb-4 inline-flex gap-1 rounded-lg bg-muted p-1 select-none"
      >
        <Tabs.Trigger value="visual" className={tab}>
          Trực quan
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
