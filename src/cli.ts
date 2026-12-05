#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as contracts from './contracts/index.ts';
import { lintCopy } from './linters/lint-copy.ts';
import { lintCss, TOKEN_SOURCE_FILENAME } from './linters/lint-css.ts';
import type { LintIssue } from './linters/lint-css.ts';
import { lintDesignDoc } from './linters/lint-design-doc.ts';
import { extractCssRootTokens, lintTokenSync } from './linters/lint-tokens-sync.ts';
import { parseCssRules } from './linters/css-syntax.ts';
import { auditPureStageArea } from './verifiers/verify-geometry.ts';
import { auditDragFadeBehavior } from './verifiers/verify-protocol.ts';

type Audit = { filesChecked: number; issues: LintIssue[] };
type Source = { file: string; text: string };
type Arguments = { mode: 'self' | 'repo'; repo?: string; json: boolean };

const root = fileURLToPath(new URL('../', import.meta.url));
const ignoredDirectories = new Set([
  'node_modules', '.git', 'dist', 'build', 'coverage', '.wrangler', '.data', '.local',
  'test', 'tests', '__tests__', 'test-results', 'playwright-report',
]);
const uiExtension = /\.(?:html?|[jt]sx?)$/i;

function parseArguments(args: string[]): Arguments {
  const json = args.includes('--json');
  const positional = args.filter(arg => arg !== '--json');
  if (positional.length === 1 && positional[0] === '--self') return { mode: 'self', json };
  if (positional.length === 2 && positional[0] === '--repo' && !positional[1].startsWith('--')) {
    return { mode: 'repo', repo: resolve(positional[1]), json };
  }
  throw new Error('Usage: node src/cli.ts (--self | --repo <dir>) [--json]');
}

function listFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const path = join(directory, entry.name);
    if (entry.isFile()) files.push(path);
    if (entry.isDirectory() && !ignoredDirectories.has(entry.name)) files.push(...listFiles(path));
  }
  return files;
}

function uniqueIssues(issues: LintIssue[]): LintIssue[] {
  return [...new Map(issues.map(issue => [
    JSON.stringify([issue.rule, issue.severity, issue.file, issue.line, issue.message]), issue,
  ])).values()];
}

function isUiSource(file: string): boolean {
  return uiExtension.test(file) && !/\.(?:test|spec|config|d)\.[jt]sx?$/i.test(file);
}

function auditRepo(directory: string): Audit {
  const files = listFiles(directory);
  const issues: LintIssue[] = [];
  let filesChecked = 0;
  function read(path: string): string {
    filesChecked++;
    return readFileSync(path, 'utf8');
  }
  function required(file: string): string | undefined {
    const path = join(directory, file);
    if (existsSync(path)) return read(path);
    issues.push({ rule: 'repo/missing-file', severity: 'error', file, message: `Add ${file}.` });
  }

  const designMd = required('DESIGN.md');
  const designJson = required('.impeccable/design.json');
  if (designMd !== undefined) issues.push(...lintDesignDoc(designMd));
  const styles: Source[] = [];
  for (const path of files) {
    const file = relative(directory, path);
    if (extname(file).toLowerCase() === '.css') styles.push({ file, text: read(path) });
    else if (isUiSource(file)) issues.push(...lintCopy(read(path), file));
  }

  const tokenCandidates = styles.map(source => {
    const tokens = extractCssRootTokens(source.text);
    const coreCount = contracts.REQUIRED_CSS_TOKENS.filter(token => Object.hasOwn(tokens, token)).length;
    return { source, count: Object.keys(tokens).length, coreCount };
  }).filter(candidate => candidate.count > 0 || TOKEN_SOURCE_FILENAME.test(basename(candidate.source.file)));
  const tokenSource = tokenCandidates.sort((a, b) =>
    b.coreCount - a.coreCount || Number(TOKEN_SOURCE_FILENAME.test(basename(b.source.file))) -
    Number(TOKEN_SOURCE_FILENAME.test(basename(a.source.file))) || b.count - a.count,
  )[0]?.source;

  const allCss = styles.map(source => source.text).join('\n');
  for (const source of styles) {
    issues.push(...lintCss(source.text, source.file, {
      isTokenSource: source === tokenSource,
      companionCssText: allCss,
    }));
  }
  if (!tokenSource) {
    issues.push({
      rule: 'repo/missing-token-source', severity: 'error', file: 'CSS',
      message: 'Add a CSS token source with default :root declarations.',
    });
  } else if (designJson !== undefined) {
    issues.push(...lintTokenSync({ cssText: tokenSource.text, designJsonText: designJson, designMdText: designMd }));
  }
  if (styles.length > 0 && !parseCssRules(allCss).some(rule =>
    /:focus-visible\b/.test(rule.selector) && rule.declarations.some(declaration => /^outline(?:-|$)/.test(declaration.property)),
  )) {
    issues.push({
      rule: 'css/focus-ring', severity: 'error', file: 'CSS',
      message: 'Add a :focus-visible rule with a 3px solid outline and 3px outline offset.',
    });
  }

  return { filesChecked, issues: uniqueIssues(issues) };
}

