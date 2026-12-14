/**
 * Política de modelos del workspace (.claude/workspace.json → "modelos").
 *
 * Regla: ningún subagente corre con el modelo del orquestador. Por defecto:
 *   orquestador opus · implementadores sonnet · revisores y analista sonnet · cronista haiku.
 * Lo usan el hook (bloquea invocaciones que caerían en el modelo del orquestador), agregar-repo,
 * scripts/modelos.mjs, verificar-plantilla y el instalador (escribe el `model:` de cada agente).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const POLITICA_DEFECTO = Object.freeze({
  orquestador: 'opus',
  implementador: 'sonnet',
  revisor: 'sonnet',
  cronista: 'haiku',
  porAgente: {},
});

export const ALIAS = ['opus', 'sonnet', 'haiku', 'fable'];

/** Modelo por defecto de los agentes integrados de Claude Code ("inherit" = el del orquestador). */
export const INTEGRADOS = Object.freeze({
  'general-purpose': 'inherit',
  Explore: 'inherit',
  Plan: 'inherit',
  'claude-code-guide': 'haiku',
  'statusline-setup': 'sonnet',
  'web-fetch': 'haiku',
});

/** Alias de familia a partir de un alias o un ID completo (claude-opus-5-5 → opus). */
export function familia(modelo) {
  if (!modelo || typeof modelo !== 'string') return null;
  const m = modelo.toLowerCase();
  if (m === 'inherit') return 'inherit';
  return ALIAS.find((a) => m === a || m.includes(`-${a}`) || m.startsWith(a)) ?? m;
}

export function leerPolitica(root) {
  try {
    const ws = JSON.parse(readFileSync(join(root, '.claude', 'workspace.json'), 'utf8'));
    return { ...POLITICA_DEFECTO, ...(ws.modelos ?? {}), porAgente: { ...(ws.modelos?.porAgente ?? {}) } };
  } catch {
    return { ...POLITICA_DEFECTO, porAgente: {} };
  }
}

/** Modelo que la política asigna a un agente del workspace. */
export function modeloPara(nombre, politica, repos = {}) {
  if (politica.porAgente?.[nombre]) return politica.porAgente[nombre];
  if (repos[nombre]) return repos[nombre].modelo || politica.implementador;
  if (nombre === 'cronista') return politica.cronista;
  return politica.revisor;
}

/** Valor del campo `model:` del frontmatter (null si no tiene). */
export function modeloDeFrontmatter(texto) {
  const fm = String(texto).replace(/\r\n/g, '\n').match(/^---\n([\s\S]*?)\n---/);
  return fm?.[1].match(/^model:\s*(\S+)\s*$/m)?.[1] ?? null;
}

/** Escribe `model:` en el frontmatter (lo reemplaza o lo agrega después de `name:`). */
export function conModelo(texto, modelo) {
  const t = String(texto);
  const fm = t.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!fm) return t;
  const cuerpo = /^model:.*$/m.test(fm[1])
    ? fm[1].replace(/^model:.*$/m, `model: ${modelo}`)
    : fm[1].replace(/^(name:.*)$/m, `$1\nmodel: ${modelo}`);
  return t.replace(fm[1], cuerpo);
}

/**
 * Modelo efectivo de una invocación del tool Agent, en el orden de Claude Code:
 * parámetro `model` → `model` del agente → modelo del orquestador (inherit).
 */
export function modeloEfectivo({ subagentType, modeloParametro, root, politica }) {
  if (modeloParametro) return familia(modeloParametro);
  const archivo = join(root, '.claude', 'agents', `${subagentType}.md`);
  let declarado = null;
  if (existsSync(archivo)) declarado = modeloDeFrontmatter(readFileSync(archivo, 'utf8'));
  else declarado = INTEGRADOS[subagentType] ?? 'inherit';
  const f = familia(declarado ?? 'inherit');
  return f === 'inherit' ? familia(politica.orquestador) : f;
}

/** Problemas de coherencia de la política (para verificar-plantilla y doctor). */
export function problemasPolitica(politica, repos = {}) {
  const out = [];
  const orq = familia(politica.orquestador);
  for (const clave of ['implementador', 'revisor', 'cronista']) {
    if (familia(politica[clave]) === orq) out.push(`modelos.${clave} (${politica[clave]}) es el mismo que el del orquestador (${politica.orquestador})`);
  }
  for (const [agente, m] of Object.entries(politica.porAgente ?? {})) {
    if (familia(m) === orq) out.push(`modelos.porAgente.${agente} (${m}) es el mismo que el del orquestador`);
  }
  for (const [parte, r] of Object.entries(repos)) {
    if (r.modelo && familia(r.modelo) === orq) out.push(`repos.${parte}.modelo (${r.modelo}) es el mismo que el del orquestador`);
  }
  return out;
}
