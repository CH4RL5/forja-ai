# 001-recuperar-contrasena · Recuperar contraseña — Diseño técnico

## Cumplimiento de la constitución
| Artículo | Cumple | Excepción y justificación |
|----------|--------|---------------------------|
| III. Seguridad | Sí | |
| IV. Datos | Sí | |
| V. Calidad y pruebas | Sí | |
| VI. Simplicidad | Sí | Sin dependencias nuevas |

## Contexto técnico
- Repos afectados: backend (../api), frontend (../web)
- Código existente relevante: módulo de autenticación y servicio de correo ya usado para verificar cuentas.

## Solución
```mermaid
sequenceDiagram
  Usuario->>Web: correo
  Web->>API: POST /auth/password-reset
  API->>Correo: enlace con token
  Usuario->>Web: abre enlace y define contraseña
  Web->>API: POST /auth/password-reset/confirm
  API->>API: marca usado y revoca sesiones
```

### Decisiones
| Decisión | Alternativas consideradas | Por qué esta | Trade-off aceptado | ADR |
|----------|---------------------------|--------------|--------------------|-----|
| Token aleatorio de 32 bytes, guardado como hash SHA-256 | JWT firmado | Revocable y de un solo uso sin lista negra | Una consulta a BD por validación | — |
| Rate limit por correo en BD | Limitador en memoria | Funciona con varias instancias | Escritura extra por solicitud | — |

## Datos y migraciones
Tabla nueva `password_reset_requests` (id, user_id nullable, email_hash, token_hash, expires_at,
used_at, ip, created_at). Migración aditiva. Índices por token_hash y por (email_hash, created_at).
Job diario borra filas con más de 90 días.

## Contratos
- `POST /auth/password-reset` `{ email }` → 202 siempre (mismo cuerpo exista o no la cuenta).
- `POST /auth/password-reset/confirm` `{ token, password }` → 204; 410 si vencido o usado; 422 si la contraseña no cumple la política.
Endpoints nuevos: sin cambios de compatibilidad.

## Seguridad
Respuesta idéntica y tiempo similar exista o no la cuenta; token solo en hash; rate limit por correo e IP;
revocación de sesiones al confirmar; el token nunca se escribe en logs.

## Observabilidad
Métricas: solicitudes, correos enviados, confirmaciones, rechazos por rate limit. Log de fallas del proveedor de correo sin PII.

## Estrategia de pruebas
| Criterio | Tipo de prueba | Repo | Qué verifica |
|----------|----------------|------|--------------|
| CA-01.1 | Integración | backend | 202 y mismo cuerpo con correo existente e inexistente |
| CA-01.2 | Integración | backend | Se encola el correo con enlace para cuenta verificada |
| CA-01.3 | Integración | backend | El token anterior devuelve 410 tras pedir uno nuevo |
| CA-01.4 | Integración | backend | La cuarta solicitud en 60 min no envía correo |
| RF-02 | Integración | backend | Vigencia, uso único, política y revocación de sesiones |
| RF-01 | E2E | frontend | Formulario de solicitud y mensaje neutro |
| RF-02 | E2E | frontend | Formulario de contraseña, enlace inválido y errores de política |
| RNF-01 | Carga | backend | 20 req/min durante 5 min, p95 < 500 ms |
| RNF-02 | Manual justificada | backend | Consulta de solo lectura tras el primer borrado |

## Despliegue y vuelta atrás
Orden: migración → backend → frontend. Variable nueva: `PASSWORD_RESET_URL_BASE`. Vuelta atrás:
ocultar el enlace "Olvidé mi contraseña" en frontend; la tabla nueva no afecta al resto.

## Riesgos
| Riesgo | Probabilidad | Impacto | Mitigación |
|--------|--------------|---------|------------|
| Correo cae en spam | Media | Alto | Mismo remitente y dominio ya verificados que el correo de verificación |
| Enumeración de cuentas por tiempo de respuesta | Baja | Medio | Envío asíncrono; respuesta inmediata en ambos casos |
