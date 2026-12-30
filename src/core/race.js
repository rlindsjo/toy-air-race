// The game itself: the countdown, tricks, gates, touches, balls, penalties and score.
// It draws nothing and makes no sound. What happens is noted in `events`, for the screen to react to.
import {layout} from './course.js';
import {Balls} from './balls.js';
import {placeIslands} from './islands.js';
import {pilot} from './pilot.js';
import * as rules from './rules.js';
import {TUNE, BOOST} from '../data/physics.js';
import {SCORING} from '../data/scoring.js';
import {NORMAL, EASY} from '../data/easy.js';

export const RUN_IN = 3; // seconds of countdown, flown as a running start
const COST = SCORING.penalty, FILL = BOOST.fill;

export class Race {
  /** phase: 'demo' (flying behind the menu), 'count', 'race' or 'end'. */
  constructor(track, flight) {
    this.easy = false; // set before start()
    this.track = track; this.practice = track.kind == 'practice'; this.flight = flight;
    this.gates = layout(track.gates);
    for (const g of this.gates) g.pylons = (g.item.pylons ?? []).map(r => ({x: g.x + g.rx * r, z: g.z + g.rz * r, hit: false}));
    this.balls = new Balls(this.gates); this.islands = placeIslands(this.gates).islands;
    this.events = []; this.demo();
  }
  emit(type, more) { this.events.push({type, ...more}); }

  place() {
    this.flight.reset(0, 9, -30, 0);
    Object.assign(this, {next: 0, time: 0, pen: 0, tricks: 0, clean: 0, collected: 0, bonus: 0, meter: BOOST.start, lock: -1, queued: null, hop: false, slow: 1, count: 0, boosting: false});
    this.balls.reset();
    for (const g of this.gates) { g.knock = 0; g.pylons.forEach(p => p.hit = false); }
    this.emit('placed');
  }
  demo() { this.phase = 'demo'; this.place(); }
  start() {
    this.balls.reach = this.slack.ballReach;
    this.place(); this.phase = 'count'; this.count = RUN_IN;
    this.flight.reset(0, 9, this.flight.z - RUN_IN * TUNE.cruise, 0); this.emit('moved'); this.emit('count', {n: RUN_IN});
  }

  // ---- tricks. One per gate: after a trick the trick button stays locked until you clear another gate.
  // At a trick sign you fly it yourself: nose up for a loop, down for a dive, or push to the side you roll to. You can press early,
  // and the trick starts by itself at the right spot.
  get slack() { return this.easy ? EASY : NORMAL; }
  zone(g = this.gates[this.next]) { return this.flight.trick ? '' : rules.zone(g, this.flight, this.slack); }
  can(kind) {
    const g = this.gates[this.next]; if (this.phase != 'race' || this.flight.trick || this.hop || !g) return false;
    return g.trick ? g.trick == kind && /early|now/.test(this.zone()) && !this.queued : this.lock != this.next && !this.practice;
  }
  trick(kind, dir = 0) {
    if (!this.can(kind)) {
      const g = this.gates[this.next];
      if (this.phase == 'race' && !this.flight.trick && !this.queued && !this.hop) this.emit('refused', {text: this.practice || g.trick ? g.trick == kind ? 'Closer first' : 'Not here' : 'Clear a gate first'});
      return;
    }
    const sign = this.gates[this.next].trick;
    const way = {loop: [dir > 0, 'Nose up for a loop'], dive: [dir < 0, 'Nose down to loop down'], roll: [dir != 0, 'Left or right for a roll']}[sign];
    if (way && !way[0]) return this.emit('refused', {text: way[1]});
    if (sign) this.queued = {kind, dir};
    else {
      this.lock = this.next;
      if (kind == 'loop' && dir < 0 && !this.flight.roomBelow()) this.hop = true; // too low: climbs first
      else { this.flight.start(kind, dir || 1); this.emit('trick'); }
    }
  }
  rise() { // an inverted loop asked for low down starts once there is room for it
    if (this.flight.roomBelow() && this.flight.start('loop', -1)) { this.hop = false; this.emit('trick'); }
  }
  fire() { // starts a queued trick once the plane reaches the obstacle
    if (!this.queued) return; const g = this.gates[this.next], z = this.zone(g); if (z == 'early' || (z == 'off' && this.slack.wait)) return;
    const q = this.queued; this.queued = null; if (z != 'now') return;
    this.flight.start(q.kind == 'roll' ? 'roll' : 'loop', q.dir, g); this.emit('trick');
  }
  /** While a press waits for its spot, the push that asked for the trick must not also steer the plane out of place. */
  settle(c) {
    const {kind, dir} = this.queued, P = this.flight, g = this.gates[this.next];
    if (kind == 'loop') return {...c, y: Math.min(c.y, 0)};
    if (kind == 'dive') return c.y > 0 ? c : {...c, y: Math.max(-1, Math.min(1, (g.aimY - P.y) / 6))}; // back up to the line
    if (c.x * dir < 0) return c; // steering the other way still counts
    const off = Math.atan2(Math.sin(g.h - P.h), Math.cos(g.h - P.h));
    return {...c, x: Math.max(-1, Math.min(1, -off * 2.6))}; // line up with the pole
  }

