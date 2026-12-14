Tarea: {{SPEC}}#{{T-NN}}

# Brief · {{SPEC}}#{{T-NN}} — {{TÍTULO DE LA TAREA}}

> Contrato de entrada para el implementador. Se arma con /delegar a partir de la spec aprobada;
> no agrega alcance. La primera línea es obligatoria: el hook bloquea la delegación sin ella.

**Agente:** {{PARTE}} · **Rama de trabajo:** {{RAMA}} (desde `origin/{{RAMA_BASE}}`)
**Spec:** `specs/{{SPEC}}/` (spec.md, diseno.md, tareas.md) · **Constitución:** `docs/constitucion.md`

## Objetivo
{{Título de la tarea y RF que cubre, en una frase.}}

## Criterios de aceptación (copiados literal de spec.md)
- {{CA-NN.n: …}}

## Diseño aplicable (extracto de diseno.md)
- Contratos: {{}}
- Datos y migraciones: {{}}
- Seguridad: {{}}

## Pruebas requeridas
{{Campo "Pruebas" de la tarea + filas de la estrategia de pruebas para estos CA.}}

## Depende de
{{T-NN ya integradas, o "—"}}

## Fuera de alcance
Todo lo que no esté en los CA de arriba. Si algo parece faltar en la spec, repórtalo; no lo implementes.

## Entrega
Reporte final con el formato del agente. Sin PR: solo rama subida.
