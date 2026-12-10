import { readLines } from './lines';

/** What is extracted from a conversation file. */
export type TSummary = {
  title: string;
  /** The real project folder, taken from the `cwd` field. */
  cwd: string | null;
  /** Time of the first line that has a timestamp, `null` if none. */
  createdAt: number | null;
};

/** Bytes read at the start and end of a file. The list does not need the middle of large files. */
const PART = 256 * 1024;

type TRecord = {
  type?: unknown;
  timestamp?: unknown;
  cwd?: unknown;
  isMeta?: unknown;
  isSidechain?: unknown;
  customTitle?: unknown;
  agentName?: unknown;
  aiTitle?: unknown;
  message?: { content?: unknown };
};

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 160) : '';

/** Text typed by the user. Empty if the line is a tool result or injected by the system. */
function promptText(content: unknown): string {
  const texts = Array.isArray(content)
    ? content.map((block) => (block?.type === 'text' ? block.text : ''))
    : [content];
  // system content starts with a tag, for example <command-name> or <system-reminder>
  return clean(
    texts.find((t) => typeof t === 'string' && t.trim() && !t.trimStart().startsWith('<'))
  );
}

/**
 * Title and project of a conversation, reading only the start and end of the file. The start is
 * read
 * until `cwd` and the first prompt are found; names set later are near the end.
 */
export async function summarize(file: string, size: number): Promise<TSummary> {
  let cwd: string | null = null;
  let custom = '';
  let agent = '';
  let ai = '';
  let firstPrompt = '';
  let createdAt: number | null = null;

  const add = (line: string) => {
    let record: TRecord;
    try {
      record = JSON.parse(line);
    } catch {
      return; // broken, cut off or still being written
    }
    if (!record || typeof record !== 'object') return;
    if (!cwd && typeof record.cwd === 'string') cwd = record.cwd;
    if (!createdAt && typeof record.timestamp === 'string')
      createdAt = Date.parse(record.timestamp) || null;

    // title lines are written many times, the last one wins
    if (record.type === 'custom-title') custom = clean(record.customTitle) || custom;
    else if (record.type === 'agent-name') agent = clean(record.agentName) || agent;
    else if (record.type === 'ai-title') ai = clean(record.aiTitle) || ai;
    else if (record.type === 'user' && record.isMeta !== true && record.isSidechain !== true) {
      firstPrompt ||= promptText(record.message?.content);
    }
  };

  let read = 0;
  for await (const line of readLines(file)) {
    add(line);
    read += Buffer.byteLength(line) + 1;
    if (read >= PART && cwd && firstPrompt) break;
  }
  if (read < size) {
    for await (const line of readLines(file, undefined, Math.max(read, size - PART))) add(line);
  }

  return { title: custom || agent || ai || firstPrompt, cwd, createdAt };
}
