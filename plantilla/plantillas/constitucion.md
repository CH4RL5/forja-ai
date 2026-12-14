# Constitución de {{PROYECTO}}

> Principios no negociables que toda spec y todo diseño deben cumplir. Una excepción se registra
> en diseno.md §Cumplimiento de la constitución con su justificación, y la aprueba el usuario al
> aprobar la spec. Cambiar este documento es una decisión transversal: pasa por /decidir.

Versión: 1 · Fecha: {{FECHA}}

## I. Decisiones de producto
Textos, datos visibles, permisos por rol, precios, reglas de negocio y flujos los decide el usuario.
Ningún agente los infiere: si faltan, se preguntan.

## II. Spec antes que código
Nada se implementa sin una tarea de una spec aprobada. La spec dice QUÉ y POR QUÉ; el diseño, CÓMO.
Un cambio posterior a la aprobación se vuelve a aprobar.

## III. Seguridad
- Autorización siempre en el servidor; todo acceso por id verifica dueño/tenant/rol.
- Validación estricta de entradas en el borde; consultas parametrizadas.
- Sin secretos en código, logs ni reportes. Sin datos personales en logs.
- {{Reglas propias del dominio: multi-tenant, pagos, datos de salud…}}

## IV. Datos
- Migraciones solo aditivas y compatibles con el código desplegado (expand → migrate → contract).
- Cada dato personal tiene finalidad, retención y vía de borrado definidas.

## V. Calidad y pruebas
- Cada criterio de aceptación tiene al menos una prueba automatizada, o una verificación manual
  justificada en el diseño.
- Toda corrección de bug trae una prueba que falla sin el arreglo.
- Typecheck, lint y pruebas en verde antes de entregar.

## VI. Simplicidad
- Sin abstracciones para un solo uso; sin funcionalidad "por si acaso".
- Dependencias nuevas solo con justificación en el diseño (mantenimiento, licencia, tamaño, CVEs).

## VII. Contratos entre partes
Cambios compatibles hacia atrás o versionados; el consumidor se actualiza antes de retirar lo viejo.

## VIII. Observabilidad
Errores con contexto y sin stack traces al cliente; logs estructurados; cada funcionalidad nueva
define cómo se sabrá en prod que funciona.

## IX. Accesibilidad e idioma
{{p. ej. WCAG 2.2 AA en interfaces web; español de México como idioma principal.}}

## X. Stack aprobado
| Parte | Stack y versión | Notas |
|-------|-----------------|-------|
| {{parte}} | {{}} | |
