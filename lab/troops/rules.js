// Troops: a small test of "you lead the red suits, the dungeon leads the black ones".
const T = (() => {
  const ROOMS = 5, FLOORS = 3, TARGET = [32, 40, 50], HP = 20;
  let uid = 1;
  const card = (suit, v, x = {}) => ({ id: uid++, suit, v, ...x });
  const red = c => c.suit === '♦' || c.suit === '♥';
  const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const HEROES = { J: { suit: '♥', v: 11, hero: 'J' }, Q: { suit: '♥', v: 10, hero: 'Q' }, K: { suit: '♦', v: 10, hero: 'K' }, A: { suit: '♦', v: 14, hero: 'A' } };
  function newRun(r = Math.random) {
    const deck = [];
    for (const u of '♣♠') for (let v = 2; v <= 14; v++) deck.push(card(u, v));
    for (const u of '♦♥') for (let v = 2; v <= 10; v++) deck.push(card(u, v));
    const s = { r, deck, hp: HP, line: [null, null, null], floor: -1, freed: [], log: [], phase: 'room', kills: 0 };
    nextFloor(s); return s;
  }
  function nextFloor(s) {
    s.floor++; s.points = 0; s.room = []; s.n = 0; s.fled = false; s.phase = 'room';
    s.line.forEach(c => { if (c) { c.lim = null; if (red(c) && c.suit === '♥') c.left = c.v; } }); // rested between floors
    const held = new Set(s.line.filter(Boolean).map(c => c.id));
    s.pile = shuffle(s.deck.filter(c => !held.has(c.id)), s.r); s.pile.forEach(c => { c.lim = null; c.left = c.v; });
    if (s.first) { const k = s.pile.findIndex(c => c.id === s.first); s.pile.unshift(s.pile.splice(k, 1)[0]); s.first = null; } // no room in the line: it waits in the first room
    deal(s);
  }
  function deal(s) {
    while (s.room.length < 4) { const c = s.pile.shift(); c.slot = [0, 1, 2, 3].find(k => !s.room.some(o => o.slot === k)); s.room.push(c); }
    s.n++; s.taken = 0; s.drunk = false;
    if (s.n > 1 && s.line.some(c => c && c.hero === 'Q')) heal(s, 2);
  }
  const heal = (s, n) => { const h = Math.min(n, HP - s.hp); s.hp += h; return h; };
  const has = (s, v) => s.room.some(c => c && !red(c) && c.v === v);
  // an enemy's strength right now: clubs gang up, a King rallies everyone else
  const power = (s, c) => c.v + (c.suit === '♣' && s.room.some(o => o !== c && o.suit === '♣') ? 1 : 0) + (s.room.some(o => o !== c && !red(o) && o.v === 13) ? 1 : 0);
  const edge = (s, d) => d.v + (d.hero !== 'K' && s.line.some(o => o && o.hero === 'K') ? 2 : 0);
  const mustFirst = (s, c) => c.v !== 11 && s.room.some(o => o !== c && !red(o) && o.v === 11);
  // what would happen: d is a diamond in your line, or null for fists
  function fight(s, c, d) {
    const p = power(s, c);
    if (mustFirst(s, c)) return { no: 'The Jack guards the others. Fight it first.' };
    if (d && d.suit !== '♦') return { no: 'Hearts guard you. They don\'t strike.' };
    if (d && d.hero === 'A') return { dmg: 0, you: 0, p };
    if (d && d.lim != null && p > d.lim) return { no: `Too big. This one hits ${d.lim} or lower now.` };
    const dmg = Math.max(0, p - (d ? edge(s, d) : 0));
    let rest = dmg; const hits = [];
    for (const h of s.line) if (rest && h && h.suit === '♥' && (c.suit === '♣' || h.hero === 'J')) { const k = Math.min(rest, h.left); hits.push([h, k]); rest -= k; }
    return { dmg, you: rest, hits, p, join: !!d && p === edge(s, d) };
  }
  function kill(s, c, d) {
    const f = fight(s, c, d); if (f.no) return f;
    (f.hits || []).forEach(([h, k]) => { h.left -= k; if (h.left <= 0) { s.line[s.line.indexOf(h)] = null; h.fell = true; } });
    s.hp -= f.you; s.points += c.v; s.kills++;
    s.room.splice(s.room.indexOf(c), 1);
    if (d) {
      if (d.hero === 'A' || c.v === 14) s.line[s.line.indexOf(d)] = null; else d.lim = f.p;
      d.wins = (d.wins || 0) + 1; if (d.wins % 3 === 0 && !d.hero) { d.v++; d.up = (d.up || 0) + 1; f.vet = d; }
    }
    if (f.join) { // an even fight: the loser changes sides
      c.was = c.suit; c.suit = c.was === '♣' ? '♦' : '♥'; c.v = Math.min(c.v, 10); c.lim = null; c.left = c.v; f.joined = c;
      const i = s.line.indexOf(null); if (i >= 0) s.line[i] = c; else s.pile.push(c);
    }
    if (s.hp <= 0) { s.hp = 0; s.phase = 'lost'; f.dead = true; s.killer = c; return f; }
    took(s); return f;
  }
  function recruit(s, c, i) { s.room.splice(s.room.indexOf(c), 1); s.line[i] = c; c.left = c.v; c.lim = null; took(s); return {}; }
  const canDrink = s => !s.drunk && !has(s, 12);
  function drink(s, c) { // from the room or from your line; one a room
    const own = s.line.indexOf(c), n = canDrink(s) ? heal(s, own >= 0 ? c.left : c.v) : 0; if (own >= 0 && !canDrink(s)) return { no: has(s, 12) ? 'Not while a Queen stands.' : 'One drink a room.' };
    s.drunk = true; if (own >= 0) s.line[own] = null; else { s.room.splice(s.room.indexOf(c), 1); took(s); } return { heal: n };
  }
  function toss(s, c) { s.room.splice(s.room.indexOf(c), 1); took(s); return {}; }
  function took(s) { s.taken++; if (s.room.length <= 1) { if (s.n >= ROOMS) s.phase = s.points >= TARGET[s.floor] ? (s.floor + 1 >= FLOORS ? 'won' : 'prize') : 'missed'; else { s.fled = false; deal(s); s.dealt = true; } } }
  const canFlee = s => !s.taken && !s.fled && s.phase === 'room' && s.n < ROOMS;
  function flee(s) { s.pile.push(...shuffle(s.room.splice(0), s.r)); s.n--; deal(s); s.fled = true; }
  const prizes = s => shuffle(Object.keys(HEROES).filter(k => !s.freed.includes(k)), s.r).slice(0, 2);
  function free(s, k) { s.freed.push(k); const c = card(HEROES[k].suit, HEROES[k].v, { hero: k }); s.deck.push(c); const i = s.line.indexOf(null); if (i >= 0) s.line[i] = c; else s.first = c.id; nextFloor(s); }
  function forge(s, ids) { s.deck.forEach(c => { if (ids.includes(c.id)) { c.v += 2; c.up = (c.up || 0) + 2; } }); nextFloor(s); }
  return { ROOMS, FLOORS, TARGET, HP, HEROES, newRun, nextFloor, red, power, edge, fight, kill, recruit, drink, toss, canFlee, flee, prizes, free, forge, canDrink, has, mustFirst };
})();
if (typeof module !== 'undefined') module.exports = T;
