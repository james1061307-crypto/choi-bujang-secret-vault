import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  cpSync,
  mkdtempSync,
  rmSync,
  unlinkSync
} from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(
  new URL('../', import.meta.url)
);

const version =
  '8fd4ff899fc4c951bc098e8660d12914274949af';

const workspace = join(
  root, 'artifacts', 'policy-recovery'
);

const files = [
  'src/decider.mjs',
  'src/detect.mjs',
  'src/memo-api.mjs',
  'src/verify-login.mjs',
  'api/training-memos.js',
  'supabase/migrations/20261207173824_create_training_memos.sql',
  'supabase/migrations/20261210114700_grant_training_memo_writes.sql'
];

function normalize(value) {
  return value.replace(/\r\n/g, '\n');
}

function sha256(value) {
  return createHash('sha256')
    .update(value)
    .digest('hex');
}

function git(...args) {
  return execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8'
  });
}

function routes(config) {
  assert.ok(Array.isArray(config.allowedRoutes));

  return JSON.stringify(
    config.allowedRoutes, null, 2
  ) + '\n';
}

function trustedPolicy() {
  const entries = files.map(name => [
    name,
    normalize(git('show', version + ':' + name))
  ]);

  entries.push([
    'allowedRoutes.json',
    routes(JSON.parse(
      git('show', version + ':aleph.config.json')
    ))
  ]);

  return Object.fromEntries(entries);
}

function writeCopy(path, content) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, {
    encoding: 'utf8',
    flag: 'wx'
  });
}

function expectedManifest(policy) {
  return {
    version,
    algorithm: 'SHA-256',
    files: Object.fromEntries(
      Object.entries(policy).map(
        ([name, content]) => [name, sha256(content)]
      )
    )
  };
}

function verifyBackup(directory = workspace) {
  const policy = trustedPolicy();

  const manifestPath = join(
    directory, 'manifest.json'
  );

  assert.ok(
    existsSync(manifestPath),
    'backup_manifest_missing'
  );

  const manifest = JSON.parse(
    readFileSync(manifestPath, 'utf8')
  );

  assert.deepEqual(
    manifest,
    expectedManifest(policy),
    'backup_manifest_mismatch'
  );

  for (const [name, hash] of Object.entries(manifest.files)) {
    const path = join(directory, 'safe', name);

    assert.ok(
      existsSync(path),
      'backup_file_missing: ' + name
    );

    assert.equal(
      sha256(readFileSync(path)),
      hash,
      'backup_hash_mismatch: ' + name
    );
  }

  return manifest;
}

function initialize() {
  assert.ok(
    !existsSync(workspace),
    'backup_already_exists'
  );

  git('check-ignore', 'artifacts/policy-recovery/');

  const policy = trustedPolicy();

  for (const name of files) {
    assert.equal(
      normalize(readFileSync(join(root, name), 'utf8')),
      policy[name],
      'live_policy_differs: ' + name
    );
  }

  assert.equal(
    routes(JSON.parse(
      readFileSync(
        join(root, 'aleph.config.json'), 'utf8'
      )
    )),
    policy['allowedRoutes.json']
  );

  const manifest = expectedManifest(policy);

  for (const [name, content] of Object.entries(policy)) {
    writeCopy(
      join(workspace, 'safe', name),
      content
    );
  }

  writeCopy(
    join(workspace, 'manifest.json'),
    JSON.stringify(manifest, null, 2) + '\n'
  );

  verifyBackup();

  cpSync(
    join(workspace, 'safe'),
    join(workspace, 'trial'),
    { recursive: true }
  );

  const trialPath = join(
    workspace, 'trial', 'src/decider.mjs'
  );

  const source = readFileSync(trialPath, 'utf8');

  const before =
    'if (request.deviceRegistered !== true) {';

  const after =
    'if (request.deviceRegistered === false) {';

  assert.equal(
    source.split(before).length - 1,
    1
  );

  writeFileSync(
    trialPath,
    source.replace(before, after),
    'utf8'
  );

  console.log('Policy backup created.');
  console.log('Backup files:', Object.keys(policy).length);
  console.log('Backup verification: PASS');
  console.log('Trial policy modified.');
  console.log('Live policy unchanged.');
}

