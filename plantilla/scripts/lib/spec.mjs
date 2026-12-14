/**
 * Núcleo del flujo spec-driven: lectura, validación, trazabilidad y aprobación de specs.
 * Sin dependencias externas. Lo usan scripts/spec.mjs (CLI), verificar-plantilla y el hook guard.
 *
 * Estructura de una spec: specs/NNN-slug/
 *   requisitos.md  (completo)  levantamiento con el usuario
 *   spec.md        (siempre)   QUÉ y POR QUÉ: RF con CA en EARS, RNF medibles
 *   diseno.md      (completo)  CÓMO: datos, contratos, seguridad, estrategia de pruebas
 *   tareas.md      (siempre)   unidades delegables con trazabilidad a CA/RNF
 *   aprobacion.json            lo escribe solo `spec.mjs aprobar` (hash de cada archivo)
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, isAbsolute, join, resolve } from 'node:path';

export const SPECS_DIR = 'specs';
export const APROBACION = 'aprobacion.json';
export const SPEC_DIR_RE = /^\d{3}-[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const ETAPAS = ['requisitos', 'spec', 'diseno', 'tareas'];

export const ARCHIVOS = {
  completo: { requisitos: 'requisitos.md', spec: 'spec.md', diseno: 'diseno.md', tareas: 'tareas.md' },
  ligero: { spec: 'spec.md', tareas: 'tareas.md' },
};

const SECCIONES = {
  'requisitos.md': [
    'Problema y objetivo', 'Usuarios y roles', 'Flujos', 'Reglas de negocio', 'Datos', 'Integraciones',
    'Restricciones', 'Requisitos no funcionales', 'Criterios de éxito', 'Fuera de alcance', 'Supuestos',
    'Preguntas abiertas', 'Registro de respuestas',
  ],
  'spec.md:completo': [
    'Resumen', 'Historias de usuario', 'Requisitos funcionales', 'Requisitos no funcionales',
    'Reglas de negocio', 'Casos borde y errores', 'Fuera de alcance',
  ],
  'spec.md:ligero': ['Resumen', 'Requisitos funcionales', 'Fuera de alcance'],
  'diseno.md': [
    'Cumplimiento de la constitución', 'Contexto técnico', 'Solución', 'Datos y migraciones', 'Contratos',
    'Seguridad', 'Estrategia de pruebas', 'Despliegue y vuelta atrás', 'Riesgos',
  ],
  'tareas.md': ['Tareas'],
};

const PLACEHOLDER = /\{\{[^}\n]*\}\}/g;
const ACLARACION = /\[NECESITA ACLARACI[OÓ]N/i;
const EARS_INICIO = /^(CUANDO|MIENTRAS|SI|DONDE|EL SISTEMA)\b/;
const VAGAS =
  /(?<!\p{L})(rápid[oa]s?|lent[oa]s?|fácil(?:es)?|sencill[oa]s?|intuitiv[oa]s?|amigables?|adecuad[oa]s?|eficientes?|robust[oa]s?|flexibles?|óptim[oa]s?|aceptables?|razonables?|suficientes?|apropiad[oa]s?|etc\.?|y\/o|según sea necesario|cuando aplique|en lo posible)(?!\p{L})/iu;

/* ---------- utilidades ---------- */

export const normalizar = (text) => text.replace(/\r\n/g, '\n');
export const hash = (text) => createHash('sha256').update(normalizar(text)).digest('hex');

function lineaDe(text, index) {
  return text.slice(0, index).split('\n').length;
}

/** Texto de la sección `## titulo` hasta el siguiente `## `. null si no existe. */
export function seccion(text, titulo) {
  const lines = normalizar(text).split('\n');
  const start = lines.findIndex((l) => l.trim() === `## ${titulo}`);
  if (start === -1) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i += 1) {
    if (/^##\s/.test(lines[i])) { end = i; break; }
  }
  return lines.slice(start + 1, end).join('\n');
}

