# Hira

Веб-приложение на основе RAG-архитектуры для автоматизированного подбора вакансий. **Hira** (Хайра) — имя приложения и AI-помощника.

Тема курсовой: «Разработка веб-приложения на основе RAG-архитектуры для автоматизированного подбора вакансий».

Решения, границы курсовой и диплома, схема сервисов — в [Wiki](Wiki/README.md).

## Репозиторий

npm workspaces:

| Путь | Что это |
|---|---|
| `packages/contracts` | Общие enum и DTO |
| `apps/web` | Next.js, порт 3000 |
| `apps/core-api` | NestJS, порт 4000 |
| `apps/retrieval-service` | Express, порт 4001, только внутри сети Compose |
| `apps/llm-service` | Express, порт 4002, только внутри сети Compose |
| `apps/ingestion-service` | Express, порт 4003, только внутри сети Compose |
| `infra/postgres` | PostgreSQL 17, pgvector, `pg_trgm`, `pg_textsearch` |

Наружу Compose публикует `web` (3000), `core-api` (4000) и `retrieval-service` только на `127.0.0.1:4001` — туда бьёт `npm run eval`, квоту чата это не тратит. У каждого сервиса есть `GET /health` и `GET /health/ready`.

## Локальный запуск

Нужны Node.js 22+ и Docker.

```bash
cp .env.example .env
```

В `.env` задайте как минимум `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `INTERNAL_API_TOKEN` и `JWT_SECRET`. Секрет — не короче 32 символов: им подписывается access JWT. Пароль базы — без символов, которые ломают URL или подстановку Compose (`@`, `:`, `/`, `$`). `WEB_ORIGIN` — origin фронтенда для CORS с cookie; пустое значение значит `http://localhost:3000`. `OPENROUTER_API_KEY` можно оставить пустым, пока не вызывается LLM. Модель — `z-ai/glm-5.3-flash` (строгий `json_schema`, ADR-054). Своё значение задаётся `OPENROUTER_MODEL`.

```bash
npm install
npm test
npm run build
COMPOSE_BAKE=0 docker compose up --build
```

`COMPOSE_BAKE=0` нужен, пока каталог репозитория содержит не-ASCII символы: Bake кладёт путь в gRPC-заголовок и сборка падает.

Первый подъём `tei` и `tei-rerank` скачивает `BAAI/bge-m3` и `BAAI/bge-reranker-v2-m3`. Пока модели не нужны:

```bash
COMPOSE_BAKE=0 docker compose up --build postgres redis core-api retrieval-service llm-service ingestion-service web
```

`retrieval-service` в этом режиме не станет ready: его readiness проверяет оба контейнера TEI.

`infra/postgres/init.sql` включает расширения. Таблицы, индексы и справочник `locations` создаёт контейнер `migrate` (`node dist/migrate.js`) до старта сервисов, которые читают базу.

## Runbook

### Порядок старта

`postgres`, `redis` → `migrate` (создаёт схему и завершается) → `core-api`, `llm-service`, `ingestion-service` → `tei` (первый старт ~10 минут, качает BGE-M3) → `retrieval-service` → `web`. `tei-rerank` нужен только поиску (`retrieval-service`), для ingestion его можно не поднимать. `ingestion-service` ждёт только старта `llm-service`; эмбеддинги догоняются, когда `tei` healthy. Если поднимаете оба TEI на узком по RAM Docker: сначала `tei-rerank`, после healthy — `tei`.

### Сбор и обработка (без поиска и без reranker)

```bash
COMPOSE_BAKE=0 docker compose up -d postgres redis tei llm-service ingestion-service
```

`tei-rerank` не нужен: эмбеддинги идут в `tei` (`/embed`), реранкер — только в `retrieval-service`. Без `tei` сбор и навыки работают, `EMBED` ждёт подъёма энкодера.

### Минимальный UI-стек без TEI

```bash
COMPOSE_BAKE=0 docker compose up --build postgres redis migrate core-api llm-service ingestion-service web
```

### С телефона по локальной сети

В `.env` добавь адрес Mac к разрешённым: `WEB_ORIGIN=http://localhost:3000,http://192.168.1.39:3000`, затем `docker compose up -d core-api`. Сайт откроется на `http://192.168.1.39:3000`. По http браузер телефона не даёт микрофон: звонок работает, но фразы надо печатать.

