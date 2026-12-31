// Scapegrace animation lab: a playable test of how cards could move. Separate from the game: nothing here is used by it.
// Three scenes: Fight (living enemy cards), Dragon (a boss that leaves its card) and Ledger (a story beat).
// Art comes from ../assets, plus the cutouts in art/ made by cut.py. Built with Phaser 3 (phaser.min.js, MIT).
{
const A = /\/lab\//.test(location.pathname) ? '../assets/' : 'assets/';
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; // no shaking or flashing
const box = document.getElementById('game'), sayEl = document.getElementById('say');
const W = 780, H = Math.round(Phaser.Math.Clamp(W * box.clientHeight / box.clientWidth, 1120, 1800));
const rnd = Phaser.Math.FloatBetween, TAU = Math.PI * 2;
const say = t => { sayEl.style.opacity = 0; clearTimeout(say.t); say.t = setTimeout(() => { sayEl.innerHTML = t; sayEl.style.opacity = 1; }, 180); };
const buzz = p => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };
for (const [f, file, w] of [['Grenze', 'grenze-gotisch-600', '100 900'], ['Alegreya', 'alegreya-400', '400']]) {
  const ff = new FontFace(f, `url(${A}fonts/${file}.woff2)`, { weight: w }); document.fonts.add(ff); ff.load().catch(() => {});
}

// ---------- burning ----------
// Eats a picture away from a point, with a glowing edge and a charred rim. p: 0 whole, 1 gone. Run it backwards and it mends.
class Burn extends Phaser.Renderer.WebGL.Pipelines.PostFXPipeline {
  constructor(game) {
    super({ game, name: 'Burn', fragShader: `
      precision highp float; uniform sampler2D uMainSampler; varying vec2 outTexCoord;
      uniform float p, r, asp, cold; uniform vec2 c;
      float h(vec2 q){ return fract(sin(dot(q, vec2(127.1,311.7))) * 43758.5453); }
      float n(vec2 q){ vec2 i=floor(q), f=fract(q); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){
        vec4 t = texture2D(uMainSampler, outTexCoord);
        vec2 q = vec2(outTexCoord.x, outTexCoord.y*asp);
        float f = n(q*14.)*.5 + n(q*34.)*.32 + n(q*80.)*.18;
        float v = length(q - vec2(c.x, c.y*asp))/r*.62 + f*.42, d = v - p*1.12;
        if (d < 0. || t.a == 0.) { gl_FragColor = vec4(0.); return; }
        float on = step(.0001, p);
        float hot = on*(1.-smoothstep(0., .035, d)), chr = on*(1.-smoothstep(.02, .13, d));
        vec3 edge = mix(mix(vec3(1.,.36,.05), vec3(1.,.9,.5), hot), mix(vec3(.2,.9,.7), vec3(.9,1.,.95), hot), cold);
        gl_FragColor = vec4(mix(t.rgb*(1.-chr*.88), edge*t.a, hot), t.a);
      }` });
    this.p = 0; this.r = .5; this.cx = .5; this.cy = .5; this.cold = 0;
  }
  onPreRender() { this.set1f('p', this.p); this.set1f('r', this.r); this.set1f('asp', H / W); this.set1f('cold', this.cold); this.set2f('c', this.cx, 1 - this.cy); }
  from(x, y, r, cold = 0) { this.cx = x / W; this.cy = y / H; this.r = r / W; this.cold = cold; return this; }
}
const burnOn = o => { o.setPostPipeline('Burn'); const f = o.getPostPipeline('Burn'); return Array.isArray(f) ? f[0] : f; };

// ---------- shared by every scene ----------
const SOUNDS = ['break', 'coins', 'deal', 'equip', 'fire', 'flip', 'hurt', 'met', 'potion', 'punch', 'relic', 'roar', 'rumble', 'slash', 'stamp', 'stomp', 'wings'];
class Base extends Phaser.Scene {
  start0(table) {
    this.run = (this.run || 0) + 1; this.setSlow0(); this.cards = []; this.held = null; this.answered = 0; this.breathing = false; this.kick = 0; this.clock = 0; this.foeShown = 0;
    this.input.setTopOnly(true);
    const bg = this.add.image(W / 2, H / 2, table); bg.setScale(Math.max(W / bg.width, H / bg.height) * 1.06).setDepth(-10).setTint(table === 'vault' ? 0xffffff : 0xb9b2c4);
    const v = this.add.image(W / 2, H / 2, 'vig').setDisplaySize(W * 1.1, H * 1.1).setDepth(900);
    this.cameras.main.setBounds(0, 0, W, H).fadeIn(350, 8, 5, 10);
    const add = 'ADD', em = (tex, o) => this.add.particles(0, 0, tex, { emitting: false, ...o }).setDepth(o.depth || 500);
    this.sparks = em('spark', { speed: { min: 180, max: 900 }, lifespan: { min: 180, max: 520 }, scale: { start: 1, end: 0 }, gravityY: 1100, blendMode: add, rotate: { onEmit: () => rnd(0, 360) } });
    this.chips = em('chip', { speed: { min: 120, max: 620 }, lifespan: { min: 500, max: 1000 }, scale: { min: .4, max: 1.3 }, gravityY: 1500, rotate: { start: 0, end: 540 }, alpha: { start: 1, end: 0, ease: 'Expo.easeIn' } });
    this.fur = em('fur', { speed: { min: 60, max: 420 }, lifespan: { min: 500, max: 1100 }, gravityY: 250, rotate: { start: 0, end: 360 }, alpha: { start: .9, end: 0 } });
    this.embers = em('glow', { speedY: { min: -260, max: -50 }, speedX: { min: -70, max: 70 }, lifespan: { min: 600, max: 1700 }, scale: { start: .28, end: 0 }, tint: [0xffd08a, 0xff8a3c, 0xe04a18], blendMode: add });
    this.wisps = em('glow', { speedY: { min: -240, max: -60 }, speedX: { min: -60, max: 60 }, lifespan: { min: 700, max: 1600 }, scale: { start: .5, end: 0 }, tint: [0x9fffe0, 0x5fd8b8, 0xd8fff2], alpha: .7, blendMode: add });
    this.flame = em('glow', { lifespan: { min: 340, max: 620 }, scale: { start: .5, end: 2.1 }, alpha: { start: .95, end: 0 }, tint: [0xffe0a0, 0xffa040, 0xff6a1f, 0xd83a10], blendMode: add, depth: 620 });
    this.dust = em('glow', { speed: { min: 40, max: 220 }, lifespan: { min: 500, max: 1000 }, scale: { start: .5, end: 1.6 }, alpha: { start: .22, end: 0 }, tint: 0xa89a88, depth: 5 });
    this.coins = em('coin', { speed: { min: 200, max: 900 }, angle: { min: 200, max: 340 }, lifespan: 2600, gravityY: 1500, rotate: { start: 0, end: 720 }, scale: { min: .35, max: .7 } });
    this.all = [this.sparks, this.chips, this.fur, this.embers, this.wisps, this.flame, this.dust, this.coins];
    const motes = this.add.particles(0, 0, 'glow', { x: { min: 0, max: W }, y: { min: 0, max: H }, lifespan: 7000, speedY: { min: -14, max: -4 }, speedX: { min: -8, max: 8 }, scale: { min: .04, max: .12 }, alpha: { start: 0, end: .5, ease: 'Sine.easeInOut' }, frequency: 260, tint: 0xffd9a0, blendMode: add }).setDepth(700);
    this.input.on('pointermove', p => { if (this.held) { this.held.tx = p.x; this.held.ty = p.y - 90; } });
    this.input.on('pointerup', () => this.drop()); this.input.on('pointerupoutside', () => this.drop()); this.input.on('gameout', () => this.drop());
  }
  setSlow0() { this.slow = 1; this.tweens.timeScale = 1; this.time.timeScale = 1; }
  // A real-time delay that dies with this playthrough, so replaying a chapter never inherits the last one's events.
  after(ms, f) { const run = this.run; setTimeout(() => { if (this.run === run && this.sys.isActive()) f(); }, ms); }
  play(k, o = {}) { if (Base.mute) return; try { this.sound.play(k, { volume: .6, ...o }); } catch (e) {} }
  shake(ms, amt) { if (!calm) this.cameras.main.shake(ms, amt); }
  flash(a = .5, c = 0xffffff, ms = 160) { if (calm) return; const f = this.add.rectangle(W / 2, H / 2, W * 1.4, H * 1.4, c, a).setDepth(950).setBlendMode('ADD'); this.tweens.add({ targets: f, alpha: 0, duration: ms, onComplete: () => f.destroy() }); }
  // Time itself: 1 is normal. Everything that moves obeys it.
  setSlow(k) { this.slow = k; this.tweens.timeScale = k; this.time.timeScale = k; this.all.forEach(e => { e.timeScale = k; }); }
  // A blow stops the world for a moment. Real time, so slow motion can't stretch it.
  hitstop(ms, then) { this.setSlow(.02); this.after(ms, () => { this.setSlow(1); if (then) then(); }); }
  tw(targets, o) { return new Promise(res => this.tweens.add({ targets, ...o, onComplete: res })); }
  wait(ms) { return new Promise(res => this.time.delayedCall(ms, res)); }
  // A card on the table: shadow, paper, and maybe a figure standing loose on top of it. It springs back to where it belongs.
  card(x, y, s, paper, fig) {
    const c = this.add.container(x, y).setScale(s);
    c.sh = this.add.image(10, 16, 'shadow').setAlpha(.55); c.paper = this.add.image(0, 0, paper);
    c.add([c.sh, c.paper]);
    if (fig) { const [tex, fx, fy] = fig; const im = this.textures.get(tex).getSourceImage(); c.fig = this.add.image(fx + im.width / 2 - 200, fy + im.height / 2 - 300, tex, '__BASE'); c.fig.hx = c.fig.x; c.fig.hy = c.fig.y; c.add(c.fig); }
    Object.assign(c, { hx: x, hy: y, s0: s, vx: 0, vy: 0, vr: 0, rot: rnd(-.03, .03), lift: 0, alive: true });
    c.rotation = c.rot; this.cards.push(c); return c;
  }
  async dealIn(c, i) { // out of the pile face down, then over on its long edge
    const back = this.add.image(0, 0, 'back').setDisplaySize(400, 600); c.add(back); c.busy = true;
    const { hx, hy } = c; c.setPosition(W + 200, H * .2); c.rotation = 1.2;
    await this.wait(110 * i); this.play('deal', { volume: .4 });
    await this.tw(c, { x: hx, y: hy, rotation: c.rot, duration: 420, ease: 'Cubic.easeOut' });
    this.play('flip', { volume: .4 });
    await this.tw(c, { scaleX: 0, scaleY: c.s0 * 1.08, duration: 120, ease: 'Sine.easeIn' }); back.destroy();
    await this.tw(c, { scaleX: c.s0, scaleY: c.s0, duration: 220, ease: 'Back.easeOut' }); this.dust.explode(5, hx, hy + 300 * c.s0);
    c.busy = false;
  }
  // The player's hand
  handCard(kind, x, y, s) {
    const K = { sword7: ['diamonds-7-left', ['sword7', 145, 92]], sword10: ['diamonds-10-left', ['sword10', 41, 44]], potion: ['potion-empty', null] }[kind];
    const c = this.card(x, y, s, K[0], K[1]); c.kind = kind; c.hand = true; c.setDepth(100);
    if (kind === 'potion') { c.full = this.add.image(0, 0, 'potion'); c.add(c.full); c.level = 1; }
    c.setSize(400, 600).setInteractive({ useHandCursor: true });
    c.on('pointerdown', p => {
      if (c.busy || this.held || this.locked || !c.alive) return;
      this.held = c; c.tx = p.x; c.ty = p.y - 90; c.t0 = this.time.now; c.setDepth(400); this.play('flip', { volume: .35, rate: 1.3 }); buzz(8);
      this.tweens.add({ targets: c, lift: 1, duration: 160, ease: 'Back.easeOut' });
    });
    return c;
  }
  drop() {
    const c = this.held; if (!c) return; this.held = null; c.vx = c.vy = 0;
    this.tweens.add({ targets: c, lift: 0, duration: 180 });
    const t = this.targetFor(c); if (t) this.use(c, t); else { c.setDepth(100); this.play('deal', { volume: .25 }); }
  }
  // Every frame: the held card chases the finger, tilts with its speed and throws a longer shadow; the rest spring home.
  moveCards(dt) {
    for (const c of this.cards) {
      if (!c.active || c.busy) continue;
      if (c === this.held) {
        const k = 1 - Math.exp(-17 * dt), ox = c.x, oy = c.y;
        c.x += (c.tx - c.x) * k; c.y += (c.ty - c.y) * k;
        const vx = (c.x - ox) / Math.max(dt, .001), vy = (c.y - oy) / Math.max(dt, .001);
        c.rotation += (Phaser.Math.Clamp(vx / 3200, -.42, .42) - c.rotation) * (1 - Math.exp(-14 * dt));
        c.setScale(c.s0 * (1 + .1 * c.lift) * (1 - Math.min(.1, Math.abs(vx) / 16000)), c.s0 * (1 + .1 * c.lift) * (1 - Math.min(.1, Math.abs(vy) / 16000)));
        if (c.fig) { c.fig.x += (c.fig.hx - Phaser.Math.Clamp(vx / 60, -26, 26) - c.fig.x) * k; c.fig.y += (c.fig.hy - Phaser.Math.Clamp(vy / 60, -26, 26) - c.fig.y) * k; }
      } else if (c.alive) {
        c.vx += (-(c.x - c.hx) * 170 - c.vx * 17) * dt; c.vy += (-(c.y - c.hy) * 170 - c.vy * 17) * dt; c.vr += (-(c.rotation - c.rot) * 150 - c.vr * 13) * dt;
        c.x += c.vx * dt; c.y += c.vy * dt; c.rotation += c.vr * dt;
        if (c.hand) { c.setScale(c.s0 * (1 + .1 * c.lift)); if (c.fig && c.fig.visible) { c.fig.x += (c.fig.hx - c.fig.x) * .2; c.fig.y += (c.fig.hy - c.fig.y) * .2; } }
      } else { c.vx *= 1 - .6 * dt; c.vy += 500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rotation += c.vr * dt; }
      c.sh.setPosition(10 + c.lift * 34, 16 + c.lift * 60).setAlpha(.55 - .25 * c.lift);
    }
  }
  // The blade leaves its card, winds up, and cuts. `at` can move (the flying dragon). onHit runs at the moment of the blow.
  async swing(c, at, onHit) {
    const big = c.kind === 'sword10', tex = c.kind;
    c.busy = true; c.fig.setVisible(false); this.play('equip', { volume: .4, rate: 1.2 });
    const b = this.add.image(c.x, c.y, tex).setDepth(600).setScale(c.s0); b.setOrigin(.5, .5);
    const p0 = at(), base = big ? Math.PI - .57 : 0; // the greatsword is drawn point down and to the left
    this.tweens.add({ targets: c, x: c.hx, y: c.hy, rotation: c.rot, scale: c.s0, duration: 320, ease: 'Cubic.easeOut', onComplete: () => { c.vx = c.vy = c.vr = 0; c.setDepth(100); } });
    await this.tw(b, { x: p0.x + 170, y: p0.y - 190, rotation: base + .95, scale: big ? .95 : .85, duration: 230, ease: 'Back.easeOut' });
    const p = at(), trail = this.add.graphics().setDepth(590).setBlendMode('ADD'), pts = [];
    this.play('slash', { rate: big ? .8 : 1.1 });
    let hit = false; const st = { k: 0 };
    await this.tw(st, { k: 1, duration: big ? 170 : 130, ease: 'Cubic.easeIn', onUpdate: () => {
      const a = .95 - 2.7 * st.k; b.rotation = base + a;
      b.setPosition(p.x + 170 - 330 * st.k, p.y - 190 + 330 * st.k);
      const L = (big ? 290 : 200) * b.scaleX; pts.push([b.x + Math.sin(a) * L, b.y - Math.cos(a) * L, b.x + Math.sin(a) * L * .2, b.y - Math.cos(a) * L * .2]);
      trail.clear(); for (let i = 1; i < pts.length; i++) { const [x, y, x2, y2] = pts[i], [px, py, px2, py2] = pts[i - 1]; trail.fillStyle(big ? 0xbfefff : 0xfff2d8, .5 * i / pts.length); trail.fillPoints([{ x, y }, { x: px, y: py }, { x: px2, y: py2 }, { x: x2, y: y2 }], true); }
      if (!hit && st.k > .5) { hit = true; onHit(p, big); }
    } });
    this.tweens.add({ targets: trail, alpha: 0, duration: 200, onComplete: () => trail.destroy() });
    await this.wait(90);
    await this.tw(b, { x: c.hx + c.fig.hx * c.s0, y: c.hy + c.fig.hy * c.s0, rotation: 0, scale: c.s0, duration: 300, ease: 'Cubic.easeInOut' });
    b.destroy(); c.fig.setVisible(true).setPosition(c.fig.hx, c.fig.hy); c.busy = false; c.setPosition(c.hx, c.hy); c.rotation = c.rot;
  }
  // Health bar, and a drink that runs out of the bottle into it
  bar(y) {
    this.hp = 11; this.maxHp = 20; const g = this.barG = this.add.graphics().setDepth(90); this.barY = y; this.shown = 11; this.pale = 11;
    this.hpT = this.add.text(W / 2, y, '', { fontFamily: 'Alegreya', fontSize: 27, color: '#fff3de', stroke: '#200', strokeThickness: 6 }).setOrigin(.5).setDepth(91);
  }
  drawBar(dt) {
    if (!this.barG || !this.barG.active) return; this.shown += (this.hp - this.shown) * Math.min(1, dt * 9); this.pale += (this.hp - this.pale) * Math.min(1, dt * 2.2);
    const x = 130, w = W - 260, y = this.barY, g = this.barG.clear(), f = v => Math.max(0, w * v / this.maxHp);
    g.fillStyle(0x120608, .92).fillRoundedRect(x - 6, y - 21, w + 12, 42, 9); g.fillStyle(0xf0d8c0, .8).fillRoundedRect(x, y - 15, f(Math.max(this.pale, this.shown)), 30, 6); g.fillStyle(0xb3201c).fillRoundedRect(x, y - 15, f(this.shown), 30, 6); g.fillStyle(0xff7a5a, .35).fillRoundedRect(x, y - 13, f(this.shown), 9, 4);
    this.hpT.setText(`${this.hp} / ${this.maxHp} health`);
  }
  hurt(n) { this.hp = Math.max(1, this.hp - n); this.play('hurt'); this.shake(220, .012); this.flash(.35, 0xff2010, 300); buzz([40, 30, 60]); this.float(W / 2, this.barY - 40, `−${n}`, '#ff6a50'); }
  float(x, y, t, col, size = 60) { const o = this.add.text(x, y, t, { fontFamily: 'Grenze', fontSize: size, color: col, stroke: '#1a0a08', strokeThickness: 9 }).setOrigin(.5).setDepth(800).setScale(.4); this.tweens.add({ targets: o, scale: 1, duration: 160, ease: 'Back.easeOut' }); this.tweens.add({ targets: o, y: y - 90, alpha: 0, delay: 500, duration: 500, onComplete: () => o.destroy() }); }
  async drink(c) {
    c.busy = true; c.setDepth(420); const x = W / 2, y = this.barY - 230;
    await this.tw(c, { x, y, rotation: 0, scale: c.s0 * 1.15, duration: 220, ease: 'Cubic.easeOut' });
    await this.tw(c, { rotation: 1.9, duration: 260, ease: 'Back.easeOut' }); this.play('potion');
    const from = this.hp, to = Math.min(this.maxHp, this.hp + 5);
    const pour = this.add.particles(0, 0, 'drop', { speedY: { min: 40, max: 140 }, speedX: { min: -20, max: 20 }, gravityY: 900, lifespan: 460, scale: { start: .9, end: .4 }, frequency: 10, quantity: 2 }).setDepth(410);
    await this.tw(c, { level: 0, duration: 800, ease: 'Sine.easeInOut', onUpdate: () => { const m = c.getWorldTransformMatrix(), q = m.transformPoint(2, -155); pour.setPosition(q.x, q.y); this.hp = Math.round(from + (to - from) * (1 - c.level)); this.levelOf(c); } });
    pour.stop(); this.time.delayedCall(600, () => pour.destroy()); this.play('met', { volume: .3 }); this.float(W / 2, this.barY - 40, '+5', '#8fe08a'); buzz(25);
    await this.tw(c, { x: c.hx, y: c.hy, rotation: c.rot, scale: c.s0, duration: 320, ease: 'Cubic.easeInOut' }); c.setDepth(100); c.busy = false; c.vx = c.vy = c.vr = 0; c.empty = true;
    this.time.delayedCall(2200, () => { if (c.active && c.alive) this.tweens.add({ targets: c, level: 1, duration: 700, onUpdate: () => this.levelOf(c), onComplete: () => { c.empty = false; } }); }); // so it can be tried again
  }
  levelOf(c) { const top = 444 - 106 * c.level; if (c.level > .995) c.full.setCrop(); else c.full.setCrop(0, top, 400, 600 - top); }
}

