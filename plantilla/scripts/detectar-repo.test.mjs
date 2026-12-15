import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { candidatas, detectar, parsearRemoto, ramasGit } from './detectar-repo.mjs';

function repo(raiz, nombre, archivos = {}, { remoto, ramas = [], empaquetadas = [] } = {}) {
  const dir = join(raiz, nombre);
  mkdirSync(join(dir, '.git', 'refs', 'heads'), { recursive: true });
  mkdirSync(join(dir, '.git', 'refs', 'remotes', 'origin'), { recursive: true });
  if (remoto) writeFileSync(join(dir, '.git', 'config'), `[core]\n\tbare = false\n[remote "origin"]\n\turl = ${remoto}\n\tfetch = +refs/heads/*:refs/remotes/origin/*\n`);
  for (const r of ramas) {
    mkdirSync(join(dir, '.git', 'refs', 'remotes', 'origin', ...r.split('/').slice(0, -1)), { recursive: true });
    writeFileSync(join(dir, '.git', 'refs', 'remotes', 'origin', r), 'a'.repeat(40));
  }
  if (empaquetadas.length) writeFileSync(join(dir, '.git', 'packed-refs'), `# pack-refs\n${empaquetadas.map((r) => `${'b'.repeat(40)} refs/heads/${r}`).join('\n')}\n`);
  for (const [f, c] of Object.entries(archivos)) writeFileSync(join(dir, f), typeof c === 'string' ? c : JSON.stringify(c));
  return dir;
}

test('remotos de GitHub, GitLab y SSH', () => {
  assert.equal(parsearRemoto('git@github.com:abwmx/mono-backend.git'), 'abwmx/mono-backend');
  assert.equal(parsearRemoto('https://github.com/CH4RL5/framework-ai'), 'CH4RL5/framework-ai');
  assert.equal(parsearRemoto('https://gitlab.com/grupo/api.git/'), 'grupo/api');
  assert.equal(parsearRemoto(''), '');
});

test('NestJS con pnpm: stack, verificación, ramas y remoto', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'det-'));
  try {
    const dir = repo(raiz, 'mono-backend', {
      'package.json': { scripts: { typecheck: 'tsc --noEmit', lint: 'eslint .', test: 'jest' }, dependencies: { '@nestjs/core': '^10.3.0', express: '^4', '@prisma/client': '5', prisma: '^5.1' }, devDependencies: { typescript: '^5.4' } },
      'pnpm-lock.yaml': '',
      'CLAUDE.md': '# api',
    }, { remoto: 'git@github.com:abwmx/mono-backend.git', ramas: ['develop', 'main', 'feat/x'], empaquetadas: ['release/1'] });
    const r = detectar(dir);
    assert.equal(r.parte, 'mono-backend');
    assert.equal(r.repo, 'abwmx/mono-backend');
    assert.equal(r.stack, 'NestJS 10 + Prisma + TypeScript');
    assert.equal(r.gestor, 'pnpm');
    assert.equal(r.verificar, 'pnpm typecheck && pnpm lint && pnpm test');
    assert.equal(r.staging, 'develop');
    assert.equal(r.prod, 'main');
    assert.ok(ramasGit(dir).includes('feat/x') && ramasGit(dir).includes('release/1'));
    assert.deepEqual(r.dudas, []);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('Next.js con npm sin pruebas ni CLAUDE.md: lo que falta queda como duda', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'det-'));
  try {
    const dir = repo(raiz, 'Web_App', {
      'package.json': { scripts: { build: 'next build', test: 'echo "Error: no test specified" && exit 1' }, dependencies: { next: '15.1.0', react: '19' }, devDependencies: { typescript: '5' } },
      'package-lock.json': '{}',
    }, { ramas: ['main'] });
    const r = detectar(dir);
    assert.equal(r.parte, 'web-app');
    assert.equal(r.stack, 'Next.js 15 + TypeScript');
    assert.equal(r.verificar, '');
    assert.equal(r.staging, '');
    assert.equal(r.prod, 'main');
    for (const d of ['no hay script "test"', 'typecheck', 'rama de staging', 'remoto', 'CLAUDE.md']) {
      assert.ok(r.dudas.some((x) => x.includes(d)), d);
    }
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('Python, Go, Laravel y desconocido', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'det-'));
  try {
    const py = detectar(repo(raiz, 'py', { 'pyproject.toml': '[project]\ndependencies=["fastapi"]\n[tool.pytest]' }));
    assert.equal(py.stack, 'Python + Fastapi');
    assert.equal(py.verificar, 'pytest');
    assert.equal(detectar(repo(raiz, 'go', { 'go.mod': 'module x' })).verificar, 'go vet ./... && go test ./...');
    assert.equal(detectar(repo(raiz, 'php', { 'composer.json': { require: { 'laravel/framework': '^11.0' } } })).stack, 'Laravel 11');
    const nada = detectar(repo(raiz, 'docs'));
    assert.ok(nada.dudas.some((d) => d.includes('no reconocí el stack')));
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('nombres reservados y carpetas candidatas', () => {
  const raiz = mkdtempSync(join(tmpdir(), 'det-'));
  try {
    assert.equal(detectar(repo(raiz, 'cronista')).parte, 'cronista-repo');
    assert.equal(detectar(repo(raiz, 'revisor-x')).parte, 'revisor-x-repo');
    repo(raiz, 'api');
    repo(raiz, 'web');
    mkdirSync(join(raiz, 'sin-git'));
    mkdirSync(join(raiz, 'workspace', '.git'), { recursive: true });
    mkdirSync(join(raiz, 'workspace', '.claude'), { recursive: true });
    writeFileSync(join(raiz, 'workspace', '.claude', 'workspace.json'), JSON.stringify({ repos: { backend: { carpeta: 'api' } } }));
    const c = candidatas(join(raiz, 'workspace')).map((r) => r.carpeta);
    assert.ok(c.includes('web'));
    assert.ok(!c.includes('api'), 'ya registrado');
    assert.ok(!c.includes('sin-git'));
    assert.ok(!c.includes('workspace'), 'el propio workspace');
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});
