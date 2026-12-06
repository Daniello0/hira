/**
 * Quick pre-eval checks (Q43 step 1): retrieval ready + optional TEI via retrieval health.
 */
async function main(): Promise<void> {
  const retrieval = process.env.RETRIEVAL_URL?.trim() || 'http://127.0.0.1:4001';
  const llm = process.env.LLM_SERVICE_URL?.trim() || 'http://127.0.0.1:4002';
  await probe('retrieval /health/ready', `${retrieval}/health/ready`);
  await probe('llm /health', `${llm}/health`);
  process.stdout.write('ok\n');
}

async function probe(label: string, url: string): Promise<void> {
  const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
  if (!response.ok) throw new Error(`${label}: HTTP ${response.status}`);
  process.stdout.write(`${label}: ${response.status}\n`);
}

main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});