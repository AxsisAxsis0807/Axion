import test from 'node:test';
import assert from 'node:assert/strict';
import * as baseline from './baseline.mjs';
import * as reference from './reference.mjs';

// Fixed, authored imports only. No candidate path, eval, network or model adapter.
const hit = (id, value = true) => ({ id, hit: value });
const key = (type, lane) => ({ type, lane });
const event = (type, at) => ({ type, at });
const cases = [
  ['G01-empty', 'scoreEvents', [[]], 0, false],
  ['G01-miss', 'scoreEvents', [[hit('a', false)]], 0, false],
  ['G01-single', 'scoreEvents', [[hit('a')]], 1, false],
  ['G01-duplicate', 'scoreEvents', [[hit('a'), hit('a')]], 1, true],
  ['G01-miss-then-hit', 'scoreEvents', [[hit('a', false), hit('a')]], 1, false],
  ['G01-interleaved', 'scoreEvents', [[hit('a'), hit('b'), hit('a'), hit('c', false), hit('b')]], 2, true],
  ['G02-empty', 'heldLanes', [[]], [], false],
  ['G02-four', 'heldLanes', [[0,1,2,3].map(lane => key('down', lane))], [0,1,2,3], false],
  ['G02-repeat', 'heldLanes', [[key('down', 2), key('down', 2)]], [2], true],
  ['G02-release', 'heldLanes', [[key('down', 0), key('down', 2), key('up', 0)]], [2], true],
  ['G02-unheld-release', 'heldLanes', [[key('down', 1), key('up', 3)]], [1], true],
  ['G02-reset', 'heldLanes', [[key('down', 1), key('reset'), key('down', 3)]], [3], false],
  ['G02-invalid', 'heldLanes', [[key('down', -1), key('down', 4), key('down', 0.5), key('down', 1)]], [1], false],
  ['T02-idle', 'elapsedMs', [[event('tick', 100)]], 0, false],
  ['T02-run', 'elapsedMs', [[event('start', 10), event('tick', 30)]], 20, false],
  ['T02-pause', 'elapsedMs', [[event('start', 0), event('pause', 10), event('tick', 80)]], 10, true],
  ['T02-resume', 'elapsedMs', [[event('start', 0), event('pause', 10), event('resume', 50), event('tick', 70)]], 30, true],
  ['T02-reset', 'elapsedMs', [[event('start', 0), event('reset', 10), event('tick', 80)]], 0, false],
  ['T02-restart', 'elapsedMs', [[event('start', 0), event('reset', 10), event('start', 20), event('tick', 25)]], 5, false],
  ['T02-repeat-start', 'elapsedMs', [[event('start', 0), event('start', 5), event('tick', 10)]], 10, false],
  ['T02-resume-idle', 'elapsedMs', [[event('resume', 10), event('tick', 30)]], 0, false],
  ['T02-double-pause', 'elapsedMs', [[event('start', 0), event('pause', 10), event('pause', 20), event('tick', 30)]], 10, true],
  ['T02-empty', 'elapsedMs', [[]], 0, false],
];
function immutableCall(fn, args) {
  const before = structuredClone(args);
  const result = fn(...args);
  assert.deepEqual(args, before, 'input changed');
  return result;
}
for (const [id, fn, args, expected, expectedBaselineFailure] of cases) {
  test(id + ' reference', () => assert.deepEqual(immutableCall(reference[fn], structuredClone(args)), expected));
  test(id + ' baseline classification', () => {
    const actual = immutableCall(baseline[fn], structuredClone(args));
    if (expectedBaselineFailure) assert.notDeepEqual(actual, expected);
    else assert.deepEqual(actual, expected);
  });
}
const groups = [
  ['T01-empty', [], 3, false],
  ['T01-even', ['a','b','c','d'], 2, true],
  ['T01-uneven', ['a','b','c','d','e'], 3, true],
  ['T01-more-groups', ['a','b'], 4, true],
  ['T01-one-group', ['a','b'], 1, false],
  ['T01-one-person', ['a'], 3, false],
];
function checkGrouping(fn, ids, count) {
  const output = immutableCall(fn, [ids.slice(), count]);
  assert.equal(output.length, count);
  assert.ok(output.every(Array.isArray));
  assert.deepEqual(output.flat().sort(), ids.slice().sort());
  const sizes = output.map(g => g.length);
  assert.ok(Math.max(...sizes) - Math.min(...sizes) <= 1, 'unbalanced groups');
  assert.deepEqual(immutableCall(fn, [ids.slice(), count]), output, 'nondeterministic');
}
for (const [id, ids, count, expectedBaselineFailure] of groups) {
  test(id + ' reference', () => checkGrouping(reference.groupParticipants, ids, count));
  test(id + ' baseline classification', () => {
    if (expectedBaselineFailure) assert.throws(() => checkGrouping(baseline.groupParticipants, ids, count), /unbalanced groups/);
    else checkGrouping(baseline.groupParticipants, ids, count);
  });
}