  // ---- mistakes
  fine(seconds, text) { if (this.practice) { this.emit('mistake', {text}); return; } this.pen += seconds; this.emit('penalty', {text, seconds}); }
  retry(text) {
    const g = this.gates[this.next]; this.emit('retry', {text});
    this.flight.reset(g.x - g.fx * 85, g.trick ? g.aimY : 8, g.z - g.fz * 85, g.h);
    g.knock = 0; g.pylons.forEach(p => p.hit = false); this.balls.reset(this.next); this.queued = null; this.hop = false; this.emit('moved');
  }

  // ---- gates
  pass() {
    const g = this.gates[this.next], P = this.flight; if (P.trick?.around) return; if (rules.local(g, P).f < rules.judgedAt(g, this.slack)) return;
    const v = rules.judge(g, P), knocked = g.knock || g.pylons.some(p => p.hit);
    if (this.practice && v != 'ok') return this.retry(v == 'hit' ? 'Aim for the middle' : rules.why(g, P, v));
    if (v == 'ok') { if (!knocked) this.clean++; this.meter = Math.min(1, this.meter + g.item.boost); this.emit('cleared', {gate: g}); }
    else if (v == 'hit') { this.fine(COST.hit, 'Clipped the ring'); P.bump(); this.emit('hit'); }
    else if (v == 'wrong' && knocked) this.emit('wrong'); // already fined for the hit
    else { this.fine(COST[v], rules.why(g, P, v)); this.emit('wrong'); }
    if (++this.next >= this.gates.length) this.finish();
  }
  rounded(k) { // a loop or roll around its obstacle has just ended
    const g = this.gates[this.next];
    if (!k.clean) { if (this.practice) return this.retry('You touched it'); this.fine(COST.miss, 'Touched it'); }
    else { this.clean++; this.tricks++; this.meter = Math.min(1, this.meter + FILL.trick); this.emit('rounded', {kind: k.kind, gate: g}); }
    this.next++; this.lock = this.next;
  }
  collide() {
    const P = this.flight, points = P.points();
    for (const g of this.gates.slice(Math.max(0, this.next - 1), this.next + 2)) {
      for (const p of g.pylons) if (!p.hit && rules.touchesPylon(points, p)) { p.hit = true; P.bump(); this.fine(COST.hit, 'Pylon hit'); this.emit('hit', {pylon: p}); }
      if (g.item.bar && !g.knock && rules.touchesBar(points, g)) { g.knock = 1; P.bump(); this.fine(COST.hit, 'Bar hit'); this.emit('hit'); }
    }
    for (const q of this.islands) { // fly into an island and you are pushed up over it
      const d = Math.hypot(P.x - q.x, P.z - q.z);
      if (d < q.r) { const top = q.h * Math.sqrt(1 - (d / q.r) ** 2) + 2; if (P.y < top) { P.y += Math.min(top - P.y, .6); P.pitch = Math.max(P.pitch, .5); } }
    }
  }
  rescue() { // strayed far away: back on the line, facing the next gate
    const g = this.gates[this.next], P = this.flight; if (Math.hypot(P.x - g.x, P.z - g.z) < 230) return;
    P.reset(g.x - g.fx * 60, g.aimY, g.z - g.fz * 60, g.h); this.fine(COST.miss, 'Back on course'); this.emit('moved');
  }

