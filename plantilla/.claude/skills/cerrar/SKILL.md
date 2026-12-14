---
name: cerrar
description: Verifica que una tarea cumple sus criterios con evidencia en el ambiente correcto y la marca lista para cerrar en LEDGER y ESTADO. Nunca cierra el ticket.
disable-model-invocation: true
---
# /cerrar

1. Lee el brief (`.revisiones/<spec>-<T-NN>/brief.md`), los CA de la tarea en spec.md, el informe de
   revisión y la fila de LEDGER.
2. Por cada CA y RNF que la tarea cubre (por ID) exige evidencia **en el ambiente donde aplica**:
   - prod: consulta de solo lectura que ejecutó el usuario (resultado resumido, sin PII), URL o métrica;
   - staging: validación descrita por el usuario o resultado de E2E;
   - código: commit/PR mergeado.
   Si falta evidencia de un criterio: el estado es `Desplegado, falta verificar` y propones la
   consulta exacta (empezando por `SELECT current_database();`, dentro de `BEGIN TRANSACTION READ ONLY;`).
3. Confirma que no quedan hallazgos Crítica/Alta abiertos sin riesgo aceptado registrado.
4. Si todo cumple:
   - LEDGER → `Terminado, listo para cerrar`, con evidencia enlazada.
   - ESTADO → quitar de Foco/Cola, agregar a "Últimos 5 cambios" (y recortar a 5).
   - Si cambió algo transversal no registrado, propone `/decidir`.
5. Si con esta tarea quedan todas las de la spec en `Terminado`, verifica los RNF y los criterios de
   éxito de requisitos.md, y propone `node scripts/spec.mjs implementada <spec>` (pide confirmación al usuario).
6. Dile al usuario que puede cerrar el ticket. Tú no lo mueves ni lo cierras.
