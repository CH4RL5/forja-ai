# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [3.1.0] — 2026-12-14
### Agregado
- CLI `framework-ai` con `instalar`, `actualizar` (plan por defecto, `--aplicar`, `--forzar`) y `version`.
- `.claude/framework.lock.json`: versión instalada y hash de cada archivo del framework.
- Fusión de `settings.json` que conserva reglas, hooks y directorios del proyecto.
- Regeneración de agentes implementadores desde la plantilla nueva (`workspace.json` guarda stack y verificación).
- `docs/framework/GUIA-RAPIDA.md` y `ARQUITECTURA.md`; `docs/antecedentes-seguridad.md` como archivo del proyecto.
- CI en Linux y Windows.
### Cambiado
- Las reglas del framework salen de `CLAUDE.md` a `.claude/rules/framework/` (se cargan solas); `CLAUDE.md`
  queda solo con lo del proyecto.
- Los antecedentes de seguridad salen del agente `revisor-seguridad` a `docs/antecedentes-seguridad.md`.
- La spec de ejemplo pasa a `docs/framework/ejemplo-spec/`.
### Migración desde 3.0 (copia manual)
1. Instala sobre el workspace existente: `framework-ai instalar <workspace>`. Tus archivos del proyecto no se tocan.
2. Revisa los `*.framework-nuevo` que aparezcan, fusiona y bórralos.
3. Recorta de tu `CLAUDE.md` las secciones que ahora viven en `.claude/rules/framework/`
   (rol del orquestador, reglas de trabajo, spec-driven, compuertas, severidad, seguridad, flujo, fuentes, formato).
4. Mueve tus antecedentes de `revisor-seguridad.md` a `docs/antecedentes-seguridad.md`.
5. Vuelve a correr `agregar-repo --force` por cada repo para guardar stack y verificación en `workspace.json`.

## [3.0.0] — 2026-12-14
### Agregado
- Flujo spec-driven: `/levantar`, `/especificar`, `/disenar`, `/desglosar`, `/aprobar`, `/constitucion`.
- `scripts/spec.mjs`: crear, validar (EARS, preguntas abiertas, cobertura de criterios, dependencias), listar, aprobar con hash.
- El hook bloquea delegar a un implementador sin `Tarea: <spec>#T-NN` de una spec aprobada y sin cambios; excepción HOTFIX.
- Agente `revisor-spec`; spec de ejemplo.

## [2.0.0] — 2026-11-11
### Corregido
- El hook fallaba abierto (`onFailure: "block"`); PowerShell sin cubrir; bypass por `bash -c`, `eval`, `$(…)` y envoltorios.
### Agregado
- Alcance de escritura por agente; `workspace.json`; agentes `analista`, `revisor-rendimiento`, `revisor-infra`.

## [1.0.0] — 2026-11-11
- Primera versión: orquestador, implementadores por repo, revisores de solo lectura, hook `guard`, `agregar-repo`.
