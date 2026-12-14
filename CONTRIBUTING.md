# Contribuir a framework-ai

## Flujo
1. Rama desde `main`: `feat/…`, `fix/…` o `docs/…`.
2. Cambios con pruebas. `npm test` en verde (instalador y plantilla).
3. PR con la plantilla llena. La CI corre en Linux y Windows con Node 20 y 22.
4. Revisión de CODEOWNERS. Los cambios a `plantilla/.claude/hooks/` y `settings.json` no se mergean sin ella.
5. Para publicar una versión: sube `version` en `package.json`, mueve las notas al encabezado de la versión en
   `CHANGELOG.md`, mergea y crea la release `vX.Y.Z` sobre `main` con esas notas.

## Reglas
- **Hook primero en pruebas.** Cada comando nuevo que deba pasar, preguntar o bloquearse entra como caso en
  `plantilla/.claude/hooks/*.test.mjs` antes del cambio.
- **Fail closed.** Si el hook no puede decidir, bloquea. No se agregan excepciones genéricas por comodidad.
- **Archivos del framework vs. del proyecto.** Todo lo nuevo en `plantilla/` se actualiza en cada workspace;
  lo que deba ser del proyecto va en `SEMILLAS` (`lib/instalador.mjs`).
- **Compatibilidad.** Un cambio que obliga a migrar a mano (formato de spec, `workspace.json`, lock) es versión
  mayor y lleva pasos de migración en el CHANGELOG.
- **Sin dependencias externas** en el hook ni en los scripts: deben correr con Node puro en cualquier máquina.
- **Español** en docs, mensajes y nombres de dominio; identificadores de código pueden ir en inglés si ya lo están.

## Probar en Claude Code real
Las pruebas automáticas ejecutan los hooks como procesos. Antes de una release, corre en una sesión real los
casos de `plantilla/docs/framework/ARQUITECTURA.md` § Pruebas y anota el resultado en el PR.
