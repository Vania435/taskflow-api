# TaskFlow API (Cloudflare Workers + D1)

Навчальний REST API для TaskFlow. Проєкти і завдання зберігаються в базі Cloudflare D1.
API ще не має авторизації, тому запускається лише локально і не публікується (`wrangler deploy` не виконувати).

## Локальний запуск

```
npm ci
npx wrangler d1 migrations apply taskflow-db --local
npx wrangler dev
```

Адреса: http://localhost:8787. CORS дозволено для http://localhost:5173 і http://127.0.0.1:5173.

## Маршрути

| Метод | URL | Успіх | Помилки |
|---|---|---|---|
| GET | /api/health | 200 `{"status":"ok","database":"connected"}` | |
| GET | /api/projects | 200 `{"data":[...]}` | |
| GET | /api/tasks | 200 `{"data":[...]}`, фільтри `?status=` і `?q=` | 400 |
| GET | /api/projects/:id, /api/tasks/:id | 200 `{"data":{...}}` | 404 |
| POST | /api/projects, /api/tasks | 201, новий запис з UUID | 400, 415 |
| PUT | /api/projects/:id, /api/tasks/:id | 200, оновлений запис | 400, 404, 415 |
| DELETE | /api/projects/:id, /api/tasks/:id | 204 без тіла | 404 |
| GET | /api/statistics | 200, кількість завдань за статусами | |

Поля проєкту: `name` (1-100), `description`.
Поля завдання: `title` (1-150), `description`, `status` (todo, in_progress, done), `priority` (low, medium, high), `projectId`.
Після видалення проєкту його завдання залишаються з `projectId = null`.

## Структура

- `migrations/0001_initial.sql` - таблиці projects і tasks
- `src/d1-api.js` - маршрути, валідація, запити до D1
- `src/index.js` - точка входу Worker
