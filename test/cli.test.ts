import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));
const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const run = (...args: string[]) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });

test('CLI self-audit runs from an unrelated working directory', () => {
  const result = spawnSync(process.execPath, [cli, '--self'], { cwd: tmpdir(), encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /0 error\(s\), 0 warning\(s\)/);
  const structured = run('--json', '--self');
  assert.equal(structured.status, 0, structured.stderr);
  const report = JSON.parse(structured.stdout);
  assert.equal(report.mode, 'self');
  assert.equal(report.passed, true);
  assert.equal(report.summary.errors, 0);
  assert.ok(report.summary.filesChecked > 10);
  assert.deepEqual(report.issues, []);
});

test('CLI repo audit emits machine-readable diagnostics and an error status', () => {
  const result = run('--repo', join(fixtures, 'invalid'), '--json');
  assert.equal(result.status, 1);
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(report.mode, 'repo');
  assert.equal(report.passed, false);
  assert.ok(report.summary.errors > 0);
  assert.equal(report.summary.errors, report.issues.filter((issue: { severity: string }) => issue.severity === 'error').length);
  assert.equal(report.issues.filter((issue: { rule: string }) => issue.rule === 'design/dimension').length, 1);
  assert.ok(report.issues.some((issue: { rule: string }) => issue.rule === 'tokens/drift'));
});

test('CLI ignores generated folders and audits UI files in a valid fixture', () => {
  const directory = mkdtempSync(join(tmpdir(), 'game-design-cli-'));
  try {
    cpSync(join(fixtures, 'valid'), directory, { recursive: true });
    for (const ignored of ['node_modules', '.git', 'dist', 'build', 'coverage']) {
      mkdirSync(join(directory, ignored));
      writeFileSync(join(directory, ignored, 'broken.css'), '.x { height: 100dvh }');
    }
    const valid = run('--repo', directory, '--json');
    assert.equal(valid.status, 0, valid.stdout);
    assert.deepEqual(JSON.parse(valid.stdout).issues, []);
    writeFileSync(join(directory, 'Actions.tsx'), 'export const Action = () => <button>开始游戏→</button>;');
    const bad = run('--repo', directory);
    assert.equal(bad.status, 1);
    assert.match(bad.stdout, /1 error\(s\)/);
    assert.match(bad.stdout, /Actions\.tsx:1 \[copy\/trailing-arrow\]/);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test('CLI reports usage and filesystem errors in JSON when requested', () => {
  const usage = run('--repo', '--json');
  assert.equal(usage.status, 1);
  assert.equal(JSON.parse(usage.stdout).issues[0].rule, 'cli/usage');
  const missing = run('--repo', join(fixtures, 'does-not-exist'), '--json');
  assert.equal(missing.status, 1);
  assert.equal(JSON.parse(missing.stdout).issues[0].rule, 'cli/read');
});
