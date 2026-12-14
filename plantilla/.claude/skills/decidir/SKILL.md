---
name: decidir
description: Presenta opciones con trade-offs para una decisión transversal y, cuando el usuario elige, la registra como ADR. Úsala para decisiones que afectan a más de un repo o que alguien preguntará "¿por qué se hizo así?".
---
# /decidir

1. Formula la pregunta en una línea. Si es de producto, solo presentas opciones; no recomiendas
   en contra de lo que el usuario ya dijo.
2. Reúne contexto: ADRs relacionados (`docs/adr/`), CLAUDE.md de los repos afectados, restricciones conocidas.
3. Presenta 2-4 opciones en tabla: pros, contras, costo/riesgo, reversibilidad. Marca tu
   recomendación técnica y por qué; si es decisión de producto, no hay recomendación.
4. Espera la elección explícita del usuario.
5. Crea `docs/adr/NNNN-<slug>.md` desde `docs/adr/0000-plantilla.md` (NNNN = siguiente número),
   estado `Aceptada`, "Decide: usuario". Si reemplaza a otro ADR, actualiza el estado del anterior.
6. Si la decisión desbloquea tareas, actualiza ESTADO (sección Decisiones pendientes) y LEDGER.
