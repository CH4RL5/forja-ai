import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFileSync, cpSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate, evaluateCommand } from './guard.mjs';
import { construirAprobacion } from '../../scripts/lib/spec.mjs';

const EJEMPLO = fileURLToPath(new URL('../../docs/framework/ejemplo-spec/001-recuperar-contrasena', import.meta.url));
const REPOS = {
  backend: { carpeta: 'api', staging: 'staging', prod: 'main' },
  frontend: { carpeta: 'web', staging: 'staging', prod: 'main' },
};

function workspace({ aprobar = true } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ws-spec-'));
  const dir = join(root, 'specs', '001-recuperar-contrasena');
  cpSync(EJEMPLO, dir, { recursive: true });
  if (aprobar) {
    const ap = construirAprobacion(dir, { por: 'Usuario', fecha: '2026-12-14', repos: REPOS });
    writeFileSync(join(dir, 'aprobacion.json'), JSON.stringify(ap));
  }
  return { root, dir, ctx: { env: {}, root, repos: REPOS } };
}

const delegar = (ctx, subagent_type, prompt) =>
  evaluate({ tool_name: 'Agent', tool_input: { subagent_type, description: 'x', prompt } }, ctx).decision;

test('delegar a un implementador exige tarea de spec aprobada', () => {
  const { root, ctx } = workspace();
  try {
    assert.equal(delegar(ctx, 'backend', 'Implementa el login'), 'deny');
    assert.equal(delegar(ctx, 'backend', 'Tarea: 001-recuperar-contrasena#T-01\nObjetivo: …'), 'pass');
    assert.equal(delegar(ctx, 'backend', 'Contexto\nTarea: specs/001-recuperar-contrasena#T-02\n…'), 'pass');
    assert.equal(delegar(ctx, 'frontend', 'Tarea: 001-recuperar-contrasena#T-01'), 'deny'); // T-01 es de backend
    assert.equal(delegar(ctx, 'backend', 'Tarea: 001-recuperar-contrasena#T-09'), 'deny'); // no existe
    assert.equal(delegar(ctx, 'backend', 'Tarea: 002-otra#T-01'), 'deny'); // spec inexistente
    assert.equal(delegar(ctx, 'backend', 'Tarea: HOTFIX — caída en prod'), 'ask');
    // Agentes que no implementan no pasan por la compuerta.
    assert.equal(delegar(ctx, 'revisor-bugs', 'Revisa el diff'), 'pass');
    assert.equal(delegar(ctx, 'analista', 'Investiga'), 'pass');
    assert.equal(evaluate({ tool_name: 'Task', tool_input: { subagent_type: 'backend', prompt: 'hazlo' } }, ctx).decision, 'deny');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('spec sin aprobar o modificada después de aprobarse bloquea la delegación', () => {
  const sinAprobar = workspace({ aprobar: false });
  try {
    assert.equal(delegar(sinAprobar.ctx, 'backend', 'Tarea: 001-recuperar-contrasena#T-01'), 'deny');
  } finally {
    rmSync(sinAprobar.root, { recursive: true, force: true });
  }
  const { root, dir, ctx } = workspace();
  try {
    appendFileSync(join(dir, 'spec.md'), '\n- RN-03: regla agregada sin reaprobar\n');
    const r = evaluate({ tool_name: 'Agent', tool_input: { subagent_type: 'backend', prompt: 'Tarea: 001-recuperar-contrasena#T-01' } }, ctx);
    assert.equal(r.decision, 'deny');
    assert.match(r.reason, /cambió después de aprobarse \(spec\.md\)/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('la aprobación solo se obtiene por el script y con confirmación', () => {
  const { root, dir, ctx } = workspace();
  try {
    assert.equal(evaluate({ tool_name: 'Write', tool_input: { file_path: join(dir, 'aprobacion.json') } }, ctx).decision, 'deny');
    assert.equal(evaluate({ tool_name: 'Edit', tool_input: { file_path: 'specs/001-x/aprobacion.json' } }, ctx).decision, 'deny');
    assert.equal(evaluate({ tool_name: 'Read', tool_input: { file_path: join(dir, 'aprobacion.json') } }, ctx).decision, 'pass');
    const sh = (c) => evaluateCommand(c, ctx).decision;
    assert.equal(sh('echo {} > specs/001-recuperar-contrasena/aprobacion.json'), 'deny');
    assert.equal(sh('cp /tmp/a specs/001-x/aprobacion.json'), 'deny');
    assert.equal(sh('node scripts/spec.mjs aprobar 001 --por "Usuario"'), 'ask');
    assert.equal(sh('node scripts/spec.mjs implementada 001'), 'ask');
    assert.equal(sh('node scripts/spec.mjs validar 001'), 'pass');
    assert.equal(sh('node scripts/spec.mjs nueva x --nivel ligero'), 'pass');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
