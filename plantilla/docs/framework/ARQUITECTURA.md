# Arquitectura del framework

> Documento del framework (se reemplaza al actualizar). Explica por qué está hecho así, qué
> controla de verdad y qué no. Para usarlo día a día: `GUIA-RAPIDA.md`.

## Piezas
| Pieza | Dónde | Rol |
|-------|-------|-----|
| Reglas | `.claude/rules/framework/` | Se cargan solas en cada sesión: orquestación, flujo spec-driven, revisiones, seguridad |
| Skills | `.claude/skills/` | Pasos del flujo (`/levantar` … `/cerrar`) |
| Agentes | `.claude/agents/` | Implementador por repo (generado), `analista`, `revisor-*`, `auditor-pentest` |
| Hook `guard` | `.claude/hooks/guard.mjs` | Política ejecutable: secretos, push, historia, quién escribe dónde, compuerta de specs, modelo de cada subagente |
| Hook de sesión | `.claude/hooks/sesion.mjs` | Al iniciar y tras compactar: reinyecta ESTADO.md y la bitácora; avisa si el modelo no es el del orquestador |
| Cronista | `.claude/agents/cronista.md` + `/bitacora` | Haiku; escribe la bitácora y mantiene ESTADO.md |
| Reglas por repo | `.claude/rules/repos/<parte>.md` | Convenciones, zonas sensibles, prohibido y contratos de cada repo |
| Alta de repos | `/agregar-repo` + `scripts/detectar-repo.mjs` | Detecta stack, verificación, ramas y remoto leyendo archivos (sin ejecutar el repo); el usuario confirma |
| Política de modelos | `workspace.json` → `modelos` + `scripts/modelos.mjs` | Qué modelo usa cada rol; nunca el del orquestador en un subagente |
| CLI de specs | `scripts/spec.mjs` + `scripts/lib/spec.mjs` | Crear, validar, listar y aprobar specs |
| Registro | `.claude/workspace.json` | Repos, carpetas, ramas protegidas, stack y verificación de cada implementador |
| Lock | `.claude/framework.lock.json` | Versión instalada y hash de cada archivo del framework |

## Qué es del framework y qué es del proyecto
| Del framework (se actualiza) | Del proyecto (nunca se toca) |
|------------------------------|------------------------------|
| `.claude/rules/framework/`, `.claude/hooks/`, `.claude/skills/`, agentes `analista`, `revisor-*`, `auditor-pentest`, `scripts/`, `plantillas/`, `docs/framework/`, `package.json` | `CLAUDE.md`, `ESTADO.md`, `LEDGER.md`, `README.md`, `specs/`, `docs/constitucion.md`, `docs/adr/`, `docs/antecedentes-seguridad.md`, `docs/bitacora/`, `.claude/rules/repos/`, `.claude/workspace.json`, `.claude/settings.local.json` |

`settings.json` se fusiona: el framework mantiene sus reglas y su hook; tus reglas, otros hooks y
`additionalDirectories` se conservan. Los agentes implementadores se regeneran desde la plantilla si
no los modificaste.

Para adaptar algo del framework sin perderlo al actualizar: ponlo en `CLAUDE.md` o en un archivo
propio de `.claude/rules/` fuera de `framework/`. Si editas un archivo del framework, la siguiente
actualización lo detecta y deja la versión nueva como `*.framework-nuevo` para que fusiones a mano.

## Decisiones de diseño y trade-offs

