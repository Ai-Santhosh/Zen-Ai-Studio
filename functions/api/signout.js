import { json, ready, end } from '../../lib/store.js';
export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ ok: true });
  await ready(env.DB);
  return json({ ok: true }, 200, await end(request, env.DB));
}
