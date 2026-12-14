# Bitácora del workspace

Una entrada por paso cerrado, escrita por el agente `cronista` (skill `/bitacora`). Archivo de proyecto:
el framework no lo toca al actualizar.

- Nombre: `AAAA-MM-DD-HHMM-<tema>.md`. Un archivo por entrada: así dos personas no chocan al hacer merge.
- Las entradas no se editan; si algo cambió, va en una entrada nueva.
- Al iniciar sesión y después de cada compactación, el hook `sesion.mjs` reinyecta `ESTADO.md` y las
  últimas 3 entradas en el contexto del orquestador.
