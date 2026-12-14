---
name: desglosar
description: Divide una spec en tareas delegables (tareas.md) con trazabilidad a cada criterio de aceptación y requisito no funcional, repo responsable, dependencias y pruebas. Cuarto paso del flujo spec-driven, antes de /aprobar.
---
# /desglosar

## 1. Entrada
Completo: `validar <spec> --etapa diseno` sin errores. Ligero: `validar <spec> --etapa spec` sin errores.

## 2. Reglas para cada tarea
- **Un solo repo** (un implementador registrado en `.claude/workspace.json`).
- Entregable en **una rama**, con pruebas propias, en ≤ ~1 día. Más grande → divídela.
- Preferir cortes verticales que se puedan probar solos, antes que capas sueltas.
- Orden: contratos y migraciones (expand) → productores (backend) → consumidores (frontend, móvil)
  → limpieza (contract), si aplica.
- Campos obligatorios:
  ```
  ### T-NN — <título en forma de resultado>
  - Repo: <parte>
  - Cubre: <CA-NN.n, RF-NN (= todos sus CA), RNF-NN>
  - Depende de: <T-NN | —>
  - Pruebas: <qué pruebas automatizadas deben existir, según la estrategia de pruebas>
  - Hecho cuando: <condición observable adicional: README, migración entregada, etc.>
  ```

## 3. Validación
`node scripts/spec.mjs validar <spec>` debe quedar en 0 errores: todo CA y RNF cubierto, repos
registrados, dependencias existentes y sin ciclos. Atiende los avisos de tareas demasiado grandes.

## 4. Presenta el plan
| Tarea | Repo | Cubre | Depende de | Paralelizable con |
|-------|------|-------|------------|-------------------|

Señala el camino crítico y qué tareas pueden ir en paralelo (repos distintos, sin dependencia).

## 5. Siguiente paso
`/aprobar <spec>`.
