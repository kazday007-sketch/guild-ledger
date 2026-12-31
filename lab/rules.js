// Plain Scoundrel (Zach Gage and Kurt Bieg, 2011), pure rules: no screen, no animation. Used by the lab page only.
// 44 cards: spades and clubs 2 to ace are monsters, diamonds 2 to 10 weapons, hearts 2 to 10 potions. 20 health.
// Each room shows 4 cards. Take 3; the last one stays and 3 new ones join it. Empty the pile and you're out.
(function (root) {
  const KIND = { spades: 'monster', clubs: 'monster', diamonds: 'weapon', hearts: 'potion' }, MAX = 20;
  function rng(a) { return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function start(seed) {
    const r = rng(seed), pile = [];
    for (const suit in KIND) for (let v = 2; v <= (KIND[suit] === 'monster' ? 14 : 10); v++) pile.push({ id: `${suit}-${v}`, suit, v, kind: KIND[suit] });
    for (let i = pile.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pile[i], pile[j]] = [pile[j], pile[i]]; }
    const s = { seed, hp: MAX, pile, room: [null, null, null, null], weapon: null, kills: [], taken: 0, drank: false, justFled: false, fled: [], rooms: 0, over: null, last: null };
    fill(s); return s;
  }
  // New cards into the empty places. Returns [place, card] for each, in the order they're dealt.
  function fill(s) { const dealt = []; s.room.forEach((c, i) => { if (!c && s.pile.length) { s.room[i] = s.pile.shift(); s.fled = s.fled.filter(id => id !== s.room[i].id); dealt.push([i, s.room[i]]); } }); return dealt; }
  const limit = s => s.kills.length ? s.kills[s.kills.length - 1].v : null; // the last monster this weapon killed
  const bladeWorks = (s, c) => !!s.weapon && (limit(s) === null || c.v <= limit(s));
  const cost = (s, c, blade) => blade ? Math.max(0, c.v - s.weapon.v) : c.v;
  const heals = (s, c) => s.drank ? 0 : Math.min(MAX - s.hp, c.v);
  const canFlee = s => !s.over && !s.taken && !s.justFled && s.pile.length > 0;
  const monstersLeft = s => [...s.pile, ...s.room].filter(c => c && c.kind === 'monster');
  // Take the card at a place. `blade`: fight it with your weapon. Returns what happened, for the screen to act out.
  function take(s, i, blade) {
    const c = s.room[i]; if (!c || s.over) return null; const e = { card: c, dmg: 0, heal: 0, dropped: null, dealt: [], newRoom: false };
    if (c.kind === 'monster') { if (blade && !bladeWorks(s, c)) return null; e.blade = !!blade; e.dmg = cost(s, c, blade); s.hp -= e.dmg; if (blade) s.kills.push(c); }
    else if (c.kind === 'weapon') { if (s.weapon) e.dropped = [s.weapon, ...s.kills]; s.weapon = c; s.kills = []; }
    else { e.heal = heals(s, c); e.wasted = s.drank; s.hp += e.heal; s.drank = true; }
    s.room[i] = null; s.taken++; s.last = e;
    if (s.hp <= 0) { s.over = 'dead'; s.killer = c; return e; }
    if (s.taken >= 3 || s.room.every(x => !x)) { s.taken = 0; s.drank = false; s.justFled = false; s.rooms++; e.newRoom = true; e.dealt = fill(s); }
    if (s.room.every(x => !x)) s.over = 'out';
    return e;
  }
  function flee(s) { if (!canFlee(s)) return null; const gone = s.room.filter(Boolean); s.pile.push(...gone); s.fled.push(...gone.map(c => c.id)); s.room = [null, null, null, null]; s.justFled = true; return { gone, dealt: fill(s) }; }
  const api = { MAX, start, take, flee, limit, bladeWorks, cost, heals, canFlee, monstersLeft };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(this);
