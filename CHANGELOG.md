# Changelog

Formato: [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado semántico.

## [1.3.0] — 2026-12-30
### Cambiado
- **El framework ahora se llama Forja AI.** El repo pasa a `CH4RL5/forja-ai` y el paquete a `forja-ai`.
- Comandos: `forja-ai` (el que usa `npx`) y `forja`, el corto para una instalación global.
- Los mensajes de `doctor` y `actualizar` muestran el comando `npx` completo, listo para copiar.

### Compatibilidad
- `framework-ai` sigue como alias del comando, así que tus scripts no se rompen.
- Las rutas internas no cambian (`.claude/framework.lock.json`, `docs/framework/`, `.claude/rules/framework/`). Los
  workspaces instalados se actualizan sin migración.
- GitHub redirige `github:CH4RL5/framework-ai` al repo nuevo mientras nadie cree otro repo con ese nombre. Aun así,
  cambia tus comandos a `forja-ai`.

### Actualizar
`npx github:CH4RL5/forja-ai#v1.3.0 actualizar . --aplicar`

## [1.2.1] — 2026-12-14
### Documentación
- Documentación reorganizada en `docs/framework/` con índice, ruta de navegación y la misma estructura en todas las páginas:
  - `README.md`: índice, mapa del framework y glosario.
  - `GUIA-RAPIDA.md`: primeros pasos, cada pedido de principio a fin, las 14 skills y comandos.
  - `SPEC-DRIVEN.md` (nueva): etapas, niveles, criterios EARS con ejemplos, validación, aprobación y control de cambios.
  - `CONFIGURACION.md` (nueva): modelos, reglas por repo, revisores, producción, tracker, skills propias y plugins de terceros.
  - `ARQUITECTURA.md`: decisiones agrupadas por tema, diagrama de cómo decide el hook, límites con su mitigación y verificación manual en tabla.
  - `SOLUCION-PROBLEMAS.md` (nueva): instalación, apertura de Claude Code, mensajes de bloqueo del hook y salida de `doctor`.
- README del repo como portada: inicio rápido, tabla de documentación y una sola fuente por tema.
- `CONTRIBUTING.md` con flujo, reglas y guía de estilo de la documentación.
### Corregido
- `ARQUITECTURA.md` todavía decía "Opus en seguridad y pentest"; desde 1.1.0 todos los subagentes van en Sonnet.
- `verificar-plantilla` ignora los bloques de código en Markdown: el hexágono de Mermaid (`{{…}}`) se tomaba por un marcador sin llenar.
### Agregado
- Prueba que revisa que todo enlace relativo y toda ancla de la documentación existan.
### Migración desde 1.2.0
`npx github:CH4RL5/forja-ai#v1.3.0 actualizar . --aplicar`.

## [1.2.0] — 2026-12-14
### Agregado
- **`/agregar-repo` dentro de Claude Code.** Detecta las carpetas hermanas con git sin registrar, propone por cada
  una parte, stack, gestor de paquetes, comando de verificación, ramas de staging/prod y remoto; pregunta lo
  dudoso; registra con `agregar-repo` (con confirmación) y redacta `.claude/rules/repos/<parte>.md` a partir del
  CLAUDE.md y README del repo. Puede clonar un repo que falte (con confirmación).
- **`scripts/detectar-repo.mjs`**: la detección es determinista y solo lee archivos (`.git/config`, refs,
  `package.json`, lockfiles, `pyproject`, `go.mod`, `composer.json`, `pubspec`, `Cargo.toml`); no ejecuta git, npm
  ni nada del repo. Lo que no puede deducir lo devuelve como dudas.
### Cambiado
- `agregar-repo` reserva también los nombres `analista` y `cronista`.
- `instalar` y la documentación indican `/agregar-repo` como el paso para registrar repos; el comando manual
  queda como alternativa.
### Migración desde 1.1.x
`npx github:CH4RL5/forja-ai#v1.2.0 actualizar . --aplicar`. Sin cambios en archivos del proyecto.

## [1.1.2] — 2026-12-14
### Corregido
- **La documentación indicaba la versión con `@` en lugar de `#`** (en la forma `github:dueño/repo` + `@vX.Y.Z`). Para paquetes de GitHub
  npm usa `#`: con `@` toma la versión como nombre del repo y `npx` termina con código 128 sin mensaje. Corregido
  en README y CHANGELOG; una prueba impide que vuelva a aparecer.

## [1.1.1] — 2026-12-14
### Corregido
- **`npx github:CH4RL5/forja-ai …` no hacía nada.** npm invoca el CLI por un enlace en `node_modules/.bin`; la
  comprobación de "¿soy el script principal?" comparaba esa ruta con la real y fallaba en silencio (salida vacía,
  código 0). El punto de entrada ahora corre siempre y la lógica vive en `lib/cli.mjs`.
- **Los hooks podían fallar abiertos.** `guard.mjs` y `sesion.mjs` usaban la misma comprobación: invocados por un
  enlace, o en Windows con otra mayúscula de unidad, no ejecutaban nada y Claude Code lo tomaba como "permitido".
  Ahora comparan rutas reales y, en Windows, sin distinguir mayúsculas (`scripts/lib/entrada.mjs`). Lo mismo en
  los scripts del workspace.
### Agregado
- Prueba que empaqueta el framework y lo ejecuta con `npm exec` (lo mismo que `npx`), y prueba del hook invocado
  por enlace simbólico.
### Migración desde 1.1.0
`npx github:CH4RL5/forja-ai#v1.1.2 actualizar . --aplicar`, y `doctor`.

## [1.1.0] — 2026-12-14
### Agregado
- **Política de modelos** en `workspace.json → modelos` (orquestador opus; implementadores y revisores sonnet;
  cronista haiku). El hook bloquea cualquier subagente cuyo modelo efectivo sea el del orquestador: parámetro
  `model`, `model:` del agente o modelo heredado de los agentes integrados. `scripts/modelos.mjs` para ver y aplicar.
- **Cronista** (Haiku) y skill `/bitacora`: una entrada por paso en `docs/bitacora/` y `ESTADO.md` al día. El hook
  limita su escritura a esos archivos.
- **Hook `SessionStart`** (`sesion.mjs`): reinyecta `ESTADO.md` y las últimas 3 entradas de la bitácora al iniciar y
  tras cada compactación; avisa si la sesión no corre con el modelo del orquestador.
- **Reglas por repo** en `.claude/rules/repos/<parte>.md`, creadas por `agregar-repo` (archivo del proyecto). Los
  revisores las leen y `/revisar-rama` agrega los revisores obligatorios de sus zonas sensibles.
- `agregar-repo --modelo` para fijar el modelo de un implementador.
- `framework-ai doctor`: entorno, versión instalada, configuración, modelos, repos y prueba de los hooks.
- `CONTRIBUTING.md`, plantilla de PR y `CODEOWNERS`.
### Cambiado
- `revisor-seguridad`, `revisor-spec` y `auditor-pentest` pasan de opus a sonnet con `effort: high`.
- `settings.json` incluye `model: opus`; la actualización agrega claves nuevas del framework sin pisar las del proyecto.
### Corregido
- La regla `Write(**/specs/*/aprobacion.json)` no tenía efecto (Claude Code solo aplica `Edit(...)` a la edición);
  se elimina y `verificar-plantilla` avisa de reglas así.
### Migración desde 1.0.0
`npx github:CH4RL5/forja-ai#v1.1.0 actualizar . --aplicar`. Agrega la política de modelos a `workspace.json`,
el hook de sesión y el cronista. Después, por cada repo, crea sus reglas con
`node scripts/agregar-repo.mjs … --force` (no sobrescribe reglas existentes) y llénalas. Cierra con `doctor`.

## [1.0.0] — 2026-12-14
Primera versión publicada.

### Incluye
- **Flujo spec-driven:** `/levantar`, `/especificar`, `/disenar`, `/desglosar`, `/aprobar`, `/constitucion`.
  - `scripts/spec.mjs` para crear, validar, listar y aprobar specs.
  - El validador revisa EARS, preguntas abiertas, cobertura de criterios y dependencias.
  - La aprobación guarda el hash de cada archivo.
- **Orquestación:** un implementador por repo (`agregar-repo`) y revisores de solo lectura (`revisor-bugs`, `-seguridad`, `-migraciones`, `-rendimiento`, `-infra`, `-diseno`, `-spec`). También `analista` y `auditor-pentest`.
- **Hook `guard`:**
  - Protege secretos y bloquea el push forzado o a ramas protegidas.
  - Pide confirmación para operaciones que reescriben historia.
  - Limita dónde escribe cada agente.
  - Bloquea delegar sin una tarea de spec aprobada (excepción HOTFIX con confirmación).
  - Falla cerrado (`onFailure: "block"`) y cubre Bash y PowerShell.
- **CLI `framework-ai`:** `instalar`, `actualizar` (plan por defecto, `--aplicar`, `--forzar`) y `version`.
  - Lock con el hash de cada archivo.
  - Fusiona `settings.json` sin perder lo del proyecto.
  - Regenera los agentes implementadores.
- **Reglas del framework** en `.claude/rules/framework/`; el `CLAUDE.md` queda solo para lo del proyecto.
- **Documentación:** `GUIA-RAPIDA.md`, `ARQUITECTURA.md` y una spec de ejemplo completa.
- **CI** en Linux y Windows con Node 20 y 22.

### Migración desde las plantillas previas (zips v1–v3)
1. Instala sobre el workspace existente: `framework-ai instalar <workspace>`. Tus archivos del proyecto no se tocan.
2. Revisa los `*.framework-nuevo` que aparezcan, fusiona y bórralos.
3. Recorta de tu `CLAUDE.md` las secciones que ahora viven en `.claude/rules/framework/`
   (rol del orquestador, reglas de trabajo, spec-driven, compuertas, severidad, seguridad, flujo, fuentes, formato).
4. Mueve tus antecedentes de `revisor-seguridad.md` a `docs/antecedentes-seguridad.md`.
5. Vuelve a correr `agregar-repo --force` por cada repo para guardar stack y verificación en `workspace.json`.
