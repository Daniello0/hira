# Заметки по коду (A2)

Проверено по репозиторию. Чего в файле нет — «код не подтверждает». `.env` не открывался.

## Нельзя писать

- Страницу тарифов, смену плана и цены. В приложении это макет без оплаты; в записку не переносить.
- Что корпус курсовой — шесть источников. Для записки — четыре (ADR-066). LinkedIn и Indeed в тексте корпуса не обсуждать.
- Что nDCG 0,75 — измеренный результат. В снимке 2026-12-01 метрики nDCG нет. Порог ≥ 0,75 в Wiki — цель, не цифра прогона.
- Что есть продакшн-деплой.
- Скриншоты, прогоны и числа, которых нет в снимке и в коде.

## 1. Корпус

Канон для главы 4 — более поздний снимок: `Записка/evidence/benchmark-snapshot-2026-12-01.md`.

Заголовок таблицы: «Метрика (ACTIVE)». Точные значения (между группами цифр — узкий неразрывный пробел U+202F):

- Вакансий: 11 133
- С `embedding` (BGE-M3): 11 133
- С `embedding_minilm`: 11 006 (~98,9%)

Источников в этом файле нет. Состав снимка по площадкам код и снимок не подтверждают. Не выводить доли rabota.by / ГСЗ / Хабр / praca.by из этих 11 133.

Назначение файла: прогоны `npm run eval` и глава 4 на этом корпусе. Ingestion до снимка остановлен.

Черновик `Записка/evidence/benchmark-snapshot-2026-11-29.md`: активных вакансий 11 191. Это не финальная таблица. В записке не подменять им 11 133.

ADR-066 (`Wiki/10-decision-log.md`): корпус записки и главы 4 — rabota.by, ГСЗ, Хабр Карьера, praca.by. LinkedIn и Indeed в таблицы источников не ставить.

Реестр коннекторов: `apps/ingestion-service/src/features/connectors/registry.ts`. В `CONNECTORS` есть все шесть, включая `linkedinConnector` и `indeedConnector`.

Выключатель по умолчанию в самих коннекторах — включено:

- `apps/ingestion-service/src/features/connectors/linkedin/linkedin.connector.ts` — `enabledByDefault: true`
- `apps/ingestion-service/src/features/connectors/indeed/indeed.connector.ts` — `enabledByDefault: true`
- четыре белорусских источника через `sixHourly` в `connector-defaults.ts` — тоже `enabledByDefault: true`

На стенде Compose они не все включены. `docker-compose.yml`, сервис `ingestion-service`:

- `SOURCE_RABOTA_BY_ENABLED`, `SOURCE_GSZ_ENABLED`, `SOURCE_HABR_CAREER_ENABLED`, `SOURCE_PRACA_BY_ENABLED` — по умолчанию `true`
- `SOURCE_LINKEDIN_ENABLED`, `SOURCE_INDEED_ENABLED` — по умолчанию `false`

То же в `.env.example`: `SOURCE_LINKEDIN_ENABLED=false`, `SOURCE_INDEED_ENABLED=false`.

Итог для писателей: коннекторы LinkedIn и Indeed в коде есть; в Compose по умолчанию выключены; в снимке их нет как названных источников. В записке не обсуждать.

## 2. Поисковый стек

`docker-compose.yml`:

- энкодер стенда — сервис `tei`, модель `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`, `--max-batch-tokens` 512
- переранжирование — сервис `tei-rerank`, строка модели `BAAI/bge-reranker-v2-m3`, `--max-batch-tokens` 8192
- `tei-minilm` — тот же MiniLM, профиль `ablation`, не основной сервис

ADR-070 совпадает с Compose: на курсовом стенде MiniLM на `tei` и bge-reranker-v2-m3 на `tei-rerank`. ADR-003: целевая плотная модель — BGE-M3. Это цель, не модель сервиса `tei`. Комментарий Compose: колонка `embedding` (BGE-1024) собрана офлайн; `TEI_EMBED_URL` у ingestion по умолчанию пуст, чтобы MiniLM её не перезаписывал.

Разреженные строки (sparse, 1b/1c) в записку не входят (ADR-064). Код ветки остаётся (`TEI_SPARSE_URL` в Compose пуст по умолчанию). Не описывать sparse как результат эксперимента и не объяснять, почему его нет.

Не писать, что служба векторного представления на стенде — BGE-M3. Подпись «embedding (BGE-M3)» есть только в снимке колонки, не в команде сервиса `tei`.

## 3. Идентификатор LLM

