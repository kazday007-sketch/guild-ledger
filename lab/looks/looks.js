// Three looks for the phone table, laid over the real game. Nothing here changes a rule.
(() => {
  const LOOKS = [['', 'Now'], ['cloth', 'A'], ['ledger', 'B'], ['lantern', 'C']];
  const G = {
    weapon: '<path d="M20 3l1 4-11 11-4-4L17 3zM4 13l7 7M7 17l-4 4" />',
    bare: '<path d="M6 11V8a2 2 0 0 1 4 0V6a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v2a2 2 0 0 1 3 2v3c0 5-3 7-8 7s-7-3-8-6l-1-3c0-2 2-2 3-1l3 3" />',
    heal: '<path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 14.500 12 20 12 20z" class="f" />',
  };
  const ic = k => `<svg class="ci" viewBox="0 0 24 24" aria-hidden="true">${G[k]}</svg>`;
  const old = costTag;
  costTag = c => {
    if (!document.body.dataset.look) return old(c);
    if (c.kind === 'potion') { const h = Math.min(E.potionHeal(s, c), s.maxHp - s.hp); return `<span class="cost ${h ? 'good' : 'none'}" aria-label="Heals ${h}">${ic('heal')}<b>+${h}</b></span>`; }
    if (c.kind !== 'monster') return '';
    const b = E.modes(s, c).filter(m => m !== 'drink').map(m => ({ m, d: fightCost(c, m) })).sort((x, y) => x.d - y.d)[0], dead = b.d >= s.hp && !E.safeFloor(s);
    return `<span class="cost ${dead ? 'dead' : b.d ? '' : 'free'}" aria-label="${b.m === 'bare' ? 'Fists' : 'Weapon'}: lose ${b.d}">${ic(b.m === 'bare' ? 'bare' : 'weapon')}<b>${dead ? 'Dead' : b.d ? '−' + b.d : '0'}</b></span>`;
  };
  const bar = document.createElement('div'); bar.id = 'lookbar'; bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Look');
  // only the room wears a look so far; the other screens stay as they are
  let look = ''; const r0 = render; render = function () { if (look && app0Handy()) document.body.dataset.look = look; else delete document.body.dataset.look; bar.style.display = app0Handy() ? '' : 'none'; r0(); };
  const set = k => {
    look = k; try { localStorage.setItem('sg-look', k); } catch {}
    bar.innerHTML = LOOKS.map(([v, n]) => `<button data-k="${v}" aria-pressed="${v === k}">${n}</button>`).join('');
    if (typeof s !== 'undefined' && !busy) render();
  };
  bar.addEventListener('click', e => { const b = e.target.closest('button'); if (b && !busy) set(b.dataset.k); });
  document.body.appendChild(bar);
  let k = new URLSearchParams(location.search).get('look'); try { k = k ?? localStorage.getItem('sg-look'); } catch {} set(LOOKS.some(l => l[0] === k) ? k : 'cloth');
})();
