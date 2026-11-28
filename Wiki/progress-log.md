# Progress Log

Статус: активен · Последнее обновление: 2026-11-21 (обвязка оценки)

Журнал этапов разработки продукта. Обновляется по мере выполнения — меняй **%** в последней колонке и дату в шапке.

**Ориентир защиты:** через 2–3 месяца (декабрь 2026 – январь 2027).  
**Политика (ADR-022):** качество и новизна > скорость; мощные модели; индексация overnight; latency на CPU — не блокер.  
**Общий прогресс (среднее по этапам):** ~85%

| # | Этап | Ключевые deliverables | % |
|---|---|---|---|
| 1 | **Проектирование и Wiki** | Vision, architecture, retrieval, ADR **001–027**, продукт **Hira** ([11-hira.md](11-hira.md)), схемы, Q28 benchmark | **95** |
| 2 | **Monorepo и инфраструктура** | npm workspaces, `packages/contracts`, `docker-compose.yml` (PostgreSQL, Redis, TEI, сервисы), `.env.example`, health checks | **90** |
| 3 | **База данных** | TypeORM entities, миграции, `vector`, `pg_trgm`, `pg_textsearch`, HNSW/BM25-индексы, seed для dev | **90** |
| 4 | **Auth и core-api (фундамент)** | Register/login, JWT + refresh, argon2id, demo session, rate limits Redis (3 / 20 day), Swagger | **100** |
| 5 | **llm-service** | OpenRouter, `/understand` + json_schema, `/generate` (SSE), Redis cache, ретраи | **100** |
| 6 | **embedding-runtime + CPU benchmark** | FP32 benchmark ✅ [`cpu-tei-benchmark/`](../cpu-tei-benchmark/); prod: TEI + **BGE-M3 + bge-reranker-v2-m3** в обычном Compose, без профиля ([ADR-033](10-decision-log.md)); арена 8192. Реранкер становится healthy раньше энкодера. 2026-10-17 оба живы вместе: `/embed` 1024 FP32, `/rerank` с оценкой ([ADR-034](10-decision-log.md)), `retrieval-service` `GET /health/ready` — 200 | **100** |
| 7 | **Ingestion: источники 1–3** | rabota.by (публичные страницы, [ADR-035](10-decision-log.md)), ГСЗ, Хабр Карьера; normalize, курс НБ РБ на календарные сутки Минска, dedupe simhash, BullMQ, cron, `POST/GET /internal/v1/runs`. Навыки и эмбеддинги — этап 8. Живой снимок по 5 вакансий с каждого источника записан | **100** |
| 8 | **Ingestion: навыки и граф** | extract-skills, ESCO, `vacancy_skills`, PMI/IDF nightly, embed → pgvector (**overnight**) | **85** |
| 9 | **Retrieval: lexical + dense** | BM25 (`pg_textsearch`), HNSW (BGE-M3), чанкинг, parallel top-100 | **80** |
| 10 | **Retrieval: graph + fusion + rerank** | Graph CTE ≤2 hop, RRF, **`bge-reranker-v2-m3`** top-20, explain; light reranker — абляции | **95** |
| 11 | **Оркестрация поиска (core-api)** | Search orchestrator, SSE (intent → results → tokens), чаты, `POST /search` для eval | **95** |
| 12 | **Память, библиотека, вызов (backend)** | 3-tier memory, выключатель межчатовой памяти, библиотека PDF/md/txt, call sessions, profile suggestions. Живой `core-api` после миграции `Stage12Memory1764000000000` (ADR-040) | **95** |
| 13 | **Frontend: чат, стриминг, вызов** | Next.js, dark EN UI, SSE, vacancy cards, match explanation, экран Call, spinner «Searching…» | **90** |
| 14 | **Frontend: профиль, библиотека, избранное, billing** | Profile, library, favorites, memory, mock `/billing` | **90** |
| 15 | **Ingestion: источники 4–6** | praca.by, LinkedIn, Indeed; `is_foreign_remote` + filter | **60** |
| 16 | **Экспериментальная оценка** | 30 запросов (набор Hira), qrels, абляции, latency **фиксируется честно** (не SLA). Обвязка и запросы есть, `qrels.json` пуст, прогон по корпусу не делался | **35** |
| 17 | **Интеграция и подготовка к защите** | Vitest ≥70%, `docker compose up`, runbook, smoke E2E. Runbook в README; экраны и один ход LLM проверены 2026-11-21. Покрытие процентом в этот день не пересчитывалось. Поиск по корпусу ждёт TEI | **40** |

