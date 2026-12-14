# framework-ai

Framework de **desarrollo guiado por especificaciones** para Claude Code. Una sesión orquestadora
levanta requerimientos contigo, los convierte en una spec verificable, diseña y divide el trabajo;
solo con la spec **aprobada por ti** delega cada tarea a un implementador por repo, y cada rama pasa
por revisores de solo lectura antes del PR. Las reglas críticas las impone un hook, no solo los prompts.

```
pedido ─▶ /levantar ─▶ /especificar ─▶ /disenar ─▶ /desglosar ─▶ /aprobar ─▶ /delegar ─▶ revisores ─▶ PR
          requisitos   spec (EARS)     diseño      tareas        tú         implementador
```

## Requisitos
- Node.js ≥ 20 (sin dependencias externas)
- Claude Code ≥ 2.1.295
- git; acceso de lectura a este repo (es privado)
- Los repos del proyecto como carpetas hermanas del workspace:
  ```
  proyectos/
  ├── mi-workspace/   ← aquí se instala el framework y se abre Claude Code
  ├── api/
  └── web/
  ```

## Instalación
Con npx (usa tus credenciales de git para leer el repo privado):
```bash
npx github:CH4RL5/framework-ai instalar ../proyectos/mi-workspace
```
Sin npx:
```bash
git clone git@github.com:CH4RL5/framework-ai.git
node framework-ai/bin/framework-ai.mjs instalar ../proyectos/mi-workspace
```
Funciona sobre una carpeta vacía o sobre un workspace existente: no pisa archivos tuyos (si un archivo
del framework ya existe con otro contenido, la versión del framework queda como `*.framework-nuevo`).

Después:
```bash
cd ../proyectos/mi-workspace
node scripts/agregar-repo.mjs --parte backend --carpeta api --stack "NestJS 10 + Postgres 16" \
  --verificar "npm run typecheck && npm test" --staging staging --prod main
# llena los marcadores de CLAUDE.md
npm test && node scripts/verificar-plantilla.mjs
claude    # acepta el diálogo de confianza y corre /constitucion
```
Uso diario: [`plantilla/docs/framework/GUIA-RAPIDA.md`](plantilla/docs/framework/GUIA-RAPIDA.md)
(queda instalada en `docs/framework/` de cada workspace).

## Actualización
```bash
npx github:CH4RL5/framework-ai actualizar .            # muestra el plan, no escribe
npx github:CH4RL5/framework-ai actualizar . --aplicar  # aplica
npx github:CH4RL5/framework-ai@v3.1.0 actualizar .     # una versión concreta (tag)
```
| Archivo | Qué hace la actualización |
|---------|---------------------------|
| Del framework, sin cambios tuyos | Se reemplaza |
| Del framework, modificado por ti | Se conserva; la versión nueva queda como `*.framework-nuevo` (con `--forzar` se sobrescribe y lo tuyo queda en `*.local-respaldo`) |
| Retirado del framework | Se borra si no lo modificaste |
| Del proyecto (`CLAUDE.md`, `ESTADO.md`, `LEDGER.md`, `specs/`, `docs/constitucion.md`, `docs/adr/`…) | Nunca se toca |
| `.claude/settings.json` | Se fusiona: reglas y hook del framework al día; tus reglas, otros hooks y `additionalDirectories` se conservan |
| Agentes implementadores generados | Se regeneran con la plantilla nueva si no los modificaste |

El estado instalado vive en `.claude/framework.lock.json`; súbelo al repo del workspace.

## Estructura de este repo
```
bin/framework-ai.mjs     CLI: instalar · actualizar · version
lib/instalador.mjs       plan de instalación/actualización, fusión de settings, lock
test/                    pruebas del instalador
plantilla/               lo que se instala en cada workspace (con sus propias pruebas)
  .claude/               rules/framework · hooks · skills · agents · settings.json
  scripts/               spec (CLI + lib), agregar-repo, verificar-plantilla
  plantillas/            spec, constitución, brief, agente implementador
  docs/framework/        GUIA-RAPIDA · ARQUITECTURA · ejemplo-spec
CHANGELOG.md
```

## Desarrollo del framework
```bash
npm test     # instalador + pruebas de la plantilla (hook, validador de specs, scripts)
```
- Todo archivo nuevo en `plantilla/` es del framework salvo que se agregue a `SEMILLAS` en `lib/instalador.mjs`.
- Cambios al hook: primero el caso en `plantilla/.claude/hooks/*.test.mjs` (pasa, pregunta o bloquea), después el código.
- Versionado semántico: **mayor** si un workspace necesita migrar a mano (formato de spec, de
  `workspace.json` o del lock); **menor** para funcionalidad nueva compatible; **parche** para correcciones.
  Cada versión lleva entrada en `CHANGELOG.md` y un tag `vX.Y.Z`.
- La CI corre las pruebas en Linux y Windows con Node 20 y 22.

Arquitectura, decisiones y límites de seguridad:
[`plantilla/docs/framework/ARQUITECTURA.md`](plantilla/docs/framework/ARQUITECTURA.md).
