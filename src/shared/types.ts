/** Một thư mục config mà người dùng đã cho phép app đọc. */
export type TProfile = {
  id: string;
  name: string;
  dir: string;
  /** Công cụ tạo ra thư mục này. Codex hiện chỉ xem được. */
  kind: 'claude' | 'codex';
};

export type TConversation = {
  id: string;
  profileId: string;
  /** Tên thư mục trong `projects/`. */
  projectId: string;
  /** Đường dẫn dự án thật. */
  project: string;
  title: string;
  messages: number;
  bytes: number;
  updatedAt: number;
};

export type TMessage = {
  role: 'user' | 'assistant' | 'tool';
  /** Nội dung chữ, hoặc tên tool khi `role` là `tool`. */
  text: string;
};

export type TMessagePage = {
  messages: TMessage[];
  /** Vị trí để tải trang tiếp, `null` nếu đã hết. */
  nextOffset: number | null;
};

/** Giá trị một mục trong file settings, đã che bí mật. Mảng `{ name, value }` là một object lồng bên trong. */
export type TSettingValue =
  string | number | boolean | string[] | { name: string; value: string }[];

export type TConfig = {
  /** Toàn bộ nội dung từng file settings dạng JSON, đã che bí mật. */
  settingsFiles: { file: string; json: string }[];
  /** Các mục trong file settings, trừ hook, plugin và rule permission vì đã có danh sách riêng. */
  settings: { file: string; key: string; value: TSettingValue }[];
  hooks: { file: string; event: string; matcher: string; command: string }[];
  permissions: { file: string; kind: 'allow' | 'ask' | 'deny'; rule: string }[];
  plugins: { file: string; name: string; enabled: boolean }[];
  mcp: { scope: string; name: string; target: string; secretKeys: string[] }[];
  problems: string[];
  /** Profile mặc định để MCP ở `~/.claude.json`, ngoài thư mục profile, và chưa được cho phép đọc. */
  needsHomeState: boolean;
};

/** Những gì giao diện được gọi. Giao diện chỉ gửi id, không gửi đường dẫn. */
export type TApi = {
  listProfiles(): Promise<TProfile[]>;
  /** Mở hộp thoại chọn thư mục. Trả về danh sách mới. */
  addProfile(): Promise<TProfile[]>;
  removeProfile(id: string): Promise<TProfile[]>;
  listConversations(): Promise<TConversation[]>;
  readConfig(profileId: string): Promise<TConfig>;
  /** Hỏi người dùng có cho đọc `~/.claude.json` không. */
  allowHomeState(): Promise<void>;
  readMessages(
    profileId: string,
    projectId: string,
    conversationId: string,
    offset: number
  ): Promise<TMessagePage>;
  renameConversation(
    profileId: string,
    projectId: string,
    conversationId: string,
    title: string
  ): Promise<void>;
  /** Hỏi xác nhận rồi đưa vào Thùng rác. Trả về `false` nếu người dùng huỷ. */
  deleteConversation(
    profileId: string,
    projectId: string,
    conversationId: string,
    title: string
  ): Promise<boolean>;
};
