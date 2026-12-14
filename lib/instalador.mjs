/**
 * Instalación y actualización del framework en un workspace.
 *
 * Tres clases de archivo:
 *  - DEL FRAMEWORK: todo lo de plantilla/ que no es semilla ni settings. Se reemplaza al actualizar,
 *    salvo que el usuario lo haya modificado: entonces la versión nueva se deja como
 *    `<archivo>.framework-nuevo` y se reporta como conflicto.
 *  - SEMILLAS: archivos del proyecto (CLAUDE.md, ESTADO, LEDGER…). Se crean si faltan; nunca se tocan.
 *  - settings.json: se fusiona. Las reglas de permiso y el hook del framework se actualizan; las
 *    reglas propias del proyecto y additionalDirectories se conservan.
 * Además, los agentes implementadores generados por agregar-repo se regeneran desde la plantilla
 * nueva con los datos de .claude/workspace.json, con la misma regla de conflicto.
 *
 * El estado instalado vive en .claude/framework.lock.json (hash por archivo, versión, reglas).
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
export const PLANTILLA = join(RAIZ, 'plantilla');
export const LOCK = '.claude/framework.lock.json';
export const SETTINGS = '.claude/settings.json';
export const SUFIJO_NUEVO = '.framework-nuevo';
export const SEMILLAS = new Set([
  'CLAUDE.md',
  'ESTADO.md',
  'LEDGER.md',
  'README.md',
  '.gitignore',
  'docs/adr/0000-plantilla.md',
  'docs/antecedentes-seguridad.md',
  'docs/bitacora/README.md',
  '.claude/workspace.json',
]);
const IGNORAR = new Set(['node_modules', '.git', 'specs', '.revisiones']);
const PERMISOS = ['allow', 'ask', 'deny'];
const ES_HOOK_FRAMEWORK = (h) => /\.claude[\\/]hooks[\\/](guard|sesion)\.mjs/.test(h?.command ?? '');

/** sha256 con fin de línea normalizado: un checkout con CRLF en Windows no cuenta como cambio. */
export const hash = (texto) => createHash('sha256').update(String(texto).replace(/\r\n/g, '\n')).digest('hex');
const aPosix = (p) => p.split(sep).join(posix.sep);
const leer = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : null);
const leerJson = (p, defecto) => {
  const t = leer(p);
  if (t == null) return defecto;
  try {
    return JSON.parse(t);
  } catch (e) {
    throw new Error(`${p} no es JSON válido: ${e.message}`);
  }
};

export function version(fuente = RAIZ) {
  return JSON.parse(readFileSync(join(fuente, 'package.json'), 'utf8')).version;
}

/** Archivos de la plantilla (rutas posix relativas). */
export function archivosPlantilla(plantilla = PLANTILLA) {
  const out = [];
  const caminar = (dir) => {
    for (const e of readdirSync(dir)) {
      if (IGNORAR.has(e)) continue;
      const full = join(dir, e);
      if (statSync(full).isDirectory()) caminar(full);
      else out.push(aPosix(relative(plantilla, full)));
    }
  };
  caminar(plantilla);
  return out.sort();
}

const importar = (plantilla, ...ruta) => import(pathToFileURL(join(plantilla, ...ruta)).href);

/** Agentes implementadores que corresponden a workspace.json, renderizados con la plantilla nueva. */
async function agentesGenerados(destino, plantilla, politica) {
  const ws = leerJson(join(destino, '.claude', 'workspace.json'), { repos: {} });
  const { renderAgent } = await importar(plantilla, 'scripts', 'agregar-repo.mjs');
  const tpl = readFileSync(join(plantilla, 'plantillas', 'agente-implementador.md'), 'utf8');
  const out = new Map();
  const avisos = [];
  for (const [parte, r] of Object.entries(ws.repos ?? {})) {
    if (!r.stack || !r.verificar) {
      avisos.push(`agente "${parte}": workspace.json no tiene stack/verificar; no se regenera (vuelve a correr agregar-repo con --force).`);
      continue;
    }
    out.set(`.claude/agents/${parte}.md`, renderAgent(tpl, { parte, ...r, modelo: r.modelo || politica.implementador }));
  }
  return { agentes: out, avisos };
}

