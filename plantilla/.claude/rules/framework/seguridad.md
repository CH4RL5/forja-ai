<!-- Archivo del framework: se reemplaza con `framework-ai actualizar`. Lo propio del proyecto va en CLAUDE.md. -->

# Seguridad

## Seguridad y datos personales
- Nunca pedir, mostrar ni guardar secretos. Variables con PASSWORD/KEY/SECRET/TOKEN: solo el nombre.
- Sin datos personales completos en reportes: ids internos o últimos 4 dígitos.
- SQL contra staging/prod (lo ejecuta el usuario):
  ```sql
  SELECT current_database(), current_user;   -- siempre primero
  BEGIN TRANSACTION READ ONLY;  -- lecturas
  -- …
  COMMIT;
  ```
  Escrituras: `BEGIN;` → sentencia → `SELECT` de conteo esperado → `COMMIT` solo si cuadra,
  si no `ROLLBACK`.
- El hook `.claude/hooks/guard.mjs` es defensa en profundidad, no el control principal. Los
  controles reales son: protección de ramas en el servidor, credenciales de prod fuera de esta
  máquina y usuarios de BD con privilegios mínimos.
