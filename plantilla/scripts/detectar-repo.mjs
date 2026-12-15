#!/usr/bin/env node
/**
 * Detecta los datos de un repo hermano para registrarlo con agregar-repo, sin ejecutar nada del repo.
 * Solo lee archivos (.git/config, refs, manifiestos y lockfiles): no corre git, npm ni scripts.
 *
 *   node scripts/detectar-repo.mjs <carpeta>    datos de ../<carpeta> en JSON
 *   node scripts/detectar-repo.mjs --todas      carpetas hermanas con git que aún no están registradas
 *
 * Lo que no se puede deducir con seguridad va en "dudas": la skill /agregar-repo lo pregunta al usuario.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esEntrada } from './lib/entrada.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const RESERVADOS = /^(revisor-|auditor-)|^(analista|cronista)$/;
const CANDIDATAS_STAGING = ['staging', 'develop', 'dev', 'qa', 'test'];
const CANDIDATAS_PROD = ['main', 'master', 'production', 'prod'];

const leer = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
const leerJson = (p) => {
  try {
    return JSON.parse(leer(p) ?? 'null');
  } catch {
    return null;
  }
};
const version = (v) => (typeof v === 'string' ? v.replace(/^[\^~>=<\s]+/, '').split(/[\s.]/)[0] : '');

/** Dueño/repo de GitHub, GitLab o Bitbucket a partir de la URL del remoto origin. */
export function parsearRemoto(url) {
  const m = String(url ?? '').trim().match(/(?:[:/])([\w.-]+)\/([\w.-]+?)(?:\.git)?\/?$/);
  return m ? `${m[1]}/${m[2]}` : '';
}

/** Ramas conocidas en .git (locales, de origin y empaquetadas). */
export function ramasGit(dirRepo) {
  const git = join(dirRepo, '.git');
  const ramas = new Set();
  const caminar = (base, prefijo = '') => {
    if (!existsSync(base)) return;
    for (const e of readdirSync(base)) {
      const p = join(base, e);
      if (statSync(p).isDirectory()) caminar(p, `${prefijo}${e}/`);
      else if (e !== 'HEAD') ramas.add(`${prefijo}${e}`);
    }
  };
  caminar(join(git, 'refs', 'heads'));
  caminar(join(git, 'refs', 'remotes', 'origin'));
  for (const l of (leer(join(git, 'packed-refs')) ?? '').split('\n')) {
    const m = l.match(/^[0-9a-f]{40} refs\/(?:heads|remotes\/origin)\/(.+)$/);
    if (m && m[1] !== 'HEAD') ramas.add(m[1]);
  }
  return [...ramas].sort();
}

function stackNode(pkg) {
  const deps = { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) };
  const partes = [];
  const marcos = [
    ['next', 'Next.js'], ['@nestjs/core', 'NestJS'], ['expo', 'Expo'], ['react-native', 'React Native'],
    ['nuxt', 'Nuxt'], ['@angular/core', 'Angular'], ['@remix-run/react', 'Remix'], ['astro', 'Astro'],
    ['vue', 'Vue'], ['svelte', 'Svelte'], ['react', 'React'], ['fastify', 'Fastify'], ['express', 'Express'],
    ['hono', 'Hono'],
  ];
  for (const [dep, nombre] of marcos) {
    if (!deps[dep]) continue;
    if (nombre === 'React' && partes.some((p) => /Next|Expo|React Native|Remix/.test(p))) continue;
    if (nombre === 'Vue' && partes.some((p) => /Nuxt/.test(p))) continue;
    if (nombre === 'Express' && partes.some((p) => /NestJS/.test(p))) continue;
    partes.push(`${nombre} ${version(deps[dep])}`.trim());
  }
  const datos = [['prisma', 'Prisma'], ['typeorm', 'TypeORM'], ['drizzle-orm', 'Drizzle'], ['mongoose', 'Mongoose'], ['@supabase/supabase-js', 'Supabase']];
  for (const [dep, nombre] of datos) if (deps[dep]) partes.push(nombre);
  if (deps.typescript) partes.push('TypeScript');
  return partes.length ? partes.join(' + ') : 'Node.js';
}

function gestorNode(dir) {
  if (existsSync(join(dir, 'pnpm-lock.yaml'))) return 'pnpm';
  if (existsSync(join(dir, 'yarn.lock'))) return 'yarn';
  if (existsSync(join(dir, 'bun.lockb')) || existsSync(join(dir, 'bun.lock'))) return 'bun';
  return 'npm';
}

function verificarNode(pkg, gestor, dudas) {
  const s = pkg.scripts ?? {};
  const correr = (nombre) => (gestor === 'npm' ? `npm run ${nombre}` : `${gestor} ${nombre}`);
  const pasos = [];
  const tipo = ['typecheck', 'type-check', 'tsc', 'check-types'].find((n) => s[n]);
  if (tipo) pasos.push(correr(tipo));
  if (s.lint) pasos.push(correr('lint'));
  const tieneTest = s.test && !/no test specified/.test(s.test);
  if (tieneTest) pasos.push(gestor === 'npm' ? 'npm test' : `${gestor} test`);
  else dudas.push('no hay script "test": ¿cómo se prueban los cambios en este repo?');
  if (!tipo && pkg.devDependencies?.typescript) dudas.push('usa TypeScript pero no hay script de typecheck (¿npx tsc --noEmit?)');
  return pasos.join(' && ');
}

