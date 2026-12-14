---
name: aprobar
description: Compuerta de aprobación de una spec completa (requisitos, spec, diseño, tareas). Valida, corre el revisor de specs, presenta un resumen para decidir y, si el usuario aprueba, registra la aprobación con hash. Sin esto el hook no deja delegar implementación.
disable-model-invocation: true
---
# /aprobar

La aprobación es del usuario. Tú preparas la decisión; nunca la tomas.

## 1. Verificación
1. `node scripts/spec.mjs validar <spec>` → 0 errores. Si hay errores, detente y vuelve a la etapa que corresponda.
2. Lanza `revisor-spec` sobre el paquete completo. Si hay hallazgos Crítica/Alta, preséntalos y no
   sigas hasta que el usuario decida (corregir o aceptar el riesgo, que se anota en el Historial de cambios).

## 2. Resumen para decidir (máximo 25 líneas)
- **Qué se construye:** RF por título y nº de criterios.
- **Qué NO:** fuera de alcance.
- **No funcionales:** métricas comprometidas.
- **Supuestos vigentes** que el usuario debe confirmar.
- **Decisiones de diseño principales** y su trade-off.
- **Riesgos** altos.
- **Tareas:** número por repo, camino crítico.
- **Excepciones a la constitución**, si hay.

## 3. Decisión
Pregunta: "¿Apruebas la spec <id> tal como está?". Si dice que sí, ejecuta:

```bash
node scripts/spec.mjs aprobar <spec> --por "<nombre del usuario>"
```

Claude Code pedirá confirmación: **esa confirmación del usuario es la aprobación formal**. No
intentes escribir `aprobacion.json` por otro medio (el hook lo bloquea).

## 4. Después de aprobar
- LEDGER: una fila por tarea, ID `<spec>#T-NN`, estado `Sin empezar`.
- ESTADO: tareas en "En cola" en orden del camino crítico.
- Siguiente paso: `/delegar <spec>#T-NN` con la primera tarea sin dependencias pendientes.

## Control de cambios
Cualquier edición posterior de requisitos, spec, diseño o tareas invalida la aprobación y el hook
deja de permitir `/delegar` para esa spec. Para cambiar algo aprobado:
1. Edita los archivos y agrega una fila en "Historial de cambios" de spec.md (fecha, cambio, motivo).
2. Valida y vuelve a correr `/aprobar`. Resume solo el cambio.
3. Si alguna tarea ya implementada queda afectada, se agrega una tarea nueva; no se reabre la vieja en silencio.
