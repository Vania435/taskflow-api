import { HttpError, json, body, text } from './http.js';

const statuses = ['todo', 'in_progress', 'done'];
const priorities = ['low', 'medium', 'high'];

// Назви таблиць і полів беруться лише з цього переліку.
const tables = {
  projects: ['name', 'description'],
  tasks: ['title', 'description', 'status', 'priority', 'projectId'],
};

const UUID = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const ROUTE = new RegExp(`^/api/(tasks|projects)(?:/(${UUID}))?$`);
const ID = new RegExp(`^${UUID}$`);

function choice(value, values) {
  if (!values.includes(value)) throw new HttpError(400, 'Invalid value');
  return value;
}

// Довжини відповідають обмеженням CHECK з міграції 0001.
async function values(db, table, data, owner) {
  const description = text(data.description ?? '', 2000, false);
  if (table === 'projects') return [text(data.name, 100), description];
  const project = data.projectId ?? null;
  if (project !== null) {
    if (typeof project !== 'string' || !ID.test(project)) {
      throw new HttpError(400, 'Invalid project');
    }
    const row = await db.prepare(`SELECT id FROM projects
      WHERE id = ? AND owner_id = ?`).bind(project, owner).first();
    if (!row) throw new HttpError(404, 'Project not found');
  }
  return [text(data.title, 150), description,
    choice(data.status ?? 'todo', statuses),
    choice(data.priority ?? 'medium', priorities), project];
}

// owner завжди приходить із сесії; owner_id з JSON клієнта ігнорується.
export async function resourceRoute(request, db, path, owner) {
  const match = path.match(ROUTE);
  if (!match) throw new HttpError(404, 'Not found');
  const [, table, id = null] = match;
  const fields = tables[table];
  const method = request.method;

  if (method === 'GET' && id === null) {
    const { results } = await db.prepare(`SELECT * FROM ${table}
      WHERE owner_id = ? ORDER BY createdAt DESC, id DESC`).bind(owner).all();
    return json(results);
  }

  if (method === 'GET') {
    const row = await db.prepare(`SELECT * FROM ${table}
      WHERE id = ? AND owner_id = ?`).bind(id, owner).first();
    if (!row) throw new HttpError(404, 'Not found');
    return json(row);
  }

  if (method === 'POST' && id === null) {
    const v = await values(db, table, await body(request), owner);
    const time = new Date().toISOString();
    const columns = ['id', ...fields, 'createdAt', 'updatedAt', 'owner_id'];
    const row = await db.prepare(`INSERT INTO ${table}
      (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})
      RETURNING *`)
      .bind(crypto.randomUUID(), ...v, time, time, owner).first();
    return json(row, 201);
  }

  if (method === 'PUT' && id !== null) {
    const v = await values(db, table, await body(request), owner);
    const assignments = fields.map(f => `${f} = ?`).join(', ');
    const row = await db.prepare(`UPDATE ${table}
      SET ${assignments}, updatedAt = ?
      WHERE id = ? AND owner_id = ? RETURNING *`)
      .bind(...v, new Date().toISOString(), id, owner).first();
    if (!row) throw new HttpError(404, 'Not found');
    return json(row);
  }

  if (method === 'DELETE' && id !== null) {
    if (table === 'projects') {
      const task = await db.prepare(`SELECT id FROM tasks
        WHERE projectId = ? AND owner_id = ? LIMIT 1`).bind(id, owner).first();
      if (task) throw new HttpError(409, 'Project is not empty');
    }
    const result = await db.prepare(`DELETE FROM ${table}
      WHERE id = ? AND owner_id = ?`).bind(id, owner).run();
    if (!result.meta.changes) throw new HttpError(404, 'Not found');
    return json({ ok: true });
  }

  throw new HttpError(405, 'Method not allowed');
}
