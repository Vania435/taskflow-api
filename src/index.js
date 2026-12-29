// Один Worker обслуговує /api і статичні файли клієнта (assets у wrangler.jsonc).
import { HttpError, json } from './http.js';
import { authRoute, currentUser } from './auth.js';
import { resourceRoute } from './resources.js';
import { changeStatus } from './status.js';

const STATUS_ROUTE = /^\/api\/tasks\/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})\/status$/;

export default {
  async fetch(request, env) {
    try {
      const path = new URL(request.url).pathname;
      if (path === '/api/health' && request.method === 'GET') {
        return json({ ok: true });
      }
      if (path.startsWith('/api/auth/')) {
        return await authRoute(request, env.DB, path);
      }
      if (/^\/api\/(tasks|projects)(?:\/|$)/.test(path)) {
        const user = await currentUser(request, env.DB);
        const taskId = path.match(STATUS_ROUTE)?.[1];
        if (taskId) return await changeStatus(request, env.DB, taskId, user.id);
        return await resourceRoute(request, env.DB, path, user.id);
      }
      return json({ error: 'Not found' }, 404);
    } catch (error) {
      if (error instanceof HttpError) {
        return json({ error: error.message }, error.status, error.headers);
      }
      console.error('Request failed', error.name);
      return json({ error: 'Internal server error' }, 500);
    }
  },
};
