/* Makes a student account and signs them in. */
import { json, ready, read, random, lock, begin, empty, passOf, USERNAME, KEY } from '../../lib/store.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Accounts are not set up yet.' }, 503);
  const b = await read(request);
  if (!b) return json({ error: 'That did not arrive properly. Try again.' }, 400);
  const name = String(b.name || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40), username = String(b.username || '').trim().toLowerCase();
  if (name.length < 2) return json({ error: 'Type your name.' }, 400);
  if (!USERNAME.test(username)) return json({ error: 'A username is 3 to 24 letters, numbers, dots or dashes.' }, 400);
  if (!KEY.test(String(b.key || ''))) return json({ error: 'Choose a password of 8 characters or more.' }, 400);
  await ready(env.DB);
  const now = Date.now();
  const { n } = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE created > ?1').bind(now - 36e5).first();
  if (n >= 1000) return json({ error: 'Too many sign ups right now. Try again in an hour.' }, 429);
  const salt = random(16);
  const row = await env.DB.prepare(`INSERT INTO users (username, name, salt, hash, progress, created, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)
    ON CONFLICT(username) DO NOTHING RETURNING username`).bind(username, name, salt, await lock(salt, b.key), JSON.stringify(empty()), now).first();
  if (!row) return json({ error: 'That username is taken. Try another one.' }, 409);
  return json({ user: { username, name }, progress: empty(), pass: await passOf(env.DB, username) }, 200, await begin(request, env.DB, username));
}
