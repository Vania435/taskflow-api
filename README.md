# TaskFlow API (навчальний REST API, Cloudflare Workers)

Локальний запуск: `npx wrangler dev` → http://localhost:8787. Дані демонстраційні, без збереження.
Усі відповіді: `Content-Type: application/json; charset=utf-8`, `Cache-Control: no-store`.
CORS дозволено для http://localhost:5173 і http://127.0.0.1:5173.

| Метод | URL | Параметри | Успіх | Помилки |
|---|---|---|---|---|
| GET | /api/health | - | 200 `{"status":"ok","service":"taskflow-api"}` | 405 |
| GET | /api/tasks | `status` (todo/progress/done), `priority` (low/medium/high), `q`, `limit` (1-50), `offset` (>= 0) | 200 `{"data":[...],"total":3,"limit":50,"offset":0}` | 422, 405 |
| GET | /api/tasks/{id} | id - число | 200 `{"data":{...}}` | 404, 405 |
| GET | /api/stats | - | 200 `{"total":3,"byStatus":{"todo":1,"progress":1,"done":1}}` | 405 |
| POST | /api/tasks/validate | JSON-тіло: `title` (1-120), `description` (<= 500), `status`, `priority` | 200 `{"valid":true,"normalized":{...}}` | 400, 422, 405 |
| OPTIONS | /api/... | заголовок Origin | 204 + CORS-заголовки | 403 для чужого Origin |

Приклад запиту:

```
POST /api/tasks/validate
{"title":"Перевірити HTTP API","status":"todo","priority":"high"}
```

Приклад помилки 422:

```
{"error":"Validation Error","fields":{"title":"Назва повинна містити від 1 до 120 символів."}}
```

Невідомий маршрут - 404 `{"error":"Not Found","message":"Маршрут не знайдено."}`.
