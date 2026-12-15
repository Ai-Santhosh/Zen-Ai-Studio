/* The class for the teacher dashboard. Every request needs the teacher key,
   set in Cloudflare as the secret TEACHER_KEY, 12 characters or more. */
import { json, ready, read, random, lock, same, sha, USERNAME, KEY } from '../../lib/store.js';

async function guard(request, env) {
  if (!env.DB || !env.TEACHER_KEY || env.TEACHER_KEY.length < 12) return json({ error: 'The dashboard is not set up yet. It needs a teacher key of 12 characters or more.' }, 503);
  const given = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!given || !same(await sha(given), await sha(encodeURIComponent(env.TEACHER_KEY)))) return json({ error: 'Wrong teacher key.' }, 401);
  await ready(env.DB);
  return null;
}
export async function onRequestGet({ request, env }) {
  const stop = await guard(request, env);
  if (stop) return stop;
  const { results } = await env.DB.prepare('SELECT username, name, progress, created, updated FROM users ORDER BY name').all();
  const students = results.map(({ progress, ...u }) => {
    const p = JSON.parse(progress);
    for (const w of Object.values(p.work)) delete w.cfg;   // the dashboard does not need their settings
    return { ...u, ...p };
  });
  return json({ now: Date.now(), students });
}
// A new password for a student who forgot theirs. It also signs them out everywhere.
export async function onRequestPost({ request, env }) {
  const stop = await guard(request, env);
  if (stop) return stop;
  const b = await read(request), username = String((b && b.username) || ''), key = String((b && b.key) || '');
  if (!USERNAME.test(username) || !KEY.test(key)) return json({ error: 'Wrong username or key.' }, 400);
  const salt = random(16);
  const row = await env.DB.prepare('UPDATE users SET salt = ?2, hash = ?3, fails = 0, locked = 0 WHERE username = ?1 RETURNING username').bind(username, salt, await lock(salt, key)).first();
  if (!row) return json({ error: 'No such student.' }, 404);
  await env.DB.prepare('DELETE FROM sessions WHERE username = ?1').bind(username).run();
  return json({ ok: true });
}
// Removes a student and their progress for good.
export async function onRequestDelete({ request, env }) {
  const stop = await guard(request, env);
  if (stop) return stop;
  const username = new URL(request.url).searchParams.get('username') || '';
  if (!USERNAME.test(username)) return json({ error: 'Wrong username.' }, 400);
  await env.DB.prepare('DELETE FROM sessions WHERE username = ?1').bind(username).run();
  await env.DB.prepare('DELETE FROM users WHERE username = ?1').bind(username).run();
  return json({ ok: true });
}
