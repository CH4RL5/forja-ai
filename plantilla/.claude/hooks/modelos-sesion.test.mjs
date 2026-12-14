import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluate } from './guard.mjs';
import { construirContexto } from './sesion.mjs';
import { conModelo, familia, modeloDeFrontmatter, modeloEfectivo, problemasPolitica, POLITICA_DEFECTO } from '../../scripts/lib/modelos.mjs';

function workspace() {
  const root = mkdtempSync(join(tmpdir(), 'ws-mod-'));
  mkdirSync(join(root, '.claude', 'agents'), { recursive: true });
  writeFileSync(join(root, '.claude', 'agents', 'revisor-bugs.md'), '---\nname: revisor-bugs\ndescription: x\nmodel: sonnet\n---\n');
  writeFileSync(join(root, '.claude', 'agents', 'heredado.md'), '---\nname: heredado\ndescription: x\nmodel: inherit\n---\n');
  writeFileSync(join(root, '.claude', 'agents', 'sin-modelo.md'), '---\nname: sin-modelo\ndescription: x\n---\n');
  const politica = { ...POLITICA_DEFECTO, porAgente: {} };
  return { root, ctx: { env: {}, root, repos: {}, politica } };
}
const agente = (ctx, subagent_type, model) =>
  evaluate({ tool_name: 'Agent', tool_input: { subagent_type, prompt: 'x', ...(model ? { model } : {}) } }, ctx).decision;

test('familia y frontmatter', () => {
  assert.equal(familia('claude-opus-5-5'), 'opus');
  assert.equal(familia('sonnet'), 'sonnet');
  assert.equal(familia('claude-haiku-5-5'), 'haiku');
  assert.equal(modeloDeFrontmatter('---\nname: a\nmodel: haiku\n---\nmodel: opus'), 'haiku');
  assert.equal(modeloDeFrontmatter(conModelo('---\nname: a\ndescription: b\n---\n', 'sonnet')), 'sonnet');
  assert.match(conModelo('---\nname: a\nmodel: opus\n---\n', 'haiku'), /model: haiku/);
});

test('hook: ningún subagente corre con el modelo del orquestador', () => {
  const { root, ctx } = workspace();
  try {
    assert.equal(agente(ctx, 'revisor-bugs'), 'pass');
    assert.equal(agente(ctx, 'revisor-bugs', 'opus'), 'deny', 'el parámetro model tiene prioridad');
    assert.equal(agente(ctx, 'heredado'), 'deny');
    assert.equal(agente(ctx, 'sin-modelo'), 'deny');
    assert.equal(agente(ctx, 'general-purpose'), 'deny', 'los integrados heredan');
    assert.equal(agente(ctx, 'general-purpose', 'sonnet'), 'pass');
    assert.equal(agente(ctx, 'Explore', 'haiku'), 'pass');
    assert.equal(agente(ctx, 'claude-code-guide'), 'pass', 'integrado con modelo propio');
    assert.equal(agente(ctx, 'Plan', 'claude-opus-5-5'), 'deny');
    // Sin política no se aplica el control.
    assert.equal(agente({ ...ctx, politica: undefined }, 'general-purpose'), 'pass');
    assert.equal(modeloEfectivo({ subagentType: 'heredado', root, politica: ctx.politica }), 'opus');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('hook: el cronista solo escribe ESTADO.md y docs/bitacora/*.md', () => {
  const { root, ctx } = workspace();
  try {
    const w = (file_path) => evaluate({ tool_name: 'Write', cwd: root, agent_type: 'cronista', tool_input: { file_path } }, ctx).decision;
    assert.equal(w(join(root, 'ESTADO.md')), 'pass');
    assert.equal(w('docs/bitacora/2026-12-14-1530-aprobacion-001.md'), 'pass');
    assert.equal(w('LEDGER.md'), 'deny');
    assert.equal(w('specs/001-x/spec.md'), 'deny');
    assert.equal(w('docs/bitacora/sub/x.md'), 'deny');
    assert.equal(w(join(root, '..', 'api', 'a.ts')), 'deny');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('política: detecta subagentes con el modelo del orquestador', () => {
  assert.deepEqual(problemasPolitica(POLITICA_DEFECTO), []);
  assert.equal(problemasPolitica({ ...POLITICA_DEFECTO, revisor: 'opus' }).length, 1);
  assert.equal(problemasPolitica({ ...POLITICA_DEFECTO, porAgente: { analista: 'claude-opus-5-5' } }).length, 1);
  assert.equal(problemasPolitica(POLITICA_DEFECTO, { backend: { modelo: 'opus' } }).length, 1);
});

test('sesión: reinyecta estado y bitácora; avisa si el modelo no es el del orquestador', () => {
  const { root } = workspace();
  try {
    writeFileSync(join(root, 'ESTADO.md'), '# ESTADO\nFoco: 001#T-02 en revisión\n');
    mkdirSync(join(root, 'docs', 'bitacora'), { recursive: true });
    for (const n of ['2026-12-10-0900-a', '2026-12-11-0900-b', '2026-12-12-0900-c', '2026-12-13-0900-d']) {
      writeFileSync(join(root, 'docs', 'bitacora', `${n}.md`), `# ${n}\n`);
    }
    writeFileSync(join(root, 'docs', 'bitacora', 'README.md'), '# no es entrada\n');

    const compact = construirContexto({ source: 'compact', model: 'claude-opus-5-5' }, root);
    assert.match(compact.contexto, /se compactó/);
    assert.match(compact.contexto, /Foco: 001#T-02/);
    assert.doesNotMatch(compact.contexto, /2026-12-10-0900-a/, 'solo las últimas 3');
    assert.match(compact.contexto, /2026-12-13-0900-d/);
    assert.doesNotMatch(compact.contexto, /no es entrada/);
    assert.deepEqual(compact.avisos, []);

    const otro = construirContexto({ source: 'startup', model: 'claude-sonnet-5-5' }, root);
    assert.equal(otro.avisos.length, 1);
    assert.match(otro.avisos[0], /\/model opus/);
    assert.deepEqual(construirContexto({ source: 'clear' }, root).avisos, [], 'sin model no hay aviso');

    // Como proceso: JSON válido y nunca falla.
    const script = fileURLToPath(new URL('./sesion.mjs', import.meta.url));
    const r = spawnSync(process.execPath, [script], { input: JSON.stringify({ source: 'compact' }), encoding: 'utf8', env: { ...process.env, CLAUDE_PROJECT_DIR: root } });
    assert.equal(r.status, 0);
    assert.equal(JSON.parse(r.stdout).hookSpecificOutput.hookEventName, 'SessionStart');
    assert.equal(spawnSync(process.execPath, [script], { input: 'no-json', encoding: 'utf8' }).status, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