Для микрофона нужен https. В `.env` задай `LAN_HOST=192.168.1.39`, добавь `https://192.168.1.39:3443` в `WEB_ORIGIN` и выполни `docker compose --profile lan up -d https`. Сайт откроется на `https://192.168.1.39:3443`, телефон один раз предупредит о сертификате: он выдан самим стендом. Наружу ничего не открывается.

### Голос

Контейнер `speech` (образ Speaches) распознаёт речь и озвучивает ответы в Call. Модели лежат в томе `speech-models`, недостающие core-api докачивает при первом обращении, около 1 ГБ. `docker compose up -d speech` поднимает его отдельно. Без него звонок работает текстом: «Type instead».

### Один прогон вручную

`ingestion-service` слушает только внутри сети Compose, запрос идёт из контейнера с внутренним токеном:

```bash
docker compose exec ingestion-service node -e "fetch('http://127.0.0.1:4003/internal/v1/runs',{method:'POST',headers:{'content-type':'application/json','X-Internal-Token':process.env.INTERNAL_API_TOKEN},body:JSON.stringify({source:'PRACA_BY',jobType:'INCREMENTAL'})}).then(r=>r.text()).then(console.log)"
```

Тело: `{ "source": "<RABOTA_BY|GSZ|HABR_CAREER|PRACA_BY|LINKEDIN|INDEED>", "jobType": "<INCREMENTAL|LIVENESS|RECONCILE|EXTRACT_SKILLS|EMBED|GRAPH>" }`. Ответ `202` — запись прогона; статус — `GET /internal/v1/runs/<id>`. Выключенный источник отвечает `400` с именем переменной, которую нужно включить. `GRAPH` (импорт ESCO и пересчёт графа навыков) принимает любой источник — он только записывается в журнал. Объём одного прогона ограничен `INGEST_LIMIT` (по умолчанию 2000), `RECONCILE` читает в 5 раз больше.

### Пайплайны (пока `ingestion-service` запущен)

Для каждого включённого источника — свои непрерывные цепочки BullMQ: сбор, живость, сверка, извлечение навыков и эмбеддинги. Следующий тик ставится сразу после предыдущего; если делать было нечего — пауза 250 мс (не cron). До **трёх** источников обрабатываются параллельно (`INGEST_PIPELINE_CONCURRENCY` / `SKILL_PIPELINE_CONCURRENCY`).

Ручной `POST /internal/v1/runs` по-прежнему доступен. Job с фиксированным id не дублируется, пока прошлый ждёт или идёт.

### Переменные ingestion-service

| Переменная | По умолчанию | Смысл |
|---|---|---|
| `SKILL_EXTRACTION_ENABLED` | `true` | Запускает очередь `EXTRACT_SKILLS` |
| `SKILL_EXTRACTION_USE_LLM` | `false` | `true` — пачки по 5 вакансий в `llm-service`; `false` — лексика ESCO + TEI (BGE-M3) |
| `SKILL_LINK_USE_TEI` | `false` при local extract | TEI на каждую поверхность в каскаде привязки; см. ADR-060 |
| `PAUSE_GRAPH_DURING_SKILL_BACKFILL` | `true` | Не гонять `GRAPH`, пока много вакансий без навыков (ADR-061) |
| `SKILL_BACKFILL_GRAPH_PAUSE_MIN` | `500` | Порог pending для паузы `GRAPH` |
| `TEI_SPARSE_URL` | _(пусто)_ | BGE-M3 sparse weights; нужен TEI с `m3_sparse` (не cls-only BGE-M3), см. ADR-063 |
| `LLM_DAILY_BUDGET` | `200` | Только при `SKILL_EXTRACTION_USE_LLM=true`: вызовов в сутки (UTC), счётчик в Redis |
| `SOURCE_RABOTA_BY_ENABLED`, `SOURCE_GSZ_ENABLED`, `SOURCE_HABR_CAREER_ENABLED`, `SOURCE_PRACA_BY_ENABLED` | `true` | Источники 1–4 |
| `SOURCE_LINKEDIN_ENABLED` | `false` | Гостевые страницы LinkedIn. По умолчанию **выкл.** (Cloudflare/медленно); см. Wiki/03 §1.3.1 |
| `SOURCE_INDEED_ENABLED` | `false` | Indeed. По умолчанию **выкл.** (403 Cloudflare, низкая скорость); см. Wiki/03 §1.3.1 |
| `SOURCE_LINKEDIN_DAILY_CAP`, `SOURCE_INDEED_DAILY_CAP` | `150`, `100` | Суточный лимит HTTP-запросов к источнику |
| `ESCO_HOST_DIR` | `./data/esco` | Папка с CSV ESCO v1.1.1 на хосте; монтируется в `/app/esco` только для чтения |
| `ESCO_DIR` | `/app/esco` | Путь внутри контейнера; без CSV импорт пропускается |

