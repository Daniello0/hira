import { writeFileSync } from 'node:fs';

export interface LabelingRow {
  order: number;
  queryId: string;
  queryText: string;
  vacancyId: string;
  vacancyTitle: string | null;
  sourceUrl: string | null;
  openUrl: string;
  grade: number | null;
}

interface QrelsShell {
  version: number;
  scale: readonly number[];
  note: string;
}

/** Safari-friendly static page for blind qrels grading (links + 0–3 picker, download JSON). */
export function writeQrelsLabelingHtml(filePath: string, shell: QrelsShell, judgments: readonly LabelingRow[]): void {
  const payload = { ...shell, judgments };
  const html = `<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Hira qrels — разметка</title>
  <style>
    :root {
      color-scheme: light dark;
      --bg: #f5f5f7;
      --card: #fff;
      --text: #1d1d1f;
      --muted: #6e6e73;
      --accent: #0071e3;
      --border: #d2d2d7;
      --done: #248a3d;
    }
  @media (prefers-color-scheme: dark) {
      :root {
        --bg: #1c1c1e;
        --card: #2c2c2e;
        --text: #f5f5f7;
        --muted: #98989d;
        --border: #48484a;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font: 17px/1.45 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
      padding: 0 16px 120px;
    }
    header {
      position: sticky;
      top: 0;
      z-index: 2;
      background: color-mix(in srgb, var(--bg) 92%, transparent);
      backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--border);
      padding: 14px 0 12px;
      margin-bottom: 20px;
    }
    h1 { font-size: 1.25rem; margin: 0 0 8px; font-weight: 600; }
  .scale { font-size: 0.9rem; color: var(--muted); margin: 0 0 10px; }
  .scale strong { color: var(--text); }
  #progress { font-size: 0.95rem; font-weight: 600; }
  main { max-width: 640px; margin: 0 auto; }
  article {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 18px 16px 16px;
      margin-bottom: 14px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.06);
    }
  article.done { border-color: color-mix(in srgb, var(--done) 50%, var(--border)); }
    .meta { font-size: 0.8rem; color: var(--muted); margin-bottom: 10px; }
  .query {
      font-size: 1.12rem;
      font-weight: 600;
      margin: 0 0 10px;
      line-height: 1.35;
    }
  .vacancy-title { font-size: 0.95rem; color: var(--muted); margin: 0 0 12px; }
    .links { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 16px; }
    .links a {
      display: inline-block;
      padding: 10px 14px;
      border-radius: 10px;
      background: var(--accent);
      color: #fff;
      text-decoration: none;
      font-weight: 500;
      font-size: 0.95rem;
    }
  .links a.secondary {
      background: transparent;
      color: var(--accent);
      border: 1px solid var(--accent);
    }
    .links a.disabled { pointer-events: none; opacity: 0.35; }
    fieldset {
      border: none;
      margin: 0;
      padding: 0;
    }
    legend { font-size: 0.85rem; color: var(--muted); margin-bottom: 8px; padding: 0; }
    .grades {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }
    .grades label {
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 44px;
      border: 1px solid var(--border);
      border-radius: 10px;
      cursor: pointer;
      font-weight: 600;
      font-size: 1.1rem;
    }
    .grades input { position: absolute; opacity: 0; pointer-events: none; }
    .grades input:checked + span {
      display: flex;
      width: 100%;
      height: 100%;
      align-items: center;
      justify-content: center;
      background: var(--accent);
      color: #fff;
      border-radius: 9px;
      margin: -1px;
    }
    footer {
      position: fixed;
      bottom: 0;
      left: 0;
      right: 0;
      background: var(--card);
      border-top: 1px solid var(--border);
      padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
      display: flex;
      gap: 10px;
      justify-content: center;
      flex-wrap: wrap;
    }
    footer button {
      font: inherit;
      font-weight: 600;
      padding: 12px 18px;
      border-radius: 10px;
      border: none;
      background: var(--accent);
      color: #fff;
      cursor: pointer;
    }
    footer button.secondary {
      background: transparent;
      color: var(--accent);
      border: 1px solid var(--accent);
    }
  </style>
</head>
<body>
  <header>
    <h1>Разметка qrels (100 пар)</h1>
    <p class="scale"><strong>0</strong> нерелевантно · <strong>1</strong> частично · <strong>2</strong> релевантно · <strong>3</strong> точное совпадение</p>
    <p id="progress">Оценено: 0 / ${judgments.length}</p>
  </header>
  <main>
    ${judgments.map((row) => cardHtml(row)).join('\n')}
  </main>
  <footer>
    <button type="button" id="download">Скачать qrels.json</button>
    <button type="button" class="secondary" id="jump-next">К следующей без оценки</button>
  </footer>
  <script type="application/json" id="qrels-shell">${jsonForScript(payload)}</script>
  <script>
    const shell = JSON.parse(document.getElementById('qrels-shell').textContent);
    const storageKey = 'hira-qrels-grades-v1';
    function rowKey(row) { return row.queryId + '\\t' + row.vacancyId; }
    function readStored() {
      try { return JSON.parse(localStorage.getItem(storageKey) || '{}'); }
      catch { return {}; }
    }
    function writeStored(map) { localStorage.setItem(storageKey, JSON.stringify(map)); }
    function mergeGrades() {
      const stored = readStored();
      for (const row of shell.judgments) {
        const g = stored[rowKey(row)];
        if (typeof g === 'number') row.grade = g;
      }
    }
    function selectedGrade(article) {
      const picked = article.querySelector('input[type=radio]:checked');
      return picked ? Number(picked.value) : null;
    }
    function persistArticle(article) {
      const order = Number(article.dataset.order);
      const row = shell.judgments.find((r) => r.order === order);
      if (!row) return;
      const g = selectedGrade(article);
      const map = readStored();
      if (g === null) { delete map[rowKey(row)]; row.grade = null; }
      else { map[rowKey(row)] = g; row.grade = g; }
      writeStored(map);
      article.classList.toggle('done', g !== null);
      updateProgress();
    }
    function updateProgress() {
      const n = shell.judgments.filter((r) => typeof r.grade === 'number').length;
      document.getElementById('progress').textContent = 'Оценено: ' + n + ' / ' + shell.judgments.length;
    }
    function initRadios(article, row) {
      const name = 'g-' + row.order;
      const stored = readStored()[rowKey(row)];
      const grade = typeof row.grade === 'number' ? row.grade : (typeof stored === 'number' ? stored : null);
      article.querySelectorAll('input[type=radio]').forEach((input) => {
        input.name = name;
        if (grade !== null && Number(input.value) === grade) input.checked = true;
      });
      article.classList.toggle('done', grade !== null);
    }
    document.querySelectorAll('article[data-order]').forEach((article) => {
      const order = Number(article.dataset.order);
      const row = shell.judgments.find((r) => r.order === order);
      if (!row) return;
      initRadios(article, row);
      article.addEventListener('change', () => persistArticle(article));
    });
    mergeGrades();
    document.querySelectorAll('article[data-order]').forEach((article) => {
      const order = Number(article.dataset.order);
      const row = shell.judgments.find((r) => r.order === order);
      if (row) initRadios(article, row);
    });
    updateProgress();
    document.getElementById('download').addEventListener('click', () => {
      document.querySelectorAll('article[data-order]').forEach(persistArticle);
      const blob = new Blob([JSON.stringify(shell, null, 2) + '\\n'], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'qrels.json';
      a.click();
      URL.revokeObjectURL(a.href);
    });
    document.getElementById('jump-next').addEventListener('click', () => {
      const next = [...document.querySelectorAll('article[data-order]')].find((el) => !el.classList.contains('done'));
      if (next) next.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  </script>
</body>
</html>
`;
  writeFileSync(filePath, html);
}

function cardHtml(row: LabelingRow): string {
  const title = row.vacancyTitle ? `<p class="vacancy-title">${escapeHtml(row.vacancyTitle)}</p>` : '';
  const sourceClass = row.sourceUrl ? '' : ' disabled';
  const sourceHref = row.sourceUrl ?? '#';
  return `<article data-order="${row.order}">
    <p class="meta">#${row.order} · ${escapeHtml(row.queryId)}</p>
    <p class="query">${escapeHtml(row.queryText)}</p>
    ${title}
    <div class="links">
      <a class="${sourceClass}" href="${escapeHtml(sourceHref)}" target="_blank" rel="noopener">Оригинал вакансии</a>
      <a class="secondary" href="${escapeHtml(row.openUrl)}" target="_blank" rel="noopener">Карточка Hira (JSON)</a>
    </div>
    <fieldset>
      <legend>Оценка</legend>
      <div class="grades">
        ${[0, 1, 2, 3]
          .map(
            (g) =>
              `<label><input type="radio" value="${g}" /><span>${g}</span></label>`,
          )
          .join('')}
      </div>
    </fieldset>
  </article>`;
}

function jsonForScript(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

/** Prevents markup injection in generated static HTML. */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}