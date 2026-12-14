import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LOCK, PLANTILLA, RAIZ, SETTINGS, aplicar, fusionarSettings, hash, planificar } from '../lib/instalador.mjs';
import { main } from '../bin/framework-ai.mjs';

const silencio = () => {
  const out = [];
  return { out, log: (m) => out.push(m), error: (m) => out.push(m) };
};
const temp = () => mkdtempSync(join(tmpdir(), 'fwai-'));
const leer = (...p) => readFileSync(join(...p), 'utf8');

/** Copia de la plantilla para simular una versión nueva del framework. */
function versionNueva() {
  const dir = temp();
  cpSync(PLANTILLA, dir, { recursive: true, filter: (s) => !s.includes('node_modules') });
  return dir;
}

test('instalar: crea archivos del framework, semillas, settings y lock', async () => {
  const raiz = temp();
  const ws = join(raiz, 'workspace');
  try {
    const io = silencio();
    assert.equal(await main(['instalar', ws], io), 0);
    for (const f of ['CLAUDE.md', '.claude/hooks/guard.mjs', '.claude/rules/framework/spec-driven.md', 'scripts/spec.mjs', 'docs/framework/ejemplo-spec/001-recuperar-contrasena/spec.md', SETTINGS, LOCK]) {
      assert.ok(existsSync(join(ws, f)), f);
    }
    const lock = JSON.parse(leer(ws, LOCK));
    assert.equal(lock.version, JSON.parse(leer(RAIZ, 'package.json')).version);
    assert.ok(lock.archivos['.claude/hooks/guard.mjs']);
    assert.ok(!lock.archivos['CLAUDE.md'], 'las semillas no se rastrean');
    assert.ok(lock.permisos.deny.length > 0);
    assert.equal(await main(['instalar', ws], silencio()), 1, 'no se instala dos veces');

    // El workspace instalado pasa sus propias pruebas.
    const r = spawnSync('npm', ['test'], { cwd: ws, encoding: 'utf8', shell: process.platform === 'win32' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('instalar sobre un workspace existente no pisa lo del proyecto', async () => {
  const ws = temp();
  try {
    writeFileSync(join(ws, 'CLAUDE.md'), '# Mi proyecto\n');
    mkdirSync(join(ws, '.claude', 'skills', 'revisar'), { recursive: true });
    writeFileSync(join(ws, '.claude', 'skills', 'revisar', 'SKILL.md'), '# mi versión\n');
    await main(['instalar', ws], silencio());
    assert.equal(leer(ws, 'CLAUDE.md'), '# Mi proyecto\n');
    assert.equal(leer(ws, '.claude/skills/revisar/SKILL.md'), '# mi versión\n');
    assert.ok(existsSync(join(ws, '.claude/skills/revisar/SKILL.md.framework-nuevo')));
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test('actualizar: reemplaza lo intacto, respeta lo modificado, borra lo retirado, crea lo nuevo', async () => {
  const ws = temp();
  const nueva = versionNueva();
  try {
    await main(['instalar', ws], silencio());
    // El usuario modifica un archivo del framework y uno del proyecto.
    writeFileSync(join(ws, '.claude/agents/revisor-bugs.md'), `${leer(ws, '.claude/agents/revisor-bugs.md')}\nRegla local.\n`);
    writeFileSync(join(ws, 'ESTADO.md'), '# Estado del proyecto\n');
    // La versión nueva cambia dos archivos, retira uno y agrega otro.
    writeFileSync(join(nueva, '.claude/agents/revisor-bugs.md'), '# revisor-bugs v-nueva\n');
    writeFileSync(join(nueva, '.claude/agents/analista.md'), '# analista v-nueva\n');
    rmSync(join(nueva, '.claude/agents/revisor-infra.md'));
    writeFileSync(join(nueva, '.claude/rules/framework/nueva-regla.md'), '# Nueva\n');
    writeFileSync(join(nueva, 'ESTADO.md'), '# Plantilla de estado v-nueva\n');

    const plan = await planificar(ws, { plantilla: nueva });
    const tipo = (ruta) => plan.acciones.find((a) => a.ruta === ruta)?.tipo;
    assert.equal(tipo('.claude/agents/analista.md'), 'actualizar');
    assert.equal(tipo('.claude/agents/revisor-bugs.md'), 'conflicto');
    assert.equal(tipo('.claude/agents/revisor-infra.md'), 'eliminar');
    assert.equal(tipo('.claude/rules/framework/nueva-regla.md'), 'crear');
    assert.equal(tipo('ESTADO.md'), 'semilla-existe');

    aplicar(ws, plan, { version: '9.9.9' });
    assert.equal(leer(ws, '.claude/agents/analista.md'), '# analista v-nueva\n');
    assert.match(leer(ws, '.claude/agents/revisor-bugs.md'), /Regla local/);
    assert.equal(leer(ws, '.claude/agents/revisor-bugs.md.framework-nuevo'), '# revisor-bugs v-nueva\n');
    assert.ok(!existsSync(join(ws, '.claude/agents/revisor-infra.md')));
    assert.equal(leer(ws, 'ESTADO.md'), '# Estado del proyecto\n');
    assert.equal(JSON.parse(leer(ws, LOCK)).version, '9.9.9');

    // El conflicto sigue siéndolo en la siguiente actualización, hasta que el usuario lo resuelva.
    const otra = await planificar(ws, { plantilla: nueva });
    assert.equal(otra.acciones.find((a) => a.ruta === '.claude/agents/revisor-bugs.md').tipo, 'conflicto');
    // Con --forzar se sobrescribe dejando respaldo.
    aplicar(ws, otra, { version: '9.9.9', forzar: true });
    assert.equal(leer(ws, '.claude/agents/revisor-bugs.md'), '# revisor-bugs v-nueva\n');
    assert.match(leer(ws, '.claude/agents/revisor-bugs.md.local-respaldo'), /Regla local/);
  } finally {
    rmSync(ws, { recursive: true, force: true });
    rmSync(nueva, { recursive: true, force: true });
  }
});

test('actualizar: CRLF de un checkout en Windows no cuenta como modificación', async () => {
  const ws = temp();
  const nueva = versionNueva();
  try {
    await main(['instalar', ws], silencio());
    const p = join(ws, '.claude/agents/analista.md');
    writeFileSync(p, leer(p).replace(/\n/g, '\r\n'));
    writeFileSync(join(nueva, '.claude/agents/analista.md'), '# analista v-nueva\n');
    const plan = await planificar(ws, { plantilla: nueva });
    assert.equal(plan.acciones.find((a) => a.ruta === '.claude/agents/analista.md').tipo, 'actualizar');
  } finally {
    rmSync(ws, { recursive: true, force: true });
    rmSync(nueva, { recursive: true, force: true });
  }
});

test('settings: reglas del framework al día; lo del proyecto se conserva; hook sin duplicar', () => {
  const previas = { allow: ['Bash(git status *)'], ask: ['Bash(psql *)'], deny: ['Read(**/.env)'] };
  const actual = {
    permissions: {
      allow: ['Bash(git status *)', 'Bash(pnpm lint *)', 'Bash(git -C ../api status:*)'],
      ask: ['Bash(psql *)'],
      deny: ['Read(**/.env)', 'Read(**/secretos/**)'],
      additionalDirectories: ['../api'],
    },
    hooks: {
      PreToolUse: [
        { matcher: 'Bash', hooks: [{ type: 'command', command: 'node old/.claude/hooks/guard.mjs' }] },
        { matcher: 'Write', hooks: [{ type: 'command', command: 'prettier --check' }] },
      ],
      Stop: [{ hooks: [{ type: 'command', command: 'notify' }] }],
    },
  };
  const fw = {
    permissions: { allow: ['Bash(git status *)', 'Bash(git log *)'], ask: [], deny: ['Read(**/.env)', 'Read(**/*.pem)'] },
    hooks: { PreToolUse: [{ matcher: 'Bash|Agent', hooks: [{ type: 'command', command: 'node "${CLAUDE_PROJECT_DIR}/.claude/hooks/guard.mjs"' }] }] },
  };
  const s = fusionarSettings(actual, fw, previas);
  assert.deepEqual(s.permissions.allow, ['Bash(git status *)', 'Bash(pnpm lint *)', 'Bash(git -C ../api status:*)', 'Bash(git log *)']);
  assert.deepEqual(s.permissions.ask, [], 'regla retirada por el framework');
  assert.deepEqual(s.permissions.deny, ['Read(**/.env)', 'Read(**/secretos/**)', 'Read(**/*.pem)']);
  assert.deepEqual(s.permissions.additionalDirectories, ['../api']);
  const guardias = s.hooks.PreToolUse.flatMap((g) => g.hooks).filter((h) => h.command.includes('guard.mjs'));
  assert.equal(guardias.length, 1);
  assert.ok(s.hooks.PreToolUse.some((g) => g.hooks.some((h) => h.command === 'prettier --check')));
  assert.deepEqual(s.hooks.Stop, actual.hooks.Stop);
  assert.deepEqual(fusionarSettings(s, fw, fw.permissions), s, 'idempotente');
});

test('agentes generados: se regeneran con la plantilla nueva si no se tocaron', async () => {
  const raiz = temp();
  const ws = join(raiz, 'workspace');
  const nueva = versionNueva();
  try {
    await main(['instalar', ws], silencio());
    mkdirSync(join(raiz, 'api'));
    const r = spawnSync(process.execPath, ['scripts/agregar-repo.mjs', '--parte', 'backend', '--carpeta', 'api', '--stack', 'NestJS', '--verificar', 'npm test'], { cwd: ws, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    const lock = JSON.parse(leer(ws, LOCK));
    assert.equal(lock.archivos['.claude/agents/backend.md'], hash(leer(ws, '.claude/agents/backend.md')));

    const tpl = join(nueva, 'plantillas', 'agente-implementador.md');
    writeFileSync(tpl, leer(tpl).replace('## Reglas', '## Reglas\n- Regla nueva de la plantilla.'));
    const plan = await planificar(ws, { plantilla: nueva });
    assert.equal(plan.acciones.find((a) => a.ruta === '.claude/agents/backend.md').tipo, 'actualizar');
    aplicar(ws, plan, { version: '9.9.9' });
    assert.match(leer(ws, '.claude/agents/backend.md'), /Regla nueva de la plantilla/);
    assert.match(leer(ws, '.claude/agents/backend.md'), /name: backend/);
    // Settings conserva lo que agregó agregar-repo.
    assert.deepEqual(JSON.parse(leer(ws, SETTINGS)).permissions.additionalDirectories, ['../api']);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
    rmSync(nueva, { recursive: true, force: true });
  }
});

test('CLI: actualizar sin --aplicar no escribe; version informa', async () => {
  const ws = temp();
  try {
    assert.equal(await main(['actualizar', ws], silencio()), 1, 'sin instalar');
    await main(['instalar', ws], silencio());
    const antes = leer(ws, LOCK);
    const io = silencio();
    assert.equal(await main(['actualizar', ws], io), 0);
    assert.match(io.out.join('\n'), /no se escribió nada/);
    assert.equal(leer(ws, LOCK), antes);
    const v = silencio();
    await main(['version', ws], v);
    assert.match(v.out[0], /Instalada en .*: v\d/);
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});
