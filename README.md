# TaskFlow API (Cloudflare Workers + D1)

Навчальний REST API для TaskFlow з реєстрацією, сесіями та доступом лише до власних записів.
Запускається локально. Перед публікацією потрібні HTTPS, HttpOnly cookies, захист від CSRF та аудит.

## Локальний запуск

```
npm ci
npx wrangler d1 migrations apply taskflow-db --local
npx wrangler dev
```

Адреса: http://localhost:8787. Клієнт taskflow-demo звертається до API через proxy Vite (`/api`).

Тести (потрібен запущений `npx wrangler dev`): `npm test`.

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
| DELETE | /api/tasks/:id, /api/projects/:id | 200 `{"ok":true}` | 401, 404, 409 |

Чужий запис завжди повертає 404. Проєкт із завданнями не видаляється (409).

## Структура

- `migrations/` - 0001 таблиці, 0002 користувачі, сесії та власник, 0003 спроби входу
- `src/index.js` - маршрути, `src/auth.js` - облікові записи і сесії
- `src/resources.js` - CRUD з перевіркою власника, `src/http.js` - відповіді та перевірки
- `tests/auth.test.mjs` - сценарії 1-17 і додаткові перевірки
