/* Signs a student in. Ten wrong passwords in a row pause that username for 5 minutes. */
import { json, ready, read, lock, same, begin, passOf, USERNAME, KEY } from '../../lib/store.js';
const TRIES = 10, PAUSE = 5 * 60e3;

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Accounts are not set up yet.' }, 503);
  const b = await read(request), username = String((b && b.username) || '').trim().toLowerCase(), key = String((b && b.key) || '');
  const wrong = () => json({ error: 'Wrong username or password.' }, 401);
  if (!USERNAME.test(username) || !KEY.test(key)) return wrong();
  await ready(env.DB);
  const u = await env.DB.prepare('SELECT * FROM users WHERE username = ?1').bind(username).first();
  if (u && u.locked > Date.now()) return json({ error: 'Too many wrong tries. Wait 5 minutes, or ask your mentor to reset your password.' }, 429);
  const ok = same(await lock(u ? u.salt : 'nobody', key), u ? u.hash : '0'.repeat(64));
  if (!u) return wrong();
  if (!ok) {
    await env.DB.prepare('UPDATE users SET locked = CASE WHEN fails + 1 >= ?2 THEN ?3 ELSE 0 END, fails = CASE WHEN fails + 1 >= ?2 THEN 0 ELSE fails + 1 END WHERE username = ?1').bind(username, TRIES, Date.now() + PAUSE).run();
    return wrong();
  }
  if (u.fails || u.locked) await env.DB.prepare('UPDATE users SET fails = 0, locked = 0 WHERE username = ?1').bind(username).run();
  return json({ user: { username, name: u.name }, progress: JSON.parse(u.progress), pass: await passOf(env.DB, username) }, 200, await begin(request, env.DB, username));
}
