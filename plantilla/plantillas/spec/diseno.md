# {{ID}} · {{TITULO}} — Diseño técnico

> CÓMO se cumple spec.md. No agrega funcionalidad que la spec no pida. Toda decisión con
> alternativas; si afecta a más de un repo o será preguntada después, va también como ADR (/decidir).

## Cumplimiento de la constitución
| Artículo | Cumple | Excepción y justificación |
|----------|--------|---------------------------|
| {{I…}} | {{sí / no}} | |

## Contexto técnico
- Repos afectados: {{parte (../carpeta)}}
- Código existente relevante: {{archivo:línea — qué hace (del agente analista)}}

## Solución
{{Flujo de punta a punta. Diagrama si ayuda:}}
```mermaid
sequenceDiagram
  {{actor}}->>{{componente}}: {{acción}}
```

### Decisiones
| Decisión | Alternativas consideradas | Por qué esta | Trade-off aceptado | ADR |
|----------|---------------------------|--------------|--------------------|-----|
| {{}} | | | | |

## Datos y migraciones
{{Tablas/colecciones nuevas o cambiadas, índices, migración aditiva (expand → migrate → contract), backfill, retención de PII. "Sin cambios de datos" si aplica.}}

## Contratos
{{Endpoints, eventos o webhooks: método, ruta, request, response, códigos de error, quién consume. Compatibilidad hacia atrás. "Sin cambios de contrato" si aplica.}}

## Seguridad
{{Autorización por rol en servidor, validación de entradas, rate limit, datos sensibles en logs, OWASP relevante.}}

## Observabilidad
{{Logs (sin PII), métricas y alertas que dirán si funciona en prod.}}

## Estrategia de pruebas
| Criterio | Tipo de prueba | Repo | Qué verifica |
|----------|----------------|------|--------------|
| CA-01.1 | {{unitaria / integración / E2E / manual justificada}} | {{parte}} | {{}} |

## Despliegue y vuelta atrás
{{Orden de despliegue entre repos y migraciones, variables nuevas (solo nombres), feature flag, cómo se revierte.}}

## Riesgos
| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| {{}} | | | |
