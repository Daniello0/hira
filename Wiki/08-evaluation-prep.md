# Подготовка к бенчмарку и главе 4

Статус: черновик · Последнее обновление: 2026-12-06

Пошаговый порядок для автора. Детали метрик и абляций — в [08-evaluation.md](08-evaluation.md); решения — ADR-013, ADR-057, ADR-062.

---

## Фаза A. Корпус и индексы (инфраструктура)

1. **Docker:** `postgres`, `redis`, **`tei`** (MiniLM-384, ADR-070), **`tei-rerank`**, `ingestion-service`, `retrieval-service` — healthy.
2. **Ablation-векторы** (не прод-поиск, только гл. 4, ADR-064):
   - По умолчанию `TEI_MINILM_URL=http://tei:80` в Compose; профиль `tei-minilm` не обязателен.
   - **MiniLM:** очередь `EMBED` пишет `embedding_minilm` (`embed-ablation.ts`). Строки **0, 2** бенчмарка.
   - **Sparse (1b/1c):** не заполняем и не ждём — исключено из курсовой оценки (ADR-064).
3. **Проверка в БД:** `COUNT(*) WHERE embedding_minilm IS NOT NULL` на `vacancies` (ориентир ~99%+ ACTIVE).
4. **Снимок:** `pg_dump -Fc` → `benchmark/snapshots/`; метаданные — `Записка/evidence/benchmark-snapshot-*.md`. Финальный снимок — после ablation embed и (по желанию) паузы ingestion.

---

## Фаза B. Сервисы для eval

1. Поднять **retrieval-service** (порт `4001`), **postgres** с заморожённым или текущим корпусом.
2. Экспорт `INTERNAL_API_TOKEN` (то же, что в `.env`).
3. Пробный вызов: `npm run eval -- --config 2` (dense MiniLM) — в `benchmark/results/` появится JSON. Строка **3** (BGE) — `eval -- --config 3` только при отдельном BGE `tei` (вне ADR-070).

---

## Фаза C. Пул кандидатов и qrels (100 пар)

**Пошаговая инструкция для автора:** [benchmark/LABELING.md](../benchmark/LABELING.md).

**Что происходит автоматически**

- `benchmark/queries.json` — 30 текстов запросов (уже в репо).
- `npm run eval` (или будущий подкоманда пула) для каждого запроса дергает `POST /internal/v1/search` под **разными опциями абляции** и собирает id вакансий (top-8 на конфигурацию). Объединение id — **пул кандидатов** на запрос (ориентир до ~30 id на запрос).

**Что делаете вы**

1. Из пула выбираете **100 пар** `(queryId, vacancyId)` — субвыборка (ADR-062): например ~3–4 пары на запрос или равномерно по 5 категориям запросов.
2. Для каждой пары открываете карточку вакансии (UI или `GET /vacancies/{id}`) и ставите оценку **0–3** в `benchmark/qrels.json` в массив `judgments`:
   - `queryId`, `vacancyId`, `grade`
3. **Слепая разметка:** не смотреть, какая конфигурация нашла id; порядок пар — случайный (список можно перемешать заранее).
4. Повторный `npm run eval -- --config …` — в отчёте появляются **nDCG/MRR** только по размеченным парам; в записке указать малую мощность (100 пар).

**Чего не делаем:** LLM не ставит оценки; агенты не заполняют qrels за автора.

---

## Фаза D. Таблица абляций и текст

1. Прогнать все нужные конфиги (`npm run eval` без LLM, `SearchIntent` из текста запроса).
2. Собрать Markdown-таблицу из `benchmark/results/`.
3. Отдельно — латентность p95, функциональные сценарии §6 в [08-evaluation.md](08-evaluation.md).

---

## Чеклист «можно писать гл. 4»

- [ ] `embedding` и `embedding_minilm` достаточны для строк **0, 2**; sparse не требуется (ADR-064).
- [ ] Зафиксирован дамп и его id в evidence.
- [x] В `qrels.json` **100/100** (2026-12-01).
- [x] Снимок `hira-benchmark-eval-2026-12-01.dump` + `benchmark-snapshot-2026-12-01.md`.
- [x] Полный `npm run eval` — `eval-run-2026-12-01.md` (rerank TEI на момент прогона выкл.).
- [ ] Повтор eval с healthy `tei-rerank` для строк **7, 8** (рекомендуется).