export interface ChunkLimits {
  maxChars: number;
  maxChunks: number;
}

/** Splits vacancy text for dense skill matching without blowing TEI batch size. */
export function splitVacancyChunks(
  title: string,
  description: string,
  limits: ChunkLimits,
): string[] {
  const merged = [title.trim(), description.trim()].filter((part) => part.length > 0).join('\n');
  if (merged.length <= limits.maxChars) return merged.length === 0 ? [] : [merged];
  const sentences = merged.split(/(?<=[.!?])\s+/u).map((part) => part.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    const next = buffer.length === 0 ? sentence : `${buffer} ${sentence}`;
    if (next.length > limits.maxChars && buffer.length > 0) {
      chunks.push(buffer);
      buffer = sentence;
    } else {
      buffer = next;
    }
    if (chunks.length >= limits.maxChunks) break;
  }
  if (chunks.length < limits.maxChunks && buffer.length > 0) chunks.push(buffer);
  return chunks.slice(0, limits.maxChunks);
}