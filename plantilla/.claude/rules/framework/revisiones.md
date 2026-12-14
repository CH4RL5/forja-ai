<!-- Archivo del framework: se reemplaza con `framework-ai actualizar`. Lo propio del proyecto va en CLAUDE.md. -->

# Revisiones

## Revisores
- Cuál corre según qué cambió: matriz "Revisores" en el CLAUDE.md del proyecto (adaptable).
- `revisor-spec` no revisa diffs: revisa specs, en `/especificar`, `/disenar` y `/aprobar`.
- Los revisores corren en primer plano y en paralelo. Ninguno tiene Bash, edición ni puede lanzar
  otros agentes.
- Antecedentes reales del proyecto para seguridad: `docs/antecedentes-seguridad.md`.
- Reglas de cada repo (convenciones, zonas sensibles con revisor obligatorio, prohibido, contratos):
  `.claude/rules/repos/<parte>.md`. Una violación de "Prohibido" es al menos Alta.

## Severidad (común a todos los revisores)
| Nivel | Criterio | Efecto |
|-------|----------|--------|
| Crítica | Explotable, o pérdida/corrupción de datos o dinero en prod, sin precondiciones raras | Bloquea el PR |
| Alta | Lo anterior con precondiciones plausibles, o rompe un flujo principal o un contrato con otra parte | Bloquea el PR salvo riesgo aceptado por escrito (ADR o LEDGER) |
| Media | Defecto real con impacto acotado o con workaround | Se corrige en el PR o se abre ticket |
| Baja | Endurecimiento, riesgo teórico, deuda | A criterio del usuario |