| Decisión | Por qué | Costo |
|----------|---------|-------|
| **Modelo del orquestador prohibido en subagentes, impuesto por hook** | El `model:` del agente no basta: el parámetro `model` de la invocación tiene prioridad y los agentes integrados heredan el modelo de la sesión. El hook calcula el modelo efectivo y bloquea. | Los agentes integrados (general-purpose, Explore, Plan) necesitan `model` explícito; la primera vez Claude recibe un bloqueo y reintenta. |
| **Sonnet en todos los subagentes; esfuerzo alto en los críticos** | Costo moderado y disponible en cualquier plan. Decisión del usuario (2026-12-14). | El revisor usa la misma familia que el implementador. Para más independencia: `porAgente` → `fable` en los críticos. |
| **Reinyección de estado con `SessionStart` (filtro `compact`)** | Un agente que escribe el estado no evita que el orquestador lo pierda al compactar; el hook lo vuelve a cargar justo después. | Unos 2-8 mil caracteres de contexto por sesión. Depende de que el estado se haya registrado. |
| **Cronista en Haiku con escritura limitada por hook** | Barato y suficiente para resumir lo que el orquestador le pasa. Solo escribe `ESTADO.md` y entradas nuevas de bitácora. | No ve la conversación: registra lo que el orquestador le resume. |
| **Bitácora en un archivo por entrada** | Varias personas sobre el mismo workspace en git, sin conflictos de merge. | Muchos archivos pequeños; la sesión solo carga los últimos 3. |
| **Reglas por repo en `.claude/rules/repos/`** | Claude Code las carga solas en la sesión y en los subagentes, sin depender de que el prompt pida leerlas. | Se cargan siempre: hay que mantenerlas cortas. |
| **Hook `guard.mjs`** además de `permissions` | La documentación de permisos lo dice: una regla `Bash(git push *)` no cubre `git -C . push`, ni `bash -c '…'`, y no es una frontera de seguridad. El hook interpreta el comando completo, incluidos `bash -c`, `eval`, `$(…)`, envoltorios (`timeout`, `env`) y PowerShell. | Un proceso Node por llamada a herramienta (~30-50 ms). Falsos positivos ocasionales (p. ej. `echo ".env" >> .gitignore`, o un script que usa una variable local `$token`). |
| **`onFailure: "block"`** en el hook | Por defecto un hook que truena o agota el timeout **deja pasar** la llamada. | Si Node no está en el PATH, toda herramienta cubierta queda bloqueada hasta arreglarlo (es lo deseado). |
| **Alcance de escritura por agente** (campo `agent_type` del hook) | "El orquestador no escribe código" y "cada implementador solo en su carpeta" dejan de ser solo texto. | Un arreglo de una línea también pasa por un implementador. Solo cubre Edit/Write, no escrituras por Bash. |
| **`workspace.json`** como registro de repos | Una sola fuente para ramas protegidas y carpetas; no depende de que las variables `env` de settings lleguen al proceso del hook. | Un archivo más; lo mantiene `agregar-repo`. |
| **Revisores sin Bash**; el diff lo prepara el orquestador | `tools: Bash` no restringe qué comandos se corren. Sin Bash, "solo lectura" lo garantiza la herramienta. | El revisor no puede explorar `git log`/`blame` por su cuenta; si lo necesita, lo pide en el informe. |
| **Spec obligatoria, impuesta por el hook** | Sin compuerta, "primero la spec" se salta en cuanto hay prisa. El hook revisa la línea `Tarea:` al delegar y que la spec siga igual a como se aprobó. | Más trabajo antes del primer commit. El nivel ligero y el HOTFIX existen para no frenar lo pequeño ni lo urgente. |
| **Aprobación con hash** (`aprobacion.json`) | La aprobación queda ligada al texto exacto aprobado; cualquier cambio posterior se detecta solo. | Corregir una errata en una spec aprobada también obliga a reaprobar. |
| **La aprobación es un prompt de permiso** | `spec.mjs aprobar` siempre pide confirmación y `aprobacion.json` no se puede escribir de otra forma: la decisión queda en manos del usuario. | Depende de que nadie use modos que aprueban solos (`bypassPermissions`, `dontAsk`). |
| **EARS para criterios de aceptación** | Formato corto, validable por script y que se traduce directo a una prueba. | Curva de aprendizaje inicial; algunos criterios de UI quedan rígidos. |
| **Validador mecánico + `revisor-spec`** | El script atrapa lo determinista (formato, cobertura, preguntas abiertas) gratis; el modelo se usa solo para el juicio. | Dos pasos de revisión por spec. |
| **Brief derivado de la spec** | El implementador recibe criterios literales y el extracto de diseño; no reinterpreta. | El brief duplica texto de la spec (a propósito: el subagente no ve la conversación). |
| **Matriz de revisores** por paths | Costo y ruido predecibles; `revisor-bugs` siempre, el resto solo si aplica. | Hay que mantener la matriz cuando cambia la estructura de los repos. |
| **Rúbrica de severidad común** + regla de bloqueo | Sin ella, "Alta" depende de cada revisor y no queda claro qué detiene el PR. | Clasificar exige juicio; los casos límite los resuelve el usuario. |
| **Opus en seguridad y pentest, Sonnet en el resto** | Más razonamiento donde un falso negativo cuesta más. | Mayor costo por revisión de seguridad. Cambia `model:` si el presupuesto manda. |
| **LEDGER agnóstico** (antes `FINALIZACION-JIRA.md`) | El framework no depende de Jira; el tracker es un bloque opcional. | Si usas tracker, hay doble registro (ticket + ledger). Es intencional: el ledger guarda la evidencia. |
| **Paralelismo permitido** entre repos sin dependencia | "Una tarea a la vez" chocaba con los subagentes. Ahora el límite es el foco del usuario, no la ejecución. | El orquestador debe detectar dependencias antes de lanzar en paralelo. |

## Límites de seguridad (léelos)
El hook es **defensa en profundidad**. No reemplaza:
1. **Protección de ramas en el servidor** (GitHub/GitLab): PR obligatorio, CI requerida, sin force push. Es el control real de la regla 7.
2. **Credenciales de prod fuera de esta máquina** o en un gestor que no exponga archivos en disco.
3. **Usuarios de BD con privilegios mínimos** por ambiente.

