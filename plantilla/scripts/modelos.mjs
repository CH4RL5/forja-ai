#!/usr/bin/env node
/**
 * Política de modelos del workspace.
 *
 *   node scripts/modelos.mjs              muestra la política, el modelo de cada agente y los problemas
 *   node scripts/modelos.mjs --aplicar    escribe en cada agente el modelo que asigna la política y
 *                                         pone settings.json → model = modelos.orquestador
 *
 * La política se edita en .claude/workspace.json → "modelos":
 *   { "orquestador": "opus", "implementador": "sonnet", "revisor": "sonnet", "cronista": "haiku",
 *     "porAgente": { "revisor-seguridad": "sonnet" } }
 * Un implementador también puede fijar su modelo en repos.<parte>.modelo (agregar-repo --modelo).
 */
import { parseArgs } from 'node:util';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { conModelo, familia, leerPolitica, modeloDeFrontmatter, modeloPara, problemasPolitica } from './lib/modelos.mjs';
import { registrarEnLock } from './agregar-repo.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

export function revisar(root) {
  const politica = leerPolitica(root);
  let repos = {};
  try {
    repos = JSON.parse(readFileSync(join(root, '.claude', 'workspace.json'), 'utf8')).repos ?? {};
  } catch {
    // sin workspace.json: política por defecto y sin implementadores
  }
  const dir = join(root, '.claude', 'agents');
  const agentes = (existsSync(dir) ? readdirSync(dir) : [])
    .filter((f) => f.endsWith('.md'))
    .map((f) => {
      const nombre = basename(f, '.md');
      const texto = readFileSync(join(dir, f), 'utf8');
      const actual = modeloDeFrontmatter(texto);
      const esperado = modeloPara(nombre, politica, repos);
      return { nombre, archivo: join(dir, f), texto, actual, esperado, ok: familia(actual) === familia(esperado) };
    });
  return { politica, repos, agentes, problemas: problemasPolitica(politica, repos) };
}

export function aplicar(root) {
  const r = revisar(root);
  if (r.problemas.length) throw new Error(`Corrige la política antes de aplicarla:\n- ${r.problemas.join('\n- ')}`);
  const cambiados = [];
  for (const a of r.agentes.filter((x) => !x.ok)) {
    const nuevo = conModelo(a.texto, a.esperado);
    writeFileSync(a.archivo, nuevo);
    registrarEnLock(root, `.claude/agents/${a.nombre}.md`, nuevo);
    cambiados.push(`${a.nombre}: ${a.actual ?? '(sin model)'} → ${a.esperado}`);
  }
  const settingsPath = join(root, '.claude', 'settings.json');
  if (existsSync(settingsPath)) {
    const s = JSON.parse(readFileSync(settingsPath, 'utf8'));
    if (s.model !== r.politica.orquestador) {
      cambiados.push(`settings.json model: ${s.model ?? '(sin model)'} → ${r.politica.orquestador}`);
      s.model = r.politica.orquestador;
      writeFileSync(settingsPath, `${JSON.stringify(s, null, 2)}\n`);
    }
  }
  return cambiados;
}

export function formato({ politica, agentes, problemas }) {
  const filas = agentes.map((a) => `| ${a.nombre} | ${a.actual ?? '—'} | ${a.esperado} | ${a.ok ? '✓' : '✗'} |`);
  return [
    `Orquestador: ${politica.orquestador} · implementador: ${politica.implementador} · revisor: ${politica.revisor} · cronista: ${politica.cronista}`,
    '',
    '| Agente | Modelo actual | Según política | OK |',
    '|--------|---------------|----------------|----|',
    ...filas,
    ...(problemas.length ? ['', `Problemas en la política:\n- ${problemas.join('\n- ')}`] : []),
  ].join('\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values } = parseArgs({ args: process.argv.slice(2), options: { aplicar: { type: 'boolean', default: false } } });
    if (values.aplicar) {
      const c = aplicar(DEFAULT_ROOT);
      console.log(c.length ? `Aplicado:\n- ${c.join('\n- ')}\nReinicia Claude Code para que cargue los cambios.` : 'Todo coincide con la política.');
    } else {
      const r = revisar(DEFAULT_ROOT);
      console.log(formato(r));
      if (r.problemas.length || r.agentes.some((a) => !a.ok)) {
        console.log('\nCorrige con: node scripts/modelos.mjs --aplicar');
        process.exit(1);
      }
    }
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  }
}
