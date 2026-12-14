---
name: especificar
description: Convierte el levantamiento (requisitos.md, o el ticket en nivel ligero) en spec.md - requisitos funcionales con criterios de aceptación EARS, no funcionales medibles, reglas, casos borde y fuera de alcance - y resuelve las ambigüedades con el usuario. Segundo paso del flujo spec-driven.
---
# /especificar

La spec dice **QUÉ** hace el sistema y **POR QUÉ**. Nada de tecnología, librerías, tablas ni
endpoints: eso es de `/disenar`.

## 1. Entrada
- Completo: `requisitos.md` validado (`node scripts/spec.mjs validar <spec> --etapa requisitos`).
- Ligero: la conversación, el ticket o el reporte del bug.
- `docs/constitucion.md`.

## 2. Escribe spec.md
- **Historias de usuario** (completo): `- HU-NN: Como <rol>, quiero <acción> para <beneficio>.`
- **Requisitos funcionales:** `### RF-NN — título`, línea `Origen:` (HU y sección de requisitos.md)
  y criterios `- CA-NN.n:` en **EARS**:

  | Patrón | Forma |
  |--------|-------|
  | Ubicuo | EL SISTEMA DEBE … |
  | Evento | CUANDO <evento> EL SISTEMA DEBE … |
  | Estado | MIENTRAS <estado> EL SISTEMA DEBE … |
  | No deseado | SI <condición> ENTONCES EL SISTEMA DEBE … |
  | Opcional | DONDE <característica> EL SISTEMA DEBE … |

  Cada CA es **un** comportamiento observable y verificable con una prueba: estado/entrada → salida.
  Textos visibles exactos solo si el usuario los dio; si no, `[NECESITA ACLARACIÓN: texto de …]`.
- **No funcionales** (completo): `### RNF-NN — título` con `- Métrica:` numérica y `- Verificación:`.
- **Reglas de negocio**, **casos borde y errores** (vacíos, límites, permisos, duplicados,
  concurrencia, zona horaria, fallas de integraciones), **fuera de alcance**.
- Todo lo que esté en requisitos.md queda en la spec o en "Fuera de alcance". Nada se pierde en silencio.

## 3. Ambigüedades
Donde falte un dato escribe `[NECESITA ACLARACIÓN: pregunta concreta]`; no lo supongas. Después:
1. `node scripts/spec.mjs validar <spec> --etapa spec`.
2. Reúne las aclaraciones y los avisos de lenguaje vago y pregúntalas al usuario con AskUserQuestion
   (máx. 4 por ronda, con opciones).
3. Aplica las respuestas (y regístralas en el "Registro de respuestas" de requisitos.md si existe).
4. Repite hasta 0 errores.

## 4. Revisión
Lanza `revisor-spec` sobre la carpeta (etapa spec). Presenta los hallazgos separados en bloqueantes
y no bloqueantes; el usuario decide qué se corrige. Lo que implique una decisión de producto se
pregunta, no se corrige por tu cuenta.

## 5. Siguiente paso
Completo → `/disenar <spec>`. Ligero → `/desglosar <spec>`.