ADR-054 называет `z-ai/glm-5.3-flash`.

- `.env.example`: `OPENROUTER_MODEL=z-ai/glm-5.3-flash`
- `docker-compose.yml`, сервис `llm-service`: `OPENROUTER_MODEL: ${OPENROUTER_MODEL:-z-ai/glm-5.3-flash}`
- `apps/llm-service/src/common/constants/app.constants.ts` хранит имя переменной `OPENROUTER_MODEL`, не идентификатор модели
- `apps/llm-service/src/features/llm/read-llm-config.ts` читает переменную; пустое значение остаётся пустым, маршрут его отвергает. Сервис сам модель не подставляет

`.env` не открывался. В тексте записки идентификатор можно называть по ADR-054 и по умолчанию Compose, не как константу TypeScript.

## 4. Эндпоинты

Только увиденные маршруты. Назначение — по `@ApiOperation` или по комментарию у роутера.

### core-api

Префикс `api/v1` (`apps/core-api/src/configure-http-app.ts`). Исключения: `/health`, `/health/ready`.

Живость и готовность, `apps/core-api/src/features/health/health.controller.ts`:

- GET `/health` — процесс жив
- GET `/health/ready` — зависимости доступны

Сессия, `apps/core-api/src/features/auth/auth.controller.ts`:

- POST `/api/v1/auth/register` — регистрация и сессия
- POST `/api/v1/auth/login` — вход
- POST `/api/v1/auth/refresh` — поворот refresh-токена
- POST `/api/v1/auth/logout` — отзыв refresh-токена
- GET `/api/v1/auth/me` — текущий пользователь

Чаты, `apps/core-api/src/features/chat/chat.controller.ts`:

- GET `/api/v1/chats` — список чатов
- POST `/api/v1/chats` — создать чат
- POST `/api/v1/chats/claim-guest` — перенести гостевой чат в аккаунт
- GET `/api/v1/chats/:chatId` — один чат
- PATCH `/api/v1/chats/:chatId` — переименовать или архивировать
- DELETE `/api/v1/chats/:chatId` — удалить чат
- GET `/api/v1/chats/:chatId/messages` — список сообщений
- DELETE `/api/v1/chats/:chatId/messages/:messageId` — удалить сообщение
- POST `/api/v1/chats/:chatId/messages/:messageId/revert` — откатить чат к сообщению

Ход чата и поиск, `apps/core-api/src/features/search-orchestrator/search.controller.ts`:

- POST `/api/v1/search` — поиск без чата
- POST `/api/v1/chats/:chatId/messages` — отправить сообщение (поток SSE)

Вызов, `apps/core-api/src/features/call/call.controller.ts`:

- POST `/api/v1/calls` — начать вызов
- POST `/api/v1/calls/:id/turns` — ход вызова (поток SSE)
- POST `/api/v1/calls/:id/end` — завершить вызов

Память, `apps/core-api/src/features/memory/memory.controller.ts`:

- GET `/api/v1/memory` — список фактов
- PATCH `/api/v1/memory/:id` — правка факта
- DELETE `/api/v1/memory/:id` — забыть один факт
- DELETE `/api/v1/memory` — забыть все факты
- PATCH `/api/v1/settings/memory` — выключатель межчатовой памяти

Библиотека, `apps/core-api/src/features/library/document.controller.ts`:

- POST `/api/v1/documents/read` — прочитать вложение чата
- GET `/api/v1/documents` — список файлов
- GET `/api/v1/documents/:id` — один файл
- POST `/api/v1/documents` — создать документ
- PATCH `/api/v1/documents/:id` — обновить документ
- DELETE `/api/v1/documents/:id` — удалить документ

Речь, `apps/core-api/src/features/speech/speech.controller.ts`:

- POST `/api/v1/speech/transcribe` — распознать фразу
- POST `/api/v1/speech/synthesize` — озвучить текст

Профиль, `apps/core-api/src/features/profile/profile.controller.ts`:

- GET `/api/v1/profile` — профиль
- PUT `/api/v1/profile` — обновить профиль
- GET `/api/v1/profile/skills` — навыки профиля
- POST `/api/v1/profile/skills` — добавить навык
- DELETE `/api/v1/profile/skills/:skillId` — убрать навык
- GET `/api/v1/profile/suggestions` — предложения навыков
- POST `/api/v1/profile/suggestions/:id/accept` — принять предложение
- POST `/api/v1/profile/suggestions/:id/dismiss` — отклонить предложение

Избранное и подборки:

