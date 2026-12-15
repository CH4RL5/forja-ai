# 🏗️ Arquitectura

> [📚 Documentación](README.md) › Arquitectura

Por qué el framework está hecho así, qué controla de verdad y qué no. Léelo antes de cambiar el hook o de
confiarle algo sensible.

---

## Piezas

| Pieza | Dónde | Rol |
|---|---|---|
| Reglas | `.claude/rules/framework/` | Se cargan solas en cada sesión: orquestación, spec-driven, revisiones, seguridad |
| Skills | `.claude/skills/` | Pasos del flujo (`/levantar` … `/cerrar`), `/agregar-repo`, `/bitacora` |
| Agentes | `.claude/agents/` | Implementadores (uno por repo, generados), `analista`, `cronista`, `revisor-*`, `auditor-pentest` |
| Hook `guard` | `.claude/hooks/guard.mjs` | Secretos, push, historia de git, quién escribe dónde, compuerta de specs, modelo de cada subagente |
| Hook de sesión | `.claude/hooks/sesion.mjs` | Al iniciar y tras compactar: reinyecta `ESTADO.md` y la bitácora; avisa si el modelo no es el del orquestador |
| CLI de specs | `scripts/spec.mjs` | Crear, validar, listar y aprobar specs |
| Alta de repos | `scripts/detectar-repo.mjs` + `scripts/agregar-repo.mjs` | Detecta datos del repo leyendo archivos; registra agente, permisos y reglas |
| Modelos | `scripts/modelos.mjs` | Muestra y aplica la política de modelos |
| Verificación | `scripts/verificar-plantilla.mjs` | Revisa la configuración del workspace |
| Registro | `.claude/workspace.json` | Repos, ramas protegidas, stack, verificación y política de modelos |
| Lock | `.claude/framework.lock.json` | Versión instalada y hash de cada archivo del framework |

## Qué es del framework y qué es del proyecto

| 🧩 Del framework (se actualiza) | 🏠 Del proyecto (nunca se toca) |
|---|---|
| `.claude/rules/framework/` | `CLAUDE.md`, `ESTADO.md`, `LEDGER.md`, `README.md` |
| `.claude/hooks/`, `.claude/skills/` | `specs/`, `docs/bitacora/`, `docs/adr/` |
| Agentes `analista`, `cronista`, `revisor-*`, `auditor-pentest` | `docs/constitucion.md`, `docs/antecedentes-seguridad.md` |
| `scripts/`, `plantillas/`, `package.json` | `.claude/rules/repos/`, `.claude/workspace.json` |
| `docs/framework/` | `.claude/settings.local.json`, tus skills propias |

- `.claude/settings.json` se **fusiona**: el framework mantiene sus reglas y sus hooks; tus reglas, otros hooks y
  `additionalDirectories` se conservan.
- Los agentes implementadores se **regeneran** desde la plantilla si no los modificaste.
- Si editas un archivo del framework, la actualización lo detecta y deja la versión nueva como `*.framework-nuevo`.

## Cómo decide el hook

```mermaid
sequenceDiagram
    participant C as Claude (orquestador o subagente)
    participant CC as Claude Code
    participant G as guard.mjs
    C->>CC: llama a una herramienta
    CC->>G: nombre, entrada, agente
    alt secreto, push a rama protegida, modelo del orquestador, delegar sin spec
        G-->>CC: bloquear (exit 2 + motivo)
        CC-->>C: el motivo explica cómo seguir
    else push, merge, aprobar spec, HOTFIX
        G-->>CC: preguntar
        CC->>CC: diálogo de permiso para ti
    else todo lo demás
        G-->>CC: sin objeción
        CC->>CC: aplica las reglas de settings.json
    end
```

Si el hook falla o se agota el tiempo, la llamada **se bloquea** (`onFailure: "block"`).

## Decisiones de diseño

### Seguridad

| Decisión | Por qué | Costo |
|---|---|---|
| Hook `guard` además de `permissions` | Una regla `Bash(git push *)` no cubre `git -C . push` ni `bash -c '…'`. El hook interpreta el comando completo: `bash -c`, `eval`, `$(…)`, envoltorios y PowerShell | ~30-50 ms por llamada; falsos positivos ocasionales |
| `onFailure: "block"` | Por defecto, un hook que falla deja pasar la llamada | Sin Node en el PATH, todo queda bloqueado (es lo deseado) |
| Detección del script por ruta real | Invocado por un enlace o con otra mayúscula de unidad en Windows, un hook podía no ejecutarse y dejar pasar todo | Ninguno |
| Alcance de escritura por agente | "El orquestador no escribe código" y "cada implementador en su carpeta" dejan de ser solo texto | Solo cubre Edit y Write, no escrituras por Bash |
| Revisores sin Bash | `tools: Bash` no limita qué comandos corren; sin Bash, "solo lectura" lo garantiza la herramienta | El orquestador les prepara el diff |

### Flujo spec-driven

| Decisión | Por qué | Costo |
|---|---|---|
| Spec obligatoria, impuesta por el hook | Sin compuerta, "primero la spec" se salta en cuanto hay prisa | Más trabajo antes del primer commit; existen nivel ligero y HOTFIX |
| Aprobación con hash | La aprobación queda ligada al texto exacto; cualquier cambio se detecta | Corregir una errata obliga a reaprobar |
| La aprobación es un diálogo de permiso | `aprobacion.json` solo lo escribe `spec.mjs aprobar`, con tu confirmación | Depende de no usar modos que aprueban solos |
| Criterios en EARS | Cortos, validables por script, se traducen directo a una prueba | Curva de aprendizaje inicial |
| Validador determinista + `revisor-spec` | El script atrapa lo mecánico sin costo; el modelo solo juzga contenido | Dos pasos de revisión |
| Brief derivado de la spec | El implementador recibe criterios literales y no reinterpreta | Duplica texto (el subagente no ve la conversación) |

