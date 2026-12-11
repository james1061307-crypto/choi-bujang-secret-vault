import assert from 'node:assert/strict';
import { test } from 'node:test';

import { collectOperations } from '../src/operations.mjs';
import handler from '../api/operations.js';

test('operations uses actual fixture decisions', async () => {
  const result = await collectOperations();

  assert.equal(result.policy.ruleCount, 3);
  assert.equal(result.policy.decisions.length, 5);

  assert.ok(
    result.policy.decisions.every(item => item.passed)
  );
});

test('operations reports actual detection results', async () => {
  const result = await collectOperations();

  assert.deepEqual(
    result.detection.map(item => item.observed),
    [
      'observe',
      'observe',
      'propose_revocation',
      'propose_revocation'
    ]
  );

  assert.equal(result.revocation.proposals, 2);
  assert.equal(result.revocation.actualRevocation, null);
});

test('official attacks remain unexecuted', async () => {
  const result = await collectOperations();

  assert.equal(result.officialAttacks.total, 41);
  assert.equal(result.officialAttacks.passed, 0);
  assert.equal(result.officialAttacks.failed, 0);
  assert.equal(result.officialAttacks.notRun, 41);
});

test('operations exposes only redacted recovery summary', async () => {
  const result = await collectOperations();

  assert.equal(result.recovery.verifiedFiles, 8);
  assert.equal(result.recovery.backupVerified, true);
  assert.equal(result.recovery.changedTrialFiles, 0);

  assert.equal(result.recovery.source, 'local_policy_recovery');

  const json = JSON.stringify(result);

  assert.ok(!json.includes('access_token'));
  assert.ok(!json.includes('owner_id'));
  assert.ok(!json.includes('privateKey'));
  assert.ok(!json.includes('operations-fixture'));
  assert.ok(!json.includes('"body":'));
  assert.ok(!json.includes('"publicKey":'));
});

test('operations API rejects modification requests', async () => {
  let status;
  let body;

  await handler({ method: 'POST' }, {
    setHeader() {},
    status(value) {
      status = value;
      return {
        json(value) {
          body = value;
        }
      };
    }
  });

  assert.equal(status, 405);
  assert.equal(body.error, 'METHOD_NOT_ALLOWED');
});
