# Guía rápida

> Una página para usar el framework día a día. El porqué de cada pieza: `ARQUITECTURA.md`.

## La idea en una línea
Nada se programa sin una spec aprobada por ti. Claude te entrevista, escribe la spec, diseña y
divide el trabajo; tú apruebas; después los implementadores programan y los revisores revisan.

## Primera vez en un proyecto
1. `claude` en el workspace y acepta el diálogo de confianza.
2. `/agregar-repo`: detecta los repos hermanos, te pregunta lo dudoso, los registra y redacta sus reglas.
   Para un repo que aún no está clonado, dale la URL y lo clona junto al workspace (con tu permiso).
3. Reinicia la sesión (los agentes nuevos se cargan al iniciar), llena `CLAUDE.md` y corre `/constitucion`.
4. `npx github:CH4RL5/framework-ai doctor .` → todo en ✓.

Para agregar un repo después, otra vez `/agregar-repo <carpeta>`.

## Cada pedido
| Tú dices o haces | Claude hace | Resultado |
|------------------|-------------|-----------|
| "Necesito que…" o `/levantar` | Te pregunta por rondas; revisa primero lo que ya existe | `specs/NNN-slug/requisitos.md` |
| Respondes; si algo es de un tercero, envías el bloque **PARA ENVIAR** | Registra respuestas; lo pendiente queda con dueño | Sin preguntas abiertas |
| `/especificar` | Requisitos con criterios `CUANDO … EL SISTEMA DEBE …`; te pregunta lo ambiguo | `spec.md` |
| `/disenar` | Lee el código (analista) y diseña datos, contratos, seguridad y pruebas | `diseno.md` |
| `/desglosar` | Divide en tareas de un repo, cada una con los criterios que cubre | `tareas.md` |
| `/aprobar` → confirmas el permiso | Resume qué se construye, qué no, riesgos y tareas | Spec aprobada |
| `/delegar 001-slug#T-01` | El implementador programa con pruebas en una rama | Reporte |
| `/revisar` y `/revisar-rama` | Verifica el reporte y corre los revisores que apliquen | Hallazgos por severidad |
| Decides qué se corrige; confirmas push/PR | Prepara el PR a staging | PR |
| Despliegas tú; `/cerrar` | Pide evidencia por criterio en el ambiente correcto | Tarea terminada |

¿Perdido? `/estado` te dice en qué etapa va cada spec y el siguiente paso.

## Que no se pierda el hilo
- Al cerrar cada paso, Claude corre `/bitacora`: el agente `cronista` (Haiku) escribe una entrada en
  `docs/bitacora/` y actualiza `ESTADO.md`. También puedes pedirlo: "anota dónde vamos".
- Al abrir Claude Code y **después de cada compactación**, el hook de sesión vuelve a cargar `ESTADO.md`
  y las últimas 3 entradas. Lo que no quedó registrado no se recupera: si una decisión importa, que se anote.

## Modelos
| Rol | Modelo por defecto |
|-----|--------------------|
| Orquestador (tu sesión) | opus |
| Implementadores y revisores | sonnet (seguridad, spec y pentest con esfuerzo alto) |
| Cronista | haiku |

Ningún subagente usa el modelo del orquestador: el hook lo bloquea. Para cambiar la política, edita
`.claude/workspace.json` → `modelos` y corre `node scripts/modelos.mjs --aplicar`. Si Claude Code te avisa
al iniciar que la sesión no está en opus, usa `/model opus`.

## Reglas por repo
`.claude/rules/repos/<parte>.md`: convenciones, zonas sensibles con su revisor obligatorio, lo prohibido
y los contratos con otras partes. Se carga en cada sesión y en cada subagente; manténlo corto. El detalle
técnico vive en el CLAUDE.md del propio repo.

## Atajos
- **Cambio chico o bug claro:** Claude propone nivel *ligero* (solo spec y tareas).
- **Urgencia en prod:** brief con `Tarea: HOTFIX — motivo`; confirmas y la spec se registra después.
- **Cambiar algo ya aprobado:** se edita la spec, se anota en su "Historial de cambios" y se vuelve a `/aprobar`.

## Si algo se bloquea
| Mensaje | Qué significa | Qué hacer |
|---------|---------------|-----------|
| "no se delega implementación sin una tarea de spec aprobada" | No hay spec o el brief no trae `Tarea:` | Seguir el flujo desde `/levantar` |
| "cambió después de aprobarse" | Alguien editó la spec aprobada | Revisar el cambio y `/aprobar` otra vez |
| "solo los implementadores registrados escriben en los repos" | El orquestador intentó editar código | Delegar con `/delegar` |
| "push directo a rama protegida" | Push a staging/prod | Rama de trabajo + PR |
| "archivo de secretos" | Intento de leer `.env` o llaves | Es intencional; da los nombres de variables, nunca los valores |
| "correría con el modelo del orquestador" | Un subagente iba a usar opus | Que Claude lo invoque con `model: "sonnet"` o use un agente del workspace |
| "el cronista solo escribe ESTADO.md y docs/bitacora" | El cronista intentó tocar otro archivo | Intencional; lo demás lo hace el orquestador |

## Comandos útiles
```bash
node scripts/spec.mjs listar                       # specs y su estado
node scripts/spec.mjs validar 001 --etapa spec     # validar hasta una etapa
node scripts/modelos.mjs                           # política de modelos y modelo de cada agente
npx github:CH4RL5/framework-ai doctor .            # diagnóstico completo del workspace
npx github:CH4RL5/framework-ai actualizar .        # ver qué traería la versión nueva
npx github:CH4RL5/framework-ai actualizar . --aplicar
```
