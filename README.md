<div align="center">

# 🧭 framework-ai

**Desarrollo guiado por especificaciones para Claude Code**

Levanta requerimientos contigo, los convierte en una spec verificable y solo con tu aprobación<br>
delega el código a un implementador por repo, con revisores de solo lectura antes de cada PR.

[![Versión](https://img.shields.io/badge/versión-1.2.1-2563eb?style=for-the-badge)](CHANGELOG.md)
[![Node](https://img.shields.io/badge/node-%E2%89%A520-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org)
[![Claude Code](https://img.shields.io/badge/Claude%20Code-%E2%89%A52.1.295-d97757?style=for-the-badge)](https://code.claude.com/docs)
[![CI](https://img.shields.io/badge/CI-Linux%20%7C%20Windows-6b7280?style=for-the-badge&logo=githubactions&logoColor=white)](.github/workflows/ci.yml)

[Inicio rápido](#-inicio-rápido) · [Documentación](#-documentación) · [Actualización](#️-actualización) · [Equipo](#-para-el-equipo) · [Changelog](CHANGELOG.md)

</div>

---

## ✨ Qué resuelve

> [!IMPORTANT]
> **Nada se programa sin una spec aprobada por ti.** No es una sugerencia en un prompt: un hook bloquea la
> delegación a cualquier implementador si la tarea no pertenece a una spec aprobada y sin cambios.

| | |
|---|---|
| 🎯 **Primero el qué** | Entrevista de requerimientos por rondas; lo que nadie respondió queda como pregunta abierta, no como supuesto. |
| ✅ **Criterios verificables** | Cada requisito con criterios en formato EARS (`CUANDO … EL SISTEMA DEBE …`) y una prueba por criterio. |
| 🔒 **Reglas que se cumplen solas** | El hook `guard` protege secretos, ramas protegidas, quién escribe dónde y la compuerta de specs. Falla cerrado. |
| 🔍 **Revisión antes del PR** | Revisores de solo lectura para bugs, seguridad, migraciones, rendimiento, infraestructura, diseño y specs. |
| 🧠 **No pierde el hilo** | Un agente en Haiku lleva la bitácora; tras cada compactación, un hook vuelve a cargar el estado. |
| 🎚️ **Modelos separados** | Ningún subagente usa el modelo del orquestador; el hook lo impone, aunque se intente forzar. |
| 📐 **Reglas por repo** | `/agregar-repo` detecta cada repo y redacta sus convenciones, zonas sensibles y contratos. |
| ♻️ **Instalable y actualizable** | Un comando instala, otro actualiza sin tocar tu proyecto y `doctor` diagnostica. |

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

Detalle de cada etapa en [Flujo spec-driven](plantilla/docs/framework/SPEC-DRIVEN.md).

## 🚀 Inicio rápido

**Requisitos:** Node.js ≥ 20 · Claude Code ≥ 2.1.295 · git con acceso a este repo (es privado).

Los repos del proyecto van como carpetas hermanas del workspace:

```text
proyectos/
├── mi-workspace/   ← aquí se instala el framework y se abre Claude Code
├── api/
└── web/
```

**1. Instala**

```bash
npx github:CH4RL5/framework-ai#v1.2.1 instalar ./mi-workspace
```

> [!NOTE]
> La versión va con **`#`**, no con `@`: con `@`, npm toma la versión como nombre del repo y git falla con código 128.
> Sin `#…` se instala lo que esté en `main`.

<details>
<summary>¿Sin npx? Con <code>git clone</code></summary>

```bash
git clone git@github.com:CH4RL5/framework-ai.git
node framework-ai/bin/framework-ai.mjs instalar ./mi-workspace
```

</details>

**2. Registra tus repos desde Claude Code**

```bash
cd mi-workspace
claude        # acepta el diálogo de confianza
```

```text
/agregar-repo
```

Detecta las carpetas hermanas con git y lee de cada una stack, comando de verificación, ramas y remoto,
**sin ejecutar nada del repo**. Te pregunta solo lo dudoso, lo registra y redacta sus reglas. Reinicia la sesión al terminar.

**3. Completa y verifica**

Llena `CLAUDE.md`, corre `/constitucion` y después:

```bash
npx github:CH4RL5/framework-ai doctor .   # todo en ✓ antes de empezar
```

## 📚 Documentación

Se instala en cada workspace, en `docs/framework/`, y se actualiza con el framework.

| Página | Contenido |
|---|---|
| 🚀 [Guía rápida](plantilla/docs/framework/GUIA-RAPIDA.md) | Primeros pasos, cada pedido de principio a fin, todas las skills y comandos |
| 🔄 [Flujo spec-driven](plantilla/docs/framework/SPEC-DRIVEN.md) | Etapas, niveles, criterios EARS, aprobación y control de cambios |
| ⚙️ [Configuración](plantilla/docs/framework/CONFIGURACION.md) | Modelos, reglas por repo, revisores, producción, tracker, skills propias y plugins |
| 🏗️ [Arquitectura](plantilla/docs/framework/ARQUITECTURA.md) | Piezas, decisiones de diseño, límites de seguridad y verificación |
| 🩺 [Solución de problemas](plantilla/docs/framework/SOLUCION-PROBLEMAS.md) | Errores de instalación, mensajes de bloqueo y salida de `doctor` |
| 📄 [Spec de ejemplo](plantilla/docs/framework/ejemplo-spec/001-recuperar-contrasena/spec.md) | Una funcionalidad completa en las cuatro etapas |

## ♻️ Actualización

```bash
npx github:CH4RL5/framework-ai#v1.2.1 actualizar .            # muestra el plan, no escribe
npx github:CH4RL5/framework-ai#v1.2.1 actualizar . --aplicar  # aplica
npx github:CH4RL5/framework-ai doctor .
```

| Archivo | Qué pasa al actualizar |
|---|---|
| 🧩 Del framework, sin cambios tuyos | Se reemplaza |
| ✏️ Del framework, modificado por ti | Se conserva; la versión nueva queda como `*.framework-nuevo` |
| 🗑️ Retirado del framework | Se borra si no lo modificaste |
| 🏠 Del proyecto (`CLAUDE.md`, `ESTADO.md`, `specs/`, reglas de repos, bitácora…) | **Nunca se toca** |
| ⚙️ `.claude/settings.json` | Se fusiona: el framework actualiza sus reglas y hooks; lo tuyo se conserva |
| 🤖 Agentes implementadores | Se regeneran con la plantilla nueva si no los modificaste |

> [!WARNING]
> Con `--forzar` los archivos que modificaste se sobrescriben; lo tuyo queda respaldado como `*.local-respaldo`.

El estado instalado vive en `.claude/framework.lock.json`: súbelo al repo de tu workspace.

## 🤖 Agentes

<details>
<summary>Ver los 11 agentes y cuándo corre cada uno</summary>

| Agente | Cuándo | Herramientas | Modelo |
|---|---|---|---|
| `<parte>` (uno por repo) | Implementa una tarea de spec aprobada | Todas menos Agent; escribe solo en su carpeta | sonnet |
| `analista` | Levantamiento y diseño con código existente | Read, Grep, Glob | sonnet |
| `cronista` | Al cerrar cada paso (`/bitacora`) | Read, Glob, Grep, Write, Edit (solo `ESTADO.md` y bitácora) | haiku |
| `revisor-spec` | `/especificar`, `/disenar`, `/aprobar` | Read, Grep, Glob | sonnet · esfuerzo alto |
| `revisor-bugs` | Siempre que hay código | Read, Grep, Glob | sonnet |
| `revisor-seguridad` | Auth, tenants, dinero, entradas, IA, logs | Read, Grep, Glob | sonnet · esfuerzo alto |
| `revisor-migraciones` | Esquema, variables de entorno, contratos | Read, Grep, Glob | sonnet |
| `revisor-rendimiento` | Consultas, listados, jobs, caché | Read, Grep, Glob | sonnet |
| `revisor-infra` | Docker, CI/CD, IaC, proxy | Read, Grep, Glob | sonnet |
| `revisor-diseno` | UI, estilos, textos | Read, Grep, Glob | sonnet |
| `auditor-pentest` | Periódico, repo completo | Read, Grep, Glob, WebSearch | sonnet · esfuerzo alto |

El orquestador (tu sesión) va en **opus**. La política se cambia en [Configuración › Modelos](plantilla/docs/framework/CONFIGURACION.md#modelos).

</details>

## 👥 Para el equipo

| Qué | Cómo |
|---|---|
| Compartir el workspace | Súbelo a git, menos `.claude/settings.local.json` y los diffs de `.revisiones/` (ya están en `.gitignore`). Incluye `.claude/framework.lock.json`. |
| Incorporar a alguien | Clona el workspace y los repos hermanos, acepta la confianza en Claude Code, `/model opus` y `doctor`. |
| Actualizar | Tras cada release: `actualizar . --aplicar` con la versión fija, luego `doctor`. |
| Proponer cambios al framework | PR a este repo; ver [CONTRIBUTING.md](CONTRIBUTING.md). Los cambios al hook los revisa quien aparece en [CODEOWNERS](.github/CODEOWNERS). |

## 🛠️ Desarrollo del framework

<details>
<summary>Estructura del repo, pruebas y versionado</summary>

```text
bin/framework-ai.mjs     punto de entrada del CLI
lib/cli.mjs              instalar · actualizar · version · doctor
lib/instalador.mjs       plan de instalación y actualización, fusión de settings, modelos, lock
lib/doctor.mjs           diagnóstico de un workspace
test/                    pruebas del instalador, del paquete y de la documentación
plantilla/               lo que se instala en cada workspace (con sus propias pruebas)
├── .claude/             rules/framework · hooks · skills · agents · settings.json
├── scripts/             spec · modelos · detectar-repo · agregar-repo · verificar-plantilla (+ lib)
├── plantillas/          spec · constitución · brief · agente implementador · reglas de repo
└── docs/framework/      documentación que se instala en cada workspace
```

```bash
npm test   # instalador, paquete vía npm exec, enlaces de la documentación y pruebas de la plantilla
```

| Versión | Cuándo |
|---|---|
| **Mayor** | Un workspace necesita migrar a mano (formato de spec, `workspace.json` o lock) |
| **Menor** | Funcionalidad nueva compatible |
| **Parche** | Correcciones y documentación |

Cada versión lleva entrada en el [CHANGELOG](CHANGELOG.md) y una release con su etiqueta `vX.Y.Z`.

</details>

---

<div align="center">
<sub>Decisiones y límites de seguridad: <a href="plantilla/docs/framework/ARQUITECTURA.md">Arquitectura</a> · Problemas: <a href="plantilla/docs/framework/SOLUCION-PROBLEMAS.md">Solución de problemas</a></sub>
</div>
