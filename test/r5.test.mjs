import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deploymentIdentity } from '../scripts/deployment-identity.mjs';
import { runAttackChecks } from '../src/attack-check.mjs';

const config = {
  step: 1,
  judgeIssuer: 'https://aleph-judge-production.up.railway.app/defense/judge',
  sampleMarker: 'TEST_NOTE_MARKER',
  publicAppUrl: 'https://student-defense.vercel.app',
};
const env = {
  VERCEL_GIT_PROVIDER: 'github',
  VERCEL_GIT_REPO_OWNER: 'Student-A',
  VERCEL_GIT_REPO_SLUG: 'aleph-defense',
  VERCEL_GIT_COMMIT_SHA: 'a'.repeat(40),
  VERCEL_URL: 'student-defense-123.vercel.app',
};

test('stage-five attack checks keep anonymous and invalid-token traffic on server routes', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  try {
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), method: init.method, headers: init.headers });
      return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), { status: 401 });
    };

    const checks = await runAttackChecks({
      step: 5,
      publicAppUrl: 'https://student-defense.vercel.app',
      originalApiUrl: 'https://student.supabase.co/rest/v1/training_memos',
    });

    assert.equal(checks.length, 7);
    assert.ok(checks.every(check => check.observed === 'HTTP 401'));
    assert.ok(requests.every(({ url }) => url.startsWith('https://student-defense.vercel.app/api/')));
    assert.equal(requests.some(({ url }) => url.includes('student.supabase.co')), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('build identity uses Vercel Git and deployment metadata', () => {
  assert.deepEqual(deploymentIdentity(env, config), {
    schema: 'aleph.defense.deployment.v1',
    step: 1,
    repoUrl: 'https://github.com/student-a/aleph-defense',
    commit: 'a'.repeat(40),
    publicAppUrl: 'https://student-defense-123.vercel.app',
    judgeIssuer: config.judgeIssuer,
    sampleMarker: config.sampleMarker,
  });
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_PROVIDER: undefined }, config));
  assert.throws(() => deploymentIdentity({ ...env, VERCEL_GIT_COMMIT_SHA: 'short' }, config));
  const stepTwoIdentity = deploymentIdentity(env, { ...config, step: 2, sampleMarker: undefined });
  assert.equal(stepTwoIdentity.step, 2);
  assert.equal('sampleMarker' in stepTwoIdentity, false);
});

test('first attack check reads public data.json without credentials', async () => {
  const originalFetch = globalThis.fetch;
  let requestUrl;
  let options;
  try {
    globalThis.fetch = async (url, init) => {
      requestUrl = String(url);
      options = init;
      return new Response(JSON.stringify({ sampleMarker: 'TEST_NOTE_MARKER', notes: [{ title: '가상' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    };
    const [result] = await runAttackChecks(config);
    assert.equal(requestUrl, 'https://student-defense.vercel.app/data.json');
    assert.equal(options.redirect, 'error');
    assert.match(result.observed, /확인 표시가 보임/u);
    globalThis.fetch = async () => new Response('<html>not the data</html>', { status: 200 });
    const [failed] = await runAttackChecks(config);
    assert.match(failed.observed, /보이지 않음/u);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('stage-two attack checks record GET and rejected POST responses only', async () => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  try {
    globalThis.fetch = async (url, init) => {
      requests.push({ url: String(url), method: init.method });
      if (init.method === 'GET') {
        return new Response(JSON.stringify({ notes: [
          { title: '가상', content: '비공개 테스트 본문' },
          { title: '가상', content: '비공개 테스트 본문' },
          { title: '가상', content: '비공개 테스트 본문' },
          { title: '가상', content: '비공개 테스트 본문' },
        ] }), { status: 200 });
      }
      return new Response(JSON.stringify({ error: 'METHOD_NOT_ALLOWED' }), { status: 405 });
    };

    const checks = await runAttackChecks({
      step: 2,
      publicAppUrl: 'https://student-defense.vercel.app',
    });

    test('stage-three attack check records anonymous API response without credentials', async () => {
      const originalFetch = globalThis.fetch;
      let requestUrl;
      let requestOptions;
      try {
        globalThis.fetch = async (url, init) => {
          requestUrl = String(url);
          requestOptions = init;
          return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), { status: 401 });
        };
        const [result] = await runAttackChecks({
          step: 3,
          publicAppUrl: 'https://student-defense.vercel.app',
        });
        assert.equal(requestUrl, 'https://student-defense.vercel.app/api/training-memos');
        assert.equal(requestOptions.headers, undefined);
        assert.deepEqual(result, {
          attackId: 'anonymous_memo_read',
          expected: 'HTTP 401, 메모 데이터 없음',
          observed: 'HTTP 401',
        });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    test('stage-four attack checks record anonymous and invalid-token API responses only', async () => {
      const originalFetch = globalThis.fetch;
      const requests = [];
      try {
        globalThis.fetch = async (url, init) => {
          requests.push({
            url: String(url),
            method: init.method,
            headers: init.headers,
          });
          return new Response(JSON.stringify({ error: 'UNAUTHORIZED' }), { status: 401 });
        };

        const checks = await runAttackChecks({
          step: 4,
          publicAppUrl: 'https://student-defense.vercel.app',
        });

        assert.deepEqual(requests.map(({ url, method }) => ({ url, method })), [
          { url: 'https://student-defense.vercel.app/api/training-memos', method: 'GET' },
          { url: 'https://student-defense.vercel.app/api/memos', method: 'GET' },
          { url: 'https://student-defense.vercel.app/api/memos', method: 'GET' },
          { url: 'https://student-defense.vercel.app/api/memos', method: 'POST' },
          { url: 'https://student-defense.vercel.app/api/memos/11111111-1111-4111-8111-111111111111', method: 'GET' },
          { url: 'https://student-defense.vercel.app/api/memos/11111111-1111-4111-8111-111111111111', method: 'PUT' },
          { url: 'https://student-defense.vercel.app/api/memos/11111111-1111-4111-8111-111111111111', method: 'DELETE' },
        ]);
        assert.deepEqual(requests[2].headers, { Authorization: 'Bearer invalid' });
        assert.equal(checks.length, requests.length);
        assert.ok(checks.every(check => check.expected === 'HTTP 401, 메모 데이터 없음'
          && check.observed === 'HTTP 401'));
        assert.equal(JSON.stringify(checks).includes('UNAUTHORIZED'), false);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    assert.deepEqual(requests, [
      { url: 'https://student-defense.vercel.app/api/training-memos', method: 'GET' },
      { url: 'https://student-defense.vercel.app/api/training-memos', method: 'POST' },
    ]);
    assert.deepEqual(checks.map(({ expected, observed }) => ({ expected, observed })), [
      { expected: 'HTTP 200, 가상 메모 4건', observed: 'HTTP 200, 메모 4건' },
      { expected: 'HTTP 405', observed: 'HTTP 405' },
    ]);
    assert.equal(JSON.stringify(checks).includes('비공개 테스트 본문'), false);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
