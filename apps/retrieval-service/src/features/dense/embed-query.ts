import { EMBEDDING_WIDTH } from '../search/search.constants';

export class EmbedQueryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'EmbedQueryError';
  }
}

export interface EmbedPost {
  post(url: string, body: unknown): Promise<unknown>;
}

/** Encodes one query with the same `/embed` body the indexer uses. No query prefix. */
export async function embedQuery(
  post: EmbedPost,
  baseUrl: string,
  text: string,
  width: number = EMBEDDING_WIDTH,
): Promise<number[]> {
  const rows = await embedTexts(post, baseUrl, [text], width);
  const row = rows[0];
  if (row === undefined) throw new EmbedQueryError('embed response is not a batch');
  return row;
}

/** Encodes several surfaces in one `/embed` call. Each row must be the BGE-M3 width. */
export async function embedTexts(
  post: EmbedPost,
  baseUrl: string,
  texts: readonly string[],
  width: number = EMBEDDING_WIDTH,
): Promise<number[][]> {
  if (texts.length === 0) return [];
  const body = await post.post(endpoint(baseUrl), { inputs: [...texts], truncate: true });
  return readBatch(body, texts.length, width);
}

/** pgvector text literal. A short vector is refused before it reaches SQL. */
export function vectorLiteral(values: readonly number[], width: number = EMBEDDING_WIDTH): string {
  return `[${requireWidth(values, width).join(',')}]`;
}

function endpoint(baseUrl: string): string {
  return `${baseUrl.replace(/\/$/, '')}/embed`;
}

function readBatch(body: unknown, count: number, width: number): number[][] {
  if (!Array.isArray(body) || body.length !== count)
    throw new EmbedQueryError('embed response is not a batch');
  return body.map((row) => {
    if (!Array.isArray(row)) throw new EmbedQueryError('embed response is not a batch');
    return requireWidth(row, width);
  });
}

function requireWidth(row: readonly unknown[], width: number): number[] {
  const values = row.filter(
    (item): item is number => typeof item === 'number' && Number.isFinite(item),
  );
  if (values.length !== width || values.length !== row.length) {
    throw new EmbedQueryError(`embedding width must be ${width}`);
  }
  return values;
}
