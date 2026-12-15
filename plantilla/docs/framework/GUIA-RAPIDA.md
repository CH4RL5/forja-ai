# 🚀 Guía rápida

> [📚 Documentación](README.md) › Guía rápida

Todo lo necesario para trabajar con el framework en el día a día. El porqué de cada pieza está en
[Arquitectura](ARQUITECTURA.md).

> [!IMPORTANT]
> **La idea en una línea:** nada se programa sin una spec aprobada por ti. Claude te entrevista, escribe la
> spec, diseña y divide el trabajo; tú apruebas; después los implementadores programan y los revisores revisan.

---

## 1. Primera vez en un proyecto

| Paso | Dónde | Qué haces |
|---|---|---|
| 1 | Terminal | `claude` en el workspace y acepta el diálogo de confianza |
| 2 | Claude Code | `/agregar-repo`: detecta los repos hermanos, pregunta lo dudoso, los registra y redacta sus reglas |
| 3 | Claude Code | Reinicia la sesión: los agentes nuevos se cargan al iniciar |
| 4 | Editor | Llena los marcadores de `CLAUDE.md` (qué es el proyecto, tracker) |
| 5 | Claude Code | `/constitucion`: principios del proyecto |
| 6 | Terminal | `npx github:CH4RL5/framework-ai doctor .` → todo en ✓ |

> [!TIP]
> Para agregar otro repo más adelante: `/agregar-repo <carpeta>`. Si el repo no está clonado, dale la URL y lo
> clona junto al workspace (con tu permiso).

## 2. Cada pedido

```mermaid
flowchart LR
    A([Pedido]) --> B["/levantar"] --> C["/especificar"] --> D["/disenar"] --> E["/desglosar"] --> F{{"/aprobar"}}
    F --> G["/delegar"] --> H["/revisar"] --> I["/revisar-rama"] --> J([PR]) --> K["/cerrar"]
    classDef tu fill:#fef3c7,stroke:#d97706,color:#78350f
    class F,J tu
```

| Tú dices o haces | Claude hace | Resultado |
|---|---|---|
| "Necesito que…" o `/levantar` | Te pregunta por rondas; antes revisa lo que ya existe | `requisitos.md` |
| Respondes; lo de terceros lo envías con el bloque **PARA ENVIAR** | Registra respuestas; lo pendiente queda con responsable | Sin preguntas abiertas |
| `/especificar` | Requisitos con criterios `CUANDO … EL SISTEMA DEBE …`; te pregunta lo ambiguo | `spec.md` |
| `/disenar` | Lee el código (analista) y diseña datos, contratos, seguridad y pruebas | `diseno.md` |
| `/desglosar` | Divide en tareas de un repo, cada una con los criterios que cubre | `tareas.md` |
| `/aprobar` → confirmas el permiso | Resume qué se construye, qué no, riesgos y tareas | Spec aprobada |
| `/delegar 001-slug#T-01` | El implementador programa con pruebas en una rama | Reporte |
| `/revisar` y `/revisar-rama` | Verifica el reporte y corre los revisores que apliquen | Hallazgos por severidad |
| Decides qué se corrige; confirmas push y PR | Prepara el PR a staging | PR |
| Despliegas tú; `/cerrar` | Pide evidencia por criterio en el ambiente correcto | Tarea terminada |

> [!NOTE]
> **Atajos:** para cambios chicos o bugs claros, Claude propone el nivel **ligero** (solo spec y tareas). Para una
> emergencia en producción existe **HOTFIX**: confirmas y la spec se registra después. Detalle en
> [Flujo spec-driven](SPEC-DRIVEN.md#niveles).

## 3. Todas las skills

| Skill | Para qué | Cuándo |
|---|---|---|
| `/agregar-repo` | Registrar repos hermanos | Al configurar o al sumar un repo |
| `/constitucion` | Principios del proyecto | Una vez, y cuando cambie un principio |
| `/levantar` | Entrevista de requerimientos | Todo pedido nuevo |
| `/especificar` | Escribir la spec y resolver ambigüedades | Después de levantar |
| `/disenar` | Diseño técnico | Specs de nivel completo |
| `/desglosar` | Tareas delegables | Antes de aprobar |
| `/aprobar` | Tu aprobación formal | Antes de programar |
| `/delegar` | Enviar una tarea al implementador | Con la spec aprobada |
| `/revisar` | Verificar el reporte del implementador | Al recibirlo |
| `/revisar-rama` | Correr los revisores sobre la rama | Antes del PR |
| `/cerrar` | Evidencia por criterio y cierre | Después de desplegar |
| `/decidir` | Registrar una decisión transversal (ADR) | Cuando afecte a varios repos |
| `/estado` | Dónde vamos y el siguiente paso | Al empezar o si te pierdes |
| `/bitacora` | Guardar lo hecho y lo decidido | Al cerrar cada paso (Claude lo hace solo) |

## 4. Que no se pierda el hilo

- Al cerrar cada paso, Claude corre `/bitacora`: el agente `cronista` (Haiku) escribe una entrada en
  `docs/bitacora/` y actualiza `ESTADO.md`. También puedes pedirlo: *"anota dónde vamos"*.
- Al abrir Claude Code y **después de cada compactación**, un hook vuelve a cargar `ESTADO.md` y las últimas 3
  entradas de la bitácora.

> [!WARNING]
> Lo que no quedó registrado no se recupera tras una compactación. Si una decisión importa, que se anote.

## 5. Comandos útiles

```bash
node scripts/spec.mjs listar                      # specs y su estado
node scripts/spec.mjs validar 001 --etapa spec    # validar una spec hasta una etapa
node scripts/modelos.mjs                          # política de modelos y modelo de cada agente
node scripts/detectar-repo.mjs --todas            # repos hermanos sin registrar
npx github:CH4RL5/framework-ai doctor .           # diagnóstico completo del workspace
npx github:CH4RL5/framework-ai actualizar .       # qué traería la versión nueva (no escribe)
```

¿Algo se bloqueó? Revisa [Solución de problemas](SOLUCION-PROBLEMAS.md#mensajes-de-bloqueo-del-hook).

---

<sub>[📚 Índice](README.md) · Siguiente: [🔄 Flujo spec-driven](SPEC-DRIVEN.md) →</sub>
