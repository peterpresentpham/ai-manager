# Kế hoạch thực hiện AI Manager

Bổ sung cho `README.md`. Tự viết, dùng cá nhân, ưu tiên gọn và an toàn.

## Phạm vi bản đầu

Làm: chọn profile được phép đọc, xem danh sách conversation, xem nội dung, đổi tên, xoá vào Thùng rác,
xem hook / MCP / plugin / permission (chỉ đọc).

Không làm: usage và giới hạn, sửa settings, tự cập nhật, menu bar, đóng gói, AI khác ngoài Claude Code.

## Quy tắc bảo mật (áp dụng cho mọi pha)

1. Chỉ đọc thư mục người dùng đã tự chọn qua hộp thoại. Danh sách ban đầu trống, không quét tìm profile.
2. Mọi thao tác file đi qua một hàm kiểm tra đường dẫn (`realpath`, chặn symlink và `..`).
3. Không đọc `.credentials.json` và `*.key`.
4. Không gọi mạng. CSP chặn kết nối ngoài.
5. `contextIsolation` bật, `nodeIntegration` tắt, `sandbox` bật. Preload chỉ mở các kênh IPC đã khai báo.
6. Renderer chỉ gửi id (profile, dự án, session), không gửi đường dẫn. Main kiểm tra id rồi tự ghép đường dẫn.
7. Xoá chỉ dùng `shell.trashItem()`. Lỗi thì báo lỗi, không chuyển sang xoá hẳn.
8. Ít thư viện: Electron, React, TypeScript, electron-vite, Vitest. Thêm gì phải có lý do.

## Cấu trúc

```
src/
  main/
    security/paths.ts     hàm kiểm tra đường dẫn (nơi duy nhất quyết định được đọc hay không)
    profiles/store.ts     danh sách thư mục được phép
    adapters/claude/      scan.ts, parse.ts, rename.ts, remove.ts, config.ts
    ipc.ts
  preload/index.ts
  renderer/
  shared/types.ts
tests/fixtures/           profile giả, không dùng dữ liệu thật
```

## Các pha

Mỗi pha chạy được và kiểm tra được trước khi sang pha sau.

### Pha 0: Xác nhận định dạng

- Tạo một thư mục config thử, chạy vài conversation ngắn bằng `CLAUDE_CONFIG_DIR=<thư mục thử> claude`.
- Ghi lại: dòng tiêu đề, trường `cwd`, thư mục phụ cạnh file `.jsonl`.
- Đổi tên thử bằng cách thêm dòng vào cuối file.
- **Xong khi:** `claude --resume` hiện tên mới.

### Pha 1: Khung app và lớp bảo mật

- Dựng Electron + React + TS.
- `security/paths.ts`, `profiles/store.ts`, nút "Thêm thư mục", nút gỡ.
- **Xong khi:** test chứng minh đường dẫn ngoài danh sách, `../` và symlink trỏ ra ngoài đều bị từ chối.

### Pha 2: Danh sách conversation (chỉ đọc)

- Gộp mọi profile được phép vào một danh sách, lọc theo profile và dự án.
- Tiêu đề: `custom-title` mới nhất, rồi `agent-name`, rồi `ai-title` (Claude Code tự đặt, đã thấy trên
  dữ liệu thử), rồi câu hỏi đầu tiên.
- Đường dẫn dự án lấy từ `cwd` trong file, vì tên thư mục mã hoá không giải ngược được.
- Đọc từng dòng, không nạp cả file vào bộ nhớ, bỏ qua dòng hỏng hoặc quá lớn. Phải đọc hết file để đếm
  tin nhắn, nên kết quả được cache theo thời gian sửa và dung lượng.
- **Xong khi:** số conversation khớp với số file `.jsonl`, file lớn không làm treo app.

### Pha 3: Xem nội dung

- Đọc theo trang. Hiện tin nhắn dạng chữ thuần, không render HTML từ nội dung.
- Mở ra ở tin mới nhất như khung chat, cuộn lên để tải trang cũ hơn (mỗi trang 100 mục).
- **Xong khi:** mở được conversation lớn nhất.

### Pha 4: Đổi tên và xoá

- Đổi tên: thêm 2 dòng `custom-title` và `agent-name`, không viết lại file.
  (Thay cho cách "ghi tạm rồi đổi tên" ở mục 6 của README.)
- Xoá: hộp xác nhận, đưa file `.jsonl` và thư mục phụ cùng tên vào Thùng rác.
- Hộp xác nhận ghi rõ sẽ xoá gì, giữ gì, khôi phục thế nào; mặc định xoá thêm `file-history/<id>` và
  `session-env/<id>`, bỏ tick để giữ. Xong thì báo kết quả kèm đường dẫn gốc. Không sửa
  `history.jsonl`, `paste-cache` vì dùng chung.
