# TaskFlow API (Cloudflare Workers + D1)

Навчальний REST API для TaskFlow: реєстрація, сесії, власні записи, синхронізація дошки.
Один Worker обслуговує `/api` і статичні файли клієнта з `../taskflow-demo/dist`.
Публікація навчальна: не використовуйте справжні паролі та особисті дані.

## Локальний запуск

```
cd ../taskflow-demo && npm ci && npm run build
cd ../taskflow-api && npm ci
npx wrangler d1 migrations apply taskflow-db --local
npm run local
```

Адреса: http://127.0.0.1:8787. Тести в іншому терміналі: `npm test`.

## Публікація

```
npm test
npx wrangler deploy --dry-run
npm run release
```

`release` збирає клієнт, застосовує міграції до хмарної D1 і розгортає Worker.

## Автентифікація

- Пароль: 12-128 символів, у базі лише ключ scrypt (N=16384, r=8, p=5) і випадкова сіль.
- Токен сесії: 32 випадкові байти, діє 8 годин, у базі лише SHA-256.
- Приватні запити: заголовок `Authorization: Bearer <token>`.
- Вхід: до 5 невдалих спроб для пари email + IP, далі 429 на 15 хвилин.

## Маршрути

| Метод | URL | Успіх | Помилки |
|---|---|---|---|
| GET | /api/health | 200 `{"ok":true}` | |
| POST | /api/auth/register | 201 `{token, user}` | 400, 409 |
| POST | /api/auth/login | 200 `{token, user}` | 400, 401, 429 |
| GET | /api/auth/me | 200 `{id, email}` | 401 |
| POST | /api/auth/logout | 200 `{"ok":true}` | 401 |
| GET | /api/tasks, /api/projects | 200, масив власних записів | 401 |
| POST | /api/tasks, /api/projects | 201, новий запис | 400, 401, 404 |
| GET | /api/tasks/:id, /api/projects/:id | 200 | 401, 404 |
| PUT | /api/tasks/:id, /api/projects/:id | 200, оновлений запис | 400, 401, 404 |
| PATCH | /api/tasks/:id/status | 200 `{"ok":true}`, тіло `{status, version}` | 400, 401, 404, 409 |
| DELETE | /api/tasks/:id, /api/projects/:id | 200 `{"ok":true}` | 401, 404, 409 |

`status_version` рахує зміни статусу. Застаріла версія дає 409, повтор уже виконаної зміни - 200.
Чужий запис завжди повертає 404. Проєкт із завданнями не видаляється (409).

## Структура

- `migrations/` - 0001 таблиці, 0002 користувачі, сесії та власник, 0003 спроби входу, 0004 версія статусу
- `src/index.js` - маршрути, `src/auth.js` - облікові записи і сесії
- `src/status.js` - зміна статусу з перевіркою версії
- `src/resources.js` - CRUD з перевіркою власника, `src/http.js` - відповіді та перевірки
- `tests/` - перевірки автентифікації та версій статусу
