/** Lexical weights from BGE-M3, stored as parallel index and value lists. */
export interface SparseVector {
  indices: number[];
  values: number[];
}

/** Dot product over shared token indexes. A missing index contributes nothing. */
export function dotSparse(query: SparseVector, document: SparseVector): number {
  const weights = new Map<number, number>();
  document.indices.forEach((index, position) => {
    weights.set(index, document.values[position] ?? 0);
  });
  return query.indices.reduce(
    (sum, index, position) => sum + (query.values[position] ?? 0) * (weights.get(index) ?? 0),
    0,
  );
}

/** Reads one TEI `/embed_sparse` batch. A row that is not `{index, value}[]` is refused. */
export function parseSparseBatch(body: unknown, count: number): SparseVector[] {
  if (!Array.isArray(body) || body.length !== count) {
    throw new Error('sparse response is not a batch');
  }
  return body.map(readSparseRow);
}

function readSparseRow(row: unknown): SparseVector {
  if (!Array.isArray(row)) throw new Error('sparse response is not a batch');
  const indices: number[] = [];
  const values: number[] = [];
  for (const item of row) pushWeight(indices, values, item);
  return { indices, values };
}

function pushWeight(indices: number[], values: number[], item: unknown): void {
  if (!isWeight(item)) throw new Error('sparse response is not a batch');
  indices.push(item.index);
  values.push(item.value);
}

function isWeight(item: unknown): item is { index: number; value: number } {
  if (item === null || typeof item !== 'object') return false;
  const record = item as { index?: unknown; value?: unknown };
  return Number.isInteger(record.index) && typeof record.value === 'number' && Number.isFinite(record.value);
}
