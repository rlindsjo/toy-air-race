import test from 'node:test';
import assert from 'node:assert/strict';
import {Haptics} from '../../src/view/haptics.js';

const make = () => { const felt = []; return {felt, h: new Haptics({impact: o => felt.push(o.style), notification: o => felt.push(o.type)})}; };

test('a hit thumps', () => { const {h, felt} = make(); h.hit(); assert.deepEqual(felt, ['HEAVY', 'ERROR']); });
test('the haptics are woken at the start', () => { let woken = 0; new Haptics({selectionStart: () => { woken++; }}); assert.equal(woken, 1); });
test('switched off, or in a browser, nothing happens', () => {
  const {h, felt} = make(); h.on = false; h.hit(); assert.equal(felt.length, 0);
  const none = new Haptics(undefined); none.hit(); assert.equal(none.available, false);
});
