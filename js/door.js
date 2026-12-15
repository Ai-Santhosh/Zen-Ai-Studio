/* The sign-in and sign-up page: a white form card over artwork drawn from the Zen diamond. */
(function () {
  const { $, $$, esc } = STUDIO.ui, { account } = STUDIO;
  // Stacked diamonds around the logo. Each side runs from deep navy at the edge to its own light at the centre.
  // Every layer is whole, so on hover the layers can turn (--a) and shift (--d) over each other without gaps.
  const ART = (() => {
    const R = [3600, 1900, 1350, 980, 730, 560, 440, 350, 284], C = 450, last = R.length - 1;
    const SIDES = [['#062a50', '#12998f'], ['#041a36', '#0a4a88'], ['#05324c', '#1fb866'], ['#06294f', '#2a92d8']];
    const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
    const at = (r, i) => [[C, C - r], [C + r, C], [C, C + r], [C - r, C]][i % 4], diamond = r => `M${at(r, 0)}L${at(r, 1)}L${at(r, 2)}L${at(r, 3)}Z`;
    let defs = '', layers = '';
    R.forEach((r, k) => {
      layers += `<g class="si-layer" style="--a:${Math.max(0, k - 1)};--d:${k}">` + SIDES.map(([deep, light], i) => {
        const t = (k / last) ** 1.35, [x1, y1] = at(r, i), [x2, y2] = at(r, i + 1), flip = k % 2;
        defs += `<linearGradient id="si-g${k}${i}" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"><stop stop-color="${mix(deep, light, Math.min(1, t + (flip ? .16 : 0)))}"/><stop offset="1" stop-color="${mix(deep, light, Math.min(1, t + (flip ? 0 : .16)))}"/></linearGradient>`;
        return `<path fill="url(#si-g${k}${i})" d="M${at(r, i)}L${at(r, i + 1)}L${C},${C}Z"/>`;
      }).join('') + '</g>';
    });
    defs += `<linearGradient id="si-za" x1="0" x2="1"><stop stop-color="#2fd073"/><stop offset="1" stop-color="#0bb24a"/></linearGradient><linearGradient id="si-zb" x1="1" y1="0" x2="0" y2="1"><stop stop-color="#067a5c"/><stop offset="1" stop-color="#034f8c"/></linearGradient><linearGradient id="si-zc" x1="0" x2="1"><stop stop-color="#0067b1"/><stop offset="1" stop-color="#2b9be6"/></linearGradient>`;
    return `<div class="si-stage"><svg viewBox="0 0 900 900" role="img" aria-label="Zen-Ai-Studio"><defs>${defs}</defs>${layers}<g class="si-turned">${layers}</g>
      <g class="si-logo"><path class="plate" fill="#fff" d="${diamond(222)}"/><g transform="translate(378 322) scale(2.25)"><path class="zb" fill="url(#si-zb)" d="M57 9V24L28 40 7 55V40L36 24Z"/><path class="za" fill="url(#si-za)" d="M19 9H57L36 24H4Z"/><path class="zc" fill="url(#si-zc)" d="M45 55H7L28 40H60Z"/></g>
      <text x="450" y="512" text-anchor="middle">Zen-<tspan>Ai</tspan>-Studio</text></g></svg></div>`;
  })();
  // The logo answers the mouse: the layers lean with it, and turn around the logo while it is on the logo.
  function wake(view) {
    const stage = $('.si-stage'), logo = $('.si-logo');
    const lit = on => stage.classList.toggle('lit', on);
    logo.onpointerenter = () => lit(true); logo.onpointerleave = () => lit(false);
    let due = 0;
    view.onpointermove = ev => {
      if (ev.pointerType === 'touch' || due) return;
      due = requestAnimationFrame(() => { due = 0; const b = stage.getBoundingClientRect(); stage.style.setProperty('--x', Math.max(-1, Math.min(1, (ev.clientX - b.left) / b.width * 2 - 1)).toFixed(3)); stage.style.setProperty('--y', (ev.clientY / innerHeight * 2 - 1).toFixed(3)); });
    };
  }
  const EYE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10S4.7 4.5 10 4.5 18.2 10 18.2 10 15.3 15.5 10 15.5 1.8 10 1.8 10Z"/><circle cx="10" cy="10" r="2.5"/><path class="slash" d="M3.5 16.5 16.5 3.5"/></svg>';
  const USERNAME = /^[a-z0-9][a-z0-9._-]{2,23}$/;

  const field = (name, label, attrs, hint = '') => `<div class="si-field"><label for="si-${name}">${label}</label>
      <div class="si-box"><input id="si-${name}" name="${name}" ${attrs} aria-describedby="si-${name}-help">${name === 'password' ? `<button type="button" id="si-see" aria-label="Show password" aria-pressed="false">${EYE}</button>` : ''}</div>
      <p class="si-help" id="si-${name}-help" data-hint="${esc(hint)}">${hint}</p></div>`;

  // note: { text, bad }. done(firm) runs once the student is in.
  function show(view, up, note, done) {
    document.body.classList.add('at-door');
    view.className = 'si';
    if (!$('#si-main')) { view.innerHTML = `${ART}<div class="si-brand"><span class="mark" aria-hidden="true"></span>Zen-Ai-Studio</div>
      <section class="si-card"><img src="assets/hcl-guvi.png" alt="HCL GUVI"><div id="si-main"></div></section>`; wake(view); }
    $('#si-main').innerHTML = `<h1>${up ? 'Create your account' : 'Sign in'}</h1><p class="si-sub">${up ? 'Your work is saved to this account, so you can continue on any computer.' : 'Welcome back. Continue where you stopped.'}</p>
      <div class="si-note ${note && !note.bad ? 'info' : ''}" id="si-note" role="alert"${note ? '' : ' hidden'}>${note ? esc(note.text) : ''}</div>
      <form id="door" novalidate>${up ? field('name', 'Full name', 'autocomplete="name" maxlength="40"') : ''}
        ${field('username', 'Username', 'autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24"', up ? '3 to 24 letters, numbers, dots or dashes' : '')}
        ${field('password', 'Password', `type="password" autocomplete="${up ? 'new-password' : 'current-password'}"`, up ? 'At least 8 characters' : '')}
        <button class="si-go" type="submit">${up ? 'Create account' : 'Sign in'}</button></form>
      <p class="si-swap">${up ? 'Already have an account?' : 'New to Zen-Ai-Studio?'} <button type="button" id="si-swap">${up ? 'Sign in' : 'Create an account'}</button></p>
      <p class="si-foot">${up ? 'Your mentor can see your name, username and progress.' : 'Forgot your password? Your mentor can reset it.'}</p>`;

    const form = $('#door'), pass = $('#si-password'), go = $('.si-go');
    const mark = (input, problem) => {
      const help = $(`#${input.id}-help`);
      input.setAttribute('aria-invalid', !!problem); help.classList.toggle('bad', !!problem); help.textContent = problem || help.dataset.hint;
    };
    const say = text => { const n = $('#si-note'); n.className = 'si-note'; n.hidden = !text; n.textContent = text; };
    $('#si-swap').onclick = () => { show(view, !up, null, done); $('#door input').focus(); };
    $('#si-see').onclick = () => { const open = pass.type === 'password'; pass.type = open ? 'text' : 'password'; $('#si-see').setAttribute('aria-pressed', open); $('#si-see').setAttribute('aria-label', open ? 'Hide password' : 'Show password'); };
    for (const i of $$('input', form)) i.oninput = () => { if (i.getAttribute('aria-invalid') === 'true') mark(i, ''); };
    pass.onkeyup = ev => { if (pass.getAttribute('aria-invalid') !== 'true' && ev.getModifierState) $('#si-password-help').textContent = ev.getModifierState('CapsLock') ? 'Caps Lock is on' : $('#si-password-help').dataset.hint; };

    form.onsubmit = async ev => {
      ev.preventDefault();
      const name = up ? form.elements.name.value.trim() : '', username = form.elements.username.value.trim().toLowerCase(), password = pass.value;
      if (up) mark(form.elements.name, name.length < 2 ? 'Enter your full name' : '');
      mark(form.elements.username, !username ? 'Enter your username' : up && !USERNAME.test(username) ? 'Use 3 to 24 letters, numbers, dots or dashes' : '');
      mark(pass, !password ? 'Enter your password' : up && password.length < 8 ? 'Use at least 8 characters' : '');
      say('');
      const wrong = $('[aria-invalid=true]', form); if (wrong) return wrong.focus();
      go.disabled = true; go.classList.add('busy'); go.textContent = up ? 'Creating account' : 'Signing in';
      const r = up ? await account.signUp(name, username, password) : await account.signIn(username, password);
      if (r.firm) return done(r.firm);
      say(r.error); go.disabled = false; go.classList.remove('busy'); go.textContent = up ? 'Create account' : 'Sign in';
    };
  }
  STUDIO.door = { show, leave: () => { document.body.classList.remove('at-door'); $('#view').onpointermove = null; } };
})();