function auditSelf(): Audit {
  const issues = lintDesignDoc(contracts.renderDesignTemplate(), 'templates/DESIGN.template.md');
  const sourceFiles = listFiles(join(root, 'src')).filter(path => path.endsWith('.ts'));
  for (const path of sourceFiles) {
    const check = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
    if (check.status !== 0) {
      issues.push({
        rule: 'self/native-typescript', severity: 'error', file: relative(root, path),
        message: check.error?.message ?? check.stderr.trim(),
      });
    }
  }

  const stage = auditPureStageArea({ viewport: { width: 390, height: 844 }, occupiedRects: [], mode: 'nonTurn' });
  const idle = contracts.resolveActionDockState({ phase: 'playing', role: 'player', localPlayerId: 'local', isMyTurn: false });
  const drag = auditDragFadeBehavior(new contracts.DragFadeController());
  if (!stage.passed || idle.mountPrimaryDock || !drag.passed) {
    issues.push({
      rule: 'self/contract-behavior', severity: 'error', file: 'src/contracts',
      message: `Stage, action dock or drag-fade contract check failed. ${drag.issues.join(' ')}`.trim(),
    });
  }

  const fixtures = join(root, 'test', 'fixtures');
  const valid = auditRepo(join(fixtures, 'valid'));
  issues.push(...valid.issues.map(issue => ({ ...issue, file: `test/fixtures/valid/${issue.file}` })));
  const invalid = auditRepo(join(fixtures, 'invalid'));
  for (const rule of ['design/dimension', 'css/backdrop-blur', 'copy/banned-synonym', 'tokens/drift']) {
    if (!invalid.issues.some(issue => issue.rule === rule && issue.severity === 'error')) {
      issues.push({
        rule: 'self/fixture', severity: 'error', file: 'test/fixtures/invalid',
        message: `Expected the ${rule} diagnostic from the failing fixture.`,
      });
    }
  }
  return { filesChecked: sourceFiles.length + valid.filesChecked + invalid.filesChecked + 1, issues };
}

function printAudit(audit: Audit, mode: Arguments['mode'], json: boolean): void {
  const errors = audit.issues.filter(issue => issue.severity === 'error');
  const warnings = audit.issues.filter(issue => issue.severity === 'warn');
  const summary = { errors: errors.length, warnings: warnings.length, filesChecked: audit.filesChecked };
  process.exitCode = errors.length ? 1 : 0;
  if (json) {
    process.stdout.write(JSON.stringify({ mode, passed: errors.length === 0, summary, issues: [...errors, ...warnings] }, null, 2) + '\n');
    return;
  }

  const lines = [`Design audit (${mode}): ${summary.errors} error(s), ${summary.warnings} warning(s), ${summary.filesChecked} file(s) checked.`];
  for (const [title, issues] of [['Errors', errors], ['Warnings', warnings]] as const) {
    if (issues.length === 0) continue;
    lines.push('', title);
    for (const { file, line, rule, message } of issues) {
      lines.push(`  ${file}${line ? `:${line}` : ''} [${rule}] ${message}`);
    }
  }
  process.stdout.write(lines.join('\n') + '\n');
}

process.stdout.on('error', error => {
  if ((error as NodeJS.ErrnoException).code !== 'EPIPE') throw error;
});

const rawArgs = process.argv.slice(2);
let args: Arguments | undefined;
try {
  args = parseArguments(rawArgs);
  printAudit(args.mode === 'self' ? auditSelf() : auditRepo(args.repo!), args.mode, args.json);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  printAudit({
    filesChecked: 0,
    issues: [{
      rule: args ? 'cli/read' : 'cli/usage',
      severity: 'error',
      file: args?.repo ?? 'src/cli.ts',
      message,
    }],
  }, args?.mode ?? 'self', rawArgs.includes('--json'));
}
