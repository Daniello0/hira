# Course-work note: preparation plan

Status: plan only. No chapters, no bibliography, no PDF or DOCX.

The deliverable of the writing phase is Markdown in this folder. Typesetting into the GrSU template happens later, outside this plan.

Quality bar: the 2026 note in `Прошлый курсач/Курсовая_Вторая.pdf` (81 pages, 14 figures, 2 tables, 2 appendices, 17 sources, five chapters). This note should match that shape and be slightly stronger: a real ablation table, graded relevance, and claims that match the running Hira code. The department order in `Стили-ГРГУ/` is the formatting and front-matter checklist (title page, assignment, Russian abstract, English abstract, contents, optional abbreviations, introduction, body, conclusion, sources, appendices). The 2026 five-chapter shape wins over the generic “three chapters” line in that order, because last year’s accepted note is the bar (Wiki Q25).

Topic, as recorded with the supervisor: «Разработка веб-приложения на основе RAG-архитектуры для автоматизированного подбора вакансий». Product name: Hira. The name is not carried into the note. Diploma-only scope (MCP, auto-apply) stays out of the note except as future work. Source of product facts: `Wiki/`. A sentence that Wiki does not support is not written.

Language of the note: Russian, same register as 2026. Identifiers stay in English. This plan is in English so later agents can follow it without re-deciding the process.

---

## 0. What is still open before any writing

`Wiki/progress-log.md` (2026-10-31) puts the product near 81%. Two stages that the note cannot invent are unfinished.

| Gap | Where | Why the note needs it |
|---|---|---|
| Experimental evaluation is at 0% | progress stage 16, `Wiki/08-evaluation.md` | Chapter 4 and the abstract numbers: 30 queries, qrels, ablation table, latency. |
| Integration and defense prep at ~20% | progress stage 17 | Functional scenarios with screenshots, coverage claim, a compose runbook. |
| Corpus is a 5-vacancy snapshot per source, not ≥10 000 | progress notes on ingestion | Quality numbers on five cards are not a result. Target in Wiki: ≥10 000, aim 15 000. |
| Skill graph and embeddings at ~85% | stage 8 | Full ESCO CSVs are not in the repo (`ESCO_DIR`). Overnight embed of the real corpus has not been done for the note. |
| Sources 4–6 at ~60% | stage 15 | praca.by, LinkedIn, and Indeed are on (ADR-055). Their robots.txt does not stop the run; a 403 stays a failed card. The note says that plainly. |
| Live chat, file draft, and search were not exercised with TEI and OpenRouter up | progress, 2026-10-24 | Screenshots and the “it works” chapter need one honest pass. |
| Sparse BGE-M3 and a MiniLM-384 index | `Wiki/08-evaluation.md` rows 0, 1b, 1c, 2 | Ablation table is empty without them. |
| OpenRouter model that supports `json_schema` | `Wiki/09-open-questions.md` | Name the model that was actually used. Do not leave “a large language model”. |
| Vitest coverage threshold | **Removed** for the course work (ADR-069). Optional factual % from evidence. | Testing paragraph: conventions + manual E2E (Q45). |
| Manual relevance labels | `Wiki/08-evaluation.md` §2 | About 30 queries × ~30 pooled vacancies. The author labels them. Agents do not invent qrels. |

Already in good shape and safe to describe once re-checked: auth, llm-service, TEI CPU benchmark (`cpu-tei-benchmark/`), ingestion for rabota.by / GSZ / Habr Career, lexical + dense + graph + RRF + `bge-reranker-v2-m3`, search orchestration, memory, library, call backend, and the ChatGPT-like web UI.

---

## 1. Product gates (before agents)

Do these in order. A failed gate is fixed and re-run. Writing does not start on a red gate.

### 1.1 Re-check what already claims to work

- `npm run lint`
- `npx tsc -p <tsconfig> --noEmit` for `packages/contracts`, `apps/core-api`, `apps/retrieval-service`, `apps/llm-service`, `apps/ingestion-service`, `apps/web`
- `npm run test`
- `npm run build`
- `docker compose up` for the stack the runbook says is enough to demo (PostgreSQL, Redis, TEI encoder, TEI reranker, services, web)

Record pass/fail in a short log under `Записка/evidence/` when this gate is actually run. Do not create that log in this planning step.

### 1.2 One honest pass of the web app

With TEI healthy and the OpenRouter key available, walk the scenarios from `Wiki/08-evaluation.md` §6:

1. Register, fill profile, first search.
2. Follow-up message that changes the result list.
3. Descriptive query with no job title; graph skills visible in the explanation.
4. Favorite, switch chat, return to favorites.
5. “Where can I grow” and a skill gap.
6. View and delete a memory fact.
7. LLM provider off: vacancy cards still return, prose degrades.

