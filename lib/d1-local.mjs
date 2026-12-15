/* The parts of Cloudflare D1 that the server code uses, on a local SQLite file. For dev.mjs and the tests. */
import { DatabaseSync } from 'node:sqlite';
export function local(file = ':memory:') {
  const db = new DatabaseSync(file);
  return { prepare(sql) {
    let args = [];
    const st = {
      bind(...a) { args = a; return st; },
      async run() { db.prepare(sql).run(...args); return { success: true }; },
      async all() { return { results: db.prepare(sql).all(...args).map(r => ({ ...r })) }; },
      async first() { const r = db.prepare(sql).get(...args); return r ? { ...r } : null; }
    };
    return st;
  } };
}
