// taskflow-api/src/index.js
// Навчальний REST API для TaskFlow. Дані демонстраційні (без БД).

const DEMO_TASKS = [
  {
    id: 1,
    title: 'Підготувати макет інтерфейсу',
    description: 'Перевірити компоненти Framework7',
    status: 'done',
    priority: 'medium',
  },
  {
    id: 2,
    title: 'Реалізувати Kanban-дошку',
    description: 'Налаштувати колонки за статусами',
    status: 'progress',
    priority: 'high',
  },
  {
    id: 3,
    title: 'Перевірити роботу офлайн',
    description: 'Протестувати дані в IndexedDB',
    status: 'todo',
    priority: 'low',
  },
]

const STATUSES = ['todo', 'progress', 'done']
const PRIORITIES = ['low', 'medium', 'high']

const ALLOWED_ORIGINS = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
])

function corsHeaders(origin) {
  const headers = {
    Vary: 'Origin',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
  }
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
  }
  return headers
}

function jsonResponse(data, status, cors, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...cors,
      ...extraHeaders,
    },
  })
}

function methodNotAllowed(cors, allowed) {
  return jsonResponse(
    { error: 'Method Not Allowed', message: 'HTTP-метод не підтримується.' },
    405,
    cors,
    { Allow: allowed },
  )
}

function validateTask(payload) {
  const errors = {}
  const title = typeof payload.title === 'string' ? payload.title.trim() : ''
  const description =
    typeof payload.description === 'string' ? payload.description.trim() : ''
  const status = payload.status ?? 'todo'
  const priority = payload.priority ?? 'medium'

  if (title.length === 0 || title.length > 120) {
    errors.title = 'Назва повинна містити від 1 до 120 символів.'
  }
  if (description.length > 500) {
    errors.description = 'Опис не може перевищувати 500 символів.'
  }
  if (!STATUSES.includes(status)) {
    errors.status = 'Недопустимий статус завдання.'
  }
  if (!PRIORITIES.includes(priority)) {
    errors.priority = 'Недопустимий пріоритет завдання.'
  }

  return {
    errors,
    normalized: { title, description, status, priority },
  }
}

// Додаткове завдання 2: перевірка limit і offset (цілі невід'ємні числа).
function parsePaging(url) {
  const errors = {}
  const read = (name, fallback, max) => {
    const raw = url.searchParams.get(name)
    if (raw === null || raw === '') return fallback
    if (!/^\d+$/.test(raw)) {
      errors[name] = `Параметр ${name} має бути цілим невід'ємним числом.`
      return fallback
    }
    const value = Number(raw)
    if (max !== undefined && (value < 1 || value > max)) {
      errors[name] = `Параметр ${name} має бути від 1 до ${max}.`
    }
    return value
  }
  const limit = read('limit', 50, 50)
  const offset = read('offset', 0)
  return { limit, offset, errors }
}

export default {
  async fetch(request) {
    const url = new URL(request.url)
    const path = url.pathname.replace(/\/+$/, '') || '/'
    const method = request.method.toUpperCase()
    const origin = request.headers.get('Origin')
    const cors = corsHeaders(origin)

    if (method === 'OPTIONS') {
      if (origin && !ALLOWED_ORIGINS.has(origin)) {
        return new Response(null, { status: 403, headers: cors })
      }
      return new Response(null, { status: 204, headers: cors })
    }

    if (path === '/api/health') {
      if (method !== 'GET') return methodNotAllowed(cors, 'GET, OPTIONS')
      return jsonResponse({ status: 'ok', service: 'taskflow-api' }, 200, cors)
    }

    // Додаткове завдання 3: статистика за статусами демонстраційного масиву.
    if (path === '/api/stats') {
      if (method !== 'GET') return methodNotAllowed(cors, 'GET, OPTIONS')
      const byStatus = Object.fromEntries(STATUSES.map((status) => [
        status,
        DEMO_TASKS.filter((task) => task.status === status).length,
      ]))
      return jsonResponse({ total: DEMO_TASKS.length, byStatus }, 200, cors)
    }

    if (path === '/api/tasks') {
      if (method !== 'GET') return methodNotAllowed(cors, 'GET, OPTIONS')
      const status = url.searchParams.get('status')
      const priority = url.searchParams.get('priority')
      const search = (url.searchParams.get('q') ?? '').trim().toLowerCase()
      if (status && !STATUSES.includes(status)) {
        return jsonResponse({ error: 'Validation Error', fields: {
          status: 'Невідомий статус фільтра.',
        } }, 422, cors)
      }
      // Додаткове завдання 1: фільтр за пріоритетом.
      if (priority && !PRIORITIES.includes(priority)) {
        return jsonResponse({ error: 'Validation Error', fields: {
          priority: 'Невідомий пріоритет фільтра.',
        } }, 422, cors)
      }
      const paging = parsePaging(url)
      if (Object.keys(paging.errors).length > 0) {
        return jsonResponse({ error: 'Validation Error', fields: paging.errors }, 422, cors)
      }
      const items = DEMO_TASKS.filter((task) =>
        (!status || task.status === status) &&
        (!priority || task.priority === priority) &&
        (!search || `${task.title} ${task.description}`.toLowerCase().includes(search)),
      )
      const page = items.slice(paging.offset, paging.offset + paging.limit)
      return jsonResponse({
        data: page,
        total: items.length,
        limit: paging.limit,
        offset: paging.offset,
      }, 200, cors)
    }

    const taskRoute = path.match(/^\/api\/tasks\/(\d+)$/)
    if (taskRoute) {
      if (method !== 'GET') return methodNotAllowed(cors, 'GET, OPTIONS')
      const task = DEMO_TASKS.find((item) => item.id === Number(taskRoute[1]))
      if (!task) {
        return jsonResponse({ error: 'Not Found', message: 'Завдання не знайдено.' }, 404, cors)
      }
      return jsonResponse({ data: task }, 200, cors)
    }

    if (path === '/api/tasks/validate') {
      if (method !== 'POST') return methodNotAllowed(cors, 'POST, OPTIONS')
      let payload
      try {
        payload = await request.json()
      } catch {
        return jsonResponse({ error: 'Bad Request', message: 'Некоректний JSON.' }, 400, cors)
      }
      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        return jsonResponse({ error: 'Bad Request', message: 'Очікується JSON-об’єкт.' }, 400, cors)
      }
      const result = validateTask(payload)
      if (Object.keys(result.errors).length > 0) {
        return jsonResponse({ error: 'Validation Error', fields: result.errors }, 422, cors)
      }
      return jsonResponse({ valid: true, normalized: result.normalized,
        message: 'Дані перевірено. Збереження до D1 буде в роботі No 10.' }, 200, cors)
    }

    return jsonResponse({ error: 'Not Found', message: 'Маршрут не знайдено.' }, 404, cors)
  },
}
