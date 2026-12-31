/**
 * `forja doctor`: diagnóstico de un workspace para que cualquier persona del equipo sepa si
 * su instalación funciona antes de trabajar. Solo lee y ejecuta comprobaciones locales.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { LOCK, version } from './instalador.mjs';

export const CLAUDE_MINIMO = '2.1.295';

const cmp = (a, b) => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i += 1) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
};

function correr(cmd, args, opciones = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', shell: process.platform === 'win32', timeout: 20000, ...opciones });
  return { status: r.status, salida: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(), error: r.error };
}

function hook(destino, script, entrada) {
  return spawnSync(process.execPath, [join(destino, '.claude', 'hooks', script)], {
    input: JSON.stringify(entrada),
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_PROJECT_DIR: destino },
    timeout: 10000,
  });
}

/** Devuelve una lista de { nivel: 'ok'|'aviso'|'error', tema, detalle }. */
export function diagnosticar(destinoRelativo = '.', { claudeCmd = 'claude' } = {}) {
  const destino = resolve(destinoRelativo);
  const res = [];
  const ok = (tema, detalle = '') => res.push({ nivel: 'ok', tema, detalle });
  const aviso = (tema, detalle) => res.push({ nivel: 'aviso', tema, detalle });
  const error = (tema, detalle) => res.push({ nivel: 'error', tema, detalle });

  // Entorno
  const node = process.versions.node;
  if (Number(node.split('.')[0]) >= 20) ok('Node.js', `v${node}`);
  else error('Node.js', `v${node}; se necesita ≥ 20`);

  const git = correr('git', ['--version']);
  if (git.status === 0) ok('git', git.salida);
  else error('git', 'no está en el PATH');

  const claude = correr(claudeCmd, ['--version']);
  const vClaude = claude.salida.match(/(\d+\.\d+\.\d+)/)?.[1];
  if (claude.status !== 0 || !vClaude) aviso('Claude Code', 'no se encontró `claude` en el PATH; no se pudo comprobar la versión');
  else if (cmp(vClaude, CLAUDE_MINIMO) < 0) error('Claude Code', `v${vClaude}; se necesita ≥ ${CLAUDE_MINIMO} (hooks con onFailure)`);
  else ok('Claude Code', `v${vClaude}`);

  // Instalación
  const lockPath = join(destino, LOCK);
  if (!existsSync(lockPath)) {
    error('Framework', `no está instalado en ${destino} (npx github:CH4RL5/forja-ai instalar)`);
    return res;
  }
  const instalada = JSON.parse(readFileSync(lockPath, 'utf8')).version;
  const disponible = version();
  if (cmp(instalada, disponible) < 0) aviso('Framework', `instalada v${instalada}; disponible v${disponible} (npx github:CH4RL5/forja-ai actualizar . --aplicar)`);
  else ok('Framework', `v${instalada}`);

  // Configuración del workspace
  const verificar = correr(process.execPath, ['scripts/verificar-plantilla.mjs'], { cwd: destino, shell: false });
  if (verificar.status === 0) ok('Configuración', 'verificar-plantilla sin problemas');
  else error('Configuración', verificar.salida.split('\n').slice(0, 8).join('\n'));

  const modelos = correr(process.execPath, ['scripts/modelos.mjs'], { cwd: destino, shell: false });
  if (modelos.status === 0) ok('Modelos', modelos.salida.split('\n')[0]);
  else error('Modelos', modelos.salida.split('\n').filter((l) => /✗|Problemas|-/.test(l)).slice(0, 6).join('\n'));

  // Repos
  let repos = {};
  try {
    repos = JSON.parse(readFileSync(join(destino, '.claude', 'workspace.json'), 'utf8')).repos ?? {};
  } catch {
    error('workspace.json', 'no se pudo leer');
  }
  for (const [parte, r] of Object.entries(repos)) {
    const dir = resolve(destino, '..', r.carpeta);
    if (!existsSync(dir)) error(`Repo ${parte}`, `../${r.carpeta} no existe`);
    else if (!existsSync(join(dir, '.git'))) aviso(`Repo ${parte}`, `../${r.carpeta} no es un repo git`);
    else if (!existsSync(join(dir, 'CLAUDE.md'))) aviso(`Repo ${parte}`, `../${r.carpeta}/CLAUDE.md no existe`);
    else ok(`Repo ${parte}`, `../${r.carpeta}`);
  }

  // Hooks: casos que deben bloquearse y la reinyección de estado.
  const casos = [
    ['leer .env', { tool_name: 'Read', tool_input: { file_path: join(destino, '..', 'x', '.env') } }],
    ['push a main', { tool_name: 'Bash', tool_input: { command: 'git -C ../x push origin main' } }],
    ['agente con el modelo del orquestador', { tool_name: 'Agent', tool_input: { subagent_type: 'general-purpose', prompt: 'x' } }],
  ];
  const fallidos = casos.filter(([, entrada]) => hook(destino, 'guard.mjs', entrada).status !== 2).map(([n]) => n);
  if (fallidos.length) error('Hook guard', `no bloqueó: ${fallidos.join(', ')}`);
  else ok('Hook guard', 'bloquea .env, push a main y modelo del orquestador');

  const sesion = hook(destino, 'sesion.mjs', { source: 'compact' });
  try {
    JSON.parse(sesion.stdout);
    ok('Hook de sesión', 'reinyecta ESTADO.md y bitácora tras compactar');
  } catch {
    error('Hook de sesión', 'sesion.mjs no devolvió JSON');
  }
  return res;
}

export function formatoDiagnostico(res) {
  const icono = { ok: '✓', aviso: '!', error: '✗' };
  const lineas = res.map((r) => `${icono[r.nivel]} ${r.tema}${r.detalle ? ` — ${r.detalle.replace(/\n/g, '\n    ')}` : ''}`);
  const errores = res.filter((r) => r.nivel === 'error').length;
  const avisos = res.filter((r) => r.nivel === 'aviso').length;
  lineas.push('', errores ? `${errores} error(es), ${avisos} aviso(s).` : avisos ? `Listo, con ${avisos} aviso(s).` : 'Todo en orden.');
  return lineas.join('\n');
}
