/* The sign-in and sign-up page: the form on the left, the programme on the right. */
(function () {
  const { $, $$, esc } = STUDIO.ui, { account } = STUDIO;
  const PROGRAMME = [
    ['Day 1', 'Foundations and retrieval', ['Model selection, sampling and cost', 'Structured output and validation', 'Embeddings and vector search', 'Retrieval-augmented generation', 'Document pipelines for RAG']],
    ['Day 2', 'Agents and production', ['Hybrid search and reranking', 'Tool-calling agents', 'Multi-agent orchestration', 'MCP, guardrails and evaluation', 'Deployment, caching and load']],
    ['Further practice', '', ['Retrieval from the live web', 'Natural-language access to SQL']]
  ];
  const EYE = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M1.8 10S4.7 4.5 10 4.5 18.2 10 18.2 10 15.3 15.5 10 15.5 1.8 10 1.8 10Z"/><circle cx="10" cy="10" r="2.5"/><path class="slash" d="M3.5 16.5 16.5 3.5"/></svg>';
  const USERNAME = /^[a-z0-9][a-z0-9._-]{2,23}$/;

  const field = (name, label, attrs, hint = '') => `<div class="si-field"><label for="si-${name}">${label}</label>
      <div class="si-box"><input id="si-${name}" name="${name}" ${attrs} aria-describedby="si-${name}-help">${name === 'password' ? `<button type="button" id="si-see" aria-label="Show password" aria-pressed="false">${EYE}</button>` : ''}</div>
      <p class="si-help" id="si-${name}-help" data-hint="${esc(hint)}">${hint}</p></div>`;

  // note: { text, bad }. done(firm) runs once the student is in.
  function show(view, up, note, done) {
    document.body.classList.add('at-door');
    view.className = 'si';
    if (!$('#si-main')) view.innerHTML = `<section class="si-form"><header><span class="si-brand"><span class="mark" aria-hidden="true"></span>Zen-Ai-Studio</span><img src="assets/hcl-guvi.png" alt="HCL GUVI"></header><div id="si-main"></div></section>
      <aside class="si-side"><div><h2>Design, test and ship LLM systems that hold up in production.</h2>
        <p class="si-lead">An applied programme of twelve working engagements.</p>
        <div class="si-days">${PROGRAMME.map(([day, theme, items]) => `<section><h3>${day}${theme ? `<span>${theme}</span>` : ''}</h3><ul>${items.map(t => `<li>${t}</li>`).join('')}</ul></section>`).join('')}</div></div></aside>`;
    $('#si-main').innerHTML = `<h1>${up ? 'Create your account' : 'Sign in'}</h1><p class="si-sub">${up ? 'Your work is saved to this account, so you can continue on any computer.' : 'Use your Zen-Ai-Studio account.'}</p>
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
  STUDIO.door = { show, leave: () => document.body.classList.remove('at-door') };
})();
