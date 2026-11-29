# Ablation embed — MiniLM / sparse

**Дата:** 2026-11-29 (UTC)

## MiniLM (`tei-minilm`, `TEI_MINILM_URL=http://tei-minilm:80`)

| Время UTC | `embedding_minilm` NOT NULL | pending |
|-----------|----------------------------|---------|
| 10:17 | 96 | ~11 123 |
| 10:24 | 4 704 | ~6 515 |
| 10:28 | 7 487 | 3 732 |

Окно **10:17–10:24** (~7 мин): **~4 600** вакансий → **~660/мин** → полный корпус ~**11k за ~17–20 мин** при healthy `tei-minilm` (при конкуренции с ingestion остальное в норме).

## Sparse BGE-M3

`TEI_SPARSE_URL=http://tei:80` → **424** *Model is not an embedding model with SPLADE pooling*. TEI **cpu-1.9.4** не поддерживает `--pooling m3_sparse`. `TEI_SPARSE_URL` сброшен в пусто (ADR-063). `sparse_embedding` пока **0**.

## Дальше

- Дождать 100% MiniLM → финальный `pg_dump`.
- Sparse — отдельная задача (новый TEI или offline FlagEmbedding).