/** Datos detectados de una carpeta. No lanza: lo que falta queda en "dudas". */
export function detectar(dirRepo) {
  const dir = resolve(dirRepo);
  const carpeta = basename(dir);
  const dudas = [];
  const r = { carpeta, existe: existsSync(dir), esGit: existsSync(join(dir, '.git')), tieneClaudeMd: existsSync(join(dir, 'CLAUDE.md')) };
  if (!r.existe) return { ...r, dudas: [`../${carpeta} no existe`] };

  // Parte sugerida: el nombre de la carpeta en kebab-case, sin chocar con agentes del framework.
  let parte = carpeta.toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').replace(/^(\d)/, 'r-$1');
  if (RESERVADOS.test(parte)) parte = `${parte}-repo`;
  r.parte = parte.slice(0, 40) || 'repo';

  // Remoto y ramas.
  const config = leer(join(dir, '.git', 'config')) ?? '';
  const origen = config.match(/\[remote "origin"\][^[]*?url\s*=\s*(\S+)/)?.[1] ?? '';
  r.repo = parsearRemoto(origen);
  if (r.esGit && !r.repo) dudas.push('no tiene remoto "origin": ¿cuál es su repo en GitHub?');
  const ramas = r.esGit ? ramasGit(dir) : [];
  r.ramas = ramas;
  r.staging = CANDIDATAS_STAGING.find((b) => ramas.includes(b)) ?? '';
  r.prod = CANDIDATAS_PROD.find((b) => ramas.includes(b)) ?? '';
  if (!r.staging) dudas.push(`no encontré rama de staging (${CANDIDATAS_STAGING.join(', ')}): ¿a qué rama van los PR?`);
  if (!r.prod) dudas.push('no encontré rama de producción (main, master…)');
  if (!r.esGit) dudas.push('no es un repo git');
  if (!r.tieneClaudeMd) dudas.push('no tiene CLAUDE.md: el implementador no tendrá sus reglas técnicas');

  // Stack y verificación.
  const pkg = leerJson(join(dir, 'package.json'));
  if (pkg) {
    r.gestor = gestorNode(dir);
    r.stack = stackNode(pkg);
    r.verificar = verificarNode(pkg, r.gestor, dudas);
  } else if (existsSync(join(dir, 'pyproject.toml')) || existsSync(join(dir, 'requirements.txt'))) {
    const txt = `${leer(join(dir, 'pyproject.toml')) ?? ''}\n${leer(join(dir, 'requirements.txt')) ?? ''}`.toLowerCase();
    const marco = ['django', 'fastapi', 'flask'].find((m) => txt.includes(m));
    r.stack = `Python${marco ? ` + ${marco[0].toUpperCase()}${marco.slice(1)}` : ''}`;
    r.verificar = txt.includes('pytest') ? 'pytest' : '';
    if (!r.verificar) dudas.push('no encontré pytest: ¿cómo se prueban los cambios?');
  } else if (existsSync(join(dir, 'go.mod'))) {
    r.stack = 'Go';
    r.verificar = 'go vet ./... && go test ./...';
  } else if (existsSync(join(dir, 'composer.json'))) {
    const composer = leerJson(join(dir, 'composer.json')) ?? {};
    const laravel = composer.require?.['laravel/framework'];
    r.stack = laravel ? `Laravel ${version(laravel)}` : 'PHP';
    r.verificar = laravel ? 'php artisan test' : composer.scripts?.test ? 'composer test' : '';
    if (!r.verificar) dudas.push('no encontré cómo correr las pruebas de PHP');
  } else if (existsSync(join(dir, 'pubspec.yaml'))) {
    r.stack = 'Flutter';
    r.verificar = 'flutter analyze && flutter test';
  } else if (existsSync(join(dir, 'Cargo.toml'))) {
    r.stack = 'Rust';
    r.verificar = 'cargo clippy && cargo test';
  } else {
    r.stack = '';
    r.verificar = '';
    dudas.push('no reconocí el stack (sin package.json, pyproject, go.mod, composer.json, pubspec ni Cargo.toml)');
  }
  return { ...r, dudas };
}

/** Carpetas hermanas con git que todavía no están registradas en workspace.json. */
export function candidatas(root = DEFAULT_ROOT) {
  const ws = resolve(root);
  let registradas = [];
  try {
    registradas = Object.values(JSON.parse(readFileSync(join(ws, '.claude', 'workspace.json'), 'utf8')).repos ?? {}).map((r) => r.carpeta);
  } catch {
    // sin workspace.json no hay repos registrados
  }
  const padre = dirname(ws);
  return readdirSync(padre)
    .filter((e) => {
      const p = join(padre, e);
      return p !== ws && !e.startsWith('.') && statSync(p).isDirectory() && existsSync(join(p, '.git')) && !registradas.includes(e);
    })
    .sort()
    .map((e) => detectar(join(padre, e)));
}

if (esEntrada(import.meta.url)) {
  const arg = process.argv[2];
  if (!arg) {
    console.error('Uso: node scripts/detectar-repo.mjs <carpeta-hermana> | --todas');
    process.exit(64);
  }
  if (arg !== '--todas' && (!/^[A-Za-z0-9._-]+$/.test(arg) || ['.', '..'].includes(arg))) {
    console.error('Indica solo el nombre de la carpeta hermana, sin rutas.');
    process.exit(64);
  }
  const salida = arg === '--todas' ? candidatas() : detectar(join(DEFAULT_ROOT, '..', arg));
  console.log(JSON.stringify(salida, null, 2));
}
