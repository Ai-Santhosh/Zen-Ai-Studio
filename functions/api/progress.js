/* GET: who is signed in, and their saved progress. POST: save progress. */
import { json, ready, read, who, merge, passOf, start } from '../../lib/store.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Accounts are not set up yet.' }, 503);
  await ready(env.DB);
  const u = await who(request, env.DB);
  return json(u ? { user: { username: u.username, name: u.name }, progress: JSON.parse(u.progress), pass: await passOf(env.DB, u.username) } : { user: null });
}
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Accounts are not set up yet.' }, 503);
  const b = await read(request, 60000);
  if (!b) return json({ error: 'That did not arrive properly.' }, 400);
  await ready(env.DB);
  const u = await who(request, env.DB);
  // the page says whose progress it is: another tab may have signed in as someone else
  if (!u || u.username !== b.username) return json({ error: 'Sign in again to save your progress.' }, 401);
  let pass = await passOf(env.DB, u.username);
  const progress = merge(JSON.parse(u.progress), b.progress, pass);
  if (!pass.day2At && globalThis.STUDIO.gates.started(progress)) { await start(env.DB, u.username, pass.now); pass = await passOf(env.DB, u.username); }
  await env.DB.prepare('UPDATE users SET progress = ?2, updated = ?3 WHERE username = ?1').bind(u.username, JSON.stringify(progress), Date.now()).run();
  return json({ ok: true, pass });
}
