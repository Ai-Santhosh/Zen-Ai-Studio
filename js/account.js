/* Student accounts: sign up, sign in, and saving progress to the server.
   A copy stays in this browser, so a weak network never loses work. */
(function (root) {
  const STUDIO = root.STUDIO = root.STUDIO || {};
  const empty = () => ({ balance: 0, done: {}, work: {} });
  const PASS = 'aistudio.pass.', MENTOR = 'aistudio.mentor', MENTOR_WORK = 'aistudio.mentor.work';
  const USER = 'aistudio.user', COPY = 'aistudio.p.', LOCAL = 'aistudio.v1';
  const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
  const put = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  // Stretches the password here, so the password itself is never sent or stored.
  async function stretch(username, password) {
    const bytes = t => new TextEncoder().encode(t);
    const base = await crypto.subtle.importKey('raw', bytes(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(`zen-ai-studio:${username}`), iterations: 600000 }, base, 256);
    return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // Joins the server's progress with work this browser had not sent yet. Shipped engagements are never lost.
  function join(server, copy) {
    const s = { ...empty(), ...server }, c = copy && copy.unsent ? { ...empty(), ...copy.firm } : null;
    if (!c) return s;
    const done = { ...c.done };
    for (const [id, d] of Object.entries(s.done)) done[id] = { ...d, stars: Math.max(d.stars, done[id] ? done[id].stars : 0) };
    return { done, work: { ...c.work }, balance: Object.values(done).reduce((t, d) => t + d.pay, 0) };
  }

  async function call(path, body, keepalive) {
    let res;
    try { res = await fetch(`api/${path}`, { method: body ? 'POST' : 'GET', headers: body ? { 'content-type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', keepalive: !!keepalive }); }
    catch { return { status: 0, error: 'No connection. Check the network and try again.' }; }
    let data = null; try { data = await res.json(); } catch {}
    return data ? { status: res.status, ...data } : { status: res.status, missing: true, error: 'The server did not answer. Try again in a minute.' };
  }

  const me = { user: null, local: false, mentor: false, pass: { level: 0, day2At: 0, skew: 0 }, onstate: () => {}, onout: () => {}, onpass: () => {} };
  let timer = 0, sent = '', latest = null, busy = false;

  // What is open, by the server's clock: changing this computer's clock opens nothing.
  // It counts on from the server's last answer; only with no server since loading does it use this clock.
  let mark = null;
  me.now = () => (mark ? mark.server + performance.now() - mark.here : Date.now() + me.pass.skew);
  function admit(pass) {
    if (!pass || !me.user) return;
    const was = me.pass; me.pass = { level: pass.level, day2At: pass.day2At, skew: pass.now - Date.now() }; mark = { server: pass.now, here: performance.now() };
    put(PASS + me.user.username, me.pass);
    if (was.level !== me.pass.level || was.day2At !== me.pass.day2At) me.onpass();
  }
  me.check = async () => { if (me.user) { const r = await call('progress'); if (r.user && me.user && r.user.username === me.user.username) admit(r.pass); } };
  // The mentor looking around from the dashboard: every company is open and nothing is saved to an account.
  async function mentor() {
    try {
      if (!sessionStorage.getItem(MENTOR)) return null;
      const key = sessionStorage.getItem('aistudio.teacher') || '', r = await fetch('api/teacher?check=1', { cache: 'no-store', headers: { authorization: `Bearer ${encodeURIComponent(key)}` } });
      if (!r.ok) { sessionStorage.removeItem(MENTOR); return null; }
      me.mentor = true; me.pass = { level: 2, day2At: 0, skew: 0 };
      return { ...empty(), ...JSON.parse(sessionStorage.getItem(MENTOR_WORK) || '{}') };
    } catch { return null; }
  }

  // Opens the saved progress: from the account, or from this browser if the network is down.
  me.start = async () => {
    const look = await mentor(); if (look) return look;
    const r = await call('progress'), known = get(USER);
    if (r.user) return enter(r);
    if (r.status === 200) { put(USER, null); return null; }
    // a plain file server on your own computer has no accounts: play without one
    if (r.missing && ['localhost', '127.0.0.1'].includes(location.hostname)) { me.local = true; me.pass.level = 2; return { ...empty(), ...get(LOCAL) }; }
    if (known) { me.user = known; me.pass = get(PASS + known.username) || me.pass; const c = get(COPY + known.username); me.onstate(false); latest = (c && c.firm) || empty(); again(); return latest; }
    me.problem = r.error;
    return null;
  };
  function enter(r) {
    const copy = get(COPY + r.user.username), firm = join(r.progress, copy);
    me.user = r.user; put(USER, r.user); admit(r.pass); latest = firm; sent = copy && copy.unsent ? '' : JSON.stringify(firm);
    if (!sent) me.save(firm, true); else put(COPY + r.user.username, { firm, unsent: false });
    return firm;
  }

  me.save = (firm, now) => {
    if (me.mentor) { try { sessionStorage.setItem(MENTOR_WORK, JSON.stringify(firm)); } catch {} return; }
    if (me.local) return put(LOCAL, firm);
    if (!me.user) return;
    latest = firm;
    const text = JSON.stringify(firm);
    if (text === sent) return;
    put(COPY + me.user.username, { firm, unsent: true });
    if (now) { clearTimeout(timer); timer = 0; return me.flush(); }
    if (!timer) timer = setTimeout(() => { timer = 0; me.flush(); }, 4000);
  };
  const again = () => { if (!timer) timer = setTimeout(() => { timer = 0; me.flush(); }, 10000); };
  me.flush = async leaving => {
    if (!me.user || !latest) return true;
    if (busy && !leaving) { again(); return false; }
    const text = JSON.stringify(latest), name = me.user.username;
    if (text === sent) return true;
    busy = true;
    const r = await call('progress', { username: name, progress: latest }, leaving);
    busy = false;
    if (!me.user || me.user.username !== name) return false;
    if (r.ok) { admit(r.pass); sent = text; if (JSON.stringify(latest) === text) put(COPY + name, { firm: latest, unsent: false }); else again(); me.onstate(true); return true; }
    if (r.status === 401) { me.user = null; put(USER, null); me.onout('You were signed out. Sign in again: your work is safe in this browser.'); return false; }
    me.onstate(false); again();
    return false;
  };

  me.signUp = async (name, username, password) => finish(await call('signup', { name, username, key: await stretch(username, password) }));
  me.signIn = async (username, password) => finish(await call('signin', { username, key: await stretch(username, password) }));
  const finish = r => (r.user ? { firm: enter(r) } : { error: r.error });
  // Signs out only once everything is saved, then clears this student's copy from a shared computer.
  me.signOut = async () => {
    clearTimeout(timer); timer = 0;
    for (let i = 0; i < 20 && busy; i++) await new Promise(r => setTimeout(r, 100));
    if (!(await me.flush()) || !me.user) return false;
    const r = await call('signout', {});
    if (!r.ok) return false;
    put(COPY + me.user.username, null); put(PASS + me.user.username, null); put(USER, null); me.pass = { level: 0, day2At: 0, skew: 0 }; me.user = null; latest = null; sent = '';
    return true;
  };
  STUDIO.account = me;
  STUDIO.accountTools = { stretch, join };
  if (typeof addEventListener === 'function' && typeof document !== 'undefined') {
    addEventListener('online', () => me.flush());
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') me.flush(true); });
  }
})(typeof window !== 'undefined' ? window : globalThis);