Also open library, call, and settings. Do not describe the billing page in the note. Save screenshots and a one-line result per scenario (pass, or the exact failure). Failures are product bugs, fixed before the note describes the screen.

### 1.3 Corpus and indexes

- Ingest all six sources: rabota.by, GSZ, Habr Career, praca.by, LinkedIn, Indeed (ADR-055). The note states that robots.txt does not stop the last two.
- Load ESCO into `ESCO_DIR`, run skill extraction and the nightly PMI/IDF job.
- Embed with BGE-M3 overnight. Build the MiniLM-384 index once for ablation rows 0 and 2 (weak in-Hira dense-only baseline).
- Freeze a database dump. Every ablation runs on that dump.

### 1.4 Benchmark (author in the loop)

From `Wiki/08-evaluation.md`:

- 30 queries in `benchmark/queries.json`: 8 factual, 6 synonym, 6 multi-factor, 5 descriptive, 5 career. The set is Hira-specific; no comparison to last year’s thesis and no citation of it in the note.
- A script pools top-8 from each ablation config. The author labels pairs 0–3, blind to which config retrieved the vacancy, order randomized. About 900 pairs, about five hours, no LLM labels.
- Optional: a second person on ~100 pairs for Cohen’s κ. Not a blocker.
- `npm run eval` (or the command that exists when this gate is built) writes `benchmark/results/<timestamp>.json` and a Markdown table.
- Cache `SearchIntent` once per query so ablations differ only in retrieval.
- Record latency on the i9-9880H, CPU only, split by stage (understand, lexical, dense, graph, RRF, rerank, explain, generate). Honest numbers. Latency is not an SLA (`ADR-022`).

Ablation rows to fill, same numbering as Wiki 08:

| # | Configuration |
|---|---|
| 0 | MiniLM-384, dense only, domain boost, no rerank (internal ablation baseline) |
| 1a | BM25 only |
| 1b | sparse BGE-M3 only |
| 1c | BM25 + sparse BGE-M3 |
| 2 | dense MiniLM-384 only |
| 3 | dense BGE-M3 only |
| 4 | graph only |
| 5 | lexical + dense, RRF |
| 6 | lexical + dense + graph, RRF |
| 7 | (6) + `bge-reranker-v2-m3` top-20 |
| 8 | (7) + personalization |

Plus nDCG@10 by query type for rows 3, 6, and 7, with bootstrap intervals. A non-significant graph gain is still a result and is reported as a tendency.

### 1.5 Re-check after the benchmark

- Repeat the smoke of 1.2 on the frozen corpus. Search, skill gap, and similar-vacancies must hit real embeddings, not an empty vector column.
- Re-run lint, typecheck, and the tests touched while building the eval harness.
- Write down corpus size, model ids, dump id, and the result file names. Writers may cite only this list.

---

## 2. Note shape (decided here, filled later)

Mirror 2026, shifted to Hira. Titles below are working titles for the outline agents, not final headings.

| Block | Role |
|---|---|
| Title page, assignment | GrSU template. Filled by the author, not by agents. |
| Abstract, Russian and English | Object, subject, goal, methods, what was built, novelty, where it can be used. Counts of pages, figures, tables, appendices, sources filled last, from the real manuscript. |
| Contents | Generated from headings. |
| Abbreviations | Only terms that appear more than once. |
| Introduction | Problem, relevance for Belarus, object, subject, goal, tasks tied to chapters, methods, novelty, practical use, structure. About the length of the 2026 introduction. |
| Chapter 1 | Theory: dialog search, embeddings, hybrid retrieval, RAG, skill graphs, metrics (nDCG, Recall, MRR). End with chapter conclusions. |
| Chapter 2 | Job-search domain, comparison with portals and similar products, requirements, stack and architecture. No comparison to last year’s prototype. |
| Chapter 3 | Implementation: services, data model, ingestion, retrieval (BM25, dense, graph, RRF, reranker), orchestration, memory, library, call, web UI. Only what the code does. |
| Chapter 4 | Experiment: benchmark, functional scenarios with figures, ablation table, latency, errors and degradation, request-flow figure. |
| Chapter 5 | Further work: GPU latency, notifications, employer cabinet, and the diploma items (MCP, auto-apply) named as future, not as done. |
| Conclusion | Tasks from the introduction, each with an outcome. No new claims. |
| Sources | Real works cited in the text. 2026 had 17; this note should cite the papers the pipeline actually rests on (Transformer, BERT, SBERT, RAG, BGE-M3, the reranker, RRF, ESCO) plus portals and docs. No padding. |
| Appendices | Schema, main API list, benchmark queries, maybe a shortened results table. 2026 used two appendices; more is fine if the body stays readable. |

