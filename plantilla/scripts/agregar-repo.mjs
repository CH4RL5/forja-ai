#!/usr/bin/env node
/**
 * Registra un repo hermano en el workspace:
 *  - genera .claude/agents/<parte>.md desde plantillas/agente-implementador.md
 *  - agrega ../<carpeta> a additionalDirectories y permisos de lectura git para ese repo
 *  - registra el repo en .claude/workspace.json (el hook lee de ahí las ramas protegidas
 *    y la carpeta donde ese agente puede escribir)
 *  - agrega la fila en la tabla de repos de CLAUDE.md
 *  - crea .claude/rules/repos/<parte>.md (reglas del repo) si no existe; nunca lo sobrescribe
 *  - el implementador usa el modelo de --modelo o el de modelos.implementador (nunca el del orquestador)
 *
 * Uso:
 *   node scripts/agregar-repo.mjs --parte backend --carpeta api --stack "NestJS 10 + Postgres 16" \
 *     --verificar "npm run typecheck && npm test" [--repo org/api] [--staging staging] [--prod main] [--modelo sonnet] [--force]
 */
import { parseArgs } from 'node:util';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hash } from './lib/spec.mjs';
import { ALIAS, familia, leerPolitica } from './lib/modelos.mjs';
import { esEntrada } from './lib/entrada.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GIT_READ = ['status', 'diff', 'log', 'show', 'branch', 'fetch'];
const REPOS_MARKER = '<!-- repos:fin -->';

export class UsageError extends Error {}

