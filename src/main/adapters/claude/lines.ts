import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { createZstdDecompress } from 'node:zlib';

const CHUNK = 256 * 1024;
const MAX_LINE = 8 * 1024 * 1024;

/** Nội dung file theo từng khúc, tự giải nén nếu là `.zst`. */
async function* readChunks(file: string): AsyncGenerator<Buffer> {
  if (file.endsWith('.zst')) {
    const source = createReadStream(file);
    const unzip = createZstdDecompress();
    source.on('error', (e) => unzip.destroy(e));
    try {
      yield* source.pipe(unzip);
    } finally {
      source.destroy();
    }
    return;
  }
  const handle = await open(file, 'r');
  try {
    const chunk = Buffer.alloc(CHUNK);
    for (;;) {
      const { bytesRead } = await handle.read(chunk, 0, CHUNK);
      if (bytesRead === 0) return;
      yield chunk.subarray(0, bytesRead);
    }
  } finally {
    await handle.close();
  }
}

/**
 * Đọc file từng dòng, không nạp cả file vào bộ nhớ. Dòng dài quá `maxLine` bị bỏ qua.
 * `file` phải là đường dẫn đã qua `resolveAllowed`.
 */
export async function* readLines(file: string, maxLine = MAX_LINE): AsyncGenerator<string> {
  let parts: Buffer[] = [];
  let length = 0;
  // cắt theo byte xuống dòng rồi mới giải mã, để ký tự UTF-8 không bị đứt đôi giữa hai lần đọc
  const keep = (piece: Buffer) => {
    length += piece.length;
    if (length > maxLine) parts = [];
    else parts.push(Buffer.from(piece));
  };
  const take = (): string | null => {
    const line = length > maxLine ? null : Buffer.concat(parts).toString('utf8');
    parts = [];
    length = 0;
    return line;
  };
  for await (const data of readChunks(file)) {
    let start = 0;
    for (let end = data.indexOf(10); end >= 0; end = data.indexOf(10, start)) {
      keep(data.subarray(start, end));
      const line = take();
      if (line) yield line;
      start = end + 1;
    }
    keep(data.subarray(start));
  }
  const last = take();
  if (last) yield last;
}
