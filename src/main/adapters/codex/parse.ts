import type { TMessage } from '../../../shared/types';

const MAX_TEXT = 20_000;
const MAX_TITLE = 160;

const cut = (text: string) =>
  text.length > MAX_TEXT ? `${text.slice(0, MAX_TEXT)}\n… (đã cắt bớt)` : text;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseRecord(line: string): any {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

/** Chữ người dùng thật sự gõ, bỏ phần Codex tự chèn vào. */
function userText(text: string): string {
  const start = text.trimStart();
  if (start.startsWith('<') || start.startsWith('# AGENTS.md instructions')) return '';
  // khi gửi kèm file hoặc ngữ cảnh IDE, câu hỏi nằm sau tiêu đề này
  const request = /^#+ My request for Codex:[ \t]*$/im.exec(text);
  return (request ? text.slice(request.index + request[0].length) : text).trim();
}

/** Các mục hiển thị của một dòng trong file rollout. */
export function messagesOf(line: string): TMessage[] {
  const record = parseRecord(line);
  if (record?.type !== 'response_item') return [];
  const item = record.payload;
  if (item?.type === 'function_call' || item?.type === 'custom_tool_call') {
    return typeof item.name === 'string' ? [{ role: 'tool', text: item.name }] : [];
  }
  if (item?.type === 'local_shell_call') return [{ role: 'tool', text: 'shell' }];
  if (item?.type === 'web_search_call') return [{ role: 'tool', text: 'web_search' }];
  const role = item?.role;
  if (
    item?.type !== 'message' ||
    (role !== 'user' && role !== 'assistant') ||
    !Array.isArray(item.content)
  )
    return [];

  const texts = item.content
    .map((block: { text?: unknown }) => (typeof block?.text === 'string' ? block.text : ''))
    .map((text: string) => (role === 'user' ? userText(text) : text))
    .filter((text: string) => text.trim());
  return texts.length ? [{ role, text: cut(texts.join('\n\n')) }] : [];
}

export type TSummary = {
  threadId: string;
  cwd: string;
  firstPrompt: string;
  messages: number;
  /** Phiên của agent phụ do Codex tự tạo, không hiện trong danh sách. */
  subagent: boolean;
};

export async function summarize(lines: AsyncIterable<string>): Promise<TSummary> {
  const summary: TSummary = {
    threadId: '',
    cwd: '',
    firstPrompt: '',
    messages: 0,
    subagent: false,
  };
  for await (const line of lines) {
    if (!summary.threadId) {
      const record = parseRecord(line);
      if (record?.type === 'session_meta') {
        const meta = record.payload ?? {};
        summary.threadId = typeof meta.id === 'string' ? meta.id : '';
        summary.cwd = typeof meta.cwd === 'string' ? meta.cwd : '';
        summary.subagent =
          typeof meta.source === 'object' && meta.source !== null && 'subagent' in meta.source;
        if (summary.subagent) return summary;
        continue;
      }
    }
    for (const message of messagesOf(line)) {
      if (message.role === 'tool') continue;
      summary.messages++;
      if (message.role === 'user' && !summary.firstPrompt) {
        summary.firstPrompt = message.text.replace(/\s+/g, ' ').slice(0, MAX_TITLE);
      }
    }
  }
  return summary;
}
