---
name: constitucion
description: Crea o actualiza docs/constitucion.md, los principios no negociables del proyecto (seguridad, datos, pruebas, simplicidad, stack aprobado) que toda spec y diseño deben cumplir. Se corre una vez al adoptar el framework y cuando cambia un principio.
disable-model-invocation: true
---
# /constitucion

1. Si no existe, copia `plantillas/constitucion.md` a `docs/constitucion.md`.
2. Antes de preguntar, revisa el CLAUDE.md de cada repo registrado, los manifiestos de dependencias
   (stack y versiones reales), los ADRs y el README. Propón valores a partir de eso.
3. Pregunta con AskUserQuestion solo lo que no se puede deducir, por ejemplo:
   - reglas de seguridad propias del dominio (multi-tenant, pagos, datos de salud, menores);
   - exigencia de pruebas (¿toda corrección con prueba de regresión?, ¿E2E en flujos críticos?);
   - accesibilidad e idioma;
   - stack aprobado por parte y qué está prohibido.
4. Llena todos los marcadores. `node scripts/verificar-plantilla.mjs` no debe reportar marcadores en
   `docs/constitucion.md`.
5. Si es una actualización: sube la versión, explica el cambio y regístralo como ADR con `/decidir`.
   Las specs aprobadas antes no se invalidan; las nuevas usan la versión vigente.
