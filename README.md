<div align="center">

# 🧭 framework-ai

**Desarrollo guiado por especificaciones para Claude Code**

Levanta requerimientos contigo, los convierte en una spec verificable y solo con tu aprobación<br>
delega el código a un implementador por repo, con revisores de solo lectura antes de cada PR.

[![Versión](https://img.shields.io/badge/versión-1.2.0-2563eb?style=for-the-badge)](CHANGELOG.md)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-%E2%89%A52.1.295-d97757?style=for-the-badge)](https://code.claude.com/docs)
[![CI](https://img.shields.io/badge/CI-Linux%20%7C%20Windows-6b7280?style=for-the-badge&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

[Instalación](#-instalación) · [Cómo se trabaja](#-cómo-se-trabaja) · [Actualización](#️-actualización) · [Guía rápida](plantilla/docs/framework/GUIA-RAPIDA.md) · [Arquitectura](plantilla/docs/framework/ARQUITECTURA.md) · [Changelog](CHANGELOG.md)

</div>

---

## ✨ Por qué

> [!IMPORTANT]
> **Nada se programa sin una spec aprobada por ti.** No es una sugerencia en un prompt: un hook bloquea
> la delegación a cualquier implementador si la tarea no pertenece a una spec aprobada y sin cambios.

| | |
|---|---|
| 🎯 **Primero el qué** | Entrevista de requerimientos por rondas; lo que nadie respondió queda como pregunta abierta, no como supuesto. |
| ✅ **Criterios verificables** | Cada requisito con criterios de aceptación en formato EARS (`CUANDO … EL SISTEMA DEBE …`) y una prueba por criterio. |
| 🔒 **Reglas que se cumplen solas** | El hook `guard` protege secretos, ramas protegidas, quién escribe dónde y la compuerta de specs. Falla cerrado. |
| 🔍 **Revisión antes del PR** | Revisores de solo lectura para bugs, seguridad, migraciones, rendimiento, infraestructura, diseño y specs. |
| 🧠 **No pierde el hilo** | Un agente en Haiku lleva la bitácora y el estado; tras cada compactación, un hook los vuelve a cargar. |
| 🎚️ **Modelos separados** | Ningún subagente usa el modelo del orquestador; el hook lo impone, aunque se intente forzar. |
| 📐 **Reglas por repo** | Convenciones, zonas sensibles, prohibido y contratos de cada repo, cargados en cada sesión y subagente. |
| ♻️ **Instalable y actualizable** | Un comando instala, otro actualiza sin tocar tu proyecto y `doctor` diagnostica la instalación. |

## 🔄 Cómo se trabaja

```mermaid
flowchart LR
    P([Pedido]) --> L["/levantar"]
    L --> E["/especificar"]
    E --> D["/disenar"]
    D --> T["/desglosar"]
    T --> A{{"/aprobar<br/>tú decides"}}
    A -->|aprobada| G["/delegar"]
    G --> I["Implementador<br/>rama + pruebas"]
    I --> R[Revisores]
    R --> PR([PR a staging])

    classDef tu fill:#fef3c7,stroke:#d97706,color:#78350f
    classDef bot fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b
    class A tu
    class L,E,D,T,G bot
```

| Etapa | Produce | Avanza cuando |
|---|---|---|
| `/levantar` | `requisitos.md` | No quedan preguntas abiertas |
| `/especificar` | `spec.md` | Criterios EARS válidos y `revisor-spec` sin bloqueantes |
| `/disenar` | `diseno.md` | Cada criterio tiene su estrategia de prueba |
| `/desglosar` | `tareas.md` | Todo criterio y requisito no funcional está cubierto por una tarea |
| `/aprobar` | `aprobacion.json` | **Tú confirmas**; se guarda el hash de cada archivo |
| `/delegar` | Rama con pruebas | El hook verifica spec aprobada, sin cambios y del repo correcto |

> [!TIP]
> Para cambios chicos o bugs claros existe el nivel **ligero** (solo spec y tareas). Para emergencias en
> producción, **HOTFIX** pide tu confirmación y la spec se registra después.

## 📦 Instalación

**Requisitos:** Node.js ≥ 20 · Claude Code ≥ 2.1.295 · git con acceso a este repo (es privado).

Los repos del proyecto deben ser carpetas hermanas del workspace:

```text
proyectos/
├── mi-workspace/   ← aquí se instala el framework y se abre Claude Code
├── api/
└── web/
```

**1. Instala**

```bash
npx github:CH4RL5/framework-ai#v1.2.0 instalar ./mi-workspace
```

> [!NOTE]
> La versión va con **`#`** (`github:CH4RL5/framework-ai#v1.2.0`), no con `@`: con `@` npm toma la versión como
> nombre del repo y git falla con código 128. Sin `#…` se instala lo que esté en `main`.

<details>
<summary>¿Sin npx? Con <code>git clone</code></summary>

```bash
git clone git@github.com:CH4RL5/framework-ai.git
node framework-ai/bin/framework-ai.mjs instalar ./mi-workspace
```

</details>

**2. Abre Claude Code y registra tus repos**

```bash
cd mi-workspace
claude        # acepta el diálogo de confianza
```

Dentro de Claude Code:

```text
/agregar-repo
```

Detecta las carpetas hermanas con git y, por cada repo, lee stack, gestor de paquetes, comando de verificación,
ramas y remoto **sin ejecutar nada del repo**. Te pregunta solo lo dudoso, lo registra y redacta sus reglas
(`.claude/rules/repos/<parte>.md`) para que las confirmes. Reinicia la sesión al terminar.

<details>
<summary>¿Sin Claude Code? Registro manual</summary>

```bash
node scripts/detectar-repo.mjs api            # muestra lo detectado (JSON)
node scripts/agregar-repo.mjs --parte backend --carpeta api \
  --stack "NestJS 10 + Postgres 16" --verificar "npm run typecheck && npm test" \
  --staging staging --prod main
```

</details>

**3. Completa y diagnostica**

Llena `CLAUDE.md` (qué es el proyecto), corre `/constitucion` y verifica:

```bash
npx github:CH4RL5/framework-ai doctor .   # todo en ✓ antes de empezar
```

> [!NOTE]
> Se puede instalar sobre un workspace existente: no pisa tus archivos. Si un archivo del framework ya
> existe con otro contenido, la versión del framework queda al lado como `*.framework-nuevo`.

## ♻️ Actualización

```bash
npx github:CH4RL5/framework-ai actualizar .             # muestra el plan, no escribe
npx github:CH4RL5/framework-ai actualizar . --aplicar   # aplica
npx github:CH4RL5/framework-ai#v1.2.0 actualizar .      # una versión concreta
```

| Archivo | Qué pasa al actualizar |
|---|---|
| 🧩 Del framework, sin cambios tuyos | Se reemplaza |
| ✏️ Del framework, modificado por ti | Se conserva; la versión nueva queda como `*.framework-nuevo` |
| 🗑️ Retirado del framework | Se borra si no lo modificaste |
| 🏠 Del proyecto (`CLAUDE.md`, `ESTADO.md`, `LEDGER.md`, `specs/`, constitución, ADRs) | **Nunca se toca** |
| ⚙️ `.claude/settings.json` | Se fusiona: el framework actualiza sus reglas y su hook; lo tuyo se conserva |
| 🤖 Agentes implementadores generados | Se regeneran con la plantilla nueva si no los modificaste |

> [!WARNING]
> Con `--forzar` los archivos que modificaste se sobrescriben. Lo tuyo queda respaldado como `*.local-respaldo`.

El estado instalado vive en `.claude/framework.lock.json`: súbelo al repo de tu workspace.

## 🎚️ Modelos

| Rol | Modelo | Dónde se define |
|---|---|---|
| Orquestador (tu sesión) | `opus` | `workspace.json → modelos.orquestador` (y `settings.json → model`) |
| Implementadores | `sonnet` | `modelos.implementador`, o por repo con `agregar-repo --modelo` |
| Revisores y analista | `sonnet` (seguridad, spec y pentest con esfuerzo alto) | `modelos.revisor`, o por agente en `modelos.porAgente` |
| Cronista | `haiku` | `modelos.cronista` |

> [!IMPORTANT]
> Ningún subagente puede correr con el modelo del orquestador. El hook calcula el modelo efectivo de cada
> invocación (parámetro `model` → `model:` del agente → modelo heredado) y bloquea si coincide. Los agentes
> integrados de Claude Code (general-purpose, Explore, Plan) heredan el modelo de la sesión, así que necesitan `model` explícito.

```bash
node scripts/modelos.mjs            # muestra la política y el modelo de cada agente
node scripts/modelos.mjs --aplicar  # escribe en cada agente lo que dice la política
```

## 🧠 Historial que sobrevive a la compactación

```mermaid
flowchart LR
    O[Orquestador cierra un paso] -->|/bitacora| C["cronista (haiku)"]
    C --> B[("docs/bitacora/<br/>+ ESTADO.md")]
    K[Compactación o nueva sesión] --> H[[Hook SessionStart]]
    B --> H
    H -->|reinyecta estado| O
```

- El **cronista** escribe una entrada por paso en `docs/bitacora/` (un archivo por entrada, sin conflictos en git) y mantiene `ESTADO.md`. El hook solo le permite escribir ahí.
- El **hook de sesión** carga `ESTADO.md` y las últimas 3 entradas al abrir Claude Code y justo después de cada compactación. También avisa si la sesión no corre con el modelo del orquestador.

## 📐 Reglas por repo

`/agregar-repo` (o `agregar-repo` a mano) crea `.claude/rules/repos/<parte>.md`, que es archivo del proyecto y el framework nunca sobrescribe:

| Sección | Para qué |
|---|---|
| Stack, verificación, ramas, modelo | Datos del registro, para que el orquestador no tenga que adivinar |
| Convenciones | Lo que el implementador debe respetar |
| Zonas sensibles | Rutas que exigen un revisor obligatorio en `/revisar-rama` |
| Prohibido | Una violación es como mínimo un hallazgo **Alto** |
| Contratos con otras partes | Qué no puede romperse y quién lo consume |

Claude Code las carga en cada sesión y en cada subagente, así que conviene que no pasen de unas 40 líneas.

## 🤖 Agentes

<details>
<summary>Ver los 11 agentes y cuándo corre cada uno</summary>

| Agente | Cuándo | Herramientas | Modelo |
|---|---|---|---|
| `<parte>` (uno por repo) | Implementa una tarea de spec aprobada | Todas menos Agent; escribe solo en su carpeta | sonnet |
| `analista` | Levantamiento y diseño con código existente | Read, Grep, Glob | sonnet |
| `cronista` | Al cerrar cada paso (`/bitacora`) | Read, Glob, Grep, Write, Edit (solo ESTADO.md y bitácora) | haiku |
| `revisor-spec` | `/especificar`, `/disenar`, `/aprobar` | Read, Grep, Glob | sonnet · esfuerzo alto |
| `revisor-bugs` | Siempre que hay código | Read, Grep, Glob | sonnet |
| `revisor-seguridad` | Auth, tenants, dinero, entradas, IA, logs | Read, Grep, Glob | sonnet · esfuerzo alto |
| `revisor-migraciones` | Esquema, variables de entorno, contratos | Read, Grep, Glob | sonnet |
| `revisor-rendimiento` | Consultas, listados, jobs, caché | Read, Grep, Glob | sonnet |
| `revisor-infra` | Docker, CI/CD, IaC, proxy | Read, Grep, Glob | sonnet |
| `revisor-diseno` | UI, estilos, textos | Read, Grep, Glob | sonnet |
| `auditor-pentest` | Periódico, repo completo | Read, Grep, Glob, WebSearch | sonnet · esfuerzo alto |

</details>

## 🗂️ Estructura del repo

<details>
<summary>Ver estructura</summary>

```text
bin/framework-ai.mjs     CLI: instalar · actualizar · version · doctor
lib/instalador.mjs       plan de instalación y actualización, fusión de settings, modelos, lock
lib/doctor.mjs           diagnóstico de un workspace
test/                    pruebas del instalador
plantilla/               lo que se instala en cada workspace (con sus propias pruebas)
├── .claude/             rules/framework · hooks (guard, sesion) · skills · agents · settings.json
├── scripts/             spec · modelos · agregar-repo · verificar-plantilla (+ lib)
├── plantillas/          spec · constitución · brief · agente implementador · reglas de repo
└── docs/framework/      GUIA-RAPIDA · ARQUITECTURA · ejemplo-spec
CHANGELOG.md
```

</details>

## 👥 Para el equipo

- **Workspace compartido en git:** sube todo menos `.claude/settings.local.json` y los diffs de `.revisiones/` (ya están en el `.gitignore`). Sube `.claude/framework.lock.json`.
- **Cada persona** corre `doctor` al clonar el workspace y abre Claude Code con `/model opus`.
- **Cambios al framework:** por PR a este repo; ver [CONTRIBUTING.md](CONTRIBUTING.md). Los cambios al hook requieren revisión de quien aparece en CODEOWNERS.
- **Actualizar los workspaces:** después de cada release, `npx github:CH4RL5/framework-ai#vX.Y.Z actualizar . --aplicar` y luego `doctor`.

## 🛠️ Desarrollo del framework

```bash
npm test   # instalador + pruebas de la plantilla (hook, validador de specs, scripts)
```

- Todo archivo nuevo en `plantilla/` es del framework, salvo que se agregue a `SEMILLAS` en `lib/instalador.mjs`.
- Cambios al hook: primero el caso de prueba en `plantilla/.claude/hooks/*.test.mjs` (pasa, pregunta o bloquea), después el código.
- La CI corre las pruebas en Linux y Windows con Node 20 y 22, y hace una instalación de prueba.

<details>
<summary>Versionado</summary>

Versionado semántico; cada versión lleva entrada en el [CHANGELOG](CHANGELOG.md) y una release con su etiqueta `vX.Y.Z`.

| Tipo | Cuándo |
|---|---|
| **Mayor** | Un workspace necesita migrar a mano (formato de spec, de `workspace.json` o del lock) |
| **Menor** | Funcionalidad nueva compatible |
| **Parche** | Correcciones |

</details>

---

<div align="center">
<sub>Decisiones, límites de seguridad y qué adaptar: <a href="plantilla/docs/framework/ARQUITECTURA.md">ARQUITECTURA.md</a></sub>
</div>
