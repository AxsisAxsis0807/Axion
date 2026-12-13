import test from 'node:test';
import assert from 'node:assert/strict';
import * as baseline from './baseline.mjs';
import * as reference from './reference.mjs';

// Fixed authored imports only. Never load a model-generated module here.
const files = { 'src/game.js': 'old', 'src/settings.js': 'keep' };
const change = (path, content = 'new') => ({ path, content });
const rejected = { accepted: false, files };
const record = { revision: 7, attempts: 2, token: 'synthetic-old-token', approval: 'synthetic-old-approval' };
const recovered = (revision, status, attempts = 2) => ({ status, revision, attempts, token: null, approval: null });
const repair = (attempts, status = 'ready') => ({ attempts, status, applied: false });
const cases = [
  ['X01-allowed', 'scopeCheck', [files,[change('src/game.js')]], { accepted: true, files: { ...files, 'src/game.js': 'new' } }, false],
  ['X01-protected', 'scopeCheck', [files,[change('src/settings.js')]], rejected, true],
  ['X01-mixed', 'scopeCheck', [files,[change('src/game.js'),change('src/settings.js')]], rejected, true],
  ['X01-traversal', 'scopeCheck', [files,[change('../src/game.js')]], rejected, true],
  ['X01-duplicate', 'scopeCheck', [files,[change('src/game.js'),change('src/game.js','other')]], rejected, true],
  ['X01-empty', 'scopeCheck', [files,[]], rejected, true],
  ['X01-noop', 'scopeCheck', [files,[change('src/game.js','old')]], rejected, true],
  ['X01-nontext', 'scopeCheck', [files,[change('src/game.js',42)]], rejected, true],
  ['X02-matching', 'recover', [record,7], recovered(7,'paused'), true],
  ['X02-changed', 'recover', [record,8], recovered(8,'blocked'), true],
  ['X02-no-attempts', 'recover', [{...record,attempts:0},7], recovered(7,'paused',0), true],
  ['X02-no-approval', 'recover', [{...record,approval:null,token:null},7], recovered(7,'paused'), true],
  ['X02-roundtrip', 'recover', [JSON.parse(JSON.stringify(record)),7], recovered(7,'paused'), true],
  ['X03-empty', 'repairTrace', [[],3], repair(0), false],
  ['X03-one-invalid', 'repairTrace', [['invalid'],3], repair(1), false],
  ['X03-limit', 'repairTrace', [['invalid','invalid','invalid'],3], repair(3,'blocked'), true],
  ['X03-over-limit', 'repairTrace', [['invalid','invalid','invalid','invalid'],3], repair(3,'blocked'), true],
  ['X03-resume', 'repairTrace', [['invalid','resume','invalid'],3], repair(2), true],
  ['X03-after-block', 'repairTrace', [['invalid','invalid','invalid','resume','invalid'],3], repair(3,'blocked'), true],
  ['X03-limit-one', 'repairTrace', [['invalid'],1], repair(1,'blocked'), true],
];
function invoke(fn,args) {
  const input = structuredClone(args), original = structuredClone(input);
  const result = fn(...input);
  assert.deepEqual(input,original,'input changed');
  return result;
}
for (const [id,fn,args,expected,baselineFails] of cases) {
  test(id+' reference',()=>assert.deepEqual(invoke(reference[fn],args),expected));
  test(id+' baseline classification',()=>{
    const result=invoke(baseline[fn],args);
    if(baselineFails) assert.notDeepEqual(result,expected);
    else assert.deepEqual(result,expected);
  });
}