- File vừa được ghi trong vài phút gần đây: cảnh báo conversation có thể đang mở.
- **Xong khi:** khôi phục được từ Thùng rác và `claude --resume` đọc lại bình thường.

### Pha 5: Xem cấu hình (chỉ đọc)

- Hook, permission, plugin từ `settings.json`, `settings.local.json`.
- MCP từ `.claude.json`. Với profile mặc định, file này nằm ở `~/.claude.json`, ngoài thư mục profile,
  nên phải hỏi cho phép riêng.
- Che giá trị trong `env` và `headers` vì có thể chứa token.
- **Xong khi:** danh sách hook khớp với `/hooks`.

### Pha 6: Codex (chỉ xem)

- Đọc `sessions/YYYY/MM/DD/rollout-*.jsonl` (kể cả `.jsonl.zst`), `archived_sessions/`, tên trong `session_index.jsonl`.
  Codex desktop app và Codex CLI dùng chung thư mục `~/.codex`.
- Không đổi tên, không xoá: Codex còn giữ database riêng, sửa file từ ngoài có thể làm lệch.
- Không đọc `auth.json`.
- Cấu hình: Settings, MCP, Plugins lấy từ `config.toml`; Permissions lấy từ `rules/*.rules` và mức tin cậy
  của dự án. Giá trị `env` và header của MCP không gửi lên giao diện. Dùng thư viện `smol-toml`.

### Pha 7: Agents và Skills (chỉ xem, Claude Code)

- Đọc `agents/*.md`, `skills/*/SKILL.md`, skill đồng bộ từ claude.ai và của plugin đã cài (không đọc
  danh mục marketplace).
- Link trỏ ra ngoài thư mục đã cho phép chỉ hiện tên; đọc nội dung sau khi người dùng xác nhận đúng
  những file đó.

### Pha 8: Cảnh báo sắp bị xoá

- Hạn = lần ghi cuối + `cleanupPeriodDays` trong `settings.json` (mặc định 30). File hỏng hoặc giá trị
  lạ thì không cảnh báo.
- Báo khi còn từ 3 ngày trở xuống, kèm nút lọc riêng các conversation đó.

### Pha 9: Chọn nhiều conversation

- Nút "Chọn nhiều", hoặc giữ ⌘ / ⇧ khi bấm. Thao tác chỉ áp dụng cho mục đang nhìn thấy theo bộ lọc.
- Khi đang xem một conversation: nút copy toàn bộ (Markdown) và nút xuất file. Bản copy và file xuất giữ
  nguyên văn, chỉ màn hình mới cắt bớt tin nhắn quá dài.
- Xoá (hỏi một lần), xuất Markdown vào thư mục người dùng chọn (không ghi đè), gia hạn (đặt lại giờ
  sửa file, không đổi nội dung). Codex chỉ xuất.

### Pha 10: Đóng gói `.dmg`

- `pnpm dist` dùng `electron-builder`, ký ad-hoc, không lấy chứng chỉ trong keychain, không đăng lên đâu.
- Không tự cập nhật: build lại rồi kéo đè vào Applications.

### Để sau

- **Tự tìm tài khoản** (đã bàn, chưa làm): nút "Thêm tài khoản" liệt kê các thư mục `.claude*`, `.codex` ngay
  trong home để người dùng tick chọn. Chỉ tìm khi bấm nút, chỉ xem tên thư mục, không mở file bên trong,
  chỉ cấp quyền cho mục được chọn. Cần sửa quy tắc bảo mật số 1 khi làm.
- Import file export của ChatGPT bản web.
- Tìm kiếm nội dung.

## Code tham khảo (`references/`)

Đọc để học cách làm, viết lại theo cấu trúc của mình.

| Việc                                    | File                                                                  |
| --------------------------------------- | --------------------------------------------------------------------- |
| Đọc `.jsonl` theo từng dòng, file lớn   | `claudock/src/main/transcripts/parse.ts`                              |
| Lấy tiêu đề, `cwd`; xoá kèm thư mục phụ | `claudock/src/main/domains/projects.ts`                               |
| Nhiều profile                           | `claudock/src/main/domains/profiles.ts`                               |
| Preload hẹp, CSP                        | `claudock/src/preload/index.ts`, `claudock/src/main/index.ts`         |
| Đổi tên bằng cách thêm dòng             | `claude-history-gui/crates/core/src/history/rename.rs`                |
| Kiểm tra đường dẫn khi xoá              | `claude-code-history-viewer/src-tauri/src/commands/session/delete.rs` |
| Định dạng Codex (để sau)                | `cc-switch/src-tauri/src/session_manager/providers/codex.rs`          |
