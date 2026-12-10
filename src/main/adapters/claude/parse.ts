/** Những gì rút ra được từ một file conversation. */
export type TSummary = {
  title: string;
  /** Thư mục dự án thật, lấy từ trường `cwd`. */
  cwd: string | null;
  /** Số câu người dùng gõ cộng số câu Claude trả lời. */
  messages: number;
};

type TRecord = {
  type?: unknown;
  cwd?: unknown;
  isMeta?: unknown;
  isSidechain?: unknown;
  customTitle?: unknown;
  agentName?: unknown;
  aiTitle?: unknown;
  message?: { id?: unknown; content?: unknown };
};

const clean = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 160) : '';

/** Chữ người dùng gõ. Rỗng nếu dòng đó là kết quả tool hoặc nội dung do hệ thống chèn vào. */
function promptText(content: unknown): string {
  const texts = Array.isArray(content)
    ? content.map((block) => (block?.type === 'text' ? block.text : ''))
    : [content];
  // nội dung hệ thống chèn bắt đầu bằng thẻ, ví dụ <command-name> hay <system-reminder>
  return clean(
    texts.find((t) => typeof t === 'string' && t.trim() && !t.trimStart().startsWith('<'))
  );
}

export async function summarize(lines: AsyncIterable<string>): Promise<TSummary> {
  let cwd: string | null = null;
  let custom = '';
  let agent = '';
  let ai = '';
  let firstPrompt = '';
  let prompts = 0;
  // một câu trả lời có thể nằm trên nhiều dòng cùng message.id
  const replies = new Set<unknown>();

  for await (const line of lines) {
    let record: TRecord;
    try {
      record = JSON.parse(line);
    } catch {
      continue; // dòng hỏng hoặc đang ghi dở
    }
    if (!record || typeof record !== 'object') continue;
    if (!cwd && typeof record.cwd === 'string') cwd = record.cwd;

    // các dòng tên được ghi nhiều lần, dòng sau cùng thắng
    if (record.type === 'custom-title') custom = clean(record.customTitle) || custom;
    else if (record.type === 'agent-name') agent = clean(record.agentName) || agent;
    else if (record.type === 'ai-title') ai = clean(record.aiTitle) || ai;
    else if (record.isMeta === true || record.isSidechain === true) continue;
    else if (record.type === 'user') {
      const text = promptText(record.message?.content);
      if (!text) continue;
      prompts++;
      firstPrompt ||= text;
    } else if (record.type === 'assistant' && record.message?.id) replies.add(record.message.id);
  }

  return { title: custom || agent || ai || firstPrompt, cwd, messages: prompts + replies.size };
}
