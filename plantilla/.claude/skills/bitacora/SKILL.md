---
name: bitacora
description: Registra en la bitácora y en ESTADO.md lo que llevamos (hecho, decidido, pendiente) usando el agente cronista. Úsala al cerrar cada paso del flujo, antes de pausar, o cuando el usuario diga "anota", "registra" o "guarda dónde vamos".
---
# /bitacora

1. Obtén fecha y hora (`date "+%Y-%m-%d %H:%M"`) y autor (`git config user.name`).
2. Resume lo ocurrido desde la última entrada de `docs/bitacora/` en 5-12 líneas:
   - **Hecho:** pasos del flujo completados, archivos o specs creados, PR abiertos o mergeados.
   - **Decidido:** cada decisión con quién la tomó. Las del usuario se citan tal como las dijo.
   - **Pendiente:** qué sigue, dueño y qué bloquea.
   - **Referencias:** `<spec>#T-NN`, PR, ADR, archivos.
   Solo hechos de esta conversación o de los archivos. Nada de planes que nadie aprobó.
3. Lanza el agente `cronista` con la fecha, el autor y el resumen inline (no ve esta conversación).
4. Revisa su respuesta. Si reporta inconsistencias entre el resumen y LEDGER o las specs, díselas al
   usuario en una línea y pregunta cuál es la correcta.

No hace falta anunciarlo cada vez: si el cronista no encontró nada raro, basta con una línea
("Bitácora actualizada").
