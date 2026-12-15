# ⚙️ Configuración

> [📚 Documentación](README.md) › Configuración

Cómo ajustar el framework a tu proyecto sin perder los cambios al actualizar. Regla general: **lo tuyo va en
archivos del proyecto**; los archivos del framework se reemplazan en cada actualización.

---

## Qué se configura y dónde

| Qué | Archivo | Cómo se cambia |
|---|---|---|
| Descripción del proyecto y tracker | `CLAUDE.md` | A mano |
| Repos registrados | `.claude/workspace.json` → `repos` | `/agregar-repo` (nunca a mano) |
| Reglas de cada repo | `.claude/rules/repos/<parte>.md` | `/agregar-repo` las redacta; después, a mano |
| Matriz de revisores | `CLAUDE.md` → sección *Revisores* | A mano |
| Política de modelos | `.claude/workspace.json` → `modelos` | A mano + `node scripts/modelos.mjs --aplicar` |
| Principios del proyecto | `docs/constitucion.md` | `/constitucion` |
| Antecedentes de seguridad | `docs/antecedentes-seguridad.md` | A mano, cuando un hallazgo se repita |
| Permisos propios | `.claude/settings.json` | A mano; se conservan al actualizar |
| Permisos personales | `.claude/settings.local.json` | A mano; no se sube a git |

## Modelos

| Rol | Modelo por defecto | Clave en `workspace.json → modelos` |
|---|---|---|
| Orquestador (tu sesión) | `opus` | `orquestador` (también `settings.json → model`) |
| Implementadores | `sonnet` | `implementador`, o por repo con `/agregar-repo` / `--modelo` |
| Revisores y analista | `sonnet` · seguridad, spec y pentest con esfuerzo alto | `revisor`, o por agente en `porAgente` |
| Cronista | `haiku` | `cronista` |

```json
"modelos": {
  "orquestador": "opus",
  "implementador": "sonnet",
  "revisor": "sonnet",
  "cronista": "haiku",
  "porAgente": { "revisor-seguridad": "fable" }
}
```

```bash
node scripts/modelos.mjs            # política y modelo actual de cada agente
node scripts/modelos.mjs --aplicar  # escribe la política en los agentes y en settings.json
```

> [!IMPORTANT]
> Ningún subagente puede usar el modelo del orquestador: el hook bloquea la invocación aunque se intente forzar con
> el parámetro `model`. Los agentes integrados de Claude Code (general-purpose, Explore, Plan) heredan el modelo de
> la sesión, así que necesitan `model` explícito.

> [!NOTE]
> `settings.json → model` solo fija el modelo al iniciar. Si cambias con `/model` a mitad de sesión, el framework no
> lo detecta; al iniciar la siguiente sesión te avisa si no es el del orquestador.

## Reglas por repo

`/agregar-repo` crea `.claude/rules/repos/<parte>.md`. Claude Code lo carga en cada sesión y en cada subagente.

| Sección | Para qué | Quién decide |
|---|---|---|
| Stack, verificación, ramas, modelo | Datos del registro | Detectados y confirmados por ti |
| Convenciones | Lo que el implementador debe respetar | Propuesto desde el README y el CLAUDE.md del repo |
| Zonas sensibles | Rutas que exigen un revisor obligatorio | **Tú** |
| Prohibido | Una violación es al menos un hallazgo **Alto** | **Tú** |
| Contratos con otras partes | Qué no puede romperse y quién lo consume | Propuesto; tú confirmas |

> [!TIP]
> Mantén cada archivo en menos de 40 líneas: se carga siempre. El detalle técnico vive en el `CLAUDE.md` del propio repo.

## Revisores

`/revisar-rama` elige revisores con la matriz de `CLAUDE.md` más los obligatorios de las zonas sensibles del repo.

| Revisor | Corre cuando el diff toca… |
|---|---|
| `revisor-bugs` | Cualquier código (siempre) |
| `revisor-seguridad` | Auth, roles, multi-tenant, dinero, entradas externas, SQL crudo, salida de IA, logs |
| `revisor-migraciones` | Migraciones, esquema, variables de entorno, contratos entre partes |
| `revisor-rendimiento` | Consultas, listados, jobs y colas, caché, carga de datos en UI |
| `revisor-infra` | Dockerfile, compose, CI/CD, IaC, proxy, scripts de despliegue |
| `revisor-diseno` | Componentes, estilos, textos visibles |
| `auditor-pentest` | Periódico o antes de un release mayor (no por PR) |

Severidad común: **Crítica** y **Alta** bloquean el PR (Alta, salvo riesgo aceptado por escrito); **Media** se
corrige o se abre ticket; **Baja** queda a tu criterio.

## Quién ejecuta producción

Por defecto, **siempre tú**: despliegues, servidores, credenciales, pagos y SQL de escritura. Los subagentes
preparan, prueban y entregan. Si tu equipo tiene despliegue continuo, escribe en `CLAUDE.md` la regla que lo
reemplaza: el `CLAUDE.md` del proyecto manda sobre la regla general.

## Tracker de tickets

El bloque *Tracker* de `CLAUDE.md` es opcional; bórralo si no usas uno. Con un MCP de tracker (Jira, Linear),
agrega a `permissions.deny` sus herramientas de transición o borrado y a `ask` las de crear o comentar. Los nombres
exactos se ven con `/mcp`.

## Skills propias

Crea `.claude/skills/<nombre>/SKILL.md` en el workspace:

```markdown
---
name: mi-skill
description: Qué hace y cuándo usarla, en una frase.
---
# /mi-skill

Pasos concretos…
```

- El instalador solo administra los archivos del framework: tu skill **no se toca** al actualizar.
- `verificar-plantilla` revisa que `name` coincida con la carpeta y que haya `description`.
- No uses el nombre de una skill del framework (`revisar`, `delegar`, `aprobar`…).

## Plugins de terceros

> [!CAUTION]
> Un plugin puede traer hooks, MCP y agentes que ven todo lo que hace Claude. Antes de usarlo en un proyecto de
> cliente, revisa a dónde envía los datos.

| Revisa | Por qué |
|---|---|
| Qué hooks registra y qué captura | Si registra lecturas y salidas de herramientas, puede capturar código y datos personales |
| A dónde envía los datos | Un servicio externo o la llave de otro proveedor saca información del proyecto |
| Qué modelo usa | El control de modelos del framework solo cubre subagentes, no procesos de un plugin |
| Si inyecta contexto al iniciar | Puede duplicar o contradecir el estado que inyecta el framework |
| Telemetría y sincronización | Desactívalas si el plugin lo permite |

Recomendación: pruébalo como plugin **personal** en un proyecto propio antes de proponerlo al equipo. Para memoria
entre sesiones, el framework ya trae el cronista y la bitácora, versionados en git y compartidos con el equipo.

---

<sub>← [🔄 Flujo spec-driven](SPEC-DRIVEN.md) · [📚 Índice](README.md) · Siguiente: [🏗️ Arquitectura](ARQUITECTURA.md) →</sub>
