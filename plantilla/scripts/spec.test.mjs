import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { estadoSpec, resolverSpec, seccion, validarSpec } from './lib/spec.mjs';
import { run, UsageError } from './spec.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EJEMPLO = join(ROOT, 'docs', 'framework', 'ejemplo-spec', '001-recuperar-contrasena');
const REPOS = { backend: { carpeta: 'api' }, frontend: { carpeta: 'web' } };

function sandbox() {
  const root = mkdtempSync(join(tmpdir(), 'spec-'));
  mkdirSync(join(root, '.claude'));
  cpSync(join(ROOT, 'plantillas'), join(root, 'plantillas'), { recursive: true });
  writeFileSync(join(root, '.claude', 'workspace.json'), JSON.stringify({ repos: REPOS }));
  return root;
}
function conEjemplo() {
  const root = sandbox();
  const dir = join(root, 'specs', '001-recuperar-contrasena');
  cpSync(EJEMPLO, dir, { recursive: true });
  return { root, dir };
}
const editar = (dir, archivo, de, a) => {
  const p = join(dir, archivo);
  const t = readFileSync(p, 'utf8');
  assert.ok(t.includes(de), `fixture sin "${de}"`);
  writeFileSync(p, t.replace(de, a));
};
const errores = (dir, etapa = 'tareas') => validarSpec(dir, { etapa, repos: REPOS }).errores.join('\n');

test('la spec de ejemplo es válida y con cobertura completa', () => {
  const r = validarSpec(EJEMPLO, { repos: REPOS });
  assert.deepEqual(r.errores, []);
  assert.deepEqual(r.avisos, []);
  assert.equal(r.resumen.ca, 8);
  assert.deepEqual(r.resumen.sinCubrir, []);
});

