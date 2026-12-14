# {{ID}} · {{TITULO}}

- Nivel: completo
- Creada: {{FECHA}}
- Origen: requisitos.md

> Esta spec describe QUÉ hace el sistema y POR QUÉ. Sin tecnología, librerías ni archivos: eso va
> en diseno.md. Si falta un dato, escribe `[NECESITA ACLARACIÓN: pregunta concreta]`; no lo supongas.
> Criterios de aceptación en formato EARS: EL SISTEMA DEBE… · CUANDO… · MIENTRAS… · SI… ENTONCES… · DONDE…

## Resumen
{{2-4 líneas: problema, para quién, resultado esperado.}}

## Glosario
- {{Término}}: {{significado único en esta spec}}

## Historias de usuario
- HU-01: Como {{rol}}, quiero {{acción}} para {{beneficio}}.

## Requisitos funcionales
### RF-01 — {{Título}}
Origen: HU-01 · requisitos.md §{{sección}}
- CA-01.1: CUANDO {{evento}} EL SISTEMA DEBE {{respuesta observable}}.
- CA-01.2: SI {{condición no deseada}} ENTONCES EL SISTEMA DEBE {{respuesta observable}}.

## Requisitos no funcionales
### RNF-01 — {{Título}}
- Métrica: {{valor numérico y condición, p. ej. "p95 < 800 ms con 50 usuarios concurrentes"}}
- Verificación: {{cómo se comprueba: prueba de carga, consulta, revisión}}

## Reglas de negocio
- RN-01: {{regla}}

## Casos borde y errores
- {{Vacíos, límites, permisos, duplicados, concurrencia, zona horaria, fallas de integraciones.}}

## Fuera de alcance
- {{Lo que esta spec NO cubre.}}

## Historial de cambios
| Fecha | Cambio | Motivo | Aprobó |
|-------|--------|--------|--------|
