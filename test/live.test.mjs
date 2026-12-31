import assert from 'node:assert/strict';
import fs from 'node:fs';
import { apply } from '../host/index.js';

let log = '', section, broken = false;
const jobs = [], children = [];
const ctx = {
  effect: fn => fn(), on() {},
  systemPrompt: { context: entry => { section = entry; } },
  get(name) {
    if (broken) throw Error('fixture');
    if (name === 'jobs') return { list: () => jobs };
    if (name === 'agents') return { list: () => children, isOwnedBy: id => id !== 'foreign' };
  },
};
const { statSync, readFileSync, writeFileSync, appendFileSync } = fs;
try {
  fs.statSync = () => ({ size: Buffer.byteLength(log) });
  fs.readFileSync = () => log;
  fs.writeFileSync = (_, text) => { log = text; };
  fs.appendFileSync = (_, text) => { log += text; };
  apply(ctx);
  const before = log;
  const render = () => section.text({ agent: { id: 'me' } });
  assert.equal(render(), '');
  jobs.push({ id: 'owned', owner: 'me', status: 'running' }, { id: 'other', owner: 'them', status: 'running' });
  assert.match(render(), /owned — running/);
  assert.doesNotMatch(render(), /other — running/);
  assert.ok(render().length < 210);
  children.push({ id: 'foreign', status: 'running' }, { id: 'idle', status: 'idle' });
  for (let i = 0; i < 13; i++) children.push({ id: 'child' + i, status: 'running' });
  const live = render();
  assert.match(live, /Subagents \(13\):/);
  assert.match(live, /Background jobs \(1\):/);
  assert.match(live, /…and 1 more/);
  assert.doesNotMatch(live, /foreign|idle|child12/);
  assert.match(live, /job_output/);
  children.length = jobs.length = 0;
  assert.equal(render(), '');
  assert.equal(log, before);
  log = 'x'.repeat(1024).concat('\n').repeat(2100);
  broken = true;
  assert.equal(render(), '');
  assert.ok(log.length < 2 * 1024 * 1024);
  assert.match(log, /provider 异常.*fixture/);
} finally {
  Object.assign(fs, { statSync, readFileSync, writeFileSync, appendFileSync });
}
console.log('PASS: idle, owner, no provider writes, runtime rotation, error fallback');
