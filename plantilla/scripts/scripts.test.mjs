import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { run, validate, UsageError, updateSettings, updateClaudeMd, updateWorkspace } from './agregar-repo.mjs';
import { check } from './verificar-plantilla.mjs';
import { construirAprobacion } from './lib/spec.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE = { parte: 'backend', carpeta: 'api', stack: 'NestJS', verificar: 'npm test', staging: 'staging', prod: 'main', repo: '' };

function sandbox() {
  const parent = mkdtempSync(join(tmpdir(), 'ws-'));
  const ws = join(parent, 'workspace');
  cpSync(ROOT, ws, { recursive: true, filter: (src) => !src.includes('node_modules') && !src.includes('.revisiones') });
  return { parent, ws };
}

test('validate rechaza entradas peligrosas o incompletas', () => {
  assert.throws(() => validate({ ...BASE, parte: '' }), UsageError);
  assert.throws(() => validate({ ...BASE, parte: 'Back End' }), UsageError);
  assert.throws(() => validate({ ...BASE, parte: 'revisor-x' }), UsageError);
  assert.throws(() => validate({ ...BASE, carpeta: '../etc' }), UsageError);
  assert.throws(() => validate({ ...BASE, carpeta: '..' }), UsageError);
  assert.throws(() => validate({ ...BASE, staging: 'main' }), UsageError);
  assert.throws(() => validate({ ...BASE, verificar: 'npm test\nrm -rf /' }), UsageError);
  assert.throws(() => validate({ ...BASE, stack: 'a | b' }), UsageError);
  assert.doesNotThrow(() => validate(BASE));
});

test('updateSettings es idempotente y no muta la entrada', () => {
  const original = { permissions: { allow: [] } };
  const once = updateSettings(original, BASE);
  const twice = updateSettings(once, BASE);
  assert.deepEqual(once, twice);
  assert.deepEqual(original.permissions.allow, []);
  assert.deepEqual(once.permissions.additionalDirectories, ['../api']);
  assert.ok(once.permissions.allow.includes('Bash(git -C ../api status:*)'));
});

test('updateWorkspace registra el repo y rechaza carpetas duplicadas', () => {
  const w = updateWorkspace({ repos: {} }, BASE);
  assert.deepEqual(w.repos.backend, { carpeta: 'api', staging: 'staging', prod: 'main', stack: 'NestJS', verificar: 'npm test', repo: '' });
  assert.deepEqual(updateWorkspace(w, BASE), w);
  assert.throws(() => updateWorkspace(w, { ...BASE, parte: 'otro' }), UsageError);
});

test('updateClaudeMd agrega una fila una sola vez', () => {
  const md = '| a |\n<!-- repos:fin -->\n';
  const once = updateClaudeMd(md, BASE);
  assert.equal(updateClaudeMd(once, BASE), once);
  assert.match(once, /\| backend \| \.\.\/api \| \(sin remoto\) \|/);
  assert.throws(() => updateClaudeMd('sin marcador', BASE));
});

test('flujo completo: alta de repo y verificación', () => {
  const { parent, ws } = sandbox();
  try {
    let problems = check(ws);
    assert.ok(problems.some((p) => p.includes('{{PROYECTO}}')));
    assert.ok(problems.some((p) => p.includes('no hay agentes implementadores')));

    mkdirSync(join(parent, 'api'));
    const { warnings } = run(['--parte', 'backend', '--carpeta', 'api', '--stack', 'NestJS', '--verificar', 'npm test', '--repo', 'org/api'], ws);
    assert.ok(warnings.some((w) => w.includes('CLAUDE.md')));
    assert.throws(() => run(['--parte', 'backend', '--carpeta', 'api', '--stack', 'NestJS', '--verificar', 'npm test'], ws), UsageError);

    assert.throws(() => run(['--parte', 'analista', '--carpeta', 'x', '--stack', 'N', '--verificar', 'npm test', '--force'], ws), UsageError);
    assert.equal(JSON.parse(readFileSync(join(ws, '.claude/workspace.json'), 'utf8')).repos.backend.carpeta, 'api');

    const agent = readFileSync(join(ws, '.claude/agents/backend.md'), 'utf8');
    assert.match(agent, /^---\nname: backend\n/);
    assert.doesNotMatch(agent, /\{\{/);

    const md = readFileSync(join(ws, 'CLAUDE.md'), 'utf8')
      .replace('{{PROYECTO}}', 'Demo')
      .replace('{{DESCRIPCION_PROYECTO}}', 'Demo')
      .replace('{{TRACKER}}', 'Jira');
    writeFileSync(join(ws, 'CLAUDE.md'), md);
    assert.ok(check(ws).some((p) => p.includes('falta docs/constitucion.md')));
    writeFileSync(join(ws, 'docs', 'constitucion.md'), '# Constitución de Demo\n\n## I. Decisiones de producto\nDel usuario.\n');
    assert.deepEqual(check(ws), []);

    // Una spec aprobada y después modificada aparece como problema.
    mkdirSync(join(parent, 'web'));
    run(['--parte', 'frontend', '--carpeta', 'web', '--stack', 'Next.js', '--verificar', 'pnpm test'], ws);
    cpSync(join(ws, 'docs', 'framework', 'ejemplo-spec'), join(ws, 'specs'), { recursive: true });
    const dirSpec = join(ws, 'specs', '001-recuperar-contrasena');
    const ap = construirAprobacion(dirSpec, { por: 'Demo', fecha: '2026-12-14', repos: { backend: {}, frontend: {} } });
    writeFileSync(join(dirSpec, 'aprobacion.json'), JSON.stringify(ap));
    assert.deepEqual(check(ws), []);
    writeFileSync(join(dirSpec, 'tareas.md'), readFileSync(join(dirSpec, 'tareas.md'), 'utf8') + '\n');
    assert.ok(check(ws).some((p) => p.includes('modificada después de aprobarse (tareas.md)')));
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});
