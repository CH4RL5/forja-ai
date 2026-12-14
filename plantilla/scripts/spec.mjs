#!/usr/bin/env node
/**
 * CLI del flujo spec-driven.
 *
 *   node scripts/spec.mjs nueva <slug> [--nivel completo|ligero] [--titulo "Título"]
 *   node scripts/spec.mjs validar <spec> [--etapa requisitos|spec|diseno|tareas]
 *   node scripts/spec.mjs listar
 *   node scripts/spec.mjs aprobar <spec> --por "Nombre"      (lo ejecuta el usuario: Claude Code pide confirmación)
 *   node scripts/spec.mjs implementada <spec>                (igual)
 *
 * <spec> acepta 001, 001-slug o specs/001-slug.
 */
import { parseArgs } from 'node:util';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  APROBACION, ARCHIVOS, SPECS_DIR, construirAprobacion, estadoSpec, leerSpec, listarSpecs, resolverSpec,
  siguienteNumero, validarSpec,
} from './lib/spec.mjs';

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export class UsageError extends Error {}

const hoy = () => new Date().toISOString().slice(0, 10);
const marcador = (nombre) => `${'{'.repeat(2)}${nombre}${'}'.repeat(2)}`;

function cargarRepos(root) {
  try {
    return JSON.parse(readFileSync(join(root, '.claude', 'workspace.json'), 'utf8')).repos ?? {};
  } catch {
    return {};
  }
}

export function nueva(root, slug, { nivel = 'completo', titulo = '', fecha = hoy() } = {}) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug ?? '') || slug.length > 50) {
    throw new UsageError('slug: minúsculas, números y guiones; máximo 50 caracteres (p. ej. recuperar-contrasena).');
  }
  if (!ARCHIVOS[nivel]) throw new UsageError('--nivel debe ser completo o ligero.');
  if (listarSpecs(root).some((d) => d.slice(4) === slug)) throw new UsageError(`Ya existe una spec con el slug "${slug}".`);

  const id = `${siguienteNumero(root)}-${slug}`;
  const dir = join(root, SPECS_DIR, id);
  mkdirSync(dir, { recursive: true });
  const plantillas = join(root, 'plantillas', 'spec');
  const fuentes = {
    'requisitos.md': 'requisitos.md',
    'spec.md': nivel === 'ligero' ? 'spec-ligero.md' : 'spec-completo.md',
    'diseno.md': 'diseno.md',
    'tareas.md': 'tareas.md',
  };
  for (const archivo of Object.values(ARCHIVOS[nivel])) {
    const texto = readFileSync(join(plantillas, fuentes[archivo]), 'utf8')
      .replaceAll(marcador('ID'), id)
      .replaceAll(marcador('TITULO'), titulo || slug.replaceAll('-', ' '))
      .replaceAll(marcador('FECHA'), fecha);
    writeFileSync(join(dir, archivo), texto);
  }
  return { id, dir };
}

function formatoValidacion({ errores, avisos, resumen }) {
  const out = [];
  if (resumen) {
    out.push(`Nivel ${resumen.nivel} · etapa ${resumen.etapa} · ${resumen.rf} RF · ${resumen.ca} CA · ${resumen.rnf} RNF · ${resumen.tareas} tareas`);
  }
  if (errores.length) out.push(`\n${errores.length} error(es):\n- ${errores.join('\n- ')}`);
  if (avisos.length) out.push(`\n${avisos.length} aviso(s):\n- ${avisos.join('\n- ')}`);
  if (!errores.length) out.push('\nSin errores.');
  return out.join('\n');
}

function etapaActual(dir) {
  const { nivel, archivos } = leerSpec(dir);
  if (!nivel) return 'requisitos';
  for (const etapa of ['tareas', 'diseno', 'spec', 'requisitos']) {
    if (!ARCHIVOS[nivel][etapa]) continue;
    if (!validarSpec(dir, { etapa }).errores.length) return `${etapa} ✓`;
  }
  return archivos['requisitos.md'] ? 'requisitos (en curso)' : 'spec (en curso)';
}

export function listar(root) {
  const filas = listarSpecs(root).map((id) => {
    const dir = join(root, SPECS_DIR, id);
    const st = estadoSpec(dir);
    const estado = st.implementada
      ? `Implementada (${st.implementada})`
      : st.aprobada
        ? `Aprobada por ${st.aprobadoPor} (${st.fecha})`
        : st.desactualizada
          ? `Modificada tras aprobar: ${st.cambios.join(', ')}`
          : 'Borrador';
    return `| ${id} | ${leerSpec(dir).nivel ?? '?'} | ${etapaActual(dir)} | ${estado} |`;
  });
  return ['| Spec | Nivel | Etapa válida | Estado |', '|------|-------|--------------|--------|', ...filas].join('\n');
}

export function run(argv, root = DEFAULT_ROOT) {
  const [cmd, ref, ...rest] = argv;
  const { values } = parseArgs({
    args: rest,
    options: {
      nivel: { type: 'string', default: 'completo' },
      titulo: { type: 'string', default: '' },
      etapa: { type: 'string', default: 'tareas' },
      por: { type: 'string' },
    },
    strict: true,
  });
  const repos = cargarRepos(root);

  switch (cmd) {
    case 'nueva': {
      const { id } = nueva(root, ref, values);
      return { code: 0, out: `Creada ${SPECS_DIR}/${id} (${values.nivel}). Siguiente paso: ${values.nivel === 'completo' ? '/levantar' : '/especificar'}.` };
    }
    case 'validar': {
      const r = validarSpec(resolverSpec(root, ref), { etapa: values.etapa, repos });
      return { code: r.errores.length ? 1 : 0, out: formatoValidacion(r) };
    }
    case 'listar':
      return { code: 0, out: listar(root) };
    case 'aprobar': {
      const dir = resolverSpec(root, ref);
      const ap = construirAprobacion(dir, { por: values.por, fecha: hoy(), repos });
      writeFileSync(join(dir, APROBACION), `${JSON.stringify(ap, null, 2)}\n`);
      return { code: 0, out: `Spec ${ap.spec} aprobada por ${ap.aprobadoPor} el ${ap.fecha}. Cualquier cambio posterior exige volver a aprobar.` };
    }
    case 'implementada': {
      const dir = resolverSpec(root, ref);
      const st = estadoSpec(dir);
      if (!st.aprobada) throw new UsageError('Solo una spec aprobada y sin cambios puede marcarse implementada.');
      const p = join(dir, APROBACION);
      const ap = JSON.parse(readFileSync(p, 'utf8'));
      ap.implementada = hoy();
      writeFileSync(p, `${JSON.stringify(ap, null, 2)}\n`);
      return { code: 0, out: `Spec ${ap.spec} marcada como implementada.` };
    }
    default:
      throw new UsageError('Uso: spec.mjs nueva|validar|listar|aprobar|implementada …');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { code, out } = run(process.argv.slice(2));
    console.log(out);
    process.exit(code);
  } catch (e) {
    console.error(`Error: ${e.message}`);
    process.exit(e instanceof UsageError || /^Indica|inválid|No encuentro/.test(e.message) ? 64 : 1);
  }
}

