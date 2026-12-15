import { t } from '../../../shared/i18n';
import type { TMessage } from '../../../shared/types';

const MAX_TEXT = 20_000;
const MAX_TITLE = 160;

const cut = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}\n… ${t('(đã cắt bớt)', '(truncated)')}` : text;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function parseRecord(line: string): any {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

/** Text the user actually typed, without what Codex injects. */
function userText(text: string): string {
  const start = text.trimStart();
  if (start.startsWith('<') || start.startsWith('# AGENTS.md instructions')) return '';
  // when files or IDE context are attached, the question follows this heading
  const request = /^#+ My request for Codex:[ \t]*$/im.exec(text);
  return (request ? text.slice(request.index + request[0].length) : text).trim();
}

/** Items of one line of a rollout file. Texts longer than `max` are shortened. */
export function messagesOf(line: string, max = MAX_TEXT): TMessage[] {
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
  return texts.length ? [{ role, text: cut(texts.join('\n\n'), max) }] : [];
}

export type TSummary = {
  threadId: string;
  cwd: string;
  firstPrompt: string;
  /** When the session started, `null` if unknown. */
  createdAt: number | null;
  /** A subagent session created by Codex itself, hidden from the list. */
  subagent: boolean;
};

/** Reads only up to the first prompt: session names are in `session_index.jsonl`. */
export async function summarize(lines: AsyncIterable<string>): Promise<TSummary> {
  const summary: TSummary = {
    threadId: '',
    cwd: '',
    firstPrompt: '',
    createdAt: null,
    subagent: false,
  };
  for await (const line of lines) {
    if (!summary.threadId) {
      const record = parseRecord(line);
      if (record?.type === 'session_meta') {
        const meta = record.payload ?? {};
        summary.threadId = typeof meta.id === 'string' ? meta.id : '';
        summary.cwd = typeof meta.cwd === 'string' ? meta.cwd : '';
        summary.createdAt = Date.parse(meta.timestamp ?? record.timestamp) || null;
        summary.subagent =
          typeof meta.source === 'object' && meta.source !== null && 'subagent' in meta.source;
        if (summary.subagent) return summary;
        continue;
      }
    }
    const prompt = messagesOf(line).find((message) => message.role === 'user');
    if (prompt) {
      summary.firstPrompt = prompt.text.replace(/\s+/g, ' ').slice(0, MAX_TITLE);
      break;
    }
  }
  return summary;
}
