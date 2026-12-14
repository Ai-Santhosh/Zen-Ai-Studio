/* Small helpers shared by the app and the mission kinds. */
(function () {
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rupees = n => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`;
  STUDIO.ui = { $, $$, esc, rupees };
  STUDIO.kinds = {};
})();
