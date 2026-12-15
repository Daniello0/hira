export interface Interval {
  low: number;
  high: number;
}

/** Percentile interval of the mean, resampling queries with a fixed seed. */
export function bootstrapMean(
  values: readonly number[],
  samples = 1000,
  seed = 1,
): Interval {
  if (values.length === 0) return { low: 0, high: 0 };
  const random = mulberry32(seed);
  const means: number[] = [];
  for (let sample = 0; sample < samples; sample += 1) means.push(resampleMean(values, random));
  means.sort((left, right) => left - right);
  return { low: percentile(means, 0.025), high: percentile(means, 0.975) };
}

function resampleMean(values: readonly number[], random: () => number): number {
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) {
    sum += values[Math.floor(random() * values.length)] ?? 0;
  }
  return sum / values.length;
}

function percentile(sorted: readonly number[], fraction: number): number {
  const index = Math.min(sorted.length - 1, Math.max(0, Math.floor(fraction * (sorted.length - 1))));
  return sorted[index] ?? 0;
}

function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let next = Math.imul(state ^ (state >>> 15), 1 | state);
    next = (next + Math.imul(next ^ (next >>> 7), 61 | next)) ^ next;
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}
