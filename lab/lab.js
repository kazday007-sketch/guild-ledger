// Scapegrace, one dungeon: plain Scoundrel on a table you can touch. A test page, separate from the game.
// rules.js decides everything; this file only shows it. The test for every animation here: does it show a rule or a
// consequence? Art comes from ../assets. Built with Phaser 3 (phaser.min.js, MIT).
{
const A = /\/lab\//.test(location.pathname) ? '../assets/' : 'assets/';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // no shaking or flashing
const $ = id => document.getElementById(id), box = $('game'), R = Rules;
const W = 780, H = Math.round(Phaser.Math.Clamp(W * box.clientHeight / box.clientWidth, 1000, 1700));
const rank = v => ({ 11: 'jack', 12: 'queen', 13: 'king', 14: 'ace' })[v] || v;
const rnd = Phaser.Math.FloatBetween, clamp = Phaser.Math.Clamp;
let mute = false, line = '';
const say = t => { if (t === line) return; line = t; $('say').style.opacity = 0; setTimeout(() => { $('say').innerHTML = `<span>${line}</span>`; $('say').style.opacity = 1; }, 130); };
const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
for (const [f, file, w] of [['Grenze', 'grenze-gotisch-600', '100 900'], ['Alegreya', 'alegreya-400', '400']]) { const ff = new FontFace(f, `url(${A}fonts/${file}.woff2)`, { weight: w }); document.fonts.add(ff); ff.load().catch(() => {}); }

// Where things live. The table reads top to bottom: what's coming (pile), what's here (room), what you have (blade, you).
const S = Math.min(.56, (H - 262) / 1800), CW = 400 * S, CH = 600 * S;
const ROW = CH + 56, TOP = 8 + CH / 2, X0 = W - 24 - CW * 1.5 - 22, SPOT = [0, 1, 2, 3].map(i => ({ x: X0 + (i % 2) * (CW + 22), y: TOP + (i > 1 ? ROW : 0) }));
const PILE = { x: (X0 - CW / 2) / 2 + 4, y: TOP - 30, s: S * .62 }, BAR = TOP + ROW + CH / 2 + 84, LOW = H - 22 - CH / 2, TIP = LOW - CH / 2 - 34;
const BLADE = { x: 24 + CW / 2, y: LOW, right: 505 }, YOU = { x: 645, y: LOW }, GONE = { x: -260, y: LOW };

class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    const L = this.load; L.on('progress', p => { line = ''; $('say').textContent = `Shuffling… ${Math.round(p * 100)}%`; });
    L.image('back', A + 'cards/vintage/back.webp'); L.image('table', A + 'tables/act1-crypt.webp'); L.image('emblem', A + 'icons/emblem-goat.webp');
    for (const s of ['spades', 'clubs', 'diamonds', 'hearts']) for (let v = 2; v <= (/s.*des|clubs/.test(s) ? 14 : 10); v++) L.image(`${s}-${v}`, `${A}cards/vintage/${s}-${v}.webp`);
    ['neutral', 'worried', 'impressed', 'pleased', 'disapproving'].forEach(k => L.image('goat-' + k, `${A}portraits/goat-${k}.webp`));
    ['break', 'coins', 'deal', 'equip', 'flee', 'flip', 'hurt', 'met', 'potion', 'punch', 'slash', 'stamp', 'toll'].forEach(k => L.audio(k, `${A}sfx/${k}.mp3`));
  }
  create() {
    const tex = (k, w, h, f) => { const t = this.textures.createCanvas(k, w, h); f(t.getContext()); t.refresh(); };
    tex('glow', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    tex('spark', 34, 6, g => { const r = g.createLinearGradient(0, 0, 34, 0); r.addColorStop(0, 'rgba(255,150,50,0)'); r.addColorStop(1, '#fff4c8'); g.fillStyle = r; g.fillRect(0, 1, 34, 4); });
    tex('drop', 14, 18, g => { g.fillStyle = '#c4161c'; g.beginPath(); g.ellipse(7, 10, 5, 7, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,190,180,.8)'; g.fillRect(4, 6, 2, 5); });
    tex('shadow', 460, 660, g => { g.filter = 'blur(16px)'; g.fillStyle = '#000'; g.fillRect(34, 34, 392, 592); });
    tex('red', 128, 256, g => { g.scale(1, 2); const r = g.createRadialGradient(64, 64, 34, 64, 64, 92); r.addColorStop(0, 'rgba(150,0,0,0)'); r.addColorStop(1, 'rgba(170,8,4,.95)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
    tex('coin', 256, 256, g => { const em = this.textures.get('emblem').getSourceImage(); g.fillStyle = '#5a3a0c'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill(); const r = g.createLinearGradient(40, 20, 200, 240); r.addColorStop(0, '#ffe9a0'); r.addColorStop(.5, '#d9a238'); r.addColorStop(1, '#8a5a14'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 116, 0, 7); g.fill(); g.save(); g.beginPath(); g.arc(128, 128, 90, 0, 7); g.clip(); g.globalCompositeOperation = 'multiply'; g.drawImage(em, 28, 28, 200, 200); g.restore(); });
    this.scene.start('table');
  }
}

class Table extends Phaser.Scene {
  constructor() { super('table'); }
  create() {
    this.run = (this.run || 0) + 1; this.cards = new Map(); this.held = null; this.busy = true; this.tweens.timeScale = 1; this.time.timeScale = 1; $('end').hidden = true;
    this.s = R.start(this.seed != null ? this.seed : Math.floor(Math.random() * 2 ** 31)); this.seed = null; this.shown = this.pale = this.hpShown = this.s.hp;
    const bg = this.add.image(W / 2, H / 2, 'table'); bg.setScale(Math.max(W / bg.width, H / bg.height) * 1.04).setDepth(-10).setTint(0x8f8a9c);
    this.under = this.add.graphics().setDepth(-5); this.pileG = this.add.container(0, 0).setDepth(1); this.barG = this.add.graphics().setDepth(40);
    const T = (x, y, size, col, font = 'Alegreya') => this.add.text(x, y, '', { fontFamily: font, fontSize: size, color: col, stroke: '#120a10', strokeThickness: 7, align: 'center' }).setOrigin(.5);
    this.T = T; this.hpT = T(W / 2, BAR, 30, '#fff3de').setDepth(41);
    this.pileT = T(PILE.x, PILE.y + 300 * PILE.s + 52, 34, '#fbeed6', 'Grenze').setDepth(2); this.leftT = T(PILE.x, PILE.y + 300 * PILE.s + 180, 30, '#d9cbb2').setDepth(2).setLineSpacing(4);
    this.bladeT = T((24 + BLADE.right) / 2, TIP, 32, '#fbeed6').setDepth(300); this.youT = T(YOU.x, TIP, 32, '#fbeed6').setDepth(300);
    this.goat = this.add.image(YOU.x, YOU.y, 'goat-neutral').setDepth(10); this.gs = (CH - 14) / 300; this.goat.setScale(this.gs);
    this.redV = this.add.image(W / 2, H / 2, 'red').setDisplaySize(W, H).setDepth(900).setAlpha(0);
    const em = (t, o) => this.add.particles(0, 0, t, { emitting: false, ...o }).setDepth(600);
    this.sparks = em('spark', { speed: { min: 180, max: 900 }, lifespan: { min: 180, max: 480 }, scale: { start: 1, end: 0 }, gravityY: 1100, blendMode: 'ADD', rotate: { onEmit: () => rnd(0, 360) } });
    this.dust = em('glow', { speed: { min: 40, max: 200 }, lifespan: { min: 400, max: 800 }, scale: { start: .4, end: 1.3 }, alpha: { start: .2, end: 0 }, tint: 0xa89a88 }); this.dust.setDepth(5);
    this.input.on('pointermove', p => { const c = this.held; if (c) { c.tx = p.x; c.ty = p.y - c.grab; this.aim(); } });
    for (const e of ['pointerup', 'pointerupoutside', 'gameout']) this.input.on(e, () => this.drop());
    this.cameras.main.fadeIn(250, 8, 5, 10); this.drawPile(this.pileN = this.s.pile.length + 4); this.labels(); this.lesson(); this.open(this.s.room.map((c, i) => [i, c]));
  }
  async open(d) { await this.deal(d); this.ready(); }
  // ---------- small helpers ----------
  play(k, o = {}) { if (mute) return; try { this.sound.play(k, { volume: .55, ...o }); } catch (e) {} }
  shake(ms, a) { if (!calm) this.cameras.main.shake(ms, a); }
  tw(t, o) { return new Promise(res => this.tweens.add({ targets: t, ...o, onComplete: res })); }
  wait(ms) { return new Promise(res => this.time.delayedCall(ms, res)); }
  stop(ms) { this.tweens.timeScale = this.time.timeScale = .02; const run = this.run; return new Promise(res => setTimeout(() => { if (run === this.run && this.sys.isActive()) { this.tweens.timeScale = this.time.timeScale = 1; res(); } }, ms)); } // a blow lands: the world holds its breath
  float(x, y, t, col, size = 64) { const o = this.T(x, y, size, col, 'Grenze').setText(t).setDepth(800).setScale(.4); this.tweens.add({ targets: o, scale: 1, duration: 150, ease: 'Back.easeOut' }); this.tweens.add({ targets: o, y: y - 80, alpha: 0, delay: 600, duration: 450, onComplete: () => o.destroy() }); }
  face(k, ms) { this.goat.setTexture('goat-' + k); if (this.faceT) this.faceT.remove(); if (ms) this.faceT = this.time.delayedCall(ms, () => this.mood()); }
  mood() { this.goat.setTexture(this.s.hp <= 7 ? 'goat-worried' : 'goat-neutral'); }
  // ---------- cards ----------
  newCard(c, x, y, s) {
    const o = this.add.container(x, y).setScale(s); o.sh = this.add.image(8, 14, 'shadow').setAlpha(.5); o.pic = this.add.image(0, 0, c.id); o.add([o.sh, o.pic]);
    Object.assign(o, { c, hx: x, hy: y, vx: 0, vy: 0, rot: rnd(-.022, .022), vr: 0, lift: 0, s0: s, free: false }); o.tag = this.T(0, 0, 32, '#fff').setDepth(30).setAlpha(0);
    o.setSize(400, 600).setInteractive();
    o.on('pointerdown', p => { if (this.busy || this.held || !o.free) return; this.held = o; o.downX = p.x; o.downY = p.y; o.t0 = performance.now(); o.grab = 70; o.tx = p.x; o.ty = p.y - 70; o.setDepth(400); this.play('flip', { volume: .3, rate: 1.3 }); buzz(8); this.tweens.add({ targets: o, lift: 1, duration: 140 }); this.aim(); });
    this.cards.set(c.id, o); return o;
  }
  kill(o) { o.tag.destroy(); this.cards.delete(o.c.id); o.destroy(); }
  async deal(d) { // off the top of the pile and over
    await Promise.all(d.map(async ([i, c], n) => {
      const o = this.newCard(c, PILE.x, PILE.y, PILE.s); o.depth = 20 + n; o.pic.setTexture('back').setDisplaySize(400, 600); o.setVisible(false); await this.wait(130 * n); o.setVisible(true); this.pileN--; this.drawPile(this.pileN); this.play('deal', { volume: .4 });
      const t = SPOT[i]; o.hx = t.x; o.hy = t.y; await this.tw(o, { x: t.x, y: t.y, scale: S, rotation: o.rot, duration: 270, ease: 'Cubic.easeOut' }); await this.tw(o, { scaleX: 0, duration: 80 }); o.pic.setTexture(c.id).setScale(1); this.play('flip', { volume: .35 });
      const big = c.kind === 'monster' && c.v >= 12; await this.tw(o, { scaleX: S, duration: 170, ease: 'Back.easeOut' }); if (big) { this.dust.explode(9, t.x, t.y + CH / 2); this.shake(110, .004); this.play('stamp', { volume: .35, rate: .7 }); } // the big ones land heavier
    }));
  }
  ready() { if (this.s.over) return; this.busy = false; for (const c of this.s.room) if (c) { const o = this.cards.get(c.id); o.free = true; o.setDepth(20); } this.labels(); this.lesson(); }
  // The pile is the run: it gets thinner. Fled rooms wait underneath it, sticking out, because they're coming back.
  drawPile(n = this.pileN = this.s.pile.length) {
    const s = this.s, g = this.pileG; g.removeAll(true); const fled = Math.min(n, s.fled.length), lay = Math.ceil(n / 3), y0 = PILE.y + 13;
    if (fled) for (const k of [0, 1, 2]) g.add(this.add.image(PILE.x + (k - 1) * 9, y0 + 14, 'back').setDisplaySize(400 * PILE.s, 600 * PILE.s).setRotation((k - 1) * .13).setTint(0xff9a78));
    for (let k = 0; k < lay; k++) g.add(this.add.image(PILE.x, y0 - k * 2, 'back').setDisplaySize(400 * PILE.s, 600 * PILE.s).setTint(k === lay - 1 ? 0xffffff : 0x9a8a78));
    if (!n) g.add(this.add.image(PILE.x, y0, 'coin').setScale(.5)); this.pileT.setText(n ? `${n} left` : 'The bottom');
    const all = [...s.pile], q = k => all.filter(c => c.kind === k).length; this.leftT.setText(n ? `${q('monster')} monsters\n${q('weapon')} weapons\n${q('potion')} potions${fled ? `\n${fled} you fled` : ''}` : '');
  }
  // What each card would cost, so the choice is yours and not arithmetic
  labels() {
    const s = this.s; for (const c of s.room) { const o = c && this.cards.get(c.id); if (!o) continue; let t, col = '#ffb59a'; if (c.kind === 'monster') { const b = R.bladeWorks(s, c), d = R.cost(s, c, b); t = b ? (d ? `Blade −${d}` : 'Blade, free') : `Bare hands −${d}`; if (b && !d) col = '#e8e2d0'; if (d >= s.hp) { t = b ? 'Blade: kills you' : 'Kills you'; col = '#ff5a44'; } } else if (c.kind === 'weapon') { t = `Blocks ${c.v}`; col = '#cfe4ee'; } else { const h = R.heals(s, c); t = s.drank ? 'Wasted now' : h ? `Heals ${h}` : 'No need'; col = h ? '#a8e39a' : '#b5a996'; } o.tag.setText(t).setColor(col).setPosition(o.hx, o.hy + CH / 2 + 25).setAlpha(1); }
    const l = R.limit(s); this.bladeT.setText(!s.weapon ? 'No blade' : l === null ? 'Fresh: hits anything' : `Hits ${l} or lower`).setColor(l === null ? '#fbeed6' : '#ffc58a'); this.youT.setText('Bare hands');
    const f = $('flee'); f.disabled = this.busy || !R.canFlee(s); f.textContent = s.over ? 'Flee this room' : s.taken ? `Take ${Math.min(3 - s.taken, s.room.filter(Boolean).length)} more` : s.justFled ? "Can't flee twice" : 'Flee this room';
  }
  // One plain sentence at a time, only when it matters
  lesson() {
    const s = this.s, k = this.told || (this.told = new Set((store.get('lab-told') || '').split(','))), tell = (id, t) => { if (!k.has(id)) { k.add(id); this.now = id; store.set('lab-told', [...k].join()); say(t); return true; } return this.now === id; };
    if (s.over) return; const l = R.limit(s), room = s.room.filter(Boolean);
    if (!s.rooms && !s.taken && !s.justFled) { this.now = ''; say('The guild\'s missing gold is under this pile. <b>Take 3 cards from each room</b> and reach it alive.'); return; }
    if (s.justFled && tell('fled', 'You got away, but <b>those cards are under the pile now.</b> You\'ll meet them again.')) return;
    if (l !== null && tell('limit', `Your blade is worn. <b>It only hits ${l} or lower now</b>, so kill big ones first.`)) return;
    if (s.rooms === 1 && !s.taken && tell('stay', '<b>The card you left stayed</b>, and 3 more joined it. Choose what you leave behind.')) return;
    if (s.hp <= 7) { say(`<b>${s.hp} health.</b> ${room.some(c => c.kind === 'potion') && !s.drank ? 'Drink, or gamble?' : R.canFlee(s) ? 'You could still run.' : 'Careful.'}`); return; }
    if (!s.weapon && room.some(c => c.kind === 'weapon')) { say('You\'re unarmed. Drag a weapon down to you.'); return; }
    const m = R.monstersLeft(s), big = m.filter(c => c.v >= 11).length; say(s.taken ? `Take ${Math.min(3 - s.taken, room.length)} more${room.length > 3 - s.taken ? ', leave 1' : ''}.` : `${big ? `<b>${big} of the 8 big ones</b> (J to A) still down there.` : 'All the big ones are dead.'} ${m.length} monsters left.`);
  }
  // ---------- choosing ----------
  zone(o) { if (o.y < BAR + 6) return null; const c = o.c; if (c.kind === 'monster') return o.x < BLADE.right + 20 ? (R.bladeWorks(this.s, c) ? 'blade' : 'no') : 'you'; return c.kind === 'weapon' ? 'blade' : 'you'; }
  aim() { // hold a card over a choice and see exactly what it does, before you let go
    const o = this.held, s = this.s; if (!o) { this.ghost = 0; this.labels(); return; } const c = o.c, z = this.zone(o); this.z = z; o.tag.setAlpha(0);
    const cost = b => { const d = R.cost(s, c, b); return d >= s.hp ? 'Kills you' : d ? `−${d} health` : 'Free'; };
    if (c.kind === 'monster') { this.bladeT.setText(!s.weapon ? 'No blade' : R.bladeWorks(s, c) ? cost(true) : `Too big: worn to ${R.limit(s)}`); this.youT.setText(cost(false)); this.ghost = z === 'blade' ? -R.cost(s, c, true) : z === 'you' ? -c.v : 0; }
    else if (c.kind === 'weapon') { this.bladeT.setText(s.weapon ? `Swap your ${s.weapon.v} for this ${c.v}` : `Take the ${c.v}`); this.ghost = 0; }
    else { this.youT.setText(s.drank ? 'Wasted' : `+${R.heals(s, c)} health`); this.ghost = z === 'you' ? R.heals(s, c) : 0; }
  }
  drop() {
    const o = this.held; if (!o) return; const c = o.c, s = this.s, tap = performance.now() - o.t0 < 260 && Math.hypot(this.input.activePointer.x - o.downX, this.input.activePointer.y - o.downY) < 24; let z = this.zone(o);
    if (o.y < BAR + 6 && o.ty > BAR + 6) { o.y = o.ty; o.x = o.tx; z = this.zone(o); } // a quick flick: judge by the finger, not the card trailing it
    this.held = null; this.ghost = 0; this.tweens.add({ targets: o, lift: 0, duration: 160 }); o.setDepth(20); o.vx = o.vy = 0;
    if (tap) { z = null; say(c.kind === 'monster' ? 'Drag it <b>onto your blade</b>, or <b>onto the goat</b> to fight bare-handed.' : c.kind === 'weapon' ? 'Drag it <b>down</b> to arm yourself. Your old blade is thrown away.' : 'Drag it <b>onto the goat</b> to drink. One potion works per room.'); this.now = ''; }
    if (z === 'no') { this.play('stamp', { volume: .4, rate: 1.4 }); buzz([20, 30, 20]); this.nudge(); say(s.weapon ? `Your blade's last kill was a ${rank(R.limit(s))}. <b>It can't hit this ${rank(c.v)}.</b>` : 'You have no blade. Fight it bare-handed, or leave it.'); this.now = ''; z = null; }
    if (!z) { this.play('deal', { volume: .2 }); this.labels(); return; } this.act(o, z === 'blade');
  }
  nudge() { for (const c of this.s.kills.slice(-1)) { const o = this.cards.get(c.id); if (o) o.vr += 4; } }
  // ---------- consequences ----------
  async act(o, blade) {
    this.busy = true; const s = this.s, i = s.room.indexOf(o.c), old = s.hp, e = R.take(s, i, blade); if (!e) { this.ready(); return; } o.free = false; o.tag.setAlpha(0); $('flee').disabled = true;
    if (o.c.kind === 'monster') await (blade ? this.cut(o, e) : this.brawl(o, e)); else if (o.c.kind === 'weapon') await this.arm(o, e); else await this.drink(o, e, old);
    this.hpShown = s.hp; if (s.over === 'dead') { this.dead(o, e); return; } this.mood2(e);
    if (e.newRoom) { this.labels(); await this.wait(160); if (s.over === 'out') { this.out(); return; } this.pileN = s.pile.length + e.dealt.length; await this.deal(e.dealt); } this.ready();
  }
  mood2(e) { if (e.dmg >= 5) this.face('worried', 1300); else if (e.card.kind === 'monster' && e.card.v >= 11) this.face('impressed', 1300); else if (e.heal >= 5) this.face('pleased', 1100); else if (!this.faceT || this.faceT.getProgress() === 1) this.mood(); }
  killSpot(n) { const N = this.s.kills.length, gap = Math.min(CW * .34, (BLADE.right - 24 - CW) / Math.max(1, N)); return { x: BLADE.x + (n + 1) * gap, y: BLADE.y }; }
  fan() { this.s.kills.forEach((c, n) => { const o = this.cards.get(c.id); if (o) { const p = this.killSpot(n); o.hx = p.x; o.hy = p.y; o.setDepth(51 + n); } }); }
  // Blade: it cuts, then the dead monster lies on the blade. That row of kills is why the blade is getting worse.
  async cut(o, e) {
    const b = this.cards.get(this.s.weapon.id), x = BLADE.x + CW * .75, y = BLADE.y; o.setDepth(200); o.free = null;
    this.tweens.add({ targets: b, y: BLADE.y - 40, rotation: -.16, duration: 110, yoyo: true, ease: 'Quad.easeOut' }); await this.tw(o, { x, y, rotation: 0, duration: 100, ease: 'Cubic.easeIn' }); this.play('slash', { rate: clamp(1.25 - e.card.v * .035, .75, 1.2) });
    const g = this.add.graphics().setDepth(610).setBlendMode('ADD'), st = { k: 0 }; await this.tw(st, { k: 1, duration: 90, onUpdate: () => { const L = CW * .95, x1 = x - L + 2 * L * st.k, y1 = y + L * .9 - 1.8 * L * st.k; g.clear().fillStyle(0xfff6de, .95).fillPoints([{ x: x - L, y: y + L * .9 }, { x: x1 - 9, y: y1 - 9 }, { x: x1 + 9, y: y1 + 9 }], true); } });
    o.pic.setTintFill(0xffffff); this.sparks.explode(8 + e.card.v * 2, x, y); buzz(15 + e.card.v * 4); if (e.card.v >= 11) this.shake(180, .009); await this.stop(40 + e.card.v * 6); o.pic.clearTint(); this.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
    const scar = this.add.graphics(); scar.lineStyle(9, 0x8e120c, .9).lineBetween(-170, 210, 170, -170); o.add(scar); if (e.dmg) this.hurt(e.dmg); else this.float(x, y - 60, 'Clean kill', '#fff2d0', 54);
    o.pic.setTint(0xc9b8a4); o.lift = 0; this.fan(); o.free = false; this.play('stamp', { volume: .3 }); await this.wait(e.dmg ? 260 : 170);
  }
  // Bare hands: it comes straight at you, full number
  async brawl(o, e) {
    o.setDepth(200); o.free = null; await this.tw(o, { x: YOU.x - 20, y: YOU.y - 130, rotation: -.12, duration: 130, ease: 'Quad.easeOut' }); await this.tw(o, { x: YOU.x, y: YOU.y, rotation: .1, scale: S * 1.12, duration: 85, ease: 'Cubic.easeIn' });
    this.play('punch', { rate: clamp(1.25 - e.dmg * .04, .7, 1.2) }); this.hurt(e.dmg); this.goat.x = YOU.x + 26; this.tweens.add({ targets: this.goat, x: YOU.x, duration: 260, ease: 'Back.easeOut' }); await this.stop(40 + e.dmg * 9);
    if (this.s.over) return; const d = rnd(-1, 1) > 0 ? 1 : -1; o.pic.setTint(0xb8a898); this.tweens.add({ targets: o, x: W + 320, y: o.y - 120 * d, rotation: 2.4 * d, duration: 430, ease: 'Quad.easeOut', onComplete: () => this.kill(o) }); await this.wait(250);
  }
  hurt(n) { this.hpShown = this.s.hp; this.float(YOU.x - 10, BAR - 46, `−${n}`, '#ff6a50', 56 + n * 4); this.play('hurt', { volume: .25 + n * .035 }); this.shake(120 + n * 22, .003 + n * .0016); buzz(20 + n * 14); if (!calm) { this.redV.setAlpha(Math.min(.9, .15 + n * .06)); } }
  // A new blade: the old one goes, and its kills go with it
  async arm(o, e) {
    if (e.dropped) { this.play('flee', { volume: .35 }); e.dropped.forEach((c, n) => { const d = this.cards.get(c.id); if (!d) return; d.free = null; this.tweens.add({ targets: d, x: GONE.x, y: GONE.y + 90, rotation: -1.1, delay: n * 28, duration: 300, ease: 'Cubic.easeIn', onComplete: () => this.kill(d) }); }); await this.wait(190); }
    o.setDepth(50); o.free = null; await this.tw(o, { x: BLADE.x, y: BLADE.y, rotation: 0, scale: S, duration: 150, ease: 'Cubic.easeIn' }); this.play('equip'); this.sparks.explode(6 + e.card.v, BLADE.x, BLADE.y); buzz(25); o.hx = BLADE.x; o.hy = BLADE.y; o.rot = 0; o.vx = o.vy = o.vr = 0; o.free = false; await this.wait(110);
  }
  // A potion pours out of the card, into your health
  async drink(o, e, old) {
    o.setDepth(200); o.free = null; await this.tw(o, { x: YOU.x - 70, y: BAR - 120, rotation: 2.2, duration: 190, ease: 'Back.easeOut' }); this.play(e.wasted ? 'flee' : 'potion');
    if (e.wasted || !e.heal) this.float(YOU.x - 60, BAR - 60, e.wasted ? 'Wasted' : 'Already full', '#d9cbb2', 50); else {
      const pour = this.add.particles(0, 0, 'drop', { speedY: { min: 60, max: 160 }, speedX: { min: -30, max: 30 }, gravityY: 900, lifespan: 330, scale: { start: 1.1, end: .5 }, frequency: 9, quantity: 2 }).setDepth(190).setPosition(o.x + 80, o.y + 30), st = { k: old }; await this.tw(st, { k: old + e.heal, duration: 180 + e.heal * 45, onUpdate: () => { this.hpShown = Math.round(st.k); } }); pour.stop(); this.time.delayedCall(400, () => pour.destroy()); this.float(YOU.x - 10, BAR - 46, `+${e.heal}`, '#8fe08a'); buzz(20); }
    o.pic.setTint(0x9a938c); this.tweens.add({ targets: o, x: W + 300, y: BAR + 200, rotation: 4, duration: 380, ease: 'Quad.easeIn', onComplete: () => this.kill(o) }); await this.wait(150);
  }
  // Running: the whole room goes under the pile, where you can see it waiting
  async flee() {
    if (this.busy || this.held || !R.canFlee(this.s)) return; this.busy = true; const e = R.flee(this.s); $('flee').disabled = true; this.play('flee'); buzz([20, 30, 20]); this.pileG.setDepth(100);
    await Promise.all(e.gone.map(async (c, n) => { const o = this.cards.get(c.id); o.free = null; o.tag.setAlpha(0); await this.wait(n * 60); await this.tw(o, { scaleX: 0, duration: 80 }); o.pic.setTexture('back').setDisplaySize(400, 600); await this.tw(o, { scaleX: S, duration: 80 }); await this.tw(o, { x: PILE.x, y: PILE.y + 120, scale: PILE.s, duration: 230, ease: 'Cubic.easeIn' }); this.kill(o); }));
    this.drawPile(this.pileN = this.s.pile.length + e.dealt.length); this.play('stamp', { volume: .4 }); await this.tw(this.pileG, { y: -10, duration: 80, yoyo: true }); this.pileG.setDepth(1); await this.deal(e.dealt); this.ready();
  }
  async dead(o, e) {
    say(''); this.face('disapproving'); this.play('toll'); this.shake(500, .02); this.redV.setAlpha(.9); this.tweens.timeScale = .3; this.labels(); this.goat.setTint(0x8a5a5a); await this.tw(this.goat, { rotation: .3, y: YOU.y + 40, duration: 260, ease: 'Quad.easeIn' }); this.tweens.timeScale = 1; await this.wait(350);
    const left = R.monstersLeft(this.s).length, n = this.s.pile.length, best = +(store.get('lab-best') || 44), now = Math.min(best, n); store.set('lab-best', now); const name = rank(o.c.v);
    this.end(`Killed by the ${name} of ${o.c.suit}`, `${n ? `${n} cards were left in the pile` : 'There was nothing left in the pile. This was the last room'}, ${left} of them monsters.`.replace(', 0 of them monsters', '').replace(/^(There.*room), (\d+) of them monsters/, '$1'), n < best ? 'Your deepest yet.' : `Your deepest: ${now} left.`, this.s.weapon && R.limit(this.s) !== null && o.c.v > R.limit(this.s) ? `Your blade was worn down to ${R.limit(this.s)}.` : '');
  }
  async out() {
    say(''); this.labels(); this.drawPile(0); this.face('impressed'); this.play('met'); const c = this.add.image(PILE.x, PILE.y + 13, 'coin').setDepth(700).setScale(.5); this.pileG.setVisible(false); await this.tw(c, { x: W / 2, y: H * .36, scale: 1.25, duration: 700, ease: 'Back.easeOut' }); this.play('coins'); await this.tw(c, { scaleX: -1.25, duration: 420, yoyo: true, ease: 'Sine.easeInOut' }); await this.wait(500);
    store.set('lab-best', 0); const g = 'You emptied the pile'; this.end(g, `You're out with <b>${this.s.hp} health</b>, after ${this.s.rooms} rooms.`, 'Under the last card is a coin with a goat on it. That\'s the guild\'s own seal. So who hid their gold down here?');
  }
  end(h, ...p) { const el = $('end'), run = this.run; el.innerHTML = `<h1>${h}</h1>${p.filter(Boolean).map(x => `<p>${x}</p>`).join('')}<button id="again">Go again</button>`; el.hidden = false; $('again').onclick = () => { if (run === this.run) this.scene.restart(); }; }
  update(t, ms) {
    const dt = Math.min(.034, ms / 1000), h = this.held;
    for (const o of this.cards.values()) {
      if (o === h) { const k = 1 - Math.exp(-19 * dt), ox = o.x; o.x += (o.tx - o.x) * k; o.y += (o.ty - o.y) * k; o.rotation += (clamp((o.x - ox) / Math.max(dt, .001) / 3600, -.35, .35) - o.rotation) * (1 - Math.exp(-14 * dt)); o.setScale(S * (1 + .07 * o.lift)); }
      else if (!o.pic || o.free === null) continue;
      else if (o.free || !this.s.room.includes(o.c)) { o.vx += (-(o.x - o.hx) * 200 - o.vx * 20) * dt; o.vy += (-(o.y - o.hy) * 200 - o.vy * 20) * dt; o.vr += (-(o.rotation - o.rot) * 170 - o.vr * 15) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rotation += o.vr * dt; if (o.free) o.setScale(S * (1 + .07 * o.lift)); }
      o.sh.setPosition(8 + o.lift * 26, 14 + o.lift * 44).setAlpha(.5 - .2 * o.lift);
    }
    // places to put a card, lit up while you hold one that can go there
    const u = this.under.clear(), z = h && this.zone(h), kind = h && h.c.kind, slot = (x, y, w, hh, on, hot, bad) => { u.lineStyle(hot ? 8 : 4, bad ? 0x9c2a1c : hot ? 0xffc070 : 0xd9b27a, hot ? 1 : on ? .65 : .22).strokeRoundedRect(x, y, w, hh, 14); if (hot) u.fillStyle(bad ? 0x5a1410 : 0xffa040, .2).fillRoundedRect(x, y, w, hh, 14); };
    for (const p of SPOT) slot(p.x - CW / 2, p.y - CH / 2, CW, CH, false, false); const y0 = LOW - CH / 2 - 10;
    slot(14, y0, BLADE.right - 4, CH + 20, kind && kind !== 'potion', z === 'blade' || z === 'no', kind === 'monster' && !R.bladeWorks(this.s, h.c)); slot(YOU.x - 122, y0, 244, CH + 20, kind && kind !== 'weapon', z === 'you');
    if (!h && this.ghost) this.ghost = 0; this.goat.setScale(this.gs * (1 + Math.sin(t / 900) * .008));
    // health: what you have, what you just lost (pale), and what this choice would do (blinking)
    this.shown += (this.hpShown - this.shown) * Math.min(1, dt * 14); this.pale += (this.hpShown - this.pale) * Math.min(1, dt * 2.4); const g = this.barG.clear(), x = 40, w = W - 80, f = v => clamp(w * v / R.MAX, 0, w), gh = this.ghost || 0, bl = .5 + .4 * Math.sin(t / 90);
    g.fillStyle(0x120608, .95).fillRoundedRect(x - 7, BAR - 25, w + 14, 50, 10).fillStyle(0xf0d8c0, .8).fillRect(x, BAR - 18, f(Math.max(this.pale, this.shown)), 36).fillStyle(0xb3201c).fillRect(x, BAR - 18, f(this.shown), 36).fillStyle(0xff7a5a, .3).fillRect(x, BAR - 16, f(this.shown), 10);
    if (gh < 0) { const a = f(this.hpShown + gh); g.fillStyle(0x120608, bl).fillRect(x + a, BAR - 18, f(this.hpShown) - a, 36); } if (gh > 0) g.fillStyle(0x7ed67a, bl).fillRect(x + f(this.hpShown), BAR - 18, f(gh), 36);
    g.lineStyle(2, 0x120608, .5); for (let i = 1; i < R.MAX; i++) g.lineBetween(x + w * i / R.MAX, BAR - 18, x + w * i / R.MAX, BAR + 18); this.hpT.setText(gh ? `${this.hpShown} → ${Math.max(0, this.hpShown + gh)}` : `${Math.max(0, this.hpShown)} health`);
    const low = this.s.hp <= 5 && !this.s.over && !calm ? .28 + .16 * Math.sin(t / 260) : this.s.over === 'dead' ? .6 : 0; this.redV.alpha += (low - this.redV.alpha) * Math.min(1, dt * 4);
  }
}
const T = () => game.scene.getScene('table');
$('flee').onclick = () => T().flee(); $('new').onclick = () => { if (game.scene.isActive('table')) T().scene.restart(); };
$('sound').onclick = e => { mute = !mute; e.currentTarget.setAttribute('aria-pressed', !mute); e.currentTarget.textContent = mute ? 'Sound off' : 'Sound on'; if (mute) game.sound.stopAll(); };
const game = window.lab = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', width: W, height: H, backgroundColor: '#0d0a10', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Boot, Table], input: { activePointers: 1 }, banner: false });
}