- GET/POST `/api/v1/favorites`, PATCH/DELETE `/api/v1/favorites/:id` — `favorite.controller.ts` (список, сохранить вакансию, правка, удаление)
- GET/POST `/api/v1/collections`, PATCH/DELETE `/api/v1/collections/:id` — `collection.controller.ts`

Прочее:

- PUT `/api/v1/billing/plan` — сменить тариф (`billing.controller.ts`)
- GET `/api/v1/vacancies/:id` — карточка вакансии; GET `.../similar` — похожие; GET `.../skill-gap` — разрыв навыков (`vacancy.controller.ts`)
- GET `/api/v1/locations` — поиск локаций
- GET `/api/v1/skills` — поиск навыков
- POST `/api/v1/feedback` — голос по показанной вакансии
- GET `/api/v1/admin/ingestion/runs` — список прогонов сбора, роль ADMIN. Экрана администратора в `apps/web` нет

### retrieval-service

Декораторов Nest нет. Монтирование: `apps/retrieval-service/src/app.ts`.

- GET `/health`, GET `/health/ready` — живость и готовность
- POST `/internal/v1/search` — поиск (`search.router.ts`)
- POST `/internal/v1/similar` — похожие вакансии (`vacancy.router.ts`)
- POST `/internal/v1/skill-gap` — разрыв навыков (`vacancy.router.ts`)

### llm-service

Декораторов Nest нет. `app.ts` монтирует `/health` и `/internal/v1`. Маршруты — `llm.router.ts`.

- GET `/health`, GET `/health/ready`
- POST `/internal/v1/understand` — разбор запроса
- POST `/internal/v1/generate` — ответ потоком SSE
- POST `/internal/v1/extract-skills` — навыки из вакансий
- POST `/internal/v1/summarize-chat` — сжатие чата
- POST `/internal/v1/extract-memory` — факты из диалога
- POST `/internal/v1/parse-resume` — разбор резюме
- POST `/internal/v1/speak` — синтез речи
- POST `/internal/v1/transcribe` — распознавание речи
- POST `/internal/v1/read-image` — чтение картинки

### ingestion-service

Декораторов Nest нет. `app.ts`: `/health` и `/internal/v1`. Маршруты — `runs.router.ts`.

- GET `/health`, GET `/health/ready`
- POST `/internal/v1/runs` — запустить прогон сбора
- GET `/internal/v1/runs` — список прогонов
- GET `/internal/v1/runs/:id` — один прогон
- POST `/internal/v1/reindex` — переиндексация

## 5. Поведения

Каждый пункт — один подтверждающий путь. Нет файла — «код не подтверждает».

- Регистрация и JWT. Есть. `apps/core-api/src/features/auth/auth.controller.ts` (`POST register`). Токен HS256, в claims нет email: `apps/core-api/src/features/auth/access-token.service.ts`.
- Чат SSE. Есть. `POST /api/v1/chats/:chatId/messages`, `text/event-stream`: `apps/core-api/src/features/search-orchestrator/search.controller.ts`. Клиент: `apps/web/src/features/chat/chat-stream.ts`.
- Память и выключатель. Есть. Факты и `PATCH /api/v1/settings/memory` (`crossChatMemory`): `apps/core-api/src/features/memory/memory.controller.ts`. В ход факты попадают, только если выключатель включён, тариф разрешает память и ход просит `useMemory`: `apps/core-api/src/features/memory/turn-context.service.ts`. Экран: `apps/web/src/app/(app)/settings/memory/page.tsx`. На Free `crossChatMemory: false` — включить нельзя без смены тарифа (`packages/contracts/src/common/dto/billing/plan-limits.ts`).
- Библиотека PDF / md / txt. Есть. Форматы `PDF`, `MD`, `TXT`: `packages/contracts/src/common/enums/document-format.enum.ts`. Создание: JSON для Markdown и текста, multipart PDF резюме: `apps/core-api/src/features/library/document.controller.ts`. PDF в редакторе только для чтения: `apps/web/src/features/library/document-editor.tsx`. Экран: `apps/web/src/app/(app)/library/page.tsx`. После PDF резюме код вызывает разбор и предлагает навыки (`createPdf` в том же контроллере).
- Голосовой вызов внутри веб-приложения. Есть. `apps/core-api/src/features/call/call.controller.ts`, экран `apps/web/src/app/(app)/call/page.tsx`. На Free `call: false` (`plan-limits.ts`). Отдельного телефонного клиента нет.
- Избранное. Есть. `apps/core-api/src/features/favorite/favorite.controller.ts`, экран `apps/web/src/app/(app)/favorites/page.tsx`.
- Страница тарифов без платежа. Есть. Текст экрана: смена сразу, оплаты нет — `apps/web/src/features/billing/billing-plans.tsx`. Единственный вызов — `PUT /api/v1/billing/plan`: `apps/web/src/features/billing/billing-api.ts`. Платёжного провайдера в этом вызове нет. Цены в долларах заданы константой `PLAN_PRICES` в `plan-limits.ts` — это подписи, не списание.
- Язык интерфейса английский. Есть. `<html lang="en">`, комментарий «The product UI is English»: `apps/web/src/app/layout.tsx`. Ответ на языке последней реплики зашит в системные промпты: `apps/llm-service/src/features/llm/llm.constants.ts` («Always answer in the language of the latest user message»). Это ADR-028.
- Лимиты ADR-029. Частично. Демо: `DEMO_SEARCH_LIMIT = 3` и `DEMO_CHAT_LIMIT = 1` — `apps/core-api/src/features/auth/auth.constants.ts` и `apps/core-api/src/features/chat/chat.constants.ts`. Тройка — на жизнь сессии, счётчик не сбрасывается (`search-quota.service.ts`). У демо списывается почти каждый отвеченный ход, не только поиск (`turn-quota.ts`, `isChargeable`). У зарегистрированного отдельного потолка числа чатов в этих константах нет. Поиски в день берутся из тарифа, не из одной цифры 20: Free 20, Pro 100, Max 500 (`plan-limits.ts`). `REGISTERED_SEARCH_LIMIT = 20` — значение по умолчанию аргумента, оркестратор передаёт лимит тарифа.

