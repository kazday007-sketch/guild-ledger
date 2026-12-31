// node lab/rules.test.js
const R = require('./rules.js'), assert = require('assert');
const C = (suit, v) => ({ id: `${suit}-${v}`, suit, v, kind: { spades: 'monster', clubs: 'monster', diamonds: 'weapon', hearts: 'potion' }[suit] });
const setup = (room, pile = [], o = {}) => Object.assign(R.start(1), { room, pile, ...o });
let s = R.start(5); assert.equal(s.pile.length, 40); assert.equal(new Set([...s.pile, ...s.room].map(c => c.id)).size, 44); assert.equal(R.monstersLeft(s).length, 26);
// weapon: blocks its number, and only hits as high as its last kill
s = setup([C('diamonds', 7), C('spades', 10), C('clubs', 11), C('clubs', 10)], [C('spades', 2), C('spades', 3), C('spades', 4)]);
R.take(s, 0); assert.equal(R.take(s, 1, true).dmg, 3); assert.equal(R.take(s, 2, true), null); assert.ok(R.bladeWorks(s, s.room[3]));
let e = R.take(s, 2, false); assert.equal(e.dmg, 11); assert.equal(s.hp, 6); assert.ok(e.newRoom); assert.equal(s.room[3].id, 'clubs-10'); assert.equal(e.dealt.length, 3);
// a new weapon drops the old one with its kills
s = setup([C('diamonds', 3), null, null, null], [], { weapon: C('diamonds', 9), kills: [C('spades', 4)] }); e = R.take(s, 0); assert.equal(e.dropped.length, 2); assert.equal(R.limit(s), null);
// one potion a room, never past 20
s = setup([C('hearts', 5), C('hearts', 6), C('spades', 2), C('spades', 3)], [], { hp: 10 }); R.take(s, 0); assert.equal(s.hp, 15); e = R.take(s, 1); assert.equal(s.hp, 15); assert.ok(e.wasted);
s = setup([C('hearts', 5), null, null, null], [], { hp: 18 }); R.take(s, 0); assert.equal(s.hp, 20); assert.equal(s.over, 'out');
// fleeing: untouched rooms only, never twice running, and the cards come back
s = R.start(9); const first = s.room.map(c => c.id); assert.ok(R.flee(s)); assert.deepEqual(s.pile.slice(-4).map(c => c.id), first); assert.equal(R.flee(s), null); for (let i = 0; i < 3; i++) { s.hp = 20; R.take(s, i, false); } assert.ok(R.canFlee(s)); s.hp = 20; R.take(s, 0, false); assert.ok(!R.canFlee(s));
// death, and every run ends
s = setup([C('spades', 14), null, null, null], [], { hp: 14 }); R.take(s, 0, false); assert.equal(s.over, 'dead');
for (let n = 0; n < 500; n++) { s = R.start(n); let g = 0; while (!s.over) { s.hp = 20; if (g % 7 === 0) R.flee(s); R.take(s, s.room.findIndex(Boolean), false); assert.ok(++g < 80); } assert.equal(s.over, 'out'); assert.equal(s.pile.length, 0); }
console.log('rules ok');
