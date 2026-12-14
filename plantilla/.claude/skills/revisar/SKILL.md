---
name: revisar
description: Verifica el último reporte de un subagente implementador contra el código, el brief y las fuentes de verdad. Úsala cada vez que llegue un reporte, antes de /revisar-rama.
---
# /revisar

No confíes en el reporte: compruébalo.

1. Lee `.revisiones/<id>/brief.md` y el reporte.
2. Comprueba cada afirmación con evidencia de solo lectura:
   - commits y rama: `git -C ../<carpeta> log --oneline origin/<base>..<rama>`
   - archivos tocados: `git -C ../<carpeta> diff --stat origin/<base>...<rama>`
   - lo que el reporte dice que existe (prueba, endpoint, migración): ábrelo con Read/Grep.
   - "tests en verde": el reporte debe traer el comando y el resultado; si no, es `no verificado`.
3. Busca, además:
   - archivos fuera del alcance del brief y comportamiento que la spec no pide;
   - CA de la tarea reportados como cumplidos sin una prueba que los nombre;
   - decisiones de producto tomadas sin permiso (textos, reglas, permisos por rol);
   - datos personales o secretos en el reporte o en el diff;
   - contradicciones con ADRs, el CLAUDE.md del repo o ESTADO.md.
4. Responde con:

| Afirmación del reporte | Resultado (✅ / ❌ / no verificable) | Evidencia |
|---|---|---|

   Luego: contradicciones · decisiones tomadas sin permiso · datos filtrados · **UN** siguiente paso.
5. No delegues ajustes hasta que el usuario confirme. Si todo cuadra, el siguiente paso suele ser `/revisar-rama`.
