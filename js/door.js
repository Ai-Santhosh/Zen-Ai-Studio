/* The sign-in page's live demo: a bot gets it wrong, one setting changes, and it gets it right.
   Plays once through, then rests. Touching it, or typing in the form, hands over control. */
(function () {
  const { $, $$, esc } = STUDIO.ui;
  const CASES = [
    { app: 'Health claims', ask: 'I bought my policy 3 months ago. Is my surgery covered?', set: 'Answer from', off: 'Memory', on: 'The policy', bad: 'Yes! You are covered from day one.', why: 'Made up', good: 'Not yet. Your policy has a 24-month waiting period for this surgery.', ok: 'Right, from the policy' },
    { app: 'Trip planner', ask: 'Find me a flight to Goa under ₹6,000.', set: 'Ask before paying', off: 'Off', on: 'On', bad: 'Done! I booked one for ₹14,000.', why: 'Paid without asking', good: 'I found one at ₹4,890. Shall I book it?', ok: 'Right, and it asked first' },
    { app: 'Order help', ask: 'My food came 70 minutes late. Can I get a refund?', set: 'Temperature', off: '1.0', on: '0.0', bad: 'Sorry, no refund is due. Or maybe ₹500?', why: 'Different every time', good: 'Yes. ₹150 is on its way back to you.', ok: 'Right, same every time' }
  ];
  STUDIO.door = {
    html: `<div class="demo" id="demo"><div class="demo-phone"><p class="demo-app" id="demo-app"></p><p class="demo-ask" id="demo-ask"></p><p class="demo-bot" id="demo-bot"></p><p class="demo-stamp" id="demo-stamp"></p></div>
      <div class="demo-knob"><span id="demo-set"></span><button type="button" role="switch" id="demo-switch"><i id="demo-off"></i><i id="demo-on"></i></button></div>
      <div class="demo-pick">${CASES.map((c, i) => `<button type="button" data-case="${i}">${c.app}</button>`).join('')}</div></div>`,
    start() {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, box = $('#demo');
      let at = 0, on = false, timer = 0;
      const here = () => box.isConnected;
      const paint = fresh => {
        const c = CASES[at];
        box.classList.toggle('fixed', on);
        $('#demo-app').textContent = c.app; $('#demo-ask').textContent = c.ask;
        $('#demo-set').textContent = c.set; $('#demo-off').textContent = c.off; $('#demo-on').textContent = c.on;
        $('#demo-switch').setAttribute('aria-checked', on); $('#demo-switch').setAttribute('aria-label', `${c.set}: ${on ? c.on : c.off}`);
        $('#demo-bot').textContent = on ? c.good : c.bad; $('#demo-stamp').textContent = on ? c.ok : c.why;
        $$('[data-case]', box).forEach((b, i) => b.setAttribute('aria-pressed', i === at));
        if (!calm) for (const id of fresh ? ['#demo-ask', '#demo-bot', '#demo-stamp'] : ['#demo-bot', '#demo-stamp']) { const e = $(id); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }
      };
      const stop = () => { clearTimeout(timer); timer = 0; };
      const later = (ms, f) => { timer = setTimeout(() => { if (here()) f(); }, ms); };
      const turn = () => { on = true; paint(); if (at < CASES.length - 1) later(3600, () => { at++; on = false; paint(true); later(3000, turn); }); };
      $('#demo-switch').onclick = () => { stop(); on = !on; paint(); };
      $$('[data-case]', box).forEach((b, i) => { b.onclick = () => { stop(); at = i; on = false; paint(true); }; });
      $('#door-card').addEventListener('input', stop);
      if (calm) { on = true; paint(); } else { paint(true); later(3000, turn); }
    }
  };
})();
