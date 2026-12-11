import { randomUUID } from 'node:crypto';
import { decide, RULE_IDS } from './decider.mjs';
import { detect } from './detect.mjs';
import { fixtureRequests } from '../scripts/fixture-7.mjs';
import recovery from './recovery-summary.json' with { type: 'json' };

export async function collectOperations() {
  const { normal, suspicious } = fixtureRequests();

  const cases = [
    {
      name: 'registered_device',
      input: normal,
      expected: 'allow'
    },
    {
      name: 'unregistered_device',
      input: {
        ...normal,
        deviceRegistered: false
      },
      expected: 'deny'
    },
    {
      name: 'combined_risk',
      input: suspicious,
      expected: 'step_up'
    },
    {
      name: 'verified_step_up',
      input: {
        ...suspicious,
        stepUp: {
          verified: true,
          authAgeSeconds: 60
        }
      },
      expected: 'allow'
    },
    {
      name: 'outside_resource',
      input: {
        ...normal,
        service: 'instructor',
        path: '/api/instructor/materials',
        route: 'GET /api/instructor/materials'
      },
      expected: 'deny'
    }
  ];

  const decisions = [];

  for (const item of cases) {
    const request = {
      ...item.input,
      requestId: randomUUID(),
      at: new Date().toISOString()
    };

    const result = await decide(request);

    const valid =
      result.schema === 'aleph.decision.v1' &&
      result.requestId === request.requestId &&
      Array.isArray(result.ruleIds) &&
      result.ruleIds.every(id => RULE_IDS.includes(id));

    if (!valid) {
      throw new Error('INVALID_DECISION_RESPONSE');
    }

    decisions.push({
      name: item.name,
      requestId: result.requestId,
      expected: item.expected,
      observed: result.decision,
      reasonCode: result.reasonCode,
      ruleIds: result.ruleIds,
      passed: result.decision === item.expected,
      checkedAt: new Date().toISOString(),
      source: 'server_fixture'
    });
  }

  const now = Date.now();

  function events(count) {
    return Array.from({ length: count }, (_, i) => ({
      at: new Date(now - i * 2000).toISOString(),
      method: 'GET',
      identity: {
        sub: 'operations-fixture'
      }
    }));
  }

  const detection = [];

  for (const count of [30, 120, 121, 200]) {
    const result = await detect(events(count));

    const expected =
      count > 120 ? 'propose_revocation' : 'observe';

    detection.push({
      requestId: randomUUID(),
      eventCount: count,
      expected,
      observed: result.action,
      reasonCode: result.reasonCode ?? null,
      passed: result.action === expected,
      checkedAt: new Date().toISOString(),
      source: 'server_fixture'
    });
  }

  return {
    schema: 'byte-back.operations.v1',
    requestId: randomUUID(),
    checkedAt: new Date().toISOString(),

    policy: {
      ruleCount: RULE_IDS.length,
      ruleIds: [...RULE_IDS],
      decisions
    },

    detection,

    revocation: {
      proposals: detection.filter(
        item => item.observed === 'propose_revocation'
      ).length,
      source: 'server_fixture',
      actualRevocation: null,
      status: 'not_verified'
    },

    recovery: {
      source: recovery.source,
      version: recovery.version,
      algorithm: recovery.algorithm,
      verifiedFiles: recovery.verifiedFiles,
      changedTrialFiles: recovery.changedTrialFiles,
      backupVerified: recovery.backupVerified,
      selfTestsPassed: recovery.selfTestsPassed,
      checkedAt: recovery.checkedAt
    },

    officialAttacks: {
      total: 41,
      passed: 0,
      failed: 0,
      notRun: 41,
      source: 'not_verified_by_judge'
    }
  };
}
