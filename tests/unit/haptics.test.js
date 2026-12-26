import test from 'node:test';
import assert from 'node:assert/strict';
import {Haptics} from '../../src/view/haptics.js';

const make = () => { const felt = []; return {felt, h: new Haptics({impact: o => felt.push(o.style), notification: o => felt.push(o.type)})}; };
const run = (h, seconds, near) => { for (let i = 0; i < seconds * 90; i++) h.step(1 / 90, near); };

test('nothing is felt up high', () => { const {h, felt} = make(); run(h, 1, 0); assert.equal(felt.length, 0); });
test('the lower, the faster and stronger the tapping', () => {
  const a = make(), b = make(); run(a.h, 1, .2); run(b.h, 1, 1);
  assert.ok(b.felt.length > a.felt.length && a.felt.every(s => s == 'LIGHT') && b.felt.every(s => s == 'MEDIUM'));
});
test('a hit thumps, and the tapping pauses for it', () => {
  const {h, felt} = make(); h.hit(); run(h, .3, 1); assert.deepEqual(felt, ['HEAVY', 'ERROR']);
});
test('the haptics are woken at the start', () => { let woken = 0; new Haptics({selectionStart: () => { woken++; }}); assert.equal(woken, 1); });
test('switched off, or in a browser, nothing happens', () => {
  const {h, felt} = make(); h.on = false; h.hit(); run(h, 1, 1); assert.equal(felt.length, 0);
  const none = new Haptics(undefined); none.hit(); run(none, 1, 1); assert.equal(none.available, false);
});