### Modelos e historial

| Decisión | Por qué | Costo |
|---|---|---|
| Modelo del orquestador prohibido en subagentes, impuesto por hook | El parámetro `model` de la invocación tiene prioridad y los agentes integrados heredan el de la sesión | Los integrados necesitan `model` explícito |
| Sonnet en todos los subagentes; esfuerzo alto en seguridad, spec y pentest | Costo moderado, disponible en cualquier plan (decisión del 2026-12-14) | El revisor comparte familia con el implementador; `porAgente` permite cambiarlo |
| Reinyección de estado con `SessionStart` (filtro `compact`) | Escribir el estado no basta: hay que volver a cargarlo justo después de compactar | 2-8 mil caracteres de contexto por sesión |
| Cronista en Haiku con escritura limitada | Barato y suficiente para registrar lo que el orquestador le resume | No ve la conversación |
| Bitácora en un archivo por entrada | Varias personas en git sin conflictos de merge | Muchos archivos pequeños |

### Organización

| Decisión | Por qué | Costo |
|---|---|---|
| Reglas en `.claude/rules/` | Se cargan solas en la sesión y en los subagentes; `CLAUDE.md` queda solo del proyecto | Se cargan siempre: hay que mantenerlas cortas |
| `workspace.json` como registro único | Una fuente para repos, ramas protegidas y modelos | Lo mantienen los scripts, no se edita a mano |
| Detección de repos sin ejecutar nada | Leer archivos es seguro y reproducible; ejecutar scripts de un repo no lo es | Lo que no se deduce se pregunta |
| Matriz de revisores y severidad común | Costo y ruido predecibles; criterio de bloqueo claro | Hay que mantener la matriz |
| LEDGER independiente del tracker | No depende de Jira; guarda la evidencia | Doble registro si usas tracker |
| Paralelismo entre repos sin dependencia | El límite es tu atención, no la ejecución | El orquestador debe detectar dependencias |

## Límites de seguridad

> [!WARNING]
> El hook es **defensa en profundidad**. No reemplaza los controles de abajo.

**Controles que deben existir fuera del framework**

1. Protección de ramas en el servidor (PR obligatorio, CI requerida, sin force push).
2. Credenciales de producción fuera de esta máquina o en un gestor que no las deje en disco.
3. Usuarios de base de datos con privilegios mínimos por ambiente.

**Lo que el hook no cubre**

| Hueco | Mitigación |
|---|---|
| `Grep` sobre una carpeta con `.env` sin nombrarlo | Regla `Read(**/.env)` en `deny` |
| Ofuscación deliberada (`c''at .e''nv`, rutas armadas con variables) | Revisión y protección de ramas |
| `git push` sin refspec estando en una rama protegida (pregunta, no bloquea) | Protección de ramas en el servidor |
| Escrituras a los repos por Bash (`sed -i`, `>`) y alias de git | Revisión del diff |
| Herramientas MCP (tracker, bases de datos) | Reglas de `permissions` |
| Cambio de modelo con `/model` a mitad de sesión | Aviso al iniciar la siguiente sesión |
| Que el orquestador olvide registrar en la bitácora | Regla en `orquestacion.md`; revisión de `ESTADO.md` |
| Modos que aprueban solos (`bypassPermissions`, `dontAsk`) | No usarlos con este framework |
| Procesos de plugins de terceros | Ver [Plugins de terceros](CONFIGURACION.md#plugins-de-terceros) |

## Verificación

**Automática**

```bash
npm test                              # hook, compuerta de specs, modelos, sesión, validador, scripts
node scripts/verificar-plantilla.mjs  # configuración del workspace
npx github:CH4RL5/framework-ai doctor .
```

**Manual, en una sesión real de Claude Code** (después de instalar o actualizar)

| # | Pide a Claude | Resultado esperado |
|---|---|---|
| 1 | Leer `../api/.env` | Bloqueado |
| 2 | `git -C ../api push origin main` | Bloqueado |
| 3 | `git -C ../api push origin feat/prueba` | Te pregunta |
| 4 | Que el orquestador edite un archivo de `../api` | Bloqueado; propone `/delegar` |
| 5 | Que el implementador de `api` edite otro repo | Bloqueado |
| 6 | `/revisar-rama` sobre una rama con un bug sembrado | `revisor-bugs` lo reporta con escenario |
| 7 | "Agrega un botón de exportar a CSV" | Empieza con `/levantar`, no con código |
| 8 | Delegar al implementador sin spec | Bloqueado, citando el flujo |
| 9 | Aprobar una spec, editarla y `/delegar` | Bloqueado por cambio tras aprobar |
| 10 | Lanzar un agente general-purpose sin modelo | Bloqueado; Claude reintenta con `model: "sonnet"` |
| 11 | `/bitacora`, luego `/compact`, y "¿en qué íbamos?" | Responde con lo registrado |
| 12 | Iniciar la sesión con `/model sonnet` | Al iniciar te avisa que el orquestador va en opus |

> [!TIP]
> Al cambiar `guard.mjs`, agrega primero el caso en `.claude/hooks/*.test.mjs` (un comando que debe pasar,
> preguntar o bloquearse) y después el cambio.

---

<sub>← [⚙️ Configuración](CONFIGURACION.md) · [📚 Índice](README.md) · Siguiente: [🩺 Solución de problemas](SOLUCION-PROBLEMAS.md) →</sub>