---

## Легенда %

| Диапазон | Смысл |
|---|---|
| 0 | Не начато |
| 1–25 | Каркас / spike / частичный прототип |
| 26–50 | Основной функционал есть, не интегрирован |
| 51–75 | Работает end-to-end, остаются edge cases |
| 76–99 | Готово, мелкие правки / полировка |
| 100 | Закрыто, принято |

## Зависимости (критический путь)

```
1 Wiki ──► 2 Monorepo ──► 3 DB ──► 4 Auth
                              │
         6 TEI/benchmark ◄────┼────► 7 Ingestion 1-3 ──► 8 Skills/graph (overnight)
                              │              │
                              └──────► 9 Retrieval L+D ──► 10 Graph+RRF+v2-m3
                                              │
                              5 llm-service ◄─┴──► 11 Orchestration ──► 13-14 Frontend
                                              │
                                         16 Evaluation (после 10 + корпус)
                                              │
                                         17 Integration
```

Этапы **15** и **16** можно параллелить с **13–14**, если корпус 1–3 достаточен для демо.

## Замеры latency (ориентиры, ADR-022)

| Что | Время (i9-9880H, FP32) |
|---|---|
| Retrieval + v2-m3 rerank | **~7–8 s** |
| Полный чат | **~10–20 s** (до 1–2 min OK) |
| Индексация 60k emb. | **~11 h overnight** |

Подробно: [`cpu-tei-benchmark/report.md`](../cpu-tei-benchmark/report.md), [`llm-lexical-graph-summary.md`](llm-lexical-graph-summary.md) §8.

## Следующий шаг

**Перед запиской (2026-11-21, ветка `plan/before-note`).** Обвязка оценки лежит в `packages/eval` и `benchmark/`: 30 запросов, 11 конфигураций, метрики без выдуманных qrels. Разреженный BGE-M3 и колонка MiniLM-384 пишутся миграцией `AblationVectors1769000000000` и джобом `EMBED`; MiniLM поднимается профилем `ablation`. Ночной сбор — в README, раздел «Ночной сбор и обработка». Цифры главы 4 появятся после корпуса, ночных эмбеддингов и ручной разметки.

**Интерфейс по образцу ChatGPT (2026-10-31, ветка `plan/chatgpt-ui`, [план](../specs/001-chatgpt-ui/plan.md)).** Все экраны `apps/web` пересобраны на общих компонентах из токенов `src/styles`: сайдбар с рейлом и шторкой, поле ввода-пилюля, меню `+`, поиск по чатам, настройки на `/settings/*`, три режима темы, анимации открытия и закрытия, переходы между страницами, PWA с `/offline`. Решения — [ADR-042…044](10-decision-log.md), правила — [06](06-frontend.md) §5.

**Этапы 15–17, код (2026-10-24, ветка `plan/finish-logic`, [план](../docs/stage-15-17-plan.md)).** Дописана логика без прогонов сбора и оценки:

- **Источники 4–6.** Реестр коннекторов вместо ветвлений. praca.by включён (обход `/rabota-minsk/?page=N`, разбор проверен на сохранённых страницах). LinkedIn и Indeed включены (ADR-055): `robots.txt` их не останавливает, суточные лимиты остаются. Normalize определяет язык, ставит `is_foreign_remote`, разбирает ставки фриланса. Пагинация до `INGEST_LIMIT`.
- **Экономия LLM** ([ADR-041](10-decision-log.md), [ADR-058](10-decision-log.md), [ADR-060](10-decision-log.md)). Корпусные навыки — лексика + dense TEI; привязка без N× embed на имя. Диалог и резюме — OpenRouter. Выключатель очереди — `SKILL_EXTRACTION_ENABLED`.
- **Поиск.** Фильтр зарубежной удалёнки, релаксация мягких условий, персонализация по профилю, `similar` и `skill-gap`.
- **core-api.** `GET /vacancies/{id}`, `/similar`, `/skill-gap`, `POST /feedback`, `GET /locations`, `GET /admin/ingestion/runs`, Swagger, акт `DRAFT_DOCUMENT` с событием `document-draft`. Миграция `Stage15FeedbackAndSkillFailures1766000000000`.
- **web.** Обновление токена во всех запросах, догрузка и восстановление чатов, Markdown, переключатели памяти и зарубежной удалёнки (звонок шлёт то же значение), отзывы, карточка вакансии со skill-gap и похожими, черновик файла от Hira, выбор городов, починка вызова.
- **Чинка.** Ответ больше не обрывается на 12 с, сводка чата не останавливается после сбойного хода, карьерные вопросы получают свой промпт, нарезка описаний идёт по абзацам, `robots.txt` с `*` соблюдается.

