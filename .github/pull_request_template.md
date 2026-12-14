## Qué cambia y por qué
<!-- Una o dos frases. Enlaza el issue o la decisión si existe. -->

## Tipo
- [ ] Corrección (parche)
- [ ] Funcionalidad compatible (menor)
- [ ] Requiere migración manual en los workspaces (mayor)

## Checklist
- [ ] `npm test` en verde.
- [ ] Si toca el hook: el caso nuevo está en `plantilla/.claude/hooks/*.test.mjs` (pasa, pregunta o bloquea).
- [ ] Si agrega un archivo del proyecto (no del framework): está en `SEMILLAS` de `lib/instalador.mjs`.
- [ ] `CHANGELOG.md` actualizado (sección de la próxima versión).
- [ ] Docs actualizadas si cambia el uso: `README.md`, `GUIA-RAPIDA.md` o `ARQUITECTURA.md`.

## Cómo se probó
<!-- Comandos y resultado. Si probaste en Claude Code real, di qué pediste y qué pasó. -->
