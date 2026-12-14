---
name: revisar-rama
description: Prepara el diff de una rama entregada y corre en paralelo los revisores que correspondan según la matriz de CLAUDE.md. Compuerta previa al PR.
---
# /revisar-rama

Los revisores no tienen Bash: el diff lo preparas tú. Así su "solo lectura" la impone la
herramienta, no el prompt.

1. Datos necesarios: `<id>`, `<carpeta>`, `<rama>`, `<base>` (rama de staging del repo). Si falta uno, pídelo.
2. Prepara la entrada:
   ```bash
   git -C ../<carpeta> fetch origin
   mkdir -p .revisiones/<id>
   git -C ../<carpeta> diff --name-only origin/<base>...origin/<rama> > .revisiones/<id>/archivos.txt
   git -C ../<carpeta> diff origin/<base>...origin/<rama> > .revisiones/<id>/diff.patch
   ```
   Si el diff supera ~3000 líneas, avisa al usuario: la revisión pierde calidad. Propón partir el PR.
3. Elige revisores con la matriz "Revisores" de CLAUDE.md sobre `archivos.txt`, más los "revisores
   obligatorios" de las zonas sensibles en `.claude/rules/repos/<parte>.md` que el diff toque.
   `revisor-bugs` corre siempre que haya código. Di cuáles corren y por qué, en una línea cada uno.
4. Lánzalos **en paralelo y en primer plano** (en una sola respuesta). A cada uno le pasas inline: rutas del diff y de `archivos.txt`,
   `../<carpeta>`, el contenido de `.revisiones/<id>/brief.md` y la ruta `specs/<spec>/` de la tarea.
5. Consolida en `.revisiones/<id>/informe.md`:
   - hallazgos ordenados por severidad, con el revisor que los reportó;
   - duplicados fusionados;
   - `(sin confirmar)` se conserva tal cual.
6. Presenta al usuario:
   - **Bloqueantes** (Crítica/Alta) — requieren corrección o riesgo aceptado por escrito.
   - **No bloqueantes** (Media/Baja).
   - Pasos operativos del revisor de migraciones, si corrió.
   - **UN** siguiente paso.
7. El usuario decide qué se corrige. Las correcciones vuelven por `/delegar` y esta skill se repite
   sobre la rama actualizada. Actualiza LEDGER (`En revisión`).