/** Fusiona settings: reglas del framework al día, reglas y directorios del proyecto intactos. */
export function fusionarSettings(actual, framework, reglasPrevias = {}) {
  const s = structuredClone(actual ?? {});
  s.$schema = framework.$schema ?? s.$schema;
  // Claves del framework que el proyecto aún no define (p. ej. model): se agregan, nunca se pisan.
  for (const [k, v] of Object.entries(framework)) {
    if (!['$schema', 'permissions', 'hooks'].includes(k) && !(k in s)) s[k] = structuredClone(v);
  }
  s.permissions ??= {};
  for (const k of PERMISOS) {
    const nuevas = framework.permissions?.[k] ?? [];
    const retiradas = new Set((reglasPrevias[k] ?? []).filter((r) => !nuevas.includes(r)));
    const propias = (s.permissions[k] ?? []).filter((r) => !retiradas.has(r));
    s.permissions[k] = [...propias, ...nuevas.filter((r) => !propias.includes(r))];
  }
  s.permissions.additionalDirectories ??= [];
  s.hooks ??= {};
  for (const [evento, grupos] of Object.entries(framework.hooks ?? {})) {
    const ajenos = (s.hooks[evento] ?? [])
      .map((g) => ({ ...g, hooks: (g.hooks ?? []).filter((h) => !ES_HOOK_FRAMEWORK(h)) }))
      .filter((g) => g.hooks.length > 0);
    s.hooks[evento] = [...ajenos, ...grupos];
  }
  return s;
}

/**
 * Calcula el plan sin escribir nada.
 * Acciones: crear · actualizar · sin-cambios · conflicto · eliminar · conservar-modificado ·
 *           semilla · semilla-existe
 */
export async function planificar(destino, { plantilla = PLANTILLA } = {}) {
  const lock = leerJson(join(destino, LOCK), null);
  const previos = lock?.archivos ?? {};
  const acciones = [];
  const nuevos = new Map();

  for (const ruta of archivosPlantilla(plantilla)) {
    if (ruta === SETTINGS) continue;
    const contenido = readFileSync(join(plantilla, ruta), 'utf8');
    if (SEMILLAS.has(ruta)) {
      acciones.push({ tipo: existsSync(join(destino, ruta)) ? 'semilla-existe' : 'semilla', ruta, contenido });
    } else {
      nuevos.set(ruta, contenido);
    }
  }
  // Política de modelos: la del proyecto si existe; si no, la de la plantilla (y se agrega al workspace).
  const { leerPolitica, modeloPara, conModelo } = await importar(plantilla, 'scripts', 'lib', 'modelos.mjs');
  const wsDestino = leerJson(join(destino, '.claude', 'workspace.json'), null);
  const politica = leerPolitica(wsDestino?.modelos ? destino : plantilla);
  const repos = wsDestino?.repos ?? {};
  for (const [ruta, contenido] of nuevos) {
    const m = ruta.match(/^\.claude\/agents\/([^/]+)\.md$/);
    if (m) nuevos.set(ruta, conModelo(contenido, modeloPara(m[1], politica, repos)));
  }
  const { agentes, avisos } = await agentesGenerados(destino, plantilla, politica);
  for (const [ruta, contenido] of agentes) nuevos.set(ruta, contenido);
  const workspaceSinPolitica = wsDestino != null && !wsDestino.modelos;

  for (const [ruta, contenido] of nuevos) {
    const local = leer(join(destino, ruta));
    const hn = hash(contenido);
    if (local == null) acciones.push({ tipo: 'crear', ruta, contenido, hash: hn });
    else if (hash(local) === hn) acciones.push({ tipo: 'sin-cambios', ruta, hash: hn });
    else if (previos[ruta] && hash(local) === previos[ruta]) acciones.push({ tipo: 'actualizar', ruta, contenido, hash: hn });
    else acciones.push({ tipo: 'conflicto', ruta, contenido, hash: hn });
  }
  for (const [ruta, hPrevio] of Object.entries(previos)) {
    if (nuevos.has(ruta)) continue;
    const local = leer(join(destino, ruta));
    if (local == null) continue;
    acciones.push({ tipo: hash(local) === hPrevio ? 'eliminar' : 'conservar-modificado', ruta });
  }

  const fwSettings = leerJson(join(plantilla, SETTINGS), {});
  const actual = leerJson(join(destino, SETTINGS), null);
  const settings = fusionarSettings(actual ?? {}, fwSettings, lock?.permisos ?? {});
  const settingsCambia = JSON.stringify(settings) !== JSON.stringify(actual);

  return { lock, acciones, avisos, settings, settingsCambia, fwSettings, workspaceSinPolitica, politica };
}

