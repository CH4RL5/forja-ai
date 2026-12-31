import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync as readdirSyncFs, rmSync, statSync as statSyncFs, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { LOCK, PLANTILLA, RAIZ, SETTINGS, aplicar, fusionarSettings, hash, planificar } from '../lib/instalador.mjs';
import { main } from '../lib/cli.mjs';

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

test('modelos: los agentes se escriben con la política del workspace y nunca con la del orquestador', async () => {
  const raiz = temp();
  const ws = join(raiz, 'workspace');
  try {
    await main(['instalar', ws], silencio());
    const s = JSON.parse(leer(ws, SETTINGS));
    assert.equal(s.model, 'opus');
    assert.equal(s.hooks.SessionStart.length, 1);
    assert.match(leer(ws, '.claude/agents/cronista.md'), /^model: haiku$/m);
    assert.match(leer(ws, '.claude/agents/revisor-seguridad.md'), /^model: sonnet$/m);

    // El proyecto cambia su política: la siguiente actualización la respeta sin marcar conflicto.
    const wsJson = JSON.parse(leer(ws, '.claude/workspace.json'));
    wsJson.modelos.porAgente = { 'revisor-seguridad': 'fable' };
    writeFileSync(join(ws, '.claude/workspace.json'), JSON.stringify(wsJson));
    const plan = await planificar(ws);
    assert.equal(plan.acciones.find((a) => a.ruta === '.claude/agents/revisor-seguridad.md').tipo, 'actualizar');
    aplicar(ws, plan, { version: '9.9.9' });
    assert.match(leer(ws, '.claude/agents/revisor-seguridad.md'), /^model: fable$/m);

    // El script de modelos del workspace queda en verde.
    const r = spawnSync(process.execPath, ['scripts/modelos.mjs'], { cwd: ws, encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('actualizar desde v1.0.0: agrega política de modelos y hook de sesión sin duplicar nada', async () => {
  const ws = temp();
  try {
    await main(['instalar', ws], silencio());
    // Simula un workspace 1.0.0: sin "modelos", sin model en settings, sin hook de sesión.
    const wsJson = JSON.parse(leer(ws, '.claude/workspace.json'));
    delete wsJson.modelos;
    writeFileSync(join(ws, '.claude/workspace.json'), JSON.stringify(wsJson));
    const s = JSON.parse(leer(ws, SETTINGS));
    delete s.model;
    delete s.hooks.SessionStart;
    writeFileSync(join(ws, SETTINGS), JSON.stringify(s));

    const plan = await planificar(ws);
    assert.ok(plan.workspaceSinPolitica);
    aplicar(ws, plan, { version: '9.9.9' });
    assert.equal(JSON.parse(leer(ws, '.claude/workspace.json')).modelos.orquestador, 'opus');
    const s2 = JSON.parse(leer(ws, SETTINGS));
    assert.equal(s2.model, 'opus');
    assert.equal(s2.hooks.SessionStart.length, 1);
    assert.equal(s2.hooks.PreToolUse.flatMap((g) => g.hooks).filter((h) => h.command.includes('guard.mjs')).length, 1);

    // Un "model" elegido por el proyecto no se pisa.
    s2.model = 'claude-opus-5-5';
    writeFileSync(join(ws, SETTINGS), JSON.stringify(s2));
    aplicar(ws, await planificar(ws), { version: '9.9.9' });
    assert.equal(JSON.parse(leer(ws, SETTINGS)).model, 'claude-opus-5-5');
  } finally {
    rmSync(ws, { recursive: true, force: true });
  }
});

test('doctor: detecta configuración pendiente y queda en verde con el workspace completo', async () => {
  const raiz = temp();
  const ws = join(raiz, 'workspace');
  try {
    const { diagnosticar } = await import('../lib/doctor.mjs');
    assert.ok(diagnosticar(ws, { claudeCmd: 'no-existe' }).some((r) => r.nivel === 'error' && r.tema === 'Framework'));
    await main(['instalar', ws], silencio());
    let res = diagnosticar(ws, { claudeCmd: 'no-existe' });
    assert.ok(res.some((r) => r.nivel === 'error' && r.tema === 'Configuración'), 'marcadores y repos pendientes');
    assert.ok(res.some((r) => r.tema === 'Hook guard' && r.nivel === 'ok'));
    assert.ok(res.some((r) => r.tema === 'Hook de sesión' && r.nivel === 'ok'));
    assert.ok(res.some((r) => r.tema === 'Claude Code' && r.nivel === 'aviso'));

    // Completa el workspace como lo haría el equipo.
    mkdirSync(join(raiz, 'api', '.git'), { recursive: true });
    writeFileSync(join(raiz, 'api', 'CLAUDE.md'), '# api\n');
    spawnSync(process.execPath, ['scripts/agregar-repo.mjs', '--parte', 'backend', '--carpeta', 'api', '--stack', 'N', '--verificar', 'npm test'], { cwd: ws });
    const llenar = (f) => writeFileSync(join(ws, f), leer(ws, f).replace(/\{\{[^}\n]*\}\}/g, 'definido'));
    llenar('CLAUDE.md');
    llenar('.claude/rules/repos/backend.md');
    writeFileSync(join(ws, 'docs', 'constitucion.md'), '# Constitución\n');
    res = diagnosticar(ws, { claudeCmd: 'no-existe' });
    assert.deepEqual(res.filter((r) => r.nivel === 'error'), []);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('paquete: instalado como lo hace npx, el comando corre y escribe', () => {
  const dir = temp();
  const win = process.platform === 'win32';
  try {
    const pack = spawnSync('npm', ['pack', '--silent', '--pack-destination', dir], { cwd: RAIZ, encoding: 'utf8', shell: win });
    assert.equal(pack.status, 0, pack.stderr);
    const tgz = pack.stdout.trim().split(/\r?\n/).pop();
    const correr = (bin, ...args) =>
      spawnSync('npm', ['exec', '--yes', `--package=${join(dir, tgz)}`, '--', bin, ...args], { cwd: dir, encoding: 'utf8', shell: win });
    // forja-ai es el que elige npx (coincide con el nombre del paquete); forja y framework-ai son alias.
    for (const bin of ['forja-ai', 'forja', 'framework-ai']) {
      const v = correr(bin, 'version', 'ws');
      assert.equal(v.status, 0, `${bin}: ${v.stderr}`);
      assert.match(v.stdout, /Disponible: v\d/, `${bin} sin salida: ${JSON.stringify(v)}`);
    }
    const exec = (...args) => correr('forja-ai', ...args);
    const inst = exec('instalar', 'ws');
    assert.equal(inst.status, 0, inst.stderr);
    assert.ok(existsSync(join(dir, 'ws', LOCK)));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('docs: la versión de un paquete de GitHub va con #, nunca con @', () => {
  const malos = [];
  const caminar = (dir) => {
    for (const e of readdirSyncFs(dir)) {
      if (['node_modules', '.git'].includes(e)) continue;
      const p = join(dir, e);
      if (statSyncFs(p).isDirectory()) caminar(p);
      else if (/\.(md|mjs|ya?ml|json)$/.test(e) && !p.endsWith('instalador.test.mjs')) {
        leer(p).split('\n').forEach((l, i) => {
          if (/github:[\w.-]+\/[\w.-]+@v?\d/.test(l)) malos.push(`${p.slice(RAIZ.length + 1)}:${i + 1}`);
        });
      }
    }
  };
  caminar(RAIZ);
  assert.deepEqual(malos, [], 'usa github:owner/repo#vX.Y.Z');
});

test('docs: todo enlace relativo y toda ancla apuntan a algo que existe', () => {
  const slug = (h) =>
    h.trim().toLowerCase().replace(/`/g, '')
      .split('').filter((c) => c === ' ' || c === '-' || c === '_' || /[\p{L}\p{M}\p{N}]/u.test(c)).join('')
      .replace(/ /g, '-');
  const anclas = (texto) => new Set(texto.replace(/```[\s\S]*?```/g, '').match(/^#{1,6} .+$/gm)?.map((h) => slug(h.replace(/^#+ /, ''))) ?? []);
  const rotos = [];
  const caminar = (dir) => {
    for (const e of readdirSyncFs(dir)) {
      if (['node_modules', '.git'].includes(e)) continue;
      const p = join(dir, e);
      if (statSyncFs(p).isDirectory()) { caminar(p); continue; }
      if (!e.endsWith('.md')) continue;
      const texto = leer(p);
      const sinCodigo = texto.replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
      const enlaces = [...sinCodigo.matchAll(/\]\(([^)\s]+)\)/g), ...sinCodigo.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
      for (const enlace of enlaces) {
        if (/^(https?:|mailto:)/.test(enlace)) continue;
        const [ruta, ancla] = enlace.split('#');
        const destino = ruta ? join(dirname(p), decodeURIComponent(ruta)) : p;
        const donde = `${p.slice(RAIZ.length + 1)} → ${enlace}`;
        if (!existsSync(destino)) { rotos.push(`${donde} (no existe)`); continue; }
        if (ancla && destino.endsWith('.md') && !anclas(leer(destino)).has(decodeURIComponent(ancla))) rotos.push(`${donde} (ancla no encontrada)`);
      }
    }
  };
  caminar(RAIZ);
  assert.deepEqual(rotos, []);
});
