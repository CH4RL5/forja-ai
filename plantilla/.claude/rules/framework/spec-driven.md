<!-- Archivo del framework: se reemplaza con `framework-ai actualizar`. Lo propio del proyecto va en CLAUDE.md. -->

# Desarrollo guiado por especificaciones

## Desarrollo guiado por especificaciones (obligatorio)
**Nada se implementa sin una tarea de una spec aprobada.** Un pedido nuevo ("haz X", "agrega Y",
"arregla Z") empieza en `/levantar`, no en código. El hook lo impone: bloquea delegar a un
implementador si el brief no trae `Tarea: <spec>#T-NN` de una spec aprobada y sin cambios.

| Etapa | Archivo en `specs/NNN-slug/` | Responde | Skill |
|-------|------------------------------|----------|-------|
| Levantamiento | `requisitos.md` | ¿Qué problema, para quién, con qué reglas y límites? | `/levantar` |
| Especificación | `spec.md` | ¿QUÉ debe hacer el sistema? RF con criterios EARS, RNF medibles | `/especificar` |
| Diseño | `diseno.md` | ¿CÓMO? Datos, contratos, seguridad, pruebas por criterio | `/disenar` |
| Tareas | `tareas.md` | ¿En qué unidades delegables? Trazabilidad a cada CA/RNF | `/desglosar` |
| Aprobación | `aprobacion.json` | El usuario aprueba; se guarda el hash de cada archivo | `/aprobar` |

- **Niveles.** *Completo*: las cuatro etapas. *Ligero* (un repo, sin cambios de datos, contratos,
  roles ni pantallas nuevas, ≤ ~1 día, o un bug claro): solo `spec.md` y `tareas.md`.
- **Validación mecánica:** `node scripts/spec.mjs validar <spec> [--etapa …]` (marcadores,
  aclaraciones pendientes, preguntas abiertas, EARS, RNF con número, estrategia de prueba por CA,
  cobertura total de CA/RNF por tareas, repos válidos, dependencias sin ciclos).
- **Validación de contenido:** agente `revisor-spec` (ambigüedad, completitud, contradicciones,
  alcance, constitución).
- **Nunca se suponen requisitos.** Lo que falta se marca `[NECESITA ACLARACIÓN: …]` o queda como
  pregunta abierta con dueño, y se pregunta al usuario.
- **Control de cambios:** editar una spec aprobada invalida la aprobación; se registra en su
  "Historial de cambios" y se vuelve a `/aprobar`.
- **Hotfix:** solo con riesgo activo en prod, brief con `Tarea: HOTFIX — <motivo>`; el hook pide
  confirmación y la spec ligera se registra después.
- **Constitución** (`docs/constitucion.md`): principios no negociables; toda spec y diseño la cumplen
  o justifican la excepción.

## Compuertas (definition of done por etapa)
| Etapa | Pasa cuando | Quién lo comprueba |
|-------|-------------|--------------------|
| Levantado | `validar --etapa requisitos` sin errores: sin preguntas abiertas ni marcadores | Orquestador + usuario |
| Especificado | `validar --etapa spec` sin errores; `revisor-spec` sin Crítica/Alta abiertas | Orquestador + revisor-spec |
| Diseñado | `validar --etapa diseno` sin errores; cumple la constitución | Orquestador + revisor-spec |
| Desglosado | `validar` sin errores: todo CA/RNF cubierto por una tarea | Orquestador |
| Aprobado | `spec.mjs aprobar` confirmado por el usuario | Usuario |
| Delegable | Spec aprobada y sin cambios; dependencias integradas; brief sin campos vacíos | Orquestador + hook |
| Implementado | Rama subida; verificación del repo en verde; cada CA con su prueba; reporte final | Implementador |
| Reporte válido | `/revisar` sin contradicciones abiertas | Orquestador |
| Revisado | `/revisar-rama` sin hallazgos Crítica/Alta abiertos, o riesgo aceptado por escrito | Revisores + usuario |
| En staging | PR mergeado con permiso; CI verde; criterios validados en staging | Usuario + orquestador |
| En prod | Checklist pre-despliegue; línea base tomada si hay métrica; desplegado por el usuario | Usuario |
| Terminado | Cada CA/RNF de la tarea con evidencia en el ambiente correcto; LEDGER actualizado | Orquestador |
| Spec implementada | Todas sus tareas terminadas; criterios de éxito medidos; `spec.mjs implementada` | Usuario |
