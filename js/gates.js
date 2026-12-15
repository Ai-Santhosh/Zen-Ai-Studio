/* What a student may open. Companies open one by one, in board order. Day 2 waits for all of Day 1,
   and for 9:00 am Indian time on the day after the student started. The mentor can open more:
   pass.level 1 opens Day 2, 2 opens every company. The server uses this same file. */
(function (root) {
  const STUDIO = root.STUDIO = root.STUDIO || {}, IST = 5.5 * 36e5, DAY = 864e5;
  const day = d => STUDIO.board.filter(e => e.day === d).map(e => e.mission);

  // 9:00 am in India on the day after this moment. 0 while the student has not started.
  const day2At = started => (started ? (Math.floor((started + IST) / DAY) + 1) * DAY + 9 * 36e5 - IST : 0);
  const started = p => Object.keys(p.done).length > 0 || Object.values(p.work).some(w => w.runs > 0);

  // '' when open, or what it is waiting for: the mission id to ship first, 'day1', 'start' or 'time'
  function waits(id, p, pass, now) {
    const e = STUDIO.board.find(x => x.mission === id);
    if (!e) return 'unknown';
    if (pass.level === 2 || p.done[id] || (p.work[id] && p.work[id].runs > 0)) return '';
    const list = day(e.day), i = list.indexOf(id);
    if (i > 0) return p.done[list[i - 1]] ? '' : list[i - 1];
    if (e.day === 1 || pass.level === 1) return '';
    if (!pass.day2At) return 'start';
    if (now < pass.day2At) return 'time';
    return day(1).every(x => p.done[x]) ? '' : 'day1';
  }
  // Drops anything sent for a company that was not open yet. Both sides are already cleaned.
  function admit(saved, sent, pass, now) {
    const done = {}, work = {}, sofar = { done: { ...saved.done }, work: saved.work };
    for (const { mission: id } of STUDIO.board) {
      if (waits(id, sofar, pass, now)) continue;
      if (sent.done[id]) { done[id] = sent.done[id]; sofar.done[id] = sent.done[id]; }
      if (sent.work[id]) work[id] = sent.work[id];
    }
    return { done, work };
  }
  STUDIO.gates = { waits, admit, day2At, started };
})(typeof window !== 'undefined' ? window : globalThis);
