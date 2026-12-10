import { createReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { createZstdDecompress } from 'node:zlib';

const CHUNK = 256 * 1024;
const MAX_LINE = 8 * 1024 * 1024;

/**
 * File content in chunks starting at byte `from`, decompressing `.zst` files (which ignore `from`).
 */
async function* readChunks(file: string, from: number): AsyncGenerator<Buffer> {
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
    for (let position = from; ;) {
      const { bytesRead } = await handle.read(chunk, 0, CHUNK, position);
      if (bytesRead === 0) return;
      position += bytesRead;
      yield chunk.subarray(0, bytesRead);
    }
  } finally {
    await handle.close();
  }
}

/**
 * Reads a file line by line without loading all of it. Lines longer than `maxLine` are skipped.
 * `file` must have gone through `resolveAllowed`. If `from` is not 0, the first line may be cut
 * off.
 */
export async function* readLines(
  file: string,
  maxLine = MAX_LINE,
  from = 0
): AsyncGenerator<string> {
  let parts: Buffer[] = [];
  let length = 0;
  // split on newline bytes before decoding, so a UTF-8 character is never cut between two reads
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
  for await (const data of readChunks(file, from)) {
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
