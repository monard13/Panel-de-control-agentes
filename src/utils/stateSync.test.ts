import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDuplicateGmailEvent,
  rebaseState,
  resolveStatePut,
  syncModeFromProbe,
} from './stateSync';

test('resolveStatePut accepts matching versions and bumps the version', () => {
  assert.deepEqual(resolveStatePut(0, 0), { action: 'accept', nextVersion: 1 });
  assert.deepEqual(resolveStatePut(7, 7), { action: 'accept', nextVersion: 8 });
});

test('resolveStatePut reports conflict when another device wrote first', () => {
  assert.deepEqual(resolveStatePut(8, 7), { action: 'conflict', currentVersion: 8 });
  assert.deepEqual(resolveStatePut(1, 0), { action: 'conflict', currentVersion: 1 });
});

test('isDuplicateGmailEvent dedupes by real Gmail ID only', () => {
  const existing = ['1a26b7842f927eed', '1a26b79f7286c045'];
  assert.equal(isDuplicateGmailEvent(existing, '1a26b7842f927eed'), true);
  assert.equal(isDuplicateGmailEvent(existing, ' 1a26b79f7286c045 '), true);
  assert.equal(isDuplicateGmailEvent(existing, '1a26nuevo0000000'), false);
  assert.equal(isDuplicateGmailEvent(existing, ''), false);
  assert.equal(isDuplicateGmailEvent(existing, null), false);
  assert.equal(isDuplicateGmailEvent(existing, undefined), false);
});

test('syncModeFromProbe maps backend probe statuses to sync modes', () => {
  assert.equal(syncModeFromProbe(200), 'remote');
  assert.equal(syncModeFromProbe(401), 'needs_code');
  assert.equal(syncModeFromProbe(503), 'local');
  assert.equal(syncModeFromProbe(500), 'local');
  assert.equal(syncModeFromProbe(null), 'local');
});

test('rebase preserves both sessions editing different tasks after a stale save', () => {
  const base = { tasks: [{ id: 'a', title: 'A' }, { id: 'b', title: 'B' }] };
  const local = { tasks: [{ id: 'a', title: 'A2' }, base.tasks[1]] };
  const remote = { tasks: [base.tasks[0], { id: 'b', title: 'B2' }] };
  assert.equal(resolveStatePut(2, 1).action, 'conflict');
  const result = rebaseState(base, local, remote);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(JSON.parse(JSON.stringify(result.state)), { tasks: [{ id: 'a', title: 'A2' }, { id: 'b', title: 'B2' }] });
  assert.equal(resolveStatePut(2, 2).action, 'accept');
});

test('rebase isolates competing changes while preserving independent field edits', () => {
  const base = { tasks: [{ id: 'a', title: 'A', status: 'todo', delivery: 'TBD' }] };
  const local = { tasks: [{ id: 'a', title: 'Local', status: 'in progress', delivery: 'TBD' }] };
  const remote = { tasks: [{ id: 'a', title: 'Server', status: 'todo', delivery: 'Friday' }] };
  const result = rebaseState(base, local, remote);
  assert.deepEqual(result.conflicts, ['tasks[a].title']);
  assert.equal(result.state.tasks[0].title, 'Local');
  assert.equal(result.remoteChoice.tasks[0].title, 'Server');
  for (const state of [result.state, result.remoteChoice]) {
    assert.equal(state.tasks[0].status, 'in progress');
    assert.equal(state.tasks[0].delivery, 'Friday');
  }
});

test('rebase keeps remote webhook additions while retaining a browser draft', () => {
  const base = { messages: [{ id: 'a', content: 'Draft' }] };
  const local = { messages: [{ id: 'a', content: 'Revised draft' }] };
  const remote = { messages: [...base.messages, { id: 'b', content: 'Inbound' }] };
  const result = rebaseState(base, local, remote);
  assert.deepEqual(result.conflicts, []);
  assert.deepEqual(result.state.messages.map(x => x.content), ['Revised draft', 'Inbound']);
});
