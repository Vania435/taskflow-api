// Запуск: у першому терміналі npx wrangler dev, у другому npm test.
// Кожен запуск створює нові тестові акаунти у локальній базі.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.API_URL ?? 'http://localhost:8787/api';
const run = Date.now();
const password = 'Lab-only-pass-2026!';
const A = { email: `test-a-${run}@example.test`, password };
const B = { email: `test-b-${run}@example.test`, password };
const ctx = {};

async function call(method, path, { token, data } = {}) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(data ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  return { status: response.status, body: await response.json(), headers: response.headers };
}

const task = extra => ({
  title: 'Task A', description: 'Lab', status: 'todo',
  priority: 'medium', projectId: null, ...extra,
});

function scenario(name, expected, action, check) {
  test(name, async t => {
    const r = await action();
    t.diagnostic(`HTTP ${r.status}`);
    assert.equal(r.status, expected);
    check?.(r);
  });
}

scenario('1. Реєстрація нового email', 201,
  () => call('POST', '/auth/register', { data: A }),
  r => { ctx.first = r.body.token; assert.match(r.body.token, /^[a-f0-9]{64}$/); });
scenario('2. Повторна реєстрація того ж email', 409,
  () => call('POST', '/auth/register', { data: A }));
scenario('3. Вхід з неправильним паролем', 401,
  () => call('POST', '/auth/login', { data: { ...A, password: 'wrong-password-1' } }));
scenario('4. Вхід з правильним паролем', 200,
  () => call('POST', '/auth/login', { data: A }),
  r => { ctx.a = r.body.token; ctx.idA = r.body.user.id; });
scenario('5. GET /tasks без токена', 401, () => call('GET', '/tasks'));
scenario('6. GET /auth/me з tokenA', 200,
  () => call('GET', '/auth/me', { token: ctx.a }),
  r => assert.deepEqual(r.body, { id: ctx.idA, email: A.email }));
scenario('7a. POST /projects з tokenA', 201,
  () => call('POST', '/projects', { token: ctx.a, data: { name: 'Project A' } }),
  r => { ctx.project = r.body.id; });
scenario('7b. POST /tasks з tokenA', 201,
  () => call('POST', '/tasks', { token: ctx.a, data: task({ projectId: ctx.project }) }),
  r => { ctx.task = r.body.id; assert.equal(r.body.owner_id, ctx.idA); });
scenario('8. GET /tasks з tokenB не показує записи A', 200,
  async () => {
    const reg = await call('POST', '/auth/register', { data: B });
    ctx.b = reg.body.token; ctx.idB = reg.body.user.id;
    return call('GET', '/tasks', { token: ctx.b });
  },
  r => assert.deepEqual(r.body, []));
scenario('9. GET чужого завдання', 404,
  () => call('GET', `/tasks/${ctx.task}`, { token: ctx.b }));
scenario('10. PUT чужого завдання', 404,
  () => call('PUT', `/tasks/${ctx.task}`, { token: ctx.b, data: task({ title: 'Hacked' }) }));
scenario('11. DELETE чужого завдання', 404,
  () => call('DELETE', `/tasks/${ctx.task}`, { token: ctx.b }));
scenario('12. POST /tasks з чужим projectId', 404,
  () => call('POST', '/tasks', { token: ctx.b, data: task({ projectId: ctx.project }) }));
scenario('13. PUT власного завдання: статус і пріоритет', 200,
  () => call('PUT', `/tasks/${ctx.task}`, {
    token: ctx.a, data: task({ projectId: ctx.project, status: 'done', priority: 'high' }) }),
  r => { assert.equal(r.body.title, 'Task A'); assert.equal(r.body.status, 'done');
    assert.equal(r.body.priority, 'high'); });
scenario('14. DELETE проєкту із завданням', 409,
  () => call('DELETE', `/projects/${ctx.project}`, { token: ctx.a }));

// Додаткове завдання 3: owner_id від клієнта ігнорується.
scenario('Д3a. POST з owner_id користувача B', 201,
  () => call('POST', '/tasks', { token: ctx.a, data: task({ title: 'Owner test', owner_id: ctx.idB }) }),
  r => { ctx.extra = r.body.id; assert.equal(r.body.owner_id, ctx.idA); });
scenario('Д3b. PUT з owner_id користувача B', 200,
  () => call('PUT', `/tasks/${ctx.extra}`, {
    token: ctx.a, data: task({ title: 'Owner test', owner_id: ctx.idB }) }),
  r => assert.equal(r.body.owner_id, ctx.idA));
scenario('Д3c. Список B залишився порожнім', 200,
  () => call('GET', '/tasks', { token: ctx.b }), r => assert.deepEqual(r.body, []));
scenario('Видалення власного завдання', 200,
  () => call('DELETE', `/tasks/${ctx.extra}`, { token: ctx.a }));
scenario('Відповіді не кешуються', 200,
  () => call('GET', '/tasks', { token: ctx.a }),
  r => assert.equal(r.headers.get('Cache-Control'), 'no-store'));

scenario('15. Вихід з tokenA', 200,
  () => call('POST', '/auth/logout', { token: ctx.a }));
scenario('16. GET /auth/me зі старим tokenA', 401,
  () => call('GET', '/auth/me', { token: ctx.a }));
scenario('17. GET /tasks з вигаданим токеном', 401,
  () => call('GET', '/tasks', { token: 'a'.repeat(64) }));

// Додаткове завдання 2: після п'яти невдалих спроб вхід блокується на 15 хвилин.
test('Д2. Шоста спроба входу блокується', async t => {
  const codes = [];
  let last;
  for (let i = 0; i < 6; i += 1) {
    last = await call('POST', '/auth/login', { data: { ...B, password: 'wrong-password-1' } });
    codes.push(last.status);
  }
  t.diagnostic(`HTTP ${codes.join(', ')}`);
  assert.deepEqual(codes, [401, 401, 401, 401, 401, 429]);
  assert.ok(Number(last.headers.get('Retry-After')) > 0);
  const correct = await call('POST', '/auth/login', { data: B });
  assert.equal(correct.status, 429);
});
