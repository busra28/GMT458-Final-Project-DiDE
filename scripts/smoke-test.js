'use strict';

const baseUrl = (process.env.TARGET_URL || 'http://localhost:3000').replace(/\/$/, '');
const checks = [
  { path: '/health/live', validate: (body) => body.status === 'alive' },
  { path: '/health/ready', validate: (body) => body.status === 'ready' },
  { path: '/api/config', validate: (body) => typeof body === 'object' && body !== null },
  { path: '/api/public/event_types', validate: (body) => Array.isArray(body) },
];

(async () => {
  let failed = false;
  for (const check of checks) {
    try {
      const response = await fetch(`${baseUrl}${check.path}`, { headers: { Accept: 'application/json' } });
      const text = await response.text();
      let body;
      try { body = JSON.parse(text); } catch { body = text; }
      const passed = response.ok && check.validate(body);
      console.log(`${passed ? 'PASS' : 'FAIL'} ${check.path} -> HTTP ${response.status}`);
      if (!passed) {
        console.error(`  Response: ${text.slice(0, 300)}`);
        failed = true;
      }
    } catch (error) {
      console.error(`FAIL ${check.path} -> ${error.message}`);
      failed = true;
    }
  }
  if (failed) process.exitCode = 1;
})();
