// taskflow-api/src/index.js
// Практична робота No 10: усі маршрути /api/health, /api/projects, /api/tasks
// обробляє модуль D1. Демонстраційний API роботи No 9 збережено в історії Git.
import { handleApi } from './d1-api.js';

export default {
  async fetch(request, env) {
    return handleApi(request, env);
  },
};