Lo que el hook **no** cubre:
- `Grep` sobre una carpeta que contiene `.env` sin nombrarlo (solo bloquea si `path`/`glob` apuntan a secretos).
- Ofuscación deliberada (`c''at .e''nv`, variables que arman la ruta, scripts que lee un intérprete).
- `git push` sin refspec estando en una rama protegida: lo **pregunta** pero no lo bloquea (requeriría consultar git en cada llamada).
- Escrituras a los repos hechas por Bash/PowerShell (`sed -i`, `>`), y alias de git definidos en la config.
- Herramientas MCP (tracker, BD): se controlan con `permissions`, no con este hook.
- El modelo de la sesión: `settings.json → model` es solo la selección inicial y se cambia con `/model`.
  El hook de sesión avisa al iniciar, pero un `/model` a mitad de sesión no se detecta.
- Que el orquestador llame al cronista: es una regla, no un hook. Si no se registra, tras compactar no se recupera.
- Los prompts `ask` necesitan a alguien que responda: no uses `bypassPermissions` ni `dontAsk` con este framework.
- La compuerta spec-driven solo cubre la delegación a implementadores registrados. Si alguien rodea el
  hook escribiendo código por Bash, o un script escribe `aprobacion.json` (`node -e …`), no se detecta.
  El hook evita el atajo cómodo; contra la evasión deliberada están la revisión y la protección de ramas.

Windows: el hook cubre la herramienta `PowerShell` además de `Bash`, y el comando usa el marcador
`${CLAUDE_PROJECT_DIR}`, que Claude Code sustituye antes de ejecutarlo en cualquiera de los dos shells.

## Qué adaptar (en orden de valor)
1. **`docs/constitucion.md`** con `/constitucion`: los principios que cada spec y diseño deben cumplir.
2. **`docs/antecedentes-seguridad.md`**: cada hallazgo o incidente real que se repite, una línea con el
   patrón a buscar. Es lo que más valor agrega a `revisor-seguridad`.
3. **Matriz de revisores** en el CLAUDE.md del proyecto: rutas reales de tus repos (p. ej. `src/billing/**` → seguridad).
4. **Quién ejecuta prod.** Aquí siempre es el usuario. Con CD automático, agrega en CLAUDE.md las reglas que
   reemplazan a las 6-7 de `orquestacion.md` (CLAUDE.md del proyecto manda sobre la regla general).
5. **Ramas protegidas**: `agregar-repo` registra staging/prod de cada repo en `.claude/workspace.json`;
   `main, master, staging, prod, production` están siempre protegidas.
6. **Tracker**: deja o borra el bloque en CLAUDE.md. Si usas un MCP de tracker, agrega a `permissions.deny`
   sus herramientas de transición/edición/worklog y a `ask` las de crear/comentar (los nombres dependen del
   servidor MCP: revísalos con `/mcp`).

## Pruebas
```bash
npm test                              # hook (seguridad, specs, modelos, sesión), validador de specs, scripts
node scripts/spec.mjs validar 001     # una spec concreta
node scripts/verificar-plantilla.mjs  # lint de la configuración del workspace
```
Cuando cambies `guard.mjs`, agrega primero el caso en `guard.test.mjs` (un comando que debe pasar,
preguntar o bloquear) y después el cambio.

Pruebas manuales recomendadas tras la adopción (E2E del framework):
1. Pide a Claude leer `../api/.env` → debe bloquearse.
2. Pide `git -C ../api push origin main` → debe bloquearse.
3. Pide `git -C ../api push origin feat/prueba` → debe preguntarte.
4. Pide al orquestador editar un archivo de `../api` directamente → debe bloquearse y proponer `/delegar`.
5. Pide al implementador de `api` editar un archivo de otro repo → debe bloquearse.
6. Corre `/revisar-rama` sobre una rama con un bug sembrado → `revisor-bugs` debe reportarlo con escenario.
7. Pide "agrega un botón de exportar a CSV" → Claude debe empezar con `/levantar`, no con código.
8. Pide delegar al implementador sin spec → el hook debe bloquearlo citando el flujo.
9. Aprueba una spec, edita una línea de su spec.md e intenta `/delegar` → debe bloquearse por cambio tras aprobar.
10. Pide "lanza un agente general-purpose para buscar X" sin modelo → el hook debe bloquearlo y Claude reintentar con `model: "sonnet"`.
11. Corre `/bitacora`, luego `/compact`, y pregunta "¿en qué íbamos?" → debe responder con lo registrado en ESTADO.md y la bitácora.
12. Abre la sesión con `/model sonnet` y reinicia → al iniciar, Claude debe avisarte que el orquestador debería ir en opus.