/** Aplica un plan. Con `forzar`, los conflictos se sobrescriben dejando respaldo `.local-respaldo`. */
export function aplicar(destino, plan, { version: v, forzar = false } = {}) {
  const escribir = (ruta, contenido) => {
    const p = join(destino, ruta);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, contenido);
  };
  const archivos = {};
  for (const a of plan.acciones) {
    switch (a.tipo) {
      case 'crear':
      case 'actualizar':
        escribir(a.ruta, a.contenido);
        archivos[a.ruta] = a.hash;
        break;
      case 'sin-cambios':
        archivos[a.ruta] = a.hash;
        break;
      case 'conflicto':
        if (forzar) {
          escribir(`${a.ruta}.local-respaldo`, readFileSync(join(destino, a.ruta), 'utf8'));
          escribir(a.ruta, a.contenido);
          archivos[a.ruta] = a.hash;
        } else {
          escribir(`${a.ruta}${SUFIJO_NUEVO}`, a.contenido);
          // Se conserva el hash previo: el archivo sigue contando como modificado por el usuario.
          if (plan.lock?.archivos?.[a.ruta]) archivos[a.ruta] = plan.lock.archivos[a.ruta];
        }
        break;
      case 'eliminar':
        rmSync(join(destino, a.ruta), { force: true });
        break;
      case 'semilla':
        escribir(a.ruta, a.contenido);
        break;
      default:
        break;
    }
  }
  if (plan.settingsCambia) escribir(SETTINGS, `${JSON.stringify(plan.settings, null, 2)}\n`);
  if (plan.workspaceSinPolitica) {
    const p = join(destino, '.claude', 'workspace.json');
    const ws = JSON.parse(readFileSync(p, 'utf8'));
    escribir('.claude/workspace.json', `${JSON.stringify({ modelos: plan.politica, ...ws }, null, 2)}\n`);
  }
  const lock = {
    framework: 'framework-ai',
    version: v,
    actualizado: new Date().toISOString().slice(0, 10),
    archivos,
    permisos: Object.fromEntries(PERMISOS.map((k) => [k, plan.fwSettings.permissions?.[k] ?? []])),
  };
  escribir(LOCK, `${JSON.stringify(lock, null, 2)}\n`);
  return lock;
}

export function resumen(plan) {
  const por = {};
  for (const a of plan.acciones) (por[a.tipo] ??= []).push(a.ruta);
  const etiquetas = {
    crear: 'Nuevos',
    actualizar: 'Actualizados',
    conflicto: `Modificados por ti (la versión nueva queda como *${SUFIJO_NUEVO})`,
    eliminar: 'Eliminados (ya no son del framework)',
    'conservar-modificado': 'Ya no son del framework pero los modificaste (se conservan)',
    semilla: 'Archivos del proyecto creados',
  };
  const lineas = [];
  for (const [tipo, titulo] of Object.entries(etiquetas)) {
    if (por[tipo]?.length) lineas.push(`${titulo} (${por[tipo].length}):`, ...por[tipo].map((r) => `  - ${r}`));
  }
  if (plan.settingsCambia) lineas.push(`${SETTINGS}: se fusiona (reglas y hook del framework al día; lo tuyo se conserva).`);
  if (plan.workspaceSinPolitica) lineas.push('.claude/workspace.json: se agrega la política de modelos por defecto (orquestador opus; subagentes sonnet; cronista haiku).');
  if (por['sin-cambios']?.length) lineas.push(`Sin cambios: ${por['sin-cambios'].length} archivo(s).`);
  for (const a of plan.avisos) lineas.push(`Aviso: ${a}`);
  return lineas.join('\n') || 'Nada que hacer.';
}
