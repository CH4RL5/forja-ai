#!/usr/bin/env node
/**
 * Hook SessionStart (startup · resume · clear · compact).
 *
 * 1. Reinyecta el estado del workspace en el contexto: ESTADO.md y las últimas entradas de
 *    docs/bitacora/. Después de una compactación es lo que evita que el orquestador pierda el hilo.
 * 2. Avisa si la sesión no corre con el modelo del orquestador definido en workspace.json.
 *
 * Nunca bloquea ni falla la sesión: ante cualquier error sale con 0 y sin salida.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { familia, leerPolitica } from '../../scripts/lib/modelos.mjs';

export const MAX_ESTADO = 6000;
export const MAX_ENTRADA = 2500;
export const ENTRADAS = 3;

const recortar = (texto, max) => (texto.length > max ? `${texto.slice(0, max)}\n… (recortado; léelo completo si lo necesitas)` : texto);

export function ultimasEntradas(root, n = ENTRADAS) {
  const dir = join(root, 'docs', 'bitacora');
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => /^\d{4}-\d{2}-\d{2}.*\.md$/.test(f))
    .sort()
    .slice(-n)
    .map((f) => ({ archivo: `docs/bitacora/${f}`, texto: readFileSync(join(dir, f), 'utf8') }));
}

export function construirContexto(input, root) {
  const partes = [];
  const fuente = input?.source ?? 'startup';
  const politica = leerPolitica(root);
  const avisos = [];

  if (input?.model && familia(input.model) !== familia(politica.orquestador)) {
    avisos.push(
      `⚠️ Esta sesión corre con "${input.model}", pero la política del workspace pide "${politica.orquestador}" para el orquestador. ` +
        `Díselo al usuario al inicio de tu primera respuesta y sugiere /model ${politica.orquestador}.`,
    );
  }

  if (fuente === 'compact') {
    partes.push(
      '## La conversación se compactó',
      'Abajo está el estado registrado del workspace. Retoma desde aquí: no asumas nada que no esté en este estado, ' +
        'en los archivos o en lo que queda de la conversación. Si algo no cuadra, pregúntalo.',
    );
  } else {
    partes.push('## Estado del workspace al iniciar la sesión');
  }

  const estado = join(root, 'ESTADO.md');
  if (existsSync(estado)) partes.push('### ESTADO.md', recortar(readFileSync(estado, 'utf8').trim(), MAX_ESTADO));

  const entradas = ultimasEntradas(root);
  if (entradas.length) {
    partes.push(`### Últimas ${entradas.length} entradas de la bitácora`);
    for (const e of entradas) partes.push(`#### ${e.archivo}`, recortar(e.texto.trim(), MAX_ENTRADA));
  } else {
    partes.push('_(La bitácora está vacía. Lanza el agente `cronista` cuando cierres el primer paso.)_');
  }

  return { contexto: [...avisos, ...partes].join('\n\n'), avisos };
}

function main() {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8') || '{}');
    const root = process.env.CLAUDE_PROJECT_DIR || resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
    const { contexto, avisos } = construirContexto(input, root);
    const salida = { hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: contexto } };
    if (avisos.length) salida.systemMessage = avisos.join('\n');
    process.stdout.write(JSON.stringify(salida));
  } catch {
    // El contexto es una ayuda: un error aquí no debe impedir trabajar.
  }
  process.exit(0);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