/** Bloques `### PREFIJO-NN — título` dentro de un texto. */
function bloques(text, prefijo) {
  const re = new RegExp(`^###\\s+(${prefijo}-\\d{2,})\\s+[—–-]\\s+(.+)$`, 'gm');
  const found = [...text.matchAll(re)];
  return found.map((m, i) => {
    const desde = m.index + m[0].length;
    const resto = text.slice(desde);
    const corte = resto.search(/^#{2,3}\s/m);
    return { id: m[1], titulo: m[2].trim(), cuerpo: corte === -1 ? resto : resto.slice(0, corte), linea: lineaDe(text, m.index) };
  });
}

function campo(cuerpo, nombre) {
  const m = cuerpo.match(new RegExp(`^-\\s*${nombre}:\\s*(.*)$`, 'mi'));
  return m ? m[1].trim() : null;
}

const listaIds = (valor) =>
  (valor ?? '').split(/[,;\s]+/).map((s) => s.trim()).filter((s) => /^(RF|CA|RNF|T)-[\d.]+$/.test(s));

/* ---------- ubicación ---------- */

export function resolverSpec(root, ref) {
  if (!ref) throw new Error('Indica la spec (p. ej. 001 o 001-recuperar-contrasena).');
  const base = join(root, SPECS_DIR);
  const limpio = String(ref).replace(/[\\/]+$/, '');
  const nombre = basename(limpio);
  if (isAbsolute(limpio) || limpio.includes('/') || limpio.includes('\\')) {
    const dir = resolve(root, limpio);
    if (!dir.startsWith(resolve(base))) throw new Error(`La spec debe estar dentro de ${SPECS_DIR}/.`);
    return dir;
  }
  if (/^\d{3}$/.test(nombre)) {
    const hits = existsSync(base) ? readdirSync(base).filter((d) => d.startsWith(`${nombre}-`)) : [];
    if (hits.length !== 1) throw new Error(`No encuentro una única spec ${nombre} en ${SPECS_DIR}/.`);
    return join(base, hits[0]);
  }
  if (!SPEC_DIR_RE.test(nombre)) throw new Error(`Nombre de spec inválido: ${nombre} (formato NNN-slug).`);
  return join(base, nombre);
}

export function listarSpecs(root) {
  const base = join(root, SPECS_DIR);
  if (!existsSync(base)) return [];
  return readdirSync(base)
    .filter((d) => SPEC_DIR_RE.test(d) && statSync(join(base, d)).isDirectory())
    .sort();
}

export function siguienteNumero(root) {
  const nums = listarSpecs(root).map((d) => Number(d.slice(0, 3)));
  return String((nums.length ? Math.max(...nums) : 0) + 1).padStart(3, '0');
}

/* ---------- lectura ---------- */

export function leerSpec(dir) {
  const leer = (f) => (existsSync(join(dir, f)) ? normalizar(readFileSync(join(dir, f), 'utf8')) : null);
  const spec = leer('spec.md');
  const nivel = spec?.match(/^-\s*Nivel:\s*(completo|ligero)\s*$/mi)?.[1]?.toLowerCase() ?? null;
  const archivos = {};
  for (const f of ['requisitos.md', 'spec.md', 'diseno.md', 'tareas.md']) archivos[f] = leer(f);
  return { dir, id: basename(dir), nivel, archivos };
}

export function parsearSpec(text) {
  const rfSeccion = seccion(text, 'Requisitos funcionales') ?? '';
  const rnfSeccion = seccion(text, 'Requisitos no funcionales') ?? '';
  const rfs = bloques(rfSeccion, 'RF').map((b) => ({
    ...b,
    cas: [...b.cuerpo.matchAll(/^-\s*(CA-(\d{2,})\.(\d+)):\s*(.+)$/gm)].map((m) => ({ id: m[1], rf: `RF-${m[2]}`, texto: m[4].trim() })),
  }));
  const rnfs = bloques(rnfSeccion, 'RNF').map((b) => ({
    ...b,
    metrica: campo(b.cuerpo, 'Métrica') ?? campo(b.cuerpo, 'Metrica'),
    verificacion: campo(b.cuerpo, 'Verificación') ?? campo(b.cuerpo, 'Verificacion'),
  }));
  const hus = [...(seccion(text, 'Historias de usuario') ?? '').matchAll(/^-\s*(HU-\d{2,}):/gm)].map((m) => m[1]);
  return { rfs, rnfs, hus };
}

export function parsearTareas(text) {
  return bloques(seccion(text, 'Tareas') ?? '', 'T').map((b) => ({
    id: b.id,
    titulo: b.titulo,
    linea: b.linea,
    repo: campo(b.cuerpo, 'Repo'),
    cubre: listaIds(campo(b.cuerpo, 'Cubre')),
    dependeDe: listaIds(campo(b.cuerpo, 'Depende de')),
    pruebas: campo(b.cuerpo, 'Pruebas'),
    hechoCuando: campo(b.cuerpo, 'Hecho cuando'),
  }));
}

/* ---------- validación ---------- */

/**
 * Valida una spec hasta la etapa indicada (requisitos → spec → diseno → tareas).
 * Devuelve { errores, avisos, resumen }. Los errores bloquean la aprobación; los avisos no.
 */
export function validarSpec(dir, { etapa = 'tareas', repos = null } = {}) {
  const errores = [];
  const avisos = [];
  const err = (archivo, msg, linea) => errores.push(`${archivo}${linea ? `:${linea}` : ''} — ${msg}`);
  const avi = (archivo, msg, linea) => avisos.push(`${archivo}${linea ? `:${linea}` : ''} — ${msg}`);

  if (!ETAPAS.includes(etapa)) throw new Error(`Etapa inválida: ${etapa}. Usa: ${ETAPAS.join(', ')}.`);
  if (!existsSync(dir)) return { errores: [`${dir} no existe`], avisos, resumen: null };
  if (!SPEC_DIR_RE.test(basename(dir))) err(basename(dir), 'nombre de carpeta inválido (formato NNN-slug)');

  const s = leerSpec(dir);
  if (!s.archivos['spec.md'] && etapa !== 'requisitos') {
    err('spec.md', 'no existe');
    return { errores, avisos, resumen: null };
  }
  const nivel = s.nivel ?? (s.archivos['requisitos.md'] ? 'completo' : null);
  if (s.archivos['spec.md'] && !s.nivel) err('spec.md', 'falta la línea "- Nivel: completo|ligero"');
  if (!nivel) return { errores, avisos, resumen: null };

  const mapa = ARCHIVOS[nivel];
  const hasta = ETAPAS.indexOf(etapa);
  const requeridos = ETAPAS.filter((e, i) => i <= hasta && mapa[e]).map((e) => mapa[e]);

  // Archivos, marcadores y secciones.
  for (const f of requeridos) {
    const text = s.archivos[f];
    if (text == null) { err(f, `no existe (requerido para nivel ${nivel} en etapa ${etapa})`); continue; }
    for (const m of text.matchAll(PLACEHOLDER)) err(f, `marcador sin llenar ${m[0]}`, lineaDe(text, m.index));
    text.split('\n').forEach((l, i) => { if (ACLARACION.test(l)) err(f, 'aclaración pendiente: pregúntala al usuario', i + 1); });
    const clave = f === 'spec.md' ? `spec.md:${nivel}` : f;
    for (const sec of SECCIONES[clave]) if (seccion(text, sec) === null) err(f, `falta la sección "## ${sec}"`);
  }

  // Requisitos: no puede quedar ninguna pregunta abierta.
  const req = s.archivos['requisitos.md'];
  if (req && requeridos.includes('requisitos.md')) {
    const preguntas = seccion(req, 'Preguntas abiertas') ?? '';
    for (const l of preguntas.split('\n')) {
      if (/^\|\s*P-\d+/.test(l) && /\|\s*Abierta\s*\|?\s*$/i.test(l)) err('requisitos.md', `pregunta sin resolver: ${l.split('|')[1].trim()}`);
    }
  }

  const resumen = { nivel, etapa, rf: 0, ca: 0, rnf: 0, tareas: 0, sinCubrir: [] };
  if (hasta < ETAPAS.indexOf('spec')) return { errores, avisos, resumen };

  // Spec: estructura de RF/CA/RNF, EARS y lenguaje verificable.
  const { rfs, rnfs, hus } = parsearSpec(s.archivos['spec.md']);
  const specText = s.archivos['spec.md'];
  resumen.rf = rfs.length;
  resumen.rnf = rnfs.length;
  if (rfs.length === 0) err('spec.md', 'no hay requisitos funcionales (### RF-NN — título)');
  if (nivel === 'completo' && hus.length === 0) err('spec.md', 'no hay historias de usuario (- HU-NN: …)');
  if (nivel === 'completo' && rnfs.length === 0) err('spec.md', 'no hay requisitos no funcionales (### RNF-NN — título)');

  const ids = new Set();
  const dup = (id, linea) => { if (ids.has(id)) err('spec.md', `ID duplicado ${id}`, linea); ids.add(id); };
  const casPorRf = new Map();
  for (const rf of rfs) {
    dup(rf.id, rf.linea);
    if (rf.cas.length === 0) err('spec.md', `${rf.id} no tiene criterios de aceptación (- CA-NN.n: …)`, rf.linea);
    if (!/^Origen:/m.test(rf.cuerpo)) avi('spec.md', `${rf.id} sin línea "Origen:" (trazabilidad al levantamiento)`, rf.linea);
    casPorRf.set(rf.id, rf.cas.map((c) => c.id));
    for (const ca of rf.cas) {
      dup(ca.id, rf.linea);
      resumen.ca += 1;
      if (ca.rf !== rf.id) err('spec.md', `${ca.id} está bajo ${rf.id}; renómbralo a ${rf.id.replace('RF', 'CA')}.n`, rf.linea);
      if (!EARS_INICIO.test(ca.texto) || !/\bDEBE\b/.test(ca.texto)) {
        err('spec.md', `${ca.id} no sigue EARS (empieza con CUANDO/MIENTRAS/SI/DONDE/EL SISTEMA y contiene DEBE)`, rf.linea);
      }
      if ((ca.texto.match(/\bDEBE\b/g) ?? []).length > 1) avi('spec.md', `${ca.id} tiene más de un DEBE: probablemente son dos criterios`, rf.linea);
      const vaga = ca.texto.match(VAGAS);
      if (vaga) avi('spec.md', `${ca.id} usa "${vaga[0]}": reemplázalo por algo medible u observable`, rf.linea);
    }
  }
  for (const rnf of rnfs) {
    dup(rnf.id, rnf.linea);
    if (!rnf.metrica) err('spec.md', `${rnf.id} sin "- Métrica:"`, rnf.linea);
    else if (!/\d/.test(rnf.metrica)) err('spec.md', `${rnf.id}: la métrica debe tener un valor numérico`, rnf.linea);
    if (!rnf.verificacion) err('spec.md', `${rnf.id} sin "- Verificación:"`, rnf.linea);
  }
  if (/```|\b(SELECT|INSERT|UPDATE)\b.*\bFROM\b/.test(specText)) avi('spec.md', 'parece contener código o SQL: la spec describe QUÉ, no CÓMO');

  const todosCa = rfs.flatMap((rf) => rf.cas.map((c) => c.id));
  const expandir = (id) => (casPorRf.has(id) ? casPorRf.get(id) : [id]);

  // Diseño: cada CA tiene estrategia de prueba.
  if (hasta >= ETAPAS.indexOf('diseno') && nivel === 'completo' && s.archivos['diseno.md']) {
    const pruebas = seccion(s.archivos['diseno.md'], 'Estrategia de pruebas') ?? '';
    const mencionados = new Set(listaIds(pruebas.replace(/\|/g, ' ')).flatMap(expandir));
    for (const ca of todosCa) if (!mencionados.has(ca)) err('diseno.md', `${ca} no aparece en "Estrategia de pruebas"`);
  }

  if (hasta < ETAPAS.indexOf('tareas')) return { errores, avisos, resumen };

  // Tareas: estructura, repos, dependencias y cobertura.
  const tareas = parsearTareas(s.archivos['tareas.md'] ?? '');
  resumen.tareas = tareas.length;
  if (tareas.length === 0) err('tareas.md', 'no hay tareas (### T-NN — título)');
  const tareaIds = new Set();
  const conocidos = new Set([...ids]);
  const cubiertos = new Set();
  for (const t of tareas) {
    if (tareaIds.has(t.id)) err('tareas.md', `ID duplicado ${t.id}`, t.linea);
    tareaIds.add(t.id);
    if (!t.repo) err('tareas.md', `${t.id} sin "- Repo:"`, t.linea);
    else if (repos && Object.keys(repos).length && !repos[t.repo]) err('tareas.md', `${t.id}: el repo "${t.repo}" no está registrado en .claude/workspace.json`, t.linea);
    if (t.cubre.length === 0) err('tareas.md', `${t.id} sin "- Cubre:" (IDs de RF, CA o RNF)`, t.linea);
    for (const id of t.cubre) {
      if (!conocidos.has(id)) err('tareas.md', `${t.id} cubre ${id}, que no existe en spec.md`, t.linea);
      for (const x of expandir(id)) cubiertos.add(x);
    }
    if (!t.pruebas) err('tareas.md', `${t.id} sin "- Pruebas:"`, t.linea);
    if (!t.hechoCuando) avi('tareas.md', `${t.id} sin "- Hecho cuando:"`, t.linea);
    const n = t.cubre.flatMap(expandir).filter((x) => x.startsWith('CA-')).length;
    if (n > 8) avi('tareas.md', `${t.id} cubre ${n} criterios: probablemente es demasiado grande para una rama`, t.linea);
  }
  for (const t of tareas) {
    for (const d of t.dependeDe) if (!tareaIds.has(d)) err('tareas.md', `${t.id} depende de ${d}, que no existe`, t.linea);
  }
  const ciclo = buscarCiclo(tareas);
  if (ciclo) err('tareas.md', `dependencias circulares: ${ciclo.join(' → ')}`);

  resumen.sinCubrir = [...todosCa, ...rnfs.map((r) => r.id)].filter((id) => !cubiertos.has(id));
  for (const id of resumen.sinCubrir) err('tareas.md', `${id} no está cubierto por ninguna tarea`);

  return { errores, avisos, resumen };
}

function buscarCiclo(tareas) {
  const deps = new Map(tareas.map((t) => [t.id, t.dependeDe]));
  const estado = new Map();
  const pila = [];
  const visitar = (id) => {
    if (estado.get(id) === 'hecho') return null;
    if (estado.get(id) === 'visitando') return [...pila.slice(pila.indexOf(id)), id];
    estado.set(id, 'visitando');
    pila.push(id);
    for (const d of deps.get(id) ?? []) {
      const c = visitar(d);
      if (c) return c;
    }
    pila.pop();
    estado.set(id, 'hecho');
    return null;
  };
  for (const t of tareas) {
    const c = visitar(t.id);
    if (c) return c;
  }
  return null;
}

/* ---------- aprobación ---------- */

export function archivosAprobables(dir) {
  const { nivel } = leerSpec(dir);
  return Object.values(ARCHIVOS[nivel ?? 'completo']);
}

export function hashesActuales(dir) {
  const out = {};
  for (const f of archivosAprobables(dir)) {
    const p = join(dir, f);
    if (existsSync(p)) out[f] = hash(readFileSync(p, 'utf8'));
  }
  return out;
}

/** Estado de aprobación de una spec. Nunca lanza por contenido inválido: lo reporta. */
export function estadoSpec(dir) {
  if (!existsSync(dir)) return { existe: false, aprobada: false, desactualizada: false, cambios: [] };
  const p = join(dir, APROBACION);
  if (!existsSync(p)) return { existe: true, aprobada: false, desactualizada: false, cambios: [] };
  let ap;
  try {
    ap = JSON.parse(readFileSync(p, 'utf8'));
  } catch {
    return { existe: true, aprobada: false, desactualizada: true, cambios: [APROBACION], invalida: true };
  }
  const actuales = hashesActuales(dir);
  const nombres = new Set([...Object.keys(actuales), ...Object.keys(ap.hashes ?? {})]);
  const cambios = [...nombres].filter((f) => actuales[f] !== ap.hashes?.[f]);
  return {
    existe: true,
    aprobada: cambios.length === 0,
    desactualizada: cambios.length > 0,
    cambios,
    aprobadoPor: ap.aprobadoPor,
    fecha: ap.fecha,
    implementada: ap.implementada ?? null,
  };
}

export function buscarTarea(dir, tareaId) {
  const text = existsSync(join(dir, 'tareas.md')) ? readFileSync(join(dir, 'tareas.md'), 'utf8') : '';
  return parsearTareas(normalizar(text)).find((t) => t.id === tareaId) ?? null;
}

export function construirAprobacion(dir, { por, fecha, repos }) {
  if (!por || !String(por).trim()) throw new Error('Indica quién aprueba (--por "Nombre").');
  const { errores } = validarSpec(dir, { etapa: 'tareas', repos });
  if (errores.length) throw new Error(`La spec tiene ${errores.length} error(es); no se puede aprobar:\n- ${errores.join('\n- ')}`);
  return {
    version: 1,
    spec: basename(dir),
    nivel: leerSpec(dir).nivel,
    aprobadoPor: String(por).trim(),
    fecha,
    hashes: hashesActuales(dir),
    implementada: null,
  };
}
