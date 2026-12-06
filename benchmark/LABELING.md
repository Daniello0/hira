# Разметка qrels (100 пар)

Краткая инструкция для автора. Подробности: [Wiki/08-evaluation.md](../Wiki/08-evaluation.md) §2, [Wiki/08-evaluation-prep.md](../Wiki/08-evaluation-prep.md).

---

## 1. Что уже есть в репозитории

| Файл | Назначение |
|------|------------|
| `benchmark/queries.json` | 30 запросов бенчмарка (текст + категория) |
| `benchmark/intents.json` | Кэш `SearchIntent` с LLM (**ADR-067**, `npm run eval:intents-init`) |
| `benchmark/qrels-pool.json` | **100 пар** (генерируется `npm run eval:pool`) |
| `benchmark/qrels-labeling.html` | **Разметка в Safari:** карточки, ссылки, кнопки 0–3 |
| `benchmark/qrels.json` | То же для `npm run eval` (скачать из HTML или править в IDE) |
| `benchmark/results/` | Выход `npm run eval` (JSON + Markdown) |

---

## 2. Кэш intent перед eval (ADR-067)

Один раз, при поднятых `llm-service` и ключе OpenRouter:

```bash
export INTERNAL_API_TOKEN=…
export OPENROUTER_MODEL=z-ai/glm-5.3-flash   # опционально, иначе дефолт
npm run build -w @hira/eval
npm run eval:health
npm run eval:intents-init
```

Файл `benchmark/intents.json` коммитят вместе с evidence. `npm run eval` без флага **требует** этот файл. Регрессия standalone: `npm run eval -- --standalone`.

---

## 3. Собрать пул (если ещё нет `qrels-pool.json`)

1. Поднять стек поиска: `postgres`, `tei`, `tei-rerank`, `retrieval-service` (healthy).
2. Из корня репозитория:

```bash
export INTERNAL_API_TOKEN=…   # как в .env, скрипт .env не читает
npm run build -w @hira/eval
npm run eval:pool
```

Скрипт для каждого запроса дергает **BENCHMARK_ABLATIONS** (8 конфигов, без **1b/1c/3** — ADR-064, ADR-070; без реранка **7/8** в пуле) с **top-8**, объединяет id и выбирает **100 пар** round-robin.

---

## 4. Подготовить `qrels.json` (один раз или после нового пула)

```bash
# core-api на :4000 (docker compose) — подтянет title и sourceUrl
npm run build -w @hira/eval
npm run eval:qrels-init
```

Скрипт копирует **100 строк** из `qrels-pool.json` в `benchmark/qrels.json`. Уже проставленные `grade` (числа) при повторном запуске сохраняются.

## 5. Как оценивать (удобно в Safari)

1. После `npm run eval:qrels-init` откройте в Safari файл **`benchmark/qrels-labeling.html`** (двойной клик или *File → Open*).
2. В каждой карточке: прочитайте запрос → **Оригинал вакансии** / **Карточка Hira** → нажмите оценку **0–3**.
3. Внизу **«Скачать qrels.json»** — сохраните файл поверх `benchmark/qrels.json` в репозитории.

Оценки дублируются в `localStorage` браузера (на случай случайного закрытия вкладки).

Альтернатива: править **`qrels.json`** в редакторе (`grade` вместо `null`).

Не смотрите, какая абляция принесла вакансию в пул.

Шкала **0–3** (фиксированная, ADR-013):

| Оценка | Когда ставить |
|--------|----------------|
| **3** | Роль, грейд и ключевые условия из запроса совпадают |
| **2** | Релевантно: роль та же, часть условий не совпадает |
| **1** | Частично: смежная роль или сильное пересечение навыков |
| **0** | Нерелевантно |

---

Пример строки (остальные поля не трогать):

```json
{
  "order": 1,
  "queryId": "q01",
  "queryText": "…",
  "vacancyId": "…",
  "vacancyTitle": "…",
  "sourceUrl": "https://…",
  "openUrl": "http://127.0.0.1:4000/api/v1/vacancies/…",
  "grade": 2
}
```

Цель — **100** строк с числом в `grade` (ADR-062). Поля `note` и `scale` в шапке файла не менять.

---

## 6. Сравнение конфигураций (абляции)

После того как в `qrels.json` есть оценки:

```bash
export INTERNAL_API_TOKEN=…
npm run eval -- --config 3          # одна строка таблицы
npm run eval                        # все конфиги (долго)
```

- **Читать:** `benchmark/results/<timestamp>-<config>.md` — средние nDCG/MRR и число размеченных запросов.
- **Сравнивать:** числа **nDCG@10** между файлами `…-3.md`, `…-6.md`, `…-7.md` и т.д. на **одном и том же** снимке БД.
- **Латентность:** поле `latencyMs` в JSON по каждому запросу; p95 — из выборки или логов `search_logs`.

Конфиги **0, 2** требуют `embedding_minilm`. **1b, 1c** в `npm run eval` недоступны (ADR-064).

Смысл строк таблицы — [Wiki/08-evaluation.md](../Wiki/08-evaluation.md) §3 (например 5→6 — вклад графа, 6→7 — реранк).

---

## 7. Ограничения (честно в записке)

- Автор размечает выдачу своей системы — в тексте: слепая разметка, фиксированная шкала, `qrels.json` в репозитории.
- **100 пар** — пилот; интервалы широкие, формулировки «тенденция», не «статистически доказано».
- LLM **не** ставит `grade`.

---

## 8. Полезные команды

```bash
# Сколько размечено
node -e "const j=require('./benchmark/qrels.json').judgments; console.log(j.filter(r=>typeof r.grade==='number').length)"

# Прогон только BM25
npm run eval -- --config 1a
```

Воспроизводимость: зафиксированный дамп БД (`benchmark/snapshots/…`, см. `Записка/evidence/`).