  // ---- score
  finish() { this.phase = 'end'; this.emit('finish'); }
  /** Points from balls so far. The time bonus is added at the end. */
  points() { return this.collected * SCORING.ballPoints + this.bonus * SCORING.streakPoints; }
  result() {
    const time = this.time + this.pen, timeBonus = Math.round(Math.max(0, (this.track.par ?? SCORING.par) - time) * SCORING.timePoints), total = timeBonus + this.points(), m = this.track.medals;
    return {time, timeBonus, total, balls: this.collected, ballPoints: this.collected * SCORING.ballPoints, streakPoints: this.bonus * SCORING.streakPoints,
      penalty: this.pen, clean: this.clean, gates: this.gates.length, tricks: this.tricks, medal: !m ? '' : total >= m.gold ? 'gold' : total >= m.silver ? 'silver' : total >= m.bronze ? 'bronze' : ''};
  }

  /** Easy mode leans the steering towards the ball line. The more you steer, the less it does. */
  assist(input) {
    const k = this.slack.steer; if (!k) return input;
    const line = pilot(this), lean = (mine, theirs) => mine + (theirs - mine) * k * (1 - Math.abs(mine));
    return {...input, x: lean(input.x, line.x), y: lean(input.y, line.y)};
  }

  /** One time step. `input` is {x, y, boost, trick, manual}, used while racing; the rest of the time the plane flies itself.
      Returns the time that passed for the plane, which is shorter in practice. */
  step(dt, input) {
    const P = this.flight;
    // practice is flown a little slower, and time stretches at a sign until you press the button
    const pace = !this.practice || this.phase != 'race' ? 1 : !this.queued && input?.manual && /early|now/.test(this.zone()) ? .3 : .8;
    this.slow += (pace * (this.phase == 'race' ? this.slack.speed : 1) - this.slow) * Math.min(1, dt * 8); dt *= this.slow;
    if (this.phase == 'count') {
      const before = Math.ceil(this.count); this.count -= dt;
      if (this.count <= 0) { this.phase = 'race'; this.emit('go'); } else if (Math.ceil(this.count) != before) this.emit('count', {n: Math.ceil(this.count)});
      P.step(dt, 0, 0, false); this.balls.step(P, this.next); this.boosting = false; return dt;
    }
    const racing = this.phase == 'race'; let c = racing ? this.assist(input) : this.phase == 'end' ? {x: .25, y: P.y < 16 ? .4 : 0} : pilot(this);
    this.boosting = racing && c.boost && this.meter > 0; if (this.boosting) this.meter = Math.max(0, this.meter - BOOST.burn * dt);
    if (c.trick) { if (racing) this.trick(c.trick, c.dir); else P.start(c.trick == 'roll' ? 'roll' : 'loop', c.trick == 'loop' ? 1 : -1, this.gates[this.next]); }
    if (racing) { this.fire(); if (this.queued) c = this.settle(c); if (this.hop) this.rise(); if (this.hop) c = {...c, y: 1}; }
    const done = P.step(dt, c.x, c.y, this.boosting);
    if (racing) {
      this.time += dt;
      const got = this.balls.step(P, this.next, P.trick ?? done);
      if (got.n) { this.collected += got.n; this.meter = Math.min(1, this.meter + got.n * FILL.ball); P.zip = Math.min(TUNE.zipMax, P.zip + got.swirl * TUNE.zip); this.emit('balls'); }
      if (got.bonus) { this.bonus += got.bonus; this.emit('streak'); }
      this.collide(); if (done?.around) this.rounded(done); else this.pass(); if (this.phase == 'race') this.rescue();
      if (done?.clean && !done.around) { this.tricks++; this.meter = Math.min(1, this.meter + FILL.free); this.emit('flourish', {kind: done.kind, down: done.down}); }
    } else if (this.phase == 'demo') {
      this.balls.step(P, this.next, P.trick ?? done);
      const g = this.gates[this.next];
      if ((done?.around || (!P.trick?.around && rules.local(g, P).f > (g.trick ? 20 : 0))) && ++this.next >= this.gates.length) this.place();
    }
    return dt;
  }
}
