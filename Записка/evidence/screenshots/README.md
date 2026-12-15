# UI screenshots (16:9)

Захват: `node ../capture-ui-screenshots.mjs` из каталога `Записка/evidence` (нужен локальный `playwright` в `node_modules`).

- Viewport **1920×1080**, `deviceScaleFactor: 2` → файлы **3840×2160** PNG.
- Открывать приложение как **http://localhost:3000** (не `127.0.0.1`), иначе API на `localhost:4000` не совпадает с origin.

| Файл | Экран |
|------|--------|
| `ui-01-chat-empty.png` | Пустой чат |
| `ui-02-library.png` | Библиотека |
| `ui-03-favorites-empty.png` | Избранное (пусто) |
| `ui-04-login.png` | Вход |
| `ui-05-register.png` | Регистрация |
| `ui-06-settings-appearance.png` | Настройки — оформление |
| `ui-07-settings-profile.png` | Профиль |
| `ui-08-settings-memory.png` | Память |
| `ui-09-settings-billing.png` | Тарифы |
| `ui-10-call.png` | Голосовой вызов |

Соответствие рис. 4–10 из записки — в конце отчёта агента в чате.