### Оценка (глава 4)

Запросы — `benchmark/queries.json` (30 штук, набор Hira). Оценки релевантности пишет автор в `benchmark/qrels.json`, модель их не ставит. Прогон не вызывает LLM: намерение собирается из текста запроса, различия абляций — только в поиске.

```bash
export INTERNAL_API_TOKEN=...   # то же значение, что в .env; скрипт .env сам не читает
npm run eval -- --config 1a
npm run eval --               # все 11 конфигураций
npm run eval:pool             # qrels-pool.json — 100 пар для ручной разметки
```

Инструкция разметки и сравнения конфигов: [benchmark/LABELING.md](benchmark/LABELING.md).

Sparse offline (если TEI не отдаёт BGE-M3 lexical weights): `benchmark/scripts/embed_sparse_bgem3.py` + `requirements-sparse.txt`.

Строки `0`, `2` (MiniLM) и `1b`, `1c` (разреженный BGE-M3) требуют колонок из миграции `AblationVectors` и заполненных векторов. MiniLM поднимается отдельно, чтобы не делить память с BGE-M3:

```bash
# в .env: TEI_MINILM_URL=http://tei-minilm:80
COMPOSE_BAKE=0 docker compose --profile ablation up -d tei-minilm
```

Пока `qrels.json` пуст, в `benchmark/results/` будут списки id и латентность, без nDCG.

### Сбор корпуса

Один прогон ограничен `INGEST_LIMIT` (по умолчанию 2000). Поднимите лимит и оставьте `ingestion-service` включённым: сбор, embed и навыки крутятся сами без cron. LinkedIn и Indeed лучше не включать: их страницы вакансий запрещены `robots.txt` или закрыты.

```bash
# в .env, затем пересоздать ingestion-service
INGEST_LIMIT=5000
SKILL_EXTRACTION_ENABLED=true
LLM_DAILY_BUDGET=200

COMPOSE_BAKE=0 docker compose up -d ingestion-service
```

Импорт ESCO — из `ESCO_HOST_DIR` (по умолчанию `./data/esco`); без CSV импорт пропускается. Статус прогона — `GET /internal/v1/runs/<id>` или логи контейнера.

Рекомендуемый порядок: `postgres redis tei` → дождаться **healthy** у `tei` → `docker compose build ingestion-service` после обновления кода → `ingestion-service`. После рестарта ingestion сиротские `RUNNING` в `ingestion_runs` помечаются `FAILED`.

### Как тратить меньше LLM

- По умолчанию `SKILL_EXTRACTION_USE_LLM=false`: навыки с корпуса без OpenRouter, нужен `TEI_EMBED_URL` (dense-чанки; привязка имён — SQL, без TEI на каждое имя).
- `SKILL_EXTRACTION_ENABLED=false` — навыки не извлекаются вовсе; эмбеддинги и поиск работают (эмбеддинг не ждёт навыков).
- `SKILL_EXTRACTION_USE_LLM=true` + `LLM_DAILY_BUDGET=20` — потолок вызовов в сутки; на исчерпании тик останавливается до завтра.
- Ответ `429` от llm-service останавливает текущий тик; цепочка продолжается после короткой паузы. Вакансия, на которой модель трижды ошиблась, больше не берётся.
- Ручной прогон `EXTRACT_SKILLS` и фоновая цепочка не обрабатывают один источник одновременно (advisory lock).

## Лицензия

[Apache License 2.0](LICENSE).
