---
name: estado
description: Resume dónde está el proyecto (foco, cola, bloqueos, decisiones pendientes, ramas abiertas) y propone UN siguiente paso. Úsala al empezar sesión o cuando el usuario se pierda.
---
# /estado

1. Lee `ESTADO.md`, las filas de `LEDGER.md` que no están en `Cerrado por el usuario` y
   `node scripts/spec.mjs listar` (etapa y estado de cada spec).
2. Por cada repo de la tabla de CLAUDE.md, solo lectura:
   ```bash
   git -C ../<carpeta> fetch origin --quiet
   git -C ../<carpeta> status -sb
   git -C ../<carpeta> branch -r --no-merged origin/<staging>
   ```
3. Detecta inconsistencias: spec `Modificada tras aprobar` con tareas en curso, tarea en LEDGER que no
   existe en su tareas.md, tarea `En trabajo` sin rama, rama sin fila en LEDGER, ESTADO desactualizado
   (más de 7 días), riesgos en prod sin dueño.
4. Responde en máximo 12 líneas:
   - Specs en curso con su etapa (levantamiento → spec → diseño → tareas → aprobada → implementada)
   - Foco actual · En cola (top 3) · Bloqueos · Decisiones pendientes del usuario
   - Inconsistencias encontradas
   - **Siguiente paso: uno solo**, con el comando o skill exacto.
