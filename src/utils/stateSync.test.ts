import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isDuplicateGmailEvent,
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
