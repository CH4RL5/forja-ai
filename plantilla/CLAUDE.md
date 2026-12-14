# {{PROYECTO}} · workspace de coordinación

## Qué es
{{DESCRIPCION_PROYECTO}}

## Repos (carpetas hermanas)
Se agregan con `node scripts/agregar-repo.mjs` (no editar a mano: el script también registra
el agente, los permisos y las ramas protegidas).

| Parte | Carpeta | Repo | Flujo (rama → staging → prod) |
|-------|---------|------|-------------------------------|
<!-- repos:fin -->

El CLAUDE.md de cada repo es la fuente de verdad técnica. Este archivo solo coordina.

Las reglas del framework (orquestación, spec-driven, revisiones, seguridad) se cargan solas desde
`.claude/rules/framework/`. No las edites ahí: se reemplazan al actualizar el framework. Lo propio de
este proyecto va en este archivo, en `docs/constitucion.md` y en `docs/antecedentes-seguridad.md`.

## Revisores: cuál corre según qué cambió
`/revisar-rama` aplica esta matriz sobre `git diff --name-only`. Adáptala a tu proyecto.

| Si el diff toca… | Revisor |
|------------------|---------|
| Cualquier código | `revisor-bugs` (siempre) |
| Auth, sesiones, roles, multi-tenant, dinero/cuotas, entrada externa, SQL crudo, salida de IA, logs | `revisor-seguridad` |
| Migraciones, esquema, variables de entorno, contratos entre partes (API, eventos, webhooks) | `revisor-migraciones` |
| Consultas a BD, bucles sobre colecciones, listados, jobs/colas, caché, carga de datos en UI | `revisor-rendimiento` |
| Dockerfile, compose, workflows de CI/CD, IaC, proxy/servidor, scripts de despliegue | `revisor-infra` |
| Componentes UI, estilos, textos visibles | `revisor-diseno` |
| — (periódico, antes de release mayor; no por PR) | `auditor-pentest` |

<!-- Bloque opcional de tracker. Bórralo si no usas uno. -->
## Tracker de tickets ({{TRACKER}})
- Solo el orquestador crea tickets y comenta, con aprobación del usuario. Nunca mueve ni cierra.
- Antes de crear: buscar duplicados.
- Un ticket por unidad de trabajo de un solo subagente. Un tipo (Bug o Task) y una etiqueta.
- Descripción fija: Contexto · Qué hacer · Criterios de aceptación · Dependencias · Respaldo · Fuente.
- LEDGER.md es el espejo local; un ticket pasa a "Terminado" solo con evidencia en el ambiente correcto.