## 6. Не описывать как сделанное

- MCP. Файлов с таким именем нет. Код не подтверждает.
- Автоотклик. Код не подтверждает.
- Уведомления о новых вакансиях (почта, web-push). Код не подтверждает.
- Кабинет работодателя. Код не подтверждает. Слово employer в парсерах — поле компании на карточке вакансии, не кабинет.
- Продакшн-деплой, Kubernetes, CI. Манифестов Kubernetes и workflow не найдено. Есть `docker-compose.yml` и Dockerfile для локального стенда. Это не продакшн.
- Подтверждение email. Потока нет. Колонка `emailVerifiedAt` есть и больше нигде в `apps/core-api/src` не читается: `apps/core-api/src/features/user/user.entity.ts`. Не писать, что почта подтверждается.
- Админский интерфейс. Эндпоинт списка прогонов есть (см. §4). Страницы admin в `apps/web` нет. Не описывать кабинет администратора.
- Мобильное приложение. Отдельного клиента нет. Есть веб-манифест `display: standalone` (`apps/web/src/app/manifest.ts`) и регистрация service worker — установка того же сайта. Не называть это мобильным приложением.

## 7. Расхождения Wiki и кода

Увиденные, не догадки.

1. `Wiki/00-vision-and-scope.md` §4: «Агрегация вакансий из шести источников». ADR-066 в той же Wiki: в записке четыре источника. Код: шесть коннекторов; Compose по умолчанию включает четыре и выключает LinkedIn/Indeed. Снимок источники не перечисляет.
2. ADR-056: LinkedIn и Indeed выключены в Compose. Compose это подтверждает. В объектах коннекторов `enabledByDefault: true`. Без переменной окружения `isSourceEnabled` их включит (`registry.ts`).
3. ADR-029 и §4: у зарегистрированного 20 поисковых запросов в день. Код: 20 только у Free; Pro — 100, Max — 500 в сутки. Демо: 3 хода на сессию, не «3 поиска в день»; поиск у зарегистрированного списывается только для поисковых намерений.
4. ADR-003 называет целевой энкодер BGE-M3. Рабочий сервис `tei` в Compose — MiniLM (ADR-070). Оба утверждения в Wiki есть; путать их в записке нельзя. Снимок помечает колонку `embedding` как BGE-M3 при том, что сервис `tei` этой моделью не запущен.
5. §4 описывает межчатовую память и голосовой вызов как часть курсовой, без тарифного запрета. Код закрывает оба на Free и открывает на Pro и Max. Смена тарифа на экране Billing идёт без оплаты.
6. ADR-054: пустой `OPENROUTER_MODEL` в Compose подставляется идентификатором. Compose так и делает. Сам `llm-service` пустую переменную не заменяет на `z-ai/glm-5.3-flash`.