Lint, `tsc` всех шести пакетов и unit-тесты зелёные. Стенд в Docker без TEI и ingestion: миграция `Stage15FeedbackAndSkillFailures1766000000000` применилась. `GET /vacancies/{id}` — 200, `/similar` — пустой список (у вакансий базы ещё нет эмбеддингов), `/skill-gap` — 200, `/locations?q=Minsk` находит «Минск», `/admin/ingestion/runs` без роли — `403 ADMIN_REQUIRED`. Экраны чата, профиля с городами, библиотеки, памяти, избранного, карточки вакансии и вызова сняты Playwright, ошибок в консоли нет. Ход чата с LLM, черновик файла и поиск на стенде не гоняли: TEI не поднят, ключ OpenRouter бережём. Остались этап 16 (оценка, sparse BGE-M3, база MiniLM) и этап 17 (покрытие тестами, smoke E2E).

**Этап 14.** Экраны профиля, библиотеки, памяти, избранного и mock `/billing` есть в `apps/web`. Демо с этих маршрутов уходит на вход и не вызывает API. `/billing` открывается без аккаунта: monthly/yearly меняет только цены, Upgrade не берёт оплату. В боковой колонке ссылки ведут на эти экраны, в том числе в мобильной шторке. Живой `core-api` в этой сессии не был запущен, поэтому сохранение профиля, файла, факта и вакансии на стенде не смотрели. `GET /api/v1/skills?q=` и REST избранного закрыты тестами на памяти, без Postgres.

**Этап 12** отвечает из живого `core-api`. Миграция `Stage12Memory1764000000000` применена. Демо на библиотеке, памяти и вызове получает `403`. Чужой документ, факт, навык и вызов — `404`. Реплика в завершённый вызов — `400`, повторный `end` — `200` с тем же временем. PDF резюме разобран локально: предложение `EDUCATION` было в `GET /profile/suggestions` и попало в профиль только после accept. В этой базе `skills` пустая, поэтому имя навыка из резюме предложением не становится, пока не загружен ESCO (этап 8).

**Этап 8.** Пайплайн закрыт: навыки, иерархия и алиасы ESCO, ночной PMI/IDF, эмбеддинги. Полные CSV с портала кладутся в `ESCO_DIR` (ADR-038); в репозитории их нет.

2026-10-17 лимит Docker — 23.22 ГиБ. Одновременный старт обоих TEI получил OOM (exit 137): пик загрузки второй модели около 13 ГиБ. Если реранкер уже healthy, энкодер поднимается рядом. В покое энкодер занял 13.24 ГиБ, реранкер 5.94 ГиБ. `/embed` вернул 1024 конечных числа, `/rerank` — оценку `0.000049707` для пробы «вакансия» / «разработчик Python». `GET /health/ready` у `retrieval-service` ответил 200: `postgres`, `tei` и `tei-rerank` в состоянии `up`. В Compose энкодер зависит от `service_healthy` реранкера.

Прогон ingestion по-прежнему берёт один источник. При `INGEST_LIMIT=5` ГСЗ, Хабр Карьера и rabota.by завершились `PARTIAL`: список длиннее лимита, записано по 5 вакансий. Курс НБ РБ кэшируется на календарные сутки Минска; сбой курса не роняет вакансии в BYN и попадает в `errors`. Ошибка отдельной вакансии тоже пишется туда, с `externalId`, и не отменяет остальные карточки того же прогона. Ночная проверка живости запрашивает карточку: открытая обновляет `last_seen_at`, архив ставит `CLOSED`, отсутствующая страница — `EXPIRED`.