function showDiff() {
  const manifest = verifyBackup();

  console.log('Restore version:', manifest.version);
  console.log('Backup verification: PASS');

  let changed = 0;

  for (const name of Object.keys(manifest.files)) {
    const safe = readFileSync(
      join(workspace, 'safe', name), 'utf8'
    );

    const trial = readFileSync(
      join(workspace, 'trial', name), 'utf8'
    );

    if (safe === trial) continue;

    changed++;

    console.log('\nChanged file:', name);

    const a = safe.split('\n');
    const b = trial.split('\n');

    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      if (a[i] !== b[i]) {
        console.log('Line:', i + 1);
        console.log('- ' + (a[i] ?? ''));
        console.log('+ ' + (b[i] ?? ''));
      }
    }
  }

  console.log('\nChanged files:', changed);
}


function restorePolicy(apply = false) {
  const manifest = verifyBackup();

  const changes = [];

  for (const [name, hash] of Object.entries(manifest.files)) {
    const safePath = join(workspace, 'safe', name);
    const trialPath = join(workspace, 'trial', name);

    assert.ok(
      existsSync(trialPath),
      'trial_file_missing: ' + name
    );

    const safe = readFileSync(safePath);
    const trial = readFileSync(trialPath);

    assert.equal(sha256(safe), hash);

    if (sha256(trial) !== hash) {
      changes.push({
        name,
        trialPath,
        safe,
        trial,
        hash,
      });
    }
  }

  console.log('Restore version:', manifest.version);
  console.log('Backup verification: PASS');
  console.log('Files to restore:', changes.length);

  for (const change of changes) {
    console.log('Target:', change.name);
    console.log('Current hash:', sha256(change.trial));
    console.log('Expected hash:', change.hash);
  }

  if (changes.length === 0) {
    console.log('Trial policy already matches backup.');
    return;
  }

  assert.equal(changes.length, 1);
  assert.equal(changes[0].name, 'src/decider.mjs');

  const change = changes[0];

  const expectedTrial = change.safe.toString('utf8')
    .replace(
      'if (request.deviceRegistered !== true) {',
      'if (request.deviceRegistered === false) {'
    );

  assert.equal(
    change.trial.toString('utf8'),
    expectedTrial,
    'unexpected_trial_change'
  );

  if (!apply) {
    console.log('Preview only. No files changed.');
    console.log('Use restore --apply to confirm.');
    return;
  }

  writeFileSync(change.trialPath, change.safe);

  for (const [name, hash] of Object.entries(manifest.files)) {
    assert.equal(
      sha256(readFileSync(join(workspace, 'trial', name))),
      hash,
      'restored_policy_mismatch: ' + name
    );
  }

  verifyBackup();

  const audit = {
    at: new Date().toISOString(),
    action: 'restore_trial_policy',
    version: manifest.version,
    restoredFiles: changes.map(item => item.name),
    result: 'verified',
  };

  writeFileSync(
    join(workspace, 'recovery-audit.jsonl'),
    JSON.stringify(audit) + '\n',
    { encoding: 'utf8', flag: 'a' }
  );

  console.log('Policy restoration: PASS');
  console.log('All trial hashes verified.');
  console.log('Recovery audit appended.');
  console.log('Live policy unchanged.');
}

function selfTest() {
  verifyBackup();

  const temp = mkdtempSync(
    join(tmpdir(), 'aleph-policy-test-')
  );

  try {
    cpSync(
      join(workspace, 'safe'),
      join(temp, 'safe'),
      { recursive: true }
    );

    cpSync(
      join(workspace, 'manifest.json'),
      join(temp, 'manifest.json')
    );

    verifyBackup(temp);
    console.log('Valid backup: PASS');

    const path = join(
      temp, 'safe', 'src/decider.mjs'
    );

    const original = readFileSync(path);

    writeFileSync(path, '// modified');

    assert.throws(
      () => verifyBackup(temp),
      /backup_hash_mismatch/
    );

    console.log('Tampered backup rejected: PASS');

    writeFileSync(path, original);
    unlinkSync(path);

    assert.throws(
      () => verifyBackup(temp),
      /backup_file_missing/
    );

    console.log('Missing backup rejected: PASS');

    console.log('Backup checks passed: 3/3');
  } finally {
    rmSync(temp, {
      recursive: true,
      force: true
    });
  }
}

const command = process.argv[2];

if (command === 'init') {
  initialize();
} else if (command === 'verify') {
  const manifest = verifyBackup();

  console.log('Version:', manifest.version);
  console.table(manifest.files);
  console.log('Backup verification: PASS');
} else if (command === 'diff') {
  showDiff();
} else if (command === 'restore') {
  restorePolicy(process.argv.includes('--apply'));
} else if (command === 'selftest') {
  selfTest();
} else {
  throw new Error('Use: init | verify | diff | restore [--apply] | selftest');
}
