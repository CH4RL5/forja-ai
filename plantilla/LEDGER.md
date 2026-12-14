# LEDGER

> Registro de cada unidad de trabajo y su evidencia. Independiente del tracker (Jira, Linear,
> GitHub Issues o ninguno). El orquestador actualiza filas; el usuario es el único que cierra tickets.

Estados válidos: `Sin empezar` · `En trabajo` · `En revisión` · `En staging` ·
`Desplegado, falta verificar` · `Terminado, listo para cerrar` · `Bloqueado` · `Cerrado por el usuario`

ID = `<spec>#T-NN` (p. ej. `001-recuperar-contrasena#T-02`): cada fila es una tarea de una spec aprobada.

Regla: `Terminado, listo para cerrar` exige que cada CA/RNF que la tarea cubre tenga evidencia
(prueba, consulta, URL, commit, captura) **en el ambiente donde aplica**.

| ID | Título | Repo | Estado | Rama / PR | Evidencia | Riesgo aceptado | Actualizado |
|----|--------|------|--------|-----------|-----------|-----------------|-------------|
