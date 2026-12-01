# Снимок БД для eval (после qrels)

**Дата (UTC+3):** 2026-12-01 · **qrels:** 100/100 (`qrels-labeling-2026-12-01.md`, доработка order 82)

| Файл | Формат | Размер |
|------|--------|--------|
| `benchmark/snapshots/hira-benchmark-eval-2026-12-01.dump` | `pg_dump -Fc` | ~781 MiB |

| Метрика (ACTIVE) | Значение |
|------------------|----------|
| Вакансий | 11 133 |
| С `embedding` (BGE-M3) | 11 133 |
| С `embedding_minilm` | 11 006 (~98,9%) |

**Ingestion:** остановлен до снимка (контейнер не работал).  
**Назначение:** прогоны `npm run eval` и глава 4 на этом состоянии корпуса.

Предыдущий черновик: `benchmark-snapshot-2026-11-29.md` / `hira-benchmark-draft-2026-11-29.dump`.