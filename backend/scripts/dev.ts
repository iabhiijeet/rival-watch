import { type ChildProcess, spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { userInfo } from 'node:os';

const require = createRequire(import.meta.url);
let profileAvailable = true;
if (process.platform === 'win32') {
  try {
    userInfo();
  } catch {
    profileAvailable = false;
  }
}
const children: ChildProcess[] = [];
let stopping = false;
function stop(code: number) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exitCode = code;
}
function start(args: string[]) {
  const child = spawn(process.execPath, args, { stdio: 'inherit' });
  children.push(child);
  child.once('error', (error) => {
    console.error(error.message);
    stop(1);
  });
  child.once('exit', (code) => stop(code ?? 1));
}
if (profileAvailable) {
  start([
    require.resolve('tsx/cli'),
    'watch',
    '--include',
    '../../packages/shared/dist',
    'src/server.ts',
  ]);
} else {
  console.info(
    'Windows user profile is unavailable to tsx. Using tsc + Node watch for this session.',
  );
  const compiler = require.resolve('typescript/bin/tsc');
  const build = spawnSync(process.execPath, [compiler, '-p', 'tsconfig.build.json'], {
    stdio: 'inherit',
  });
  if (build.status !== 0) process.exit(build.status ?? 1);
  start([compiler, '-p', 'tsconfig.build.json', '--watch', '--preserveWatchOutput']);
  start(['--watch', '--enable-source-maps', 'dist/server.js']);
}
process.once('SIGINT', () => stop(0));
process.once('SIGTERM', () => stop(0));
