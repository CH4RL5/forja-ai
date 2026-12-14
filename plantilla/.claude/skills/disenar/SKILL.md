---
name: disenar
description: Diseño técnico de una spec de nivel completo - contexto del código, solución, datos y migraciones, contratos, seguridad, observabilidad, estrategia de pruebas por criterio, despliegue y riesgos. Produce diseno.md. Tercer paso del flujo spec-driven.
---
# /disenar

El diseño dice **CÓMO** se cumple spec.md. No agrega funcionalidad que la spec no pida; si hace falta
algo nuevo, se vuelve a `/especificar`.

## 1. Entrada
`node scripts/spec.mjs validar <spec> --etapa spec` sin errores. Lee spec.md, `docs/constitucion.md`,
los ADRs relacionados y el CLAUDE.md de cada repo afectado.

## 2. Contexto del código
Lanza `analista` con la spec y los repos candidatos. Su salida llena "Contexto técnico" y alimenta
contratos, datos y riesgos. No diseñes sobre código que nadie ha leído.

## 3. Escribe diseno.md
- **Cumplimiento de la constitución:** una fila por artículo aplicable; toda excepción con justificación.
- **Solución:** flujo de punta a punta (diagrama mermaid si ayuda).
- **Decisiones:** cada una con alternativas, por qué esta y el trade-off aceptado. Si afecta a más de
  un repo o alguien preguntará "¿por qué?", también va como ADR con `/decidir`.
- **Datos y migraciones:** aditivas (expand → migrate → contract), índices, backfill, retención de PII.
- **Contratos:** método, ruta, request, response, errores, consumidores, compatibilidad.
- **Seguridad:** autorización por rol en servidor, validación, rate limit, datos en logs.
- **Observabilidad:** cómo se sabrá en prod que funciona.
- **Estrategia de pruebas:** tabla criterio → tipo de prueba → repo → qué verifica. Todo CA debe
  aparecer (una fila con RF-NN cubre todos sus CA). Verificación manual solo justificada.
- **Despliegue y vuelta atrás:** orden entre repos y migraciones, variables nuevas (solo nombres), cómo revertir.
- **Riesgos** con mitigación.

Si una decisión técnica depende de algo que el usuario no ha dicho (presupuesto, proveedor, volumen),
pregúntalo con opciones y trade-offs; no lo supongas.

## 4. Validación y revisión
1. `node scripts/spec.mjs validar <spec> --etapa diseno` → 0 errores.
2. Lanza `revisor-spec` (etapa diseño). Presenta bloqueantes y no bloqueantes; el usuario decide.

## 5. Siguiente paso
`/desglosar <spec>`.
