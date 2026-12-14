---
name: delegar
description: Delega UNA tarea de una spec aprobada (<spec>#T-NN) al implementador de su repo, con un brief armado desde la spec. Solo tras /aprobar; el hook bloquea delegaciones sin tarea aprobada.
---
# /delegar <spec>#T-NN

1. **Comprueba la spec:** `node scripts/spec.mjs listar` → estado `Aprobada`. Si dice
   `Modificada tras aprobar`, vuelve a `/aprobar`. Si no hay spec, el pedido empieza en `/levantar`.
2. **Comprueba dependencias:** cada `Depende de` de la tarea debe estar integrado (LEDGER en
   `En staging` o más). Si no, delega primero la dependencia o explica por qué se puede ir en paralelo.
3. **Arma el brief** desde `plantillas/brief-tarea.md`:
   - primera línea `Tarea: <spec>#T-NN` (obligatoria);
   - CA copiados literal de spec.md (si la tarea cubre RF-NN, todos sus CA);
   - extracto del diseño aplicable: contratos, datos, seguridad, pruebas de esos CA;
   - sin marcadores pendientes. Un dato faltante que no está en la spec no se inventa: se pregunta al
     usuario y, si cambia el alcance, se vuelve a `/especificar` y `/aprobar`.
4. Guarda el brief en `.revisiones/<spec>-<T-NN>/brief.md`.
5. Lanza el implementador del repo de la tarea con el brief completo **inline** (no ve esta
   conversación). Tareas sin dependencia entre sí y en repos distintos pueden ir en paralelo.
6. LEDGER → `En trabajo`; ESTADO → Foco actual.
7. Al recibir el reporte, `/revisar`.

## Hotfix (excepción)
Solo con riesgo activo en prod: brief con primera línea `Tarea: HOTFIX — <motivo>`. El hook pide
confirmación al usuario. Después del arreglo se registra una spec ligera que describa lo hecho y se aprueba.
