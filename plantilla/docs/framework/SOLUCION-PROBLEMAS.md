# 🩺 Solución de problemas

> [📚 Documentación](README.md) › Solución de problemas

Errores conocidos y cómo resolverlos. Si no encuentras el tuyo, empieza por `npx github:CH4RL5/framework-ai doctor .`.

---

## Instalación y actualización

| Síntoma | Causa | Solución |
|---|---|---|
| `npx` termina sin mostrar nada | No tienes acceso al repo privado, o la versión pedida no existe | Confirma tu acceso en GitHub y que la etiqueta exista; corre `echo $?` y el mismo comando con `--loglevel verbose` |
| `npx` sale con código **128** | Escribiste la versión con `@` | La versión va con **`#`**: `github:CH4RL5/framework-ai#v1.2.1` |
| "Ya hay un framework instalado … Usa actualizar" | La carpeta ya tiene `.claude/framework.lock.json` | `npx github:CH4RL5/framework-ai#vX.Y.Z actualizar . --aplicar` |
| Aparecen archivos `*.framework-nuevo` | Modificaste un archivo del framework y la versión nueva lo cambia | Compara ambos, fusiona a mano y borra el `.framework-nuevo`; o usa `--forzar` (lo tuyo queda en `*.local-respaldo`) |
| Al pegar dos comandos juntos solo corre uno | La pregunta "Ok to proceed?" de `npx` consume la segunda línea | Corre un comando a la vez |

> [!NOTE]
> Sin `#versión`, `npx` instala lo que esté en `main`. Para un equipo, fija siempre la versión.

## Al abrir Claude Code

| Síntoma | Causa | Solución |
|---|---|---|
| Diálogo "Quick safety check" con permisos y hooks | Primera vez en la carpeta | Acéptalo: sin confianza, Claude Code ignora `settings.json`, y con ello los hooks y los permisos |
| Aviso de que la sesión no está en opus | El modelo activo no es el del orquestador | `/model opus` |
| `/agregar-repo` no aparece | El workspace tiene una versión anterior a 1.2.0 | Actualiza y reinicia la sesión |
| El agente de un repo nuevo no aparece | Los agentes se cargan al iniciar | Reinicia la sesión |

## Mensajes de bloqueo del hook

Son intencionales. El mensaje dice qué hacer.

| Mensaje | Significa | Qué hacer |
|---|---|---|
| "archivo de secretos" | Intento de leer o escribir `.env`, llaves o credenciales | Da los nombres de las variables, nunca los valores |
| "vuelca variables de entorno" / "expande una variable sensible" | `printenv`, `echo $TOKEN` y similares | No se muestran secretos; usa el nombre de la variable |
| "push directo a rama protegida" | Push a `main`, `staging` o la rama de prod del repo | Rama de trabajo y PR |
| "push forzado" | `--force`, `-f` o refspec con `+` | No se reescribe historia publicada |
| "no se delega implementación sin una tarea de spec aprobada" | No hay spec o el brief no trae `Tarea:` | Sigue el flujo desde `/levantar` |
| "cambió después de aprobarse" | Se editó una spec aprobada | Revisa el cambio, anótalo en su historial y `/aprobar` |
| "solo los implementadores registrados escriben en los repos" | El orquestador u otro agente intentó editar código | `/delegar` |
| "solo escribe dentro de ../<carpeta>" | Un implementador intentó tocar otro repo | Repórtalo como dependencia y delega en el otro repo |
| "correría con el modelo del orquestador" | Un subagente iba a usar opus | Claude reintenta con `model: "sonnet"` o usa un agente del workspace |
| "el cronista solo escribe ESTADO.md y docs/bitacora" | El cronista intentó tocar otro archivo | Lo demás lo hace el orquestador |
| "aprobacion.json solo lo escribe … spec.mjs aprobar" | Intento de aprobar sin el diálogo | Usa `/aprobar` |

## `doctor` reporta errores

| Línea | Qué revisar |
|---|---|
| ✗ Node.js | Instala Node 20 o superior |
| ✗ Claude Code | Actualiza a 2.1.295 o superior |
| ✗ Framework | No está instalado en esa carpeta, o la ruta es otra |
| ✗ Configuración | Marcadores sin llenar en `CLAUDE.md` o en las reglas de un repo, falta `docs/constitucion.md`, o no hay repos registrados |
| ✗ Modelos | Un agente no coincide con la política: `node scripts/modelos.mjs --aplicar` |
| ! Repo … no es un repo git / sin CLAUDE.md | Clona el repo o crea su `CLAUDE.md` con `/init` dentro de ese repo |
| ✗ Hook guard | El hook no bloqueó un caso de prueba: no uses el workspace hasta resolverlo y reporta el problema |

## Cuando algo no cuadra

1. `/estado` en Claude Code: muestra inconsistencias entre `ESTADO.md`, `LEDGER.md`, las specs y las ramas.
2. `node scripts/verificar-plantilla.mjs`: lista los problemas de configuración.
3. Si sospechas del framework, abre un issue en el repo con la salida de `doctor`.

---

<sub>← [🏗️ Arquitectura](ARQUITECTURA.md) · [📚 Índice](README.md)</sub>
