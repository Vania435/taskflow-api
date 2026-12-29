// Запуск: у першому терміналі npm run local, у другому npm test.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const base = process.env.API_URL ?? 'http://127.0.0.1:8787/api';
const run = Date.now();
const password = 'Lab-only-pass-2026!';
const ctx = {};

async function call(method, path, token, data) {
  const response = await fetch(base + path, {
    method,
    headers: {
      ...(data ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  return { status: response.status, body: await response.json() };
}
const card = async () => (await call('GET', `/tasks/${ctx.id}`, ctx.a)).body;
const patch = (status, version, token = ctx.a, id = ctx.id) =>
  call('PATCH', `/tasks/${id}/status`, token, { status, version });
const full = extra => ({ title: 'Перевірити мобільну версію', description: '',
  status: 'todo', priority: 'medium', projectId: null, ...extra });

test('С1. Нова картка має status_version = 0', async () => {
  for (const name of ['a', 'b']) {
    const r = await call('POST', '/auth/register', null,
      { email: `status-${name}-${run}@example.test`, password });
    assert.equal(r.status, 201);
    ctx[name] = r.body.token;
  }
  const r = await call('POST', '/tasks', ctx.a, full());
  assert.equal(r.status, 201);
  assert.equal(r.body.status_version, 0);
  ctx.id = r.body.id;
});
test('С2. PATCH з актуальною версією: 200, версія 1', async () => {
  assert.equal((await patch('in_progress', 0)).status, 200);
  const row = await card();
  assert.deepEqual([row.status, row.status_version], ['in_progress', 1]);
});
test('С3. Повтор того самого PATCH: 200, версія не змінилась', async () => {
  assert.equal((await patch('in_progress', 0)).status, 200);
  assert.equal((await card()).status_version, 1);
});
test('С4. Застаріла версія та інший статус: 409, сервер без змін', async () => {
  assert.equal((await patch('done', 0)).status, 409);
  const row = await card();
  assert.deepEqual([row.status, row.status_version], ['in_progress', 1]);
});
test('С5. Чужа картка: 404', async () => {
  assert.equal((await patch('done', 1, ctx.b)).status, 404);
  assert.equal((await card()).status, 'in_progress');
});
test('С6. Без токена 401, некоректні дані 400, інший метод 405', async () => {
  assert.equal((await patch('done', 1, null)).status, 401);
  assert.equal((await patch('bad', 1)).status, 400);
  assert.equal((await patch('done', -1)).status, 400);
  assert.equal((await patch('done', '1')).status, 400);
  assert.equal((await call('GET', `/tasks/${ctx.id}/status`, ctx.a)).status, 405);
});
test('С7. Форма: зміна опису не змінює версію, зміна статусу збільшує', async () => {
  await call('PUT', `/tasks/${ctx.id}`, ctx.a, full({ status: 'in_progress', description: 'Опис' }));
  assert.equal((await card()).status_version, 1);
  await call('PUT', `/tasks/${ctx.id}`, ctx.a, full({ status: 'todo' }));
  assert.equal((await card()).status_version, 2);
});
test('С8. Одночасні різні зміни з однією версією: одна 200, друга 409', async () => {
  const codes = (await Promise.all([patch('in_progress', 2), patch('done', 2)]))
    .map(r => r.status).sort();
  assert.deepEqual(codes, [200, 409]);
  assert.equal((await card()).status_version, 3);
});
test('С9. Видалена картка: 404', async () => {
  assert.equal((await call('DELETE', `/tasks/${ctx.id}`, ctx.a)).status, 200);
  assert.equal((await patch('todo', 3)).status, 404);
});