export function validate(opts) {
  const required = ['parte', 'carpeta', 'stack', 'verificar'];
  const missing = required.filter((k) => !opts[k] || String(opts[k]).trim() === '');
  if (missing.length) throw new UsageError(`Faltan argumentos: ${missing.map((m) => `--${m}`).join(', ')}`);

  if (!/^[a-z][a-z0-9-]{1,39}$/.test(opts.parte)) {
    throw new UsageError('--parte: minúsculas, números y guiones; empieza con letra; 2-40 caracteres.');
  }
  if (opts.parte.startsWith('revisor-') || opts.parte.startsWith('auditor-') || ['analista', 'cronista'].includes(opts.parte)) {
    throw new UsageError('--parte: "revisor-*", "auditor-*", "analista" y "cronista" están reservados para agentes del framework.');
  }
  if (!/^[A-Za-z0-9._-]+$/.test(opts.carpeta) || ['.', '..'].includes(opts.carpeta)) {
    throw new UsageError('--carpeta: solo el nombre de la carpeta hermana, sin rutas.');
  }
  for (const k of ['staging', 'prod']) {
    if (!/^[A-Za-z0-9._/-]+$/.test(opts[k]) || opts[k].includes('..')) throw new UsageError(`--${k}: nombre de rama inválido.`);
  }
  if (opts.staging === opts.prod) throw new UsageError('--staging y --prod deben ser ramas distintas.');
  for (const k of ['stack', 'verificar', 'repo']) {
    if (/[\r\n|`]/.test(opts[k] ?? '')) throw new UsageError(`--${k}: sin saltos de línea, "|" ni backticks.`);
  }
}

export function renderAgent(template, opts) {
  const values = {
    PARTE: opts.parte,
    CARPETA: opts.carpeta,
    STACK: opts.stack,
    RAMA_STAGING: opts.staging,
    RAMA_PROD: opts.prod,
    CMD_VERIFICAR: opts.verificar,
    MODELO: opts.modelo || 'sonnet',
  };
  const out = template.replace(/\{\{([A-Z_]+)\}\}/g, (m, key) => (key in values ? values[key] : m));
  const leftover = out.match(/\{\{[A-Z_]+\}\}/g);
  if (leftover) throw new Error(`La plantilla del agente tiene marcadores sin valor: ${[...new Set(leftover)].join(', ')}`);
  return out;
}

/** Reglas del repo: sustituye solo los datos conocidos; el resto de marcadores los llena el equipo. */
export function renderReglas(template, opts) {
  const values = {
    PARTE: opts.parte,
    CARPETA: opts.carpeta,
    STACK: opts.stack,
    RAMA_STAGING: opts.staging,
    RAMA_PROD: opts.prod,
    CMD_VERIFICAR: opts.verificar,
    MODELO: opts.modelo,
  };
  return template.replace(/\{\{([A-Z_]+)\}\}/g, (m, key) => (key in values ? values[key] : m));
}

export function validarModelo(modelo, politica) {
  if (!ALIAS.includes(modelo) && !/^claude-[a-z0-9.-]+$/.test(modelo)) {
    throw new UsageError(`--modelo: usa un alias (${ALIAS.join(', ')}) o un ID claude-….`);
  }
  if (familia(modelo) === familia(politica.orquestador)) {
    throw new UsageError(`--modelo ${modelo} es el modelo del orquestador; los subagentes usan otro.`);
  }
}

export function updateSettings(settings, opts) {
  const s = structuredClone(settings);
  s.permissions ??= {};
  s.permissions.allow ??= [];
  s.permissions.additionalDirectories ??= [];

  const dir = `../${opts.carpeta}`;
  if (!s.permissions.additionalDirectories.includes(dir)) s.permissions.additionalDirectories.push(dir);
  for (const cmd of GIT_READ) {
    const rule = `Bash(git -C ${dir} ${cmd}:*)`;
    if (!s.permissions.allow.includes(rule)) s.permissions.allow.push(rule);
  }
  return s;
}

export function updateWorkspace(workspace, opts) {
  const w = structuredClone(workspace);
  w.repos ??= {};
  const clash = Object.entries(w.repos).find(([name, r]) => name !== opts.parte && r.carpeta === opts.carpeta);
  if (clash) throw new UsageError(`../${opts.carpeta} ya está registrada para el agente "${clash[0]}".`);
  w.repos[opts.parte] = {
    carpeta: opts.carpeta,
    staging: opts.staging,
    prod: opts.prod,
    stack: opts.stack,
    verificar: opts.verificar,
    modelo: opts.modelo || '',
    repo: opts.repo || '',
  };
  return w;
}

export function updateClaudeMd(md, opts) {
  if (!md.includes(REPOS_MARKER)) throw new Error(`CLAUDE.md no tiene el marcador ${REPOS_MARKER}.`);
  if (md.includes(`| ../${opts.carpeta} |`)) return md;
  const row = `| ${opts.parte} | ../${opts.carpeta} | ${opts.repo || '(sin remoto)'} | rama de trabajo → ${opts.staging} → ${opts.prod} |`;
  return md.replace(REPOS_MARKER, `${row}\n${REPOS_MARKER}`);
}

/** Si el workspace se instaló con framework-ai, el agente generado queda registrado para futuras actualizaciones. */
export function registrarEnLock(root, rutaPosix, contenido) {
  const lockPath = join(root, '.claude', 'framework.lock.json');
  if (!existsSync(lockPath)) return;
  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  lock.archivos ??= {};
  lock.archivos[rutaPosix] = hash(contenido);
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);
}

export function run(argv, root = DEFAULT_ROOT) {
  const { values } = parseArgs({
    args: argv,
    options: {
      parte: { type: 'string' },
      carpeta: { type: 'string' },
      stack: { type: 'string' },
      verificar: { type: 'string' },
      repo: { type: 'string', default: '' },
      staging: { type: 'string', default: 'staging' },
      prod: { type: 'string', default: 'main' },
      modelo: { type: 'string', default: '' },
      force: { type: 'boolean', default: false },
    },
    strict: true,
  });
  validate(values);
  const politica = leerPolitica(root);
  values.modelo = values.modelo || politica.implementador;
  validarModelo(values.modelo, politica);

  const workspacePath = join(root, '.claude', 'workspace.json');
  const workspace = existsSync(workspacePath) ? JSON.parse(readFileSync(workspacePath, 'utf8')) : { repos: {} };
  const agentPath = join(root, '.claude', 'agents', `${values.parte}.md`);
  if (existsSync(agentPath)) {
    if (!workspace.repos?.[values.parte]) {
      throw new UsageError(`"${values.parte}" ya es un agente del framework (no un implementador). Elige otro nombre.`);
    }
    if (!values.force) throw new UsageError(`Ya existe ${agentPath}. Usa --force para regenerarlo.`);
  }
  const settingsPath = join(root, '.claude', 'settings.json');
  const claudeMdPath = join(root, 'CLAUDE.md');

  // Calcular todo antes de escribir: o se aplica completo o no se aplica nada.
  const agent = renderAgent(readFileSync(join(root, 'plantillas', 'agente-implementador.md'), 'utf8'), values);
  const settings = updateSettings(JSON.parse(readFileSync(settingsPath, 'utf8')), values);
  const claudeMd = updateClaudeMd(readFileSync(claudeMdPath, 'utf8'), values);
  const newWorkspace = updateWorkspace(workspace, values);

  writeFileSync(agentPath, agent);
  registrarEnLock(root, `.claude/agents/${values.parte}.md`, agent);
  writeFileSync(workspacePath, `${JSON.stringify(newWorkspace, null, 2)}\n`);
  writeFileSync(settingsPath, `${JSON.stringify(settings, null, 2)}\n`);
  writeFileSync(claudeMdPath, claudeMd);

  const reglasPath = join(root, '.claude', 'rules', 'repos', `${values.parte}.md`);
  const plantillaReglas = join(root, 'plantillas', 'reglas-repo.md');
  let reglasCreadas = false;
  if (!existsSync(reglasPath) && existsSync(plantillaReglas)) {
    mkdirSync(dirname(reglasPath), { recursive: true });
    writeFileSync(reglasPath, renderReglas(readFileSync(plantillaReglas, 'utf8'), values));
    reglasCreadas = true;
  }

  const warnings = [];
  if (!existsSync(join(root, '..', values.carpeta))) warnings.push(`../${values.carpeta} no existe todavía.`);
  else if (!existsSync(join(root, '..', values.carpeta, 'CLAUDE.md'))) warnings.push(`../${values.carpeta}/CLAUDE.md no existe: el agente lo necesita como fuente de verdad.`);
  if (reglasCreadas) warnings.push(`llena .claude/rules/repos/${values.parte}.md (convenciones, zonas sensibles, prohibido, contratos).`);
  return { agentPath, warnings };
}

if (esEntrada(import.meta.url)) {
  try {
    const { agentPath, warnings } = run(process.argv.slice(2));
    console.log(`OK: agente ${agentPath}; workspace.json, settings.json y CLAUDE.md actualizados. Reinicia la sesión de Claude Code para cargar el agente.`);
    for (const w of warnings) console.warn(`Aviso: ${w}`);
  } catch (err) {
    console.error(`Error: ${err.message}`);
    process.exit(err instanceof UsageError ? 64 : 1);
  }
}