Agents do not paste vacancy HTML, prompts, or `.env` into the note.

---

## 3. Agent roster

Ten agents. Each one gets this file, `Wiki/README.md`, `Wiki/00-vision-and-scope.md`, and the evidence log from section 1. They do not re-open product decisions. They write or edit Markdown only.

Outputs live in `Записка/draft/` once writing starts. This planning step does not create that folder.

### Phase A — outline (three agents, parallel)

They produce an outline, not prose.

| Agent | Job | Writes |
|---|---|---|
| A1 Structure | Read the GrSU order and Wiki scope. Optionally use last year’s PDF only for length and formatting. Propose the Hira heading tree and target section lengths. Flag anything in scope that has no heading. | `Записка/draft/outline.md` |
| A2 Code | Read the monorepo against the outline. For every section, list the files, endpoints, and Wiki ADRs that section may cite, and the claims that the code does not support (mock billing, no production deploy, LinkedIn and Indeed collected despite robots.txt). | `Записка/draft/code-notes.md` |
| A3 Experiment | Read `benchmark/results/` and `Wiki/08-evaluation.md`. List the tables, figures, and sentences chapter 4 must contain, with the numbers copied from the result files. If a number is missing, write “missing”, do not estimate. | `Записка/draft/experiment-notes.md` |

A human (or a short follow-up in chat) accepts the outline before phase B. Agents do not merge conflicting headings on their own.

### Phase B — draft (four agents, parallel after the outline is accepted)

Each agent writes only its files, in Russian, from the outline and the notes. No new experiments. No citation that is not in a shared source list started by B1.

| Agent | Files |
|---|---|
| B1 Front and theory | `00-front.md` (abstracts and abbreviation list, counts left as placeholders), `01-theory.md`, first pass of `sources.md` with the works chapter 1 needs |
| B2 Domain | `02-domain.md`, sources those sections need |
| B3 Implementation | `03-implementation.md`, from `code-notes.md` only |
| B4 Evidence and close | `04-experiment.md`, `05-future.md`, `06-conclusion.md`, introduction tasks cross-check |

Shared rules for B1–B4:

- One fact, one place. Other chapters point to it.
- Chapter ends with conclusions that restate only what the chapter showed.
- Figure and table numbers are reserved in the outline so two agents do not reuse “Figure 3”.
- Code listings stay short. Long listings go to an appendix note, not into the chapter.

### Phase C — revision (two agents, sequential)

| Agent | Job |
|---|---|
| C1 Facts | Diff every numeric and behavioral claim against `code-notes.md`, `experiment-notes.md`, and Wiki. Delete or mark anything unsupported. Check that CPU latency, the LinkedIn and Indeed robots.txt exception, and author-labeled qrels are stated as they are. Do not carry the product name, the billing page, or plan changes into the note. |
| C2 Prose | After C1. Unify terms with the subject (not JobFinder and not the product name; hybrid retrieval, not “AI search”). Match the 2026 voice: full sentences, no blog tone, no English mixed into Russian sentences except terms. Cut repeated paragraphs. Check that introduction tasks, chapter titles, and conclusion items are the same list. |

### Phase D — final check (one agent)

| Agent | Job |
|---|---|
| D1 Review | Read the whole draft as a reviewer who has not written it. Checklist below. Writes `Записка/draft/review.md` with pass/fail per item and the line to fix. Does not rewrite chapters except for a clear one-line error (a wrong count, a broken cross-reference). |

D1 checklist:

- Topic string matches the supervisor’s wording.
- Object, subject, and goal are the same in the Russian abstract, the English abstract, and the introduction.
- Every task in the introduction has a chapter and a conclusion bullet.
- No MCP or auto-apply described as implemented.
- Tables in chapter 4 match `benchmark/results/` exactly.
- Page, figure, table, appendix, and source counts in the abstract are still placeholders or match the draft.
- Every source in the list is cited; every citation has a list entry.
- Screenshots exist for the functional scenarios that the text says were run.
- No secrets, no `.env`, no raw HTML dumps.

---

## 4. Order of work

1. Gates 1.1 and 1.2. Fix what fails.
2. Gate 1.3 (corpus, ESCO, embeddings, frozen dump).
3. Gate 1.4 (queries, pool, author labels, ablations, latency).
4. Gate 1.5 (smoke again on the frozen corpus, record evidence paths).
5. Phase A: A1, A2, A3 in parallel. Accept the outline.
6. Phase B: B1–B4 in parallel.
7. Phase C: C1, then C2.
8. Phase D: D1. Fix the list in `review.md`, then stop.

Markdown stays the source. Conversion to DOCX with the styles in `Стили-ГРГУ/` is a separate step after D1 is clean, and it is not part of this plan.
