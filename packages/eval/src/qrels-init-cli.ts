import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { writeQrelsLabelingHtml } from './write-qrels-labeling-html';

const ROOT = path.resolve(__dirname, '../../..');
const DEFAULT_API = 'http://127.0.0.1:4000/api/v1';

interface PoolPair {
  order: number;
  queryId: string;
  vacancyId: string;
  queryText: string;
}

interface VacancyRow {
  title: string;
  url: string | null;
}

/**
 * Builds author-friendly `benchmark/qrels.json` from `qrels-pool.json` (query text, links, `grade: null`).
 */
async function main(): Promise<void> {
  const poolPath = path.join(ROOT, 'benchmark/qrels-pool.json');
  const outPath = path.join(ROOT, 'benchmark/qrels.json');
  const pairs = readPool(poolPath);
  const apiBase = (process.env.QRELS_API_BASE?.trim() || DEFAULT_API).replace(/\/$/, '');
  const ids = pairs.map((pair) => pair.vacancyId);
  let meta = await loadVacancyMeta(ids, apiBase);
  if (meta.size < ids.length) meta = new Map([...meta, ...loadVacancyMetaFromDocker(ids)]);
  const existing = readExistingGrades(outPath);
  const judgments = pairs.map((pair) => {
    const row = meta.get(pair.vacancyId);
    const prior = existing.get(`${pair.queryId}\t${pair.vacancyId}`);
    return {
      order: pair.order,
      queryId: pair.queryId,
      queryText: pair.queryText,
      vacancyId: pair.vacancyId,
      vacancyTitle: row?.title ?? null,
      sourceUrl: row?.url ?? null,
      openUrl: `${apiBase}/vacancies/${pair.vacancyId}`,
      grade: prior ?? null,
    };
  });
  const shell = {
    version: 1,
    scale: [0, 1, 2, 3] as const,
    note:
      'Safari: откройте benchmark/qrels-labeling.html. JSON: grade 0–3. Обновить: npm run eval:qrels-init. Eval пропускает grade: null.',
  };
  writeFileSync(outPath, `${JSON.stringify({ ...shell, judgments }, null, 2)}\n`);
  const htmlPath = path.join(ROOT, 'benchmark/qrels-labeling.html');
  writeQrelsLabelingHtml(htmlPath, shell, judgments);
  const labeled = judgments.filter((row) => typeof row.grade === 'number').length;
  const withLink = judgments.filter((row) => row.sourceUrl !== null).length;
  process.stdout.write(
    `wrote ${judgments.length} rows (${labeled} graded, ${withLink} with sourceUrl)\n  ${outPath}\n  ${htmlPath}\n`,
  );
}

function readPool(filePath: string): PoolPair[] {
  const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
  if (!isRecord(parsed) || !Array.isArray(parsed.pairs)) throw new Error('qrels-pool.json has no pairs');
  return parsed.pairs.map((value, index) => {
    if (!isRecord(value) || typeof value.queryId !== 'string' || typeof value.vacancyId !== 'string') {
      throw new Error(`pool pair ${index + 1} is invalid`);
    }
    const queryText = typeof value.queryText === 'string' ? value.queryText : '';
    const order = typeof value.order === 'number' ? value.order : index + 1;
    return { order, queryId: value.queryId, vacancyId: value.vacancyId, queryText };
  });
}

function readExistingGrades(filePath: string): Map<string, number> {
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, 'utf8'));
    if (!isRecord(parsed) || !Array.isArray(parsed.judgments)) return new Map();
    const map = new Map<string, number>();
    for (const row of parsed.judgments) {
      if (!isRecord(row) || typeof row.queryId !== 'string' || typeof row.vacancyId !== 'string') continue;
      if (typeof row.grade !== 'number') continue;
      map.set(`${row.queryId}\t${row.vacancyId}`, row.grade);
    }
    return map;
  } catch {
    return new Map();
  }
}

async function loadVacancyMeta(ids: readonly string[], apiBase: string): Promise<Map<string, VacancyRow>> {
  const map = new Map<string, VacancyRow>();
  const concurrency = 8;
  let index = 0;
  async function worker(): Promise<void> {
    while (index < ids.length) {
      const current = ids[index];
      index += 1;
      const row = await fetchVacancy(apiBase, current);
      if (row !== null) map.set(current, row);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return map;
}

/** Fills gaps when core-api is down but local `hira-postgres-1` is running. */
function loadVacancyMetaFromDocker(ids: readonly string[]): Map<string, VacancyRow> {
  const map = new Map<string, VacancyRow>();
  const uuid = /^[0-9a-f-]{36}$/i;
  const safe = ids.filter((id) => uuid.test(id));
  if (safe.length === 0) return map;
  const list = safe.map((id) => `'${id}'`).join(',');
  const sql = `SELECT id::text, title, url FROM vacancies WHERE id IN (${list})`;
  try {
    const raw = execFileSync(
      'docker',
      [
        'exec',
        process.env.QRELS_POSTGRES_CONTAINER?.trim() || 'hira-postgres-1',
        'sh',
        '-c',
        `psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -A -F $'\\t' -c ${JSON.stringify(sql)}`,
      ],
      { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] },
    );
    for (const line of raw.split('\n')) {
      const trimmed = line.trim();
      if (trimmed.length === 0) continue;
      const [id, title, url] = trimmed.split('\t');
      if (id === undefined || title === undefined) continue;
      map.set(id, { title, url: url === '' || url === undefined ? null : url });
    }
  } catch {
    return map;
  }
  return map;
}

async function fetchVacancy(apiBase: string, id: string): Promise<VacancyRow | null> {
  try {
    const response = await fetch(`${apiBase}/vacancies/${id}`);
    if (!response.ok) return null;
    const body: unknown = await response.json();
    if (!isRecord(body) || typeof body.title !== 'string') return null;
    const url = body.url === null || typeof body.url === 'string' ? body.url : null;
    return { title: body.title, url };
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object';
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});