# Ablation embed — MiniLM

**Дата:** 2026-11-29 (UTC) · **Обновление:** ADR-064 — sparse снят с scope курсовой

## MiniLM (`tei-minilm`, `TEI_MINILM_URL=http://tei-minilm:80`)

| Время UTC | `embedding_minilm` NOT NULL | pending |
|-----------|----------------------------|---------|
| 10:17 | 96 | ~11 123 |
| 10:24 | 4 704 | ~6 515 |
| 10:28 | 7 487 | ~3 732 |
| ~14:20 | ~11 089 | ~127 |

Окно **10:17–10:24** (~7 мин): **~4 600** вакансий → **~660/мин**. Хвост ~1% — догон ingestion `EMBED` при healthy `tei-minilm`.

## Sparse BGE-M3

**Не гоняем** для главы 4 (ADR-064): offline CPU ~3 суток, TEI без `m3_sparse`. Контейнер `hira-sparse-embed` остановлен и удалён.

## Дальше

- Финальный `pg_dump` после стабильного MiniLM (≥99% ACTIVE).
- Разметка 100 пар → `npm run eval` по `BENCHMARK_ABLATIONS`.