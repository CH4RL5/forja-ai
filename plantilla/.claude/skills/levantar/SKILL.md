---
name: levantar
description: Levantamiento de requerimientos con entrevista estructurada al usuario. Primer paso obligatorio cuando el usuario pide algo nuevo (funcionalidad, cambio, proyecto), aunque lo pida como "haz X". Produce specs/NNN-slug/requisitos.md. No diseña ni programa.
---
# /levantar

Objetivo: entender el problema antes de pensar en la solución. En esta etapa no hay tecnología.
Esta skill corre en la sesión principal porque necesita conversar con el usuario: los subagentes
no pueden hacerle preguntas.

## 1. Clasifica el nivel
- **Ligero:** un solo repo; sin cambios de datos, contratos, roles ni pantallas nuevas; ≤ ~1 día;
  o un bug con comportamiento esperado claro. → `node scripts/spec.mjs nueva <slug> --nivel ligero`
  y pasa a `/especificar` (no hay requisitos.md). Las preguntas del paso 3 que apliquen se hacen igual.
- **Completo:** todo lo demás. → `node scripts/spec.mjs nueva <slug> --titulo "<título>"`.

Di cuál eliges y por qué en una línea; el usuario puede cambiarlo.

## 2. Revisa el material antes de preguntar
Conversación, documentos, diseños o tickets que el usuario compartió; `docs/constitucion.md`;
ADRs; specs relacionadas (`node scripts/spec.mjs listar`). Si la tarea toca código existente, lanza
`analista` para saber qué hay hoy. No preguntes lo que ya está respondido: regístralo citando la fuente.

## 3. Entrevista por rondas
Usa AskUserQuestion: máximo 4 preguntas por ronda, con opciones concretas cuando existan (el usuario
siempre puede escribir otra). Orden por riesgo; salta lo que ya está claro:

| Ronda | Temas |
|-------|-------|
| 1 | Problema y objetivo (qué duele, a quién, cuánto cuesta) · criterio de éxito medible |
| 2 | Usuarios y roles (qué ve y qué hace cada uno) · proceso actual · camino feliz esperado |
| 3 | Reglas de negocio (cálculos, límites, estados, vigencias, aprobaciones) · excepciones |
| 4 | Datos (qué se guarda, PII, retención) · integraciones (dueño, contrato) |
| 5 | No funcionales (volumen, tiempos, disponibilidad, dispositivos, idioma, accesibilidad, legal) · restricciones (fecha, horas, tecnología impuesta) · fuera de alcance |

Después de cada ronda actualiza `requisitos.md`, incluido el "Registro de respuestas" (fecha,
pregunta, respuesta, quién), y decide la siguiente ronda según los huecos.

## 4. Reglas
- **No inventes respuestas.** Lo que nadie respondió va a "Preguntas abiertas" (estado `Abierta`,
  con dueño) o a "Supuestos" con "(validar con …)".
- Si la respuesta es "no sé", ofrece 2-3 opciones con su trade-off, o deja la pregunta abierta con dueño.
- Si el usuario propone una solución ("usa Redis"), pregunta qué necesidad hay detrás. Solo si es
  obligatoria va a Restricciones; si no, se guarda como idea para `/disenar`.
- Números en vez de adjetivos: "rápido" → "¿en cuántos segundos?"; "muchos" → "¿cuántos al día?".
- Las decisiones de producto son del usuario: tú presentas opciones, no eliges.

## 5. Preguntas para terceros
Si hay preguntas que debe responder otra persona (clienta, otra área), entrégalas así:

```
=== PARA ENVIAR (copiar tal cual) ===
<mensaje en primera persona del usuario, con las preguntas numeradas y opciones cuando ayuden>
=== FIN ===
```
Fuera de ese bloque va tu análisis para el usuario. No los mezcles.

## 6. Cierre
- Valida: `node scripts/spec.mjs validar <spec> --etapa requisitos`.
- Resume en 5 líneas: problema, roles, alcance, fuera de alcance, preguntas abiertas.
- Siguiente paso: `/especificar <spec>`. Si quedan preguntas abiertas, el validador no deja avanzar;
  di cuáles bloquean y quién debe responderlas.
