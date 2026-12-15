# Снимки PostgreSQL для бенчмарка

Черновые и финальные дампы **не коммитятся** (`*.dump` в `.gitignore`). Метаданные — в `Записка/evidence/benchmark-snapshot-*.md`.

Восстановление (пример):

```bash
createdb hira_bench_restore
pg_restore -d hira_bench_restore --no-owner --no-acl benchmark/snapshots/hira-benchmark-draft-2026-11-29.dump
```

Прогоны `npm run eval` и разметка `qrels.json` привязываются к **id вакансий** в снимке.