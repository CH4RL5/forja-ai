import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { esEntrada } from './lib/entrada.mjs';

const GUARD = fileURLToPath(new URL('../.claude/hooks/guard.mjs', import.meta.url));
const ENV = { CLAUDE_PROJECT_DIR: fileURLToPath(new URL('..', import.meta.url)) };

test('esEntrada: misma ruta, import y Windows sin distinguir mayúsculas', () => {
  const url = new URL('./lib/entrada.mjs', import.meta.url).href;
  const ruta = fileURLToPath(url);
  assert.equal(esEntrada(url, ruta), true);
  assert.equal(esEntrada(url, fileURLToPath(import.meta.url)), false);
  assert.equal(esEntrada(url, undefined), false);
  assert.equal(esEntrada(url, ruta.toUpperCase(), 'win32'), true, 'D:\\ vs d:\\');
});

test('el hook bloquea aunque se invoque por un enlace simbólico (como npm .bin)', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'enlace-'));
  try {
    const enlace = join(dir, 'guard.mjs');
    try {
      symlinkSync(GUARD, enlace);
    } catch {
      t.skip('el sistema no permite crear enlaces simbólicos');
      return;
    }
    const r = spawnSync(process.execPath, [enlace], {
      input: JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'cat .env' } }),
      encoding: 'utf8',
      env: { ...process.env, ...ENV },
    });
    assert.equal(r.status, 2, `el hook no bloqueó: ${JSON.stringify(r)}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
