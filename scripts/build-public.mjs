import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { deploymentIdentity } from './deployment-identity.mjs';

const root = resolve(import.meta.dirname, '..');
const source = resolve(root, 'data.json');
const output = resolve(root, 'public', 'data.json');
const xdrResultSource = resolve(root, 'xdr', 'brute-force', 'result.json');
const publicXdrResult = resolve(root, 'public', 'xdr', 'brute-force', 'result.json');
const config = JSON.parse(await readFile(resolve(root, 'aleph.config.json'), 'utf8'));
if (!Number.isInteger(config.step) || config.step < 1 || config.step > 12) {
  throw new Error('aleph.config.json의 step을 확인하세요. 1~12 사이의 정수여야 합니다.');
}
if (config.step === 1) {
  const data = JSON.parse(await readFile(source, 'utf8'));
  if (!Array.isArray(data.notes)) {
    throw new Error('실습용 공개 자료 형식을 확인하세요. 실제 학생 자료를 넣으면 안 됩니다.');
  }
  await mkdir(resolve(root, 'public'), { recursive: true });
  await copyFile(source, output);
  console.log('실습용 공개 자료를 public/data.json에 복사했습니다.');
} else {
  await rm(output, { force: true });
  console.log(`${config.step}단계에서는 public/data.json을 제거하고 복사하지 않습니다.`);
}
await mkdir(resolve(root, 'public', 'xdr', 'brute-force'), { recursive: true });
await copyFile(xdrResultSource, publicXdrResult);
console.log('XDR 제출 결과를 public/xdr/brute-force/result.json에 복사했습니다.');
await mkdir(resolve(root, 'public', 'xdr', 'web-injection'), { recursive: true });
await copyFile(
  resolve(root, 'xdr', 'web-injection', 'result.json'),
  resolve(root, 'public', 'xdr', 'web-injection', 'result.json')
);
console.log('XDR 제출 결과를 public/xdr/web-injection/result.json에 복사했습니다.');
await mkdir(
  resolve(root, 'public', 'xdr', 'known-cve'),
  { recursive: true }
);
await copyFile(
  resolve(root, 'xdr', 'known-cve', 'result.json'),
  resolve(root, 'public', 'xdr', 'known-cve', 'result.json')
);
console.log('XDR-03 public result copied.');
await mkdir(
  resolve(root, 'public', 'xdr', 'persistence'),
  { recursive: true }
);
await copyFile(
  resolve(root, 'xdr', 'persistence', 'result.json'),
  resolve(root, 'public', 'xdr', 'persistence', 'result.json')
);
console.log('XDR-04 public result copied.');
await mkdir(
  resolve(root, 'public', 'xdr', 'privilege'),
  { recursive: true }
);
await copyFile(
  resolve(root, 'xdr', 'privilege', 'result.json'),
  resolve(root, 'public', 'xdr', 'privilege', 'result.json')
);
console.log('XDR-05 public result copied.');
await mkdir(
  resolve(root, 'public', 'xdr', 'exfiltration'),
  { recursive: true }
);
await copyFile(
  resolve(root, 'xdr', 'exfiltration', 'result.json'),
  resolve(root, 'public', 'xdr', 'exfiltration', 'result.json')
);
console.log('XDR-06 public result copied.');
await build({
  entryPoints: [resolve(root, 'src', 'auth-ui.mjs')],
  outfile: resolve(root, 'public', 'auth.js'),
  bundle: true,
  format: 'esm',
  platform: 'browser',
  target: 'es2022',
});
if (!process.argv.includes('--local')) {
  const identity = deploymentIdentity(process.env, config);
  await writeFile(resolve(root, 'public', 'aleph.json'),
    `${JSON.stringify(identity, null, 2)}\n`, 'utf8');
  console.log('배포 저장소·커밋·주소를 public/aleph.json에 기록했습니다.');
}