// ---------- loading, and small textures drawn in code ----------
class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() {
    const L = this.load, V = A + 'cards/vintage/';
    L.on('progress', p => { const e = document.getElementById('load'); if (e) e.textContent = `Opening the crypt… ${Math.round(p * 100)}%`; });
    L.image('back', V + 'back.webp'); L.image('potion', V + 'hearts-5.webp'); L.image('lair', V + 'boss-dragon-lair.webp');
    ['clubs-5-left', 'spades-2-left', 'spades-5-left', 'spades-6-left', 'diamonds-7-left', 'diamonds-10-left', 'potion-empty', 'skeleton', 'ghost', 'rat1', 'rat2', 'wolf', 'sword7', 'sword10'].forEach(k => L.image(k, `art/${k}.webp`));
    ['body', 'wing-near', 'wing-far'].forEach(k => L.image(k, `${A}cards/rig/dragon-${k}.webp`));
    L.image('crypt', A + 'tables/act1-crypt.webp'); L.image('vault', A + 'tables/act3-vault.webp'); L.image('desk', A + 'tables/contract-board.webp');
    ['worried', 'disapproving', 'neutral'].forEach(k => L.image('goat-' + k, `${A}portraits/goat-${k}.webp`)); L.image('emblem', A + 'icons/emblem-goat.webp');
    SOUNDS.forEach(k => L.audio(k, `${A}sfx/${k}.mp3`));
  }
  create() {
    const tex = (k, w, h, f) => { const t = this.textures.createCanvas(k, w, h); f(t.getContext()); t.refresh(); };
    tex('glow', 64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.3, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    tex('spark', 34, 6, g => { const r = g.createLinearGradient(0, 0, 34, 0); r.addColorStop(0, 'rgba(255,150,50,0)'); r.addColorStop(1, '#fff4c8'); g.fillStyle = r; g.fillRect(0, 1, 34, 4); });
    tex('chip', 22, 14, g => { g.fillStyle = '#e8dfc6'; g.strokeStyle = '#2a211c'; g.lineWidth = 2; g.beginPath(); g.moveTo(2, 5); g.lineTo(12, 1); g.lineTo(20, 6); g.lineTo(14, 12); g.lineTo(5, 11); g.closePath(); g.fill(); g.stroke(); });
    tex('fur', 18, 18, g => { g.strokeStyle = '#56585a'; g.lineWidth = 2; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(3 + i * 3, 18, 13, -1.5, -.5); g.stroke(); } });
    tex('drop', 14, 18, g => { g.fillStyle = '#c4161c'; g.beginPath(); g.ellipse(7, 10, 5, 7, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,190,180,.8)'; g.fillRect(4, 6, 2, 5); });
    tex('shadow', 460, 660, g => { g.filter = 'blur(16px)'; g.fillStyle = '#000'; g.fillRect(34, 34, 392, 592); });
    tex('blob', 256, 96, g => { g.translate(128, 48); g.scale(1, .375); const r = g.createRadialGradient(0, 0, 0, 0, 0, 128); r.addColorStop(0, 'rgba(0,0,0,.7)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-128, -128, 256, 256); });
    tex('vig', 256, 512, g => { g.scale(1, 2); const r = g.createRadialGradient(128, 118, 60, 128, 128, 190); r.addColorStop(0, 'rgba(6,3,10,0)'); r.addColorStop(1, 'rgba(6,3,10,.86)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    const em = this.textures.get('emblem').getSourceImage();
    tex('coin', 128, 128, g => { g.fillStyle = '#5a3a0c'; g.beginPath(); g.arc(64, 64, 63, 0, TAU); g.fill(); const r = g.createLinearGradient(20, 10, 100, 120); r.addColorStop(0, '#ffe9a0'); r.addColorStop(.5, '#d9a238'); r.addColorStop(1, '#8a5a14'); g.fillStyle = r; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(64, 64, 44, 0, TAU); g.clip(); g.globalCompositeOperation = 'multiply'; g.drawImage(em, 14, 14, 100, 100); g.restore(); g.strokeStyle = '#7a4c10'; g.lineWidth = 3; g.beginPath(); g.arc(64, 64, 46, 0, TAU); g.stroke(); });
    for (const k of ['skeleton']) { // cut into pieces, so it can fall apart
      const t = this.textures.get(k), im = t.getSourceImage(), nx = 4, ny = 9, w = im.width / nx, h = im.height / ny;
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) t.add(`p${j * nx + i}`, 0, Math.floor(i * w), Math.floor(j * h), Math.ceil(w), Math.ceil(h));
    }
    const lair = this.textures.get('lair').getSourceImage(), tear = []; // the boss card in two torn halves
    for (let y = 0; y <= 600; y += 24) tear.push([200 + 34 * Math.sin(y * .021) + rnd(-15, 15), y]);
    for (const side of [0, 1]) tex(side ? 'tornR' : 'tornL', 400, 600, g => { g.beginPath(); g.moveTo(side ? 400 : 0, 0); tear.forEach(p => g.lineTo(p[0], p[1])); g.lineTo(side ? 400 : 0, 600); g.closePath(); g.save(); g.clip(); g.drawImage(lair, 0, 0, 400, 600); g.strokeStyle = '#fff8e6'; g.lineWidth = 11; g.beginPath(); tear.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p[0], p[1])); g.stroke(); g.restore(); });
    this.renderer.pipelines.addPostPipeline('Burn', Burn);
    const e = document.getElementById('load'); if (e) e.remove();
    setTimeout(() => go(['fight', 'dragon', 'ledger'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'fight')); // once this scene is running, so it can be stopped
  }
}

// ---------- Fight ----------
class Fight extends Base {
  constructor() { super('fight'); }
  create() {
    this.start0('crypt'); this.foes = []; this.round = 0; this.bits = [];
    const hy = H - 205; this.bar(H - 420);
    [['sword7', 150], ['potion', W / 2], ['sword10', W - 150]].forEach(([k, x], i) => this.dealIn(this.handCard(k, x, hy, .54), i));
    this.room();
  }
  room() {
    const s = Math.min(.62, (H - 520) / 1290), dx = 200 * s + 24, y1 = 112 + 300 * s, y2 = y1 + 600 * s + 22;
    const mk = (kind, x, y, paper, fig) => { const c = this.card(x, y, s, paper, fig); c.kind = kind; c.setDepth(20); this.foes.push(c); return c; };
    mk('skeleton', W / 2 - dx, y1, 'spades-6-left', ['skeleton', 131, 41]);
    const g = mk('ghost', W / 2 + dx, y1, 'spades-5-left', ['ghost', 53, 83]); g.fig.setAlpha(.93);
    mk('wolf', W / 2 - dx, y2, 'clubs-5-left', ['wolf', 82, 86]);
    const r = mk('rats', W / 2 + dx, y2, 'spades-2-left', ['rat1', 35, 191]);
    r.fig2 = this.add.image(162 + 104 - 200, 154 + 129 - 300, 'rat2'); r.fig2.hx = r.fig2.x; r.fig2.hy = r.fig2.y; r.add(r.fig2);
    this.foes.forEach((c, i) => this.dealIn(c, i + 3)); this.nextRun = this.time.now + 3800; this.rat = null;
    say(this.round++ ? 'A new room. Try the other sword.' : 'Drag a sword onto a monster.<br>Watch how each one reacts.');
  }
  targetFor(c) {
    if (c.kind === 'potion') return !c.empty && c.y > H * .45 && c.y < H - 270 ? 'drink' : null;
    let b = null, bd = 210; for (const f of this.foes) { if (!f.alive || f.busy) continue; const d = Math.hypot(f.x - c.x, (f.y - c.y) * .75); if (d < bd) { bd = d; b = f; } } return b;
  }
  use(c, t) { if (t === 'drink') { this.drink(c); return; } t.busy2 = true; this.swing(c, () => ({ x: t.x, y: t.y }), (p, big) => this.strike(t, big)); }
  strike(t, big) {
    const kill = () => { this.die(t, big); };
    this.sparks.explode(big ? 34 : 18, t.x, t.y); this.play('punch', { rate: big ? .8 : 1.1 }); this.flash(big ? .35 : .18); this.shake(big ? 260 : 130, big ? .016 : .007); buzz(big ? [60, 20, 40] : 30);
    if (t.fig) t.fig.setTintFill(0xffffff);
    this.hitstop(big ? 120 : 70, () => { t.fig.clearTint(); kill(); });
  }
  die(t, big) {
    t.alive = false; this.foes = this.foes.filter(f => f !== t); const s = t.scaleX, m = t.getWorldTransformMatrix(), q = m.transformPoint(t.fig.x, t.fig.y);
    this.float(t.x, t.y - 60, big ? 'Smashed!' : 'Slain', big ? '#bfefff' : '#ffe2a8', big ? 72 : 54);
    if (t.kind === 'skeleton') { // falls apart, bone by bone
      this.play('break'); this.chips.explode(26, q.x, q.y); const tx = this.textures.get('skeleton'), im = tx.getSourceImage(), pw = im.width / 4, ph = im.height / 9;
      for (let i = 0; i < 36; i++) { const px = (i % 4 + .5) * pw - im.width / 2, py = (Math.floor(i / 4) + .5) * ph - im.height / 2, b = this.add.image(q.x + px * s, q.y + py * s, 'skeleton', 'p' + i).setScale(s).setDepth(300);
        Object.assign(b, { vx: px * (big ? 5 : 1.6) + rnd(-90, 90), vy: big ? rnd(-700, -150) : rnd(-160, 40), vr: rnd(-7, 7), floor: t.y + 300 * s + rnd(-16, 26), wait: big ? 0 : (8 - Math.floor(i / 4)) * .035 }); this.bits.push(b); }
      t.fig.setVisible(false);
    } else if (t.kind === 'ghost') { // burns away in cold fire
      this.play('relic', { rate: .6 }); const g = this.add.image(q.x, q.y, 'ghost').setScale(s).setDepth(300); t.fig.setVisible(false);
      const f = burnOn(g).from(q.x, q.y + 60, 190, 1); this.wisps.explode(20, q.x, q.y);
      this.tweens.add({ targets: g, y: q.y - 130, scale: s * 1.25, duration: 1300, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: f, p: 1, duration: 1300, onUpdate: () => { f.from(g.x, g.y + 60, 190, 1); if (Math.random() < .5) this.wisps.emitParticleAt(g.x + rnd(-80, 80), g.y + rnd(-100, 120), 1); }, onComplete: () => g.destroy() });
    } else if (t.kind === 'wolf') { // knocked clean out of its card
      this.fur.explode(34, q.x, q.y); const w = this.add.image(q.x, q.y, 'wolf').setScale(s).setDepth(310); t.fig.setVisible(false);
      Object.assign(w, { vx: big ? -700 : -260, vy: -760, vr: big ? -9 : -4, floor: 9999, wait: 0, fly: true }); this.bits.push(w);
    } else { // two rats, two directions, no loyalty
      this.fur.explode(12, q.x, q.y); if (this.rat) { this.rat.destroy(); this.rat = null; }
      [[t.fig, 'rat1', 1], [t.fig2, 'rat2', -1]].forEach(([f, k, d]) => { const p = m.transformPoint(f.x, f.y), r = this.add.image(p.x, p.y, k).setScale(s).setDepth(310); f.setVisible(false); if (k === 'rat2') r.setRotation(Math.PI);
        const r0 = r.rotation; this.tweens.add({ targets: r, x: d > 0 ? W + 200 : -200, duration: big ? 520 : 850, ease: 'Sine.easeIn', onComplete: () => r.destroy() }); this.tweens.add({ targets: r, y: '-=22', rotation: { from: r0 - .16, to: r0 + .16 }, duration: 85, yoyo: true, repeat: -1 }); });
    }
    // the empty card: flung by a big blow, bumping what it hits, or just let go
    t.vx = big ? (t.x > W / 2 ? 1 : -1) * -900 : rnd(-60, 60); t.vy = big ? rnd(-500, -200) : -120; t.vr = big ? rnd(4, 7) * (t.x > W / 2 ? -1 : 1) : rnd(-.8, .8); t.big = big; t.hitSet = new Set(); t.setDepth(250);
    this.tweens.add({ targets: t, alpha: 0, delay: big ? 700 : 250, duration: 450, onComplete: () => { this.cards = this.cards.filter(c => c !== t); t.destroy(); } });
    if (this.foes.length) this.answer(); else this.time.delayedCall(1900, () => this.room());
  }
  // Someone still standing strikes back: the wolf comes right out of its card
  answer() {
    const w = this.foes.find(f => f.kind === 'wolf'); if (!w || this.answered === this.round) return; this.answered = this.round;
    this.time.delayedCall(1000, async () => {
      if (!w.alive || w.busy2 || !w.active) return; const s = w.scaleX, q = w.getWorldTransformMatrix().transformPoint(w.fig.x, w.fig.y), o = this.add.image(q.x, q.y, 'wolf').setScale(s).setDepth(630); w.fig.setVisible(false); w.leaping = true;
      say('The wolf bites back.');
      await this.tw(o, { y: q.y - 30, scaleY: s * .88, rotation: -.25, duration: 260, ease: 'Sine.easeOut' }); this.play('roar', { rate: 1.9, volume: .35 });
      await this.tw(o, { x: W / 2, y: this.barY - 40, rotation: 1.25, scale: s * 1.7, duration: 210, ease: 'Cubic.easeIn' }); this.hurt(3); this.hitstop(70);
      await this.tw(o, { x: q.x, y: q.y, rotation: 0, scale: s, duration: 420, ease: 'Back.easeOut' }); o.destroy(); if (w.active) { w.leaping = false; w.fig.setVisible(true); if (this.hp < 12) say('You\'re hurt. Drag the potion up onto your health.'); }
    });
  }
  // A rat leaves its card, crosses the table and goes home
  async scurry(r) {
    const f = r.fig, m = r.getWorldTransformMatrix(), p = m.transformPoint(f.x, f.y), o = this.rat = this.add.image(p.x, p.y, 'rat1').setScale(r.scaleX * .9).setDepth(60); f.setVisible(false);
    const wob = this.tweens.add({ targets: o, rotation: { from: -.14, to: .14 }, duration: 80, yoyo: true, repeat: -1 }), home = () => r.getWorldTransformMatrix().transformPoint(f.hx, f.hy);
    const midY = r.y - 300 * r.scaleY - 10; for (const [x, y, d] of [[W / 2 - 10, midY, 420], [90, midY + 12, 620], [150, midY, 260]]) { if (!o.active) return; await this.tw(o, { x, y, duration: d, ease: 'Sine.easeInOut', onStart: () => o.setFlipX(x < o.x) }); if (o.active) await this.wait(rnd(60, 380)); }
    if (!o.active) return; o.setFlipX(false); const h = home(); await this.tw(o, { x: h.x, y: h.y, duration: 620, ease: 'Sine.easeInOut' }); if (o.active) o.destroy(); wob.stop(); this.rat = null; if (r.active && r.alive) f.setVisible(true);
  }
  update(t, ms) {
    const dt = Math.min(.04, ms / 1000) * this.slow; this.moveCards(dt); this.drawBar(dt); const h = this.held && this.held.kind !== 'potion' ? this.held : null, aim = h && this.targetFor(h);
    for (const c of this.foes) {
      if (c.busy || !c.fig) continue; let fx = 0, fy = 0, fr = 0, sx = 1, sy = 1; const near = h ? Phaser.Math.Clamp(1 - Math.hypot(c.x - h.x, c.y - h.y) / 430, 0, 1) : 0, dir = h ? Math.sign(c.x - h.x) || 1 : 0;
      if (c.kind === 'ghost') { fx = Math.sin(t / 900) * 34; fy = Math.sin(t / 620) * 26 - 12; fr = Math.sin(t / 1100) * .06; sx = 1 + Math.sin(t / 500) * .02; c.fig.setAlpha(.8 + .14 * Math.sin(t / 430)); if (Math.random() < .03) { const q = c.getWorldTransformMatrix().transformPoint(c.fig.x + rnd(-90, 90), c.fig.y + 200); this.wisps.emitParticleAt(q.x, q.y, 1); } }
      if (c.kind === 'skeleton') { const j = near > .2 ? near * 5 : (Math.sin(t / 700) > .93 ? 2.5 : 0); fx = rnd(-j, j); fy = rnd(-j, j) * .4; fr = Math.sin(t / 1300) * .012; }
      if (c.kind === 'wolf') { sy = 1 + Math.sin(t / 420) * .014 - near * .07; sx = 1 + near * .03; fr = -near * .1 + Math.sin(t / 900) * .01; fy = near * 16; }
      if (c.kind === 'rats') { fr = Math.sin(t / 160) * .02 * (1 + near * 5); if (c.fig2) { c.fig2.rotation = -fr * 1.4; c.fig2.setPosition(c.fig2.hx + dir * near * 60, c.fig2.hy - near * 20 + Math.sin(t / 130) * 2); } if (!h && !this.rat && t > this.nextRun) { this.nextRun = t + rnd(7000, 11000); this.scurry(c); } }
      const k = 1 - Math.exp(-12 * dt); c.fig.x += (c.fig.hx + fx + dir * near * 70 - c.fig.x) * k; c.fig.y += (c.fig.hy + fy - c.fig.y) * k; c.fig.rotation += (fr + dir * near * .1 - c.fig.rotation) * k; c.fig.setScale(sx, sy);
      c.paper.setTint(c === aim ? 0xffc9a8 : 0xffffff);
      for (const d of this.cards) if (!d.alive && d.big && !d.hitSet.has(c) && Math.abs(d.x - c.x) < 220 && Math.abs(d.y - c.y) < 300) { d.hitSet.add(c); c.vx += d.vx * .75; c.vy += d.vy * .6; c.vr += rnd(3, 5) * Math.sign(d.vx || 1); d.vx *= .55; this.play('stamp', { volume: .5 }); this.dust.explode(8, (d.x + c.x) / 2, (d.y + c.y) / 2); this.shake(90, .005); }
    }
    this.bits = this.bits.filter(b => { if (!b.active) return false; if ((b.wait -= dt) > 0) return true; b.vy += 1900 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rotation += b.vr * dt;
      if (b.y > b.floor && b.vy > 0) { b.y = b.floor; b.vy *= -.34; b.vx *= .55; b.vr *= .4; if (!b.fade) { b.fade = true; this.tweens.add({ targets: b, alpha: 0, delay: 1000, duration: 500, onComplete: () => b.destroy() }); } } if (b.y > H + 400) { b.destroy(); return false; } return true; });
  }
}

// ---------- Dragon ----------
class Dragon extends Base {
  constructor() { super('dragon'); }
  create() {
    this.start0('vault'); this.locked = true; this.free = false; this.over = false; this.foe = 34; this.bar(H - 420); this.hp = this.shown = this.pale = 16;
    [['sword7', 150], ['potion', W / 2], ['sword10', W - 150]].forEach(([k, x], i) => this.dealIn(this.handCard(k, x, H - 205, .54), i));
    const s = Math.min(1.05, (H - 620) / 640), y = 130 + 300 * s; const c = this.boss = this.card(W / 2, y, s, 'lair'); c.paper.setDisplaySize(400, 600); c.setDepth(20); c.rot = 0;
    this.shade = this.add.image(W / 2, y, 'blob').setDepth(25).setAlpha(0);
    const r = this.rig = this.add.container(W / 2, y).setDepth(200); r.far = this.add.image(290 - 318, 32 - 91, 'wing-far').setOrigin(.039, .352).setTint(0xb0a4a8); r.body = this.add.image(0, 0, 'body'); r.near = this.add.image(264 - 318, 42 - 91, 'wing-near').setOrigin(.961, .374); r.near.scaleX = -1; r.add([r.far, r.body, r.near]);
    this.cageG = this.make.graphics({ add: false }); r.setMask(this.cageG.createGeometryMask()); this.face = 1; this.beat = 0; r.setVisible(false);
    this.foeG = this.add.graphics().setDepth(640); this.foeShown = 0; this.target = { x: W / 2, y }; this.enter();
  }
  async enter() {
    const c = this.boss; c.busy = true; c.setScale(c.s0 * 2.3).setAlpha(0); say(''); this.play('rumble'); await this.wait(500);
    await this.tw(c, { scale: c.s0, alpha: 1, duration: 300, ease: 'Expo.easeIn' }); this.play('stomp'); this.shake(420, .022); this.dust.explode(26, c.x, c.y + 280 * c.s0); this.embers.explode(40, c.x, c.y); buzz([80, 40, 80]);
    c.busy = false; this.rig.setVisible(true); this.foeShown = .01; await this.wait(700); this.play('roar', { volume: .7 }); this.locked = false; say('The Dread Dragon. Drag your swords onto it.'); this.nextBreath = this.time.now + 5200;
  }
  targetFor(c) { if (this.over || this.locked) return null; if (c.kind === 'potion') return !c.empty && c.y > H * .45 && c.y < H - 270 ? 'drink' : null; return Math.hypot(c.x - this.rig.x, (c.y - this.rig.y) * .8) < (this.free ? 300 : 270) ? 'dragon' : null; }
  use(c, t) { if (t === 'drink') { this.drink(c); return; } this.swing(c, () => ({ x: this.rig.x, y: this.rig.y }), (p, big) => this.strike(big)); }
  strike(big) {
    if (this.over || this.locked) return; const n = big ? 10 : 7, r = this.rig; this.foe = Math.max(0, this.foe - n); this.sparks.explode(big ? 40 : 24, r.x, r.y); this.embers.explode(14, r.x, r.y); this.play('punch', { rate: .75 });
    this.float(r.x, r.y - 90, `−${n}`, '#ffd08a', big ? 80 : 64); r.list.forEach(i => i.setTintFill(0xffffff)); this.kick = 1; const last = this.foe <= 0; if (last) { this.finish(); return; }
    this.flash(.25, 0xffd0a0); this.shake(200, .012); buzz(50); this.hitstop(big ? 120 : 80, () => { this.untint(); if (!this.free && this.foe <= 17) this.breakOut(); });
  }
  untint() { this.rig.body.clearTint(); this.rig.near.clearTint(); this.rig.far.setTint(0xb0a4a8); }
  // The moment: it stops being a picture
  async breakOut() {
    this.locked = true; this.drop(); this.free = 'tearing'; const c = this.boss, r = this.rig; say(''); this.play('rumble'); this.nextBreath = Infinity;
    const cr = this.add.graphics().setDepth(210).setBlendMode('ADD'); let a = 0;
    for (let i = 0; i < 5; i++) { this.shake(260, .006 + i * .004); buzz(30); this.play('stomp', { rate: 1 + i * .12, volume: .4 }); c.vr += (i % 2 ? 1 : -1) * 2; for (let j = 0; j < 3; j++) { a += 2.1; let x = c.x, y = c.y; cr.lineStyle(9 - j * 2, 0xffa040, .85); cr.beginPath(); cr.moveTo(x, y); for (let k = 0; k < 4 + i; k++) { x += Math.cos(a + rnd(-.6, .6)) * 34 * c.s0; y += Math.sin(a + rnd(-.6, .6)) * 44 * c.s0; cr.lineTo(x, y); } cr.strokePath(); } this.embers.explode(8, c.x, c.y); await this.wait(230); }
    this.setSlow(.35); this.play('roar', { rate: .85, volume: .9 }); this.play('break', { rate: .7 }); this.flash(.9, 0xffc880, 420); this.shake(700, .03); buzz([120, 40, 200]); cr.destroy(); r.clearMask(); this.cageG.destroy(); r.setDepth(610);
    c.setVisible(false); c.alive = false; for (const [k, d] of [['tornL', -1], ['tornR', 1]]) { const h = this.add.image(c.x, c.y, k).setScale(c.s0).setDepth(190); this.tweens.add({ targets: h, x: c.x + d * 620, y: c.y + rnd(200, 420), rotation: d * 1.9, duration: 1100, ease: 'Cubic.easeOut' }); this.tweens.add({ targets: h, alpha: 0, delay: 700, duration: 400, onComplete: () => h.destroy() }); }
    this.coins.explode(26, c.x, c.y + 200); this.chips.explode(20, c.x, c.y); this.free = true; this.big = 0; this.tweens.add({ targets: this, big: 1, duration: 520, ease: 'Back.easeOut' });
    this.after(1500, () => { this.setSlow(1); this.locked = false; this.nextBreath = this.time.now + 3600; this.play('coins'); say('It\'s out of its card. Finish it.'); });
  }
  mouth() { return this.rig.getWorldTransformMatrix().transformPoint(-314, -44); }
  // It picks a card in your hand and burns it. Pick the card up in time and it misses.
  async breathe() {
    const pool = this.cards.filter(c => c.hand && c.alive && !c.busy && c !== this.held); if (!pool.length) { this.nextBreath = this.time.now + 1200; return; } this.breathing = true;
    const c = Phaser.Utils.Array.GetRandom(pool), warn = this.add.graphics().setDepth(99); say('It\'s aiming at a card. <b>Pick it up!</b>'); this.play('rumble', { rate: 1.4, volume: .5 });
    const glow = { k: 0 }; const tw = this.tweens.add({ targets: glow, k: 1, duration: 170, yoyo: true, repeat: -1, onUpdate: () => { warn.clear(); warn.lineStyle(12, 0xff6a1f, .35 + .6 * glow.k); warn.strokeRoundedRect(c.hx - 118, c.hy - 172, 236, 344, 16); } });
    const inhale = this.time.addEvent({ delay: 40, loop: true, callback: () => { const m = this.mouth(), a = rnd(0, TAU); this.embers.emitParticleAt(m.x + Math.cos(a) * 30, m.y + Math.sin(a) * 30, 1); } });
    let saved = false; for (let i = 0; i < 17; i++) { await this.wait(100); if (this.held === c || c.busy) saved = true; if (this.over) break; } inhale.remove(); tw.stop(); warn.destroy(); if (this.over || this.free === 'tearing') { this.breathing = false; return; }
    const aim = { x: c.hx, y: c.hy }; this.play('fire'); this.play('roar', { rate: 1.25, volume: .4 }); this.shake(700, .007); buzz(saved ? 40 : [60, 30, 120]);
    const jet = this.time.addEvent({ delay: 16, loop: true, callback: () => { const m = this.mouth(), dx = aim.x - m.x, dy = aim.y - m.y; for (let i = 0; i < 4; i++) { const p = this.flame.emitParticleAt(m.x + rnd(-6, 6), m.y + rnd(-6, 6), 1); if (p) { const life = p.life / 1000; p.velocityX = dx / life * rnd(.85, 1.05) + rnd(-90, 90); p.velocityY = dy / life * rnd(.85, 1.05) + rnd(-90, 90); } } } });
    await this.wait(320); if (this.over) { jet.remove(); this.breathing = false; return; } if (saved || this.held === c || c.busy) { this.hp > 1 && this.float(aim.x, aim.y - 60, 'Saved', '#ffe2a8'); await this.wait(450); jet.remove(); say(this.free ? 'It missed. Hit it while it circles.' : 'It missed. Your turn.'); }
    else { c.busy = true; c.alive = false; const f = burnOn(c).from(c.x + rnd(-30, 30), c.y - 40, 200); this.tweens.add({ targets: f, p: 1, duration: 1500, ease: 'Sine.easeIn', onUpdate: () => { if (Math.random() < .6) this.embers.emitParticleAt(c.x + rnd(-100, 100), c.y + rnd(-150, 150), 1); }, onComplete: () => { const { kind, hx, hy, s0 } = c; this.cards = this.cards.filter(x => x !== c); c.destroy(); this.time.delayedCall(2200, () => { if (!this.over) this.dealIn(this.handCard(kind, hx, hy, s0), 0); }); } }); await this.wait(500); jet.remove(); this.hurt(2); say('Burned. You\'ll draw another in a moment.'); }
    this.breathing = false; this.nextBreath = this.time.now + (this.free ? 4600 : 5600);
  }
  async finish() {
    this.over = true; this.locked = true; this.drop(); const r = this.rig, cam = this.cameras.main; say(''); this.setSlow(.07); this.flash(.8, 0xfff0d0, 60); this.play('roar', { rate: .6, volume: .9 }); buzz([200, 60, 300]); cam.pan(r.x, r.y, 500, 'Cubic.easeOut'); cam.zoomTo(1.55, 600, 'Cubic.easeOut');
    await new Promise(q => this.after(1500, q)); this.untint(); this.setSlow(.5); const f = burnOn(r); this.play('fire', { rate: .7 }); r.near.setTint(0xffc090); 
    this.tweens.add({ targets: this.foeG, alpha: 0, duration: 200 }); this.tweens.add({ targets: f, p: 1, duration: 1300, onUpdate: () => { const v = cam.worldView; f.from((r.x - v.x) * W / v.width, (r.y - v.y) * H / v.height, 760); for (let i = 0; i < 3; i++) this.embers.emitParticleAt(r.x + rnd(-300, 300), r.y + rnd(-130, 130), 1); }, onComplete: () => { r.setVisible(false); this.shade.setVisible(false); } });
    await this.wait(900); this.setSlow(1); cam.pan(W / 2, H / 2, 900, 'Sine.easeInOut'); cam.zoomTo(1, 900, 'Sine.easeInOut'); this.play('coins'); this.play('met');
    const rain = this.time.addEvent({ delay: 45, repeat: 60, callback: () => { const p = this.coins.emitParticleAt(rnd(40, W - 40), -40, 1); if (p) { p.velocityX = rnd(-40, 40); p.velocityY = rnd(200, 500); } } });
    await this.wait(1500); const coin = this.add.image(W / 2, -160, 'coin').setDepth(960).setScale(2.3), dim = this.add.rectangle(W / 2, H / 2, W, H, 0x08040a, 0).setDepth(955); this.tweens.add({ targets: dim, fillAlpha: .72, duration: 700 });
    await this.tw(coin, { y: H * .4, duration: 900, ease: 'Bounce.easeOut' }); this.play('stamp'); this.tweens.add({ targets: coin, scaleX: { from: 2.3, to: -2.3 }, duration: 900, ease: 'Sine.easeInOut', yoyo: true, repeat: 1 });
    say('Every coin is stamped with a goat. <b>The guild\'s seal.</b><br>What is the guild\'s gold doing down here?'); await this.wait(5200); go('ledger');
  }
  update(t, ms) {
    const dt = Math.min(.04, ms / 1000) * this.slow; this.moveCards(dt); this.drawBar(dt); const r = this.rig, c = this.boss; if (!r.visible) return;
    this.clock = (this.clock || 0) + dt; const T = this.clock; this.beat += dt * (this.free ? 7.5 : 6.2) * (this.breathing ? .55 : 1); const B = Math.sin(this.beat); r.near.angle = -60 + 42 * B; r.far.angle = -64 + 36 * Math.sin(this.beat - .4);
    if (Math.floor(this.beat / TAU) !== this.lastBeat) { this.lastBeat = Math.floor(this.beat / TAU); if (this.free === true && !this.over) this.play('wings', { volume: .22 }); }
    this.kick = Math.max(0, (this.kick || 0) - dt * 3); let x, y, sc, z;
    if (this.free === true) { z = Math.sin(T * .8); x = W / 2 + Math.cos(T * .8) * 215; y = H * .3 + Math.sin(T * 1.6) * 95 - B * 13; sc = Phaser.Math.Linear(.5, 1.02 + .16 * z, this.big); this.dir = -Math.sin(T * .8) > 0 ? -1 : 1; }
    else { z = Math.sin(T * .75); x = c.x + Math.cos(T * .75) * 62 * c.s0; y = c.y - 60 * c.s0 + z * 60 * c.s0 - B * 6; sc = (.44 + .08 * z) * c.s0; this.dir = -Math.sin(T * .75) > 0 ? -1 : 1; if (this.free === 'tearing') { sc = .72 * c.s0; x = c.x + rnd(-9, 9); y = c.y - 20 + rnd(-9, 9); } this.cageG.clear().fillStyle(0xffffff).fillRect(c.x - 196 * c.s0, c.y - 296 * c.s0, 392 * c.s0, 592 * c.s0); }
    this.face += (this.dir - this.face) * (1 - Math.exp(-7 * dt)); const f = Math.abs(this.face) < .14 ? .14 * (Math.sign(this.face) || 1) : this.face;
    const k = 1 - Math.exp(-9 * dt); r.x += (x + this.kick * rnd(-14, 14) - r.x) * k; r.y += (y - this.kick * 40 - r.y) * k; r.setScale(sc * f, sc); r.rotation = (-Math.cos(T * .8) * .1 - (this.breathing ? .1 : 0)) * Math.sign(f);
    this.shade.setPosition(r.x, this.free === true ? r.y + 330 : c.y + 175 * c.s0).setScale(sc * 2.4, sc * 1.5).setAlpha(this.free === true ? .75 : .4).setDepth(this.free === true ? 95 : 25);
    if (Math.random() < .25) this.embers.emitParticleAt(r.x + rnd(-200, 200) * sc, r.y + rnd(-60, 90) * sc, 1);
    if (this.foeShown) { this.foeShown += (this.foe - this.foeShown) * Math.min(1, dt * 7); const g = this.foeG.clear(), w = 460, x0 = W / 2 - w / 2; g.fillStyle(0x120608, .92).fillRoundedRect(x0 - 5, 79, w + 10, 26, 7); g.fillStyle(0xff8a3c).fillRoundedRect(x0, 84, Math.max(0, w * this.foeShown / 34), 16, 4); g.fillStyle(0x120608).fillRect(W / 2 - 2, 82, 4, 20); }
    if (!this.locked && !this.breathing && !this.over && t > this.nextBreath) this.breathe();
  }
}

// ---------- Ledger ----------
class Ledger extends Base {
  constructor() { super('ledger'); }
  async create() {
    this.start0('desk'); say(''); this.held = null; await Promise.race([document.fonts.ready, this.wait(800)]);
    const w = 600, h = 760; if (this.textures.exists('page')) this.textures.remove('page'); const t = this.textures.createCanvas('page', w, h), g = t.getContext();
    g.fillStyle = '#e6d6b4'; g.beginPath(); g.moveTo(8, 12); for (let x = 8; x <= w - 8; x += 22) g.lineTo(x, 8 + rnd(0, 7)); for (let y = 8; y <= h - 8; y += 22) g.lineTo(w - 8 - rnd(0, 7), y); for (let x = w - 8; x >= 8; x -= 22) g.lineTo(x, h - 8 - rnd(0, 7)); for (let y = h - 8; y >= 8; y -= 22) g.lineTo(8 + rnd(0, 7), y); g.closePath(); g.fill(); g.save(); g.clip();
    for (let i = 0; i < 26; i++) { const x = rnd(0, w), y = rnd(0, h), r = rnd(20, 130), q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(140,96,44,.16)'); q.addColorStop(1, 'rgba(140,96,44,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); } g.restore();
    g.strokeStyle = 'rgba(70,40,24,.45)'; g.lineWidth = 2; g.strokeRect(34, 34, w - 68, h - 68); g.fillStyle = '#3a1d14'; g.textAlign = 'center'; g.font = '50px Grenze, Georgia, serif'; g.fillText('The Guild\'s Ledger', w / 2, 108); g.beginPath(); g.moveTo(80, 134); g.lineTo(w - 80, 134); g.stroke(); t.refresh();
    const s = Math.min(1.12, (H - 420) / h), cy = 100 + h * s / 2, page = this.add.image(W / 2, cy, 'page').setScale(s).setDepth(50), f = burnOn(page).from(W / 2 + 90, cy - 60, 640); f.p = 1;
    const sh = this.add.image(W / 2 + 14, cy + 22, 'shadow').setDisplaySize(w * s * 1.12, h * s * 1.1).setDepth(40).setAlpha(0); this.play('fire', { rate: .6, volume: .35 }); say('The dragon\'s fire runs backwards…');
    this.tweens.add({ targets: sh, alpha: .5, duration: 2600 });
    await this.tw(f, { p: 0, duration: 3000, ease: 'Sine.easeInOut', onUpdate: () => { for (let i = 0; i < 2; i++) { const a = rnd(0, TAU), q = this.embers.emitParticleAt(W / 2 + Math.cos(a) * 330 * (1 - f.p * .4), cy + Math.sin(a) * 400 * (1 - f.p * .4), 1); if (q) { q.velocityX = -Math.cos(a) * 190; q.velocityY = -Math.sin(a) * 210; } } } }); page.resetPostPipeline(); say('');
    const rows = [['To the Dragon, for its silence', '400 g'], ['To the Warden, for deep graves', '60 g'], ['To the clerk, to lose this page', '15 g'], ['For blaming the goat', '0 g']]; let y = 208;
    for (const [i, [a, b]] of rows.entries()) { // written in as you watch, by nobody
      const last = i === rows.length - 1, mk = (x, txt, o) => this.add.text(W / 2 + (x - w / 2) * s, cy + (y - h / 2) * s, txt, { fontFamily: 'Alegreya', fontSize: Math.round(32 * s), color: last ? '#9c1712' : '#3a1d14' }).setOrigin(o, .5).setDepth(60), L = mk(62, '', 0), R = mk(w - 62, '', 1);
      for (let n = 1; n <= a.length; n++) { L.setText(a.slice(0, n)); if (n % 3 === 0) this.play('deal', { volume: .06, rate: 2.2 }); await this.wait(last ? 46 : 26); } await this.wait(last ? 700 : 150); R.setText(b); this.play('stamp', { volume: last ? .7 : .3 }); if (last) { this.shake(140, .006); buzz(60); } y += 100; await this.wait(350);
    }
    const seal = this.add.image(W / 2, cy + (650 - h / 2) * s, 'emblem').setDisplaySize(150 * s, 150 * s).setTint(0xb3201c).setBlendMode('MULTIPLY').setAlpha(0).setDepth(61).setRotation(-.2), z0 = seal.scaleX;
    seal.setScale(z0 * 2.2); await this.tw(seal, { alpha: .8, scale: z0, duration: 170, ease: 'Cubic.easeIn' }); this.play('stomp', { volume: .5 }); this.shake(120, .006); buzz(40);
    await this.wait(700); const gy = Math.min(H - 120, cy + h * s / 2 + 90), goat = this.add.image(-120, gy, 'goat-worried').setDepth(80).setScale(.78); await this.tw(goat, { x: 125, duration: 420, ease: 'Back.easeOut' });
    const q = this.add.text(240, gy, '', { fontFamily: 'Alegreya', fontSize: 36, color: '#fbeed6', wordWrap: { width: W - 280 }, lineSpacing: 4, stroke: '#14080a', strokeThickness: 8 }).setOrigin(0, .5).setDepth(80), type = async l => { for (let n = 1; n <= l.length; n++) { q.setText(l.slice(0, n)); await this.wait(24); } };
    await type('“They paid the dragon. They paid the clerk.”'); await this.wait(1500); goat.setTexture('goat-disapproving'); this.tweens.add({ targets: goat, angle: { from: -4, to: 0 }, duration: 300, ease: 'Back.easeOut' }); await type('“I did it for nothing. I didn\'t even know I was doing it.”');
    this.time.delayedCall(1200, () => say('That\'s the test. Play any part again below.'));
  }
  targetFor() { return null; }
}

const nav = [...document.querySelectorAll('[data-go]')];
let game;
const go = k => { nav.forEach(b => b.setAttribute('aria-pressed', b.dataset.go === k)); sayEl.innerHTML = ''; ['fight', 'dragon', 'ledger', 'boot'].forEach(x => { if (game.scene.isActive(x)) game.scene.stop(x); }); game.sound.stopAll(); game.scene.start(k); };
nav.forEach(b => b.addEventListener('click', () => { if (!document.getElementById('load')) go(b.dataset.go); }));
document.querySelector('[data-sound]').addEventListener('click', e => { Base.mute = !Base.mute; e.currentTarget.setAttribute('aria-pressed', !Base.mute); game.sound.stopAll(); });
game = new Phaser.Game({ type: Phaser.WEBGL, parent: 'game', width: W, height: H, backgroundColor: '#0d0a10', scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH }, scene: [Boot, Fight, Dragon, Ledger], input: { activePointers: 2 }, render: { powerPreference: 'high-performance' }, banner: false });
window.lab = game; // for the test script
}