test('nueva: crea los archivos del nivel con marcadores y numeración', () => {
  const root = sandbox();
  try {
    run(['nueva', 'recuperar-contrasena', '--titulo', 'Recuperar contraseña'], root);
    run(['nueva', 'fix-boton', '--nivel', 'ligero'], root);
    assert.ok(existsSync(join(root, 'specs/001-recuperar-contrasena/requisitos.md')));
    assert.ok(existsSync(join(root, 'specs/002-fix-boton/spec.md')));
    assert.ok(!existsSync(join(root, 'specs/002-fix-boton/diseno.md')));
    assert.match(readFileSync(join(root, 'specs/001-recuperar-contrasena/spec.md'), 'utf8'), /^# 001-recuperar-contrasena · Recuperar contraseña/);
    assert.throws(() => run(['nueva', 'recuperar-contrasena'], root), UsageError);
    assert.throws(() => run(['nueva', 'Mal Slug'], root), UsageError);
    // Recién creada: el validador exige llenar marcadores, por etapa.
    const r = validarSpec(resolverSpec(root, '001'), { etapa: 'requisitos' });
    assert.ok(r.errores.some((e) => e.includes('marcador sin llenar')));
    assert.ok(r.errores.some((e) => e.includes('pregunta sin resolver: P-01')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('requisitos: preguntas abiertas y aclaraciones pendientes bloquean', () => {
  const { root, dir } = conEjemplo();
  try {
    editar(dir, 'requisitos.md', '| P-02 | ¿Cuánto vive el enlace? | Usuario | Resuelta |', '| P-02 | ¿Cuánto vive el enlace? | Usuario | Abierta |');
    editar(dir, 'spec.md', 'sin indicar si la cuenta existe.', 'sin indicar si la cuenta existe [NECESITA ACLARACIÓN: ¿texto exacto?].');
    const e = errores(dir);
    assert.match(e, /pregunta sin resolver: P-02/);
    assert.match(e, /spec\.md:\d+ — aclaración pendiente/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('spec: EARS, IDs, RNF medibles y lenguaje vago', () => {
  const { root, dir } = conEjemplo();
  try {
    editar(dir, 'spec.md', '- CA-01.2: CUANDO el correo', '- CA-01.2: El correo');
    editar(dir, 'spec.md', '- CA-02.1: CUANDO', '- CA-01.9: CUANDO');
    editar(dir, 'spec.md', '- Métrica: ninguna solicitud con más de 90 días permanece almacenada.', '- Métrica: las solicitudes viejas se borran.');
    editar(dir, 'spec.md', 'mostrar el formulario de contraseña nueva.', 'mostrar un formulario intuitivo.');
    const r = validarSpec(dir, { repos: REPOS });
    const e = r.errores.join('\n');
    assert.match(e, /CA-01\.2 no sigue EARS/);
    assert.match(e, /CA-01\.9 está bajo RF-02/);
    assert.match(e, /RNF-02: la métrica debe tener un valor numérico/);
    assert.ok(r.avisos.some((a) => a.includes('"intuitivo"')));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('diseño: cada CA necesita estrategia de prueba', () => {
  const { root, dir } = conEjemplo();
  try {
    editar(dir, 'diseno.md', '| CA-01.3 | Integración | backend | El token anterior devuelve 410 tras pedir uno nuevo |\n', '');
    // Una fila con RF-01 cubriría todos sus CA; se cambia por un CA concreto.
    editar(dir, 'diseno.md', '| RF-01 | E2E |', '| CA-01.1 | E2E |');
    assert.match(errores(dir, 'diseno'), /CA-01\.3 no aparece en "Estrategia de pruebas"/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('tareas: cobertura, repos, dependencias y ciclos', () => {
  const { root, dir } = conEjemplo();
  try {
    editar(dir, 'tareas.md', '- Cubre: CA-01.1, CA-02.1, CA-02.2, CA-02.3', '- Cubre: CA-01.1, CA-02.1, CA-02.2, CA-07.1');
    editar(dir, 'tareas.md', '- Cubre: RF-02\n', '- Cubre: CA-02.1\n');
    editar(dir, 'tareas.md', '- Repo: frontend', '- Repo: movil');
    editar(dir, 'tareas.md', '- Depende de: —', '- Depende de: T-03');
    const e = errores(dir);
    assert.match(e, /cubre CA-07\.1, que no existe/);
    assert.match(e, /CA-02\.4 no está cubierto por ninguna tarea/);
    assert.match(e, /el repo "movil" no está registrado/);
    assert.match(e, /dependencias circulares: T-01 → T-03 → T-01/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('aprobar: exige spec válida y quién aprueba; detecta cambios posteriores', () => {
  const { root, dir } = conEjemplo();
  try {
    assert.throws(() => run(['aprobar', '001'], root), /quién aprueba/);
    assert.equal(estadoSpec(dir).aprobada, false);
    run(['aprobar', '001', '--por', 'Usuario'], root);
    assert.equal(estadoSpec(dir).aprobada, true);
    assert.match(run(['listar'], root).out, /Aprobada por Usuario/);

    editar(dir, 'diseno.md', 'Job diario', 'Job semanal');
    const st = estadoSpec(dir);
    assert.equal(st.aprobada, false);
    assert.deepEqual(st.cambios, ['diseno.md']);
    assert.throws(() => run(['implementada', '001'], root), UsageError);

    run(['aprobar', '001', '--por', 'Usuario'], root);
    run(['implementada', '001'], root);
    assert.ok(estadoSpec(dir).implementada);

    editar(dir, 'spec.md', '- CA-01.2: CUANDO', '- CA-01.2: El');
    assert.throws(() => run(['aprobar', '001', '--por', 'Usuario'], root), /no se puede aprobar/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('nivel ligero: solo spec y tareas, sin RNF ni historias obligatorias', () => {
  const root = sandbox();
  try {
    run(['nueva', 'fix-boton', '--nivel', 'ligero', '--titulo', 'Botón guardar'], root);
    const dir = resolverSpec(root, '001');
    writeFileSync(join(dir, 'spec.md'), `# 001-fix-boton · Botón guardar

- Nivel: ligero
- Creada: 2026-12-14
- Origen: ticket SOP-12

## Resumen
El botón Guardar se queda deshabilitado tras un error de red.

## Requisitos funcionales
### RF-01 — Reintentar tras error
Origen: ticket SOP-12
- CA-01.1: SI el guardado falla por red ENTONCES EL SISTEMA DEBE volver a habilitar el botón Guardar.

## Fuera de alcance
- Reintentos automáticos.
`);
    writeFileSync(join(dir, 'tareas.md'), `# Tareas

## Tareas

### T-01 — Rehabilitar botón tras error
- Repo: frontend
- Cubre: RF-01
- Depende de: —
- Pruebas: unitaria del componente con error de red simulado
- Hecho cuando: CA-01.1 pasa
`);
    assert.deepEqual(validarSpec(dir, { repos: REPOS }).errores, []);
    assert.equal(seccion('## A\nx\n## B\ny', 'A').trim(), 'x');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
