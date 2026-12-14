# 001-recuperar-contrasena · Recuperar contraseña — Levantamiento de requerimientos

- Creado: 2026-12-14
- Entrevistados: usuario (dueño de producto), equipo de soporte

> Ejemplo de referencia del framework. Muestra el nivel de detalle esperado; no es un proyecto real.

## Problema y objetivo
Hoy un usuario que olvida su contraseña escribe a soporte, que la restablece a mano. Soporte recibe
~120 tickets al mes por esto (≈10 horas). Objetivo: que el usuario la recupere solo, de forma segura.

## Usuarios y roles
| Rol | Quién es | Qué puede ver | Qué puede hacer |
|-----|----------|---------------|-----------------|
| Usuario registrado | Cliente con cuenta y correo verificado | Solo su cuenta | Pedir y usar un enlace de recuperación |
| Soporte | Equipo interno | Historial de solicitudes (sin el enlace) | Consultar si se envió un correo |

## Flujos
### Proceso actual
1. El usuario escribe a soporte. 2. Soporte valida identidad por teléfono. 3. Soporte asigna una
contraseña temporal y la envía por correo.

### Proceso esperado (camino feliz)
1. En "Iniciar sesión", el usuario elige "Olvidé mi contraseña" y escribe su correo.
2. Recibe un correo con un enlace de un solo uso.
3. Abre el enlace, define una contraseña nueva y queda con sesión cerrada en todos sus dispositivos.
4. Inicia sesión con la nueva contraseña.

### Variantes y excepciones
- El correo no existe: la pantalla responde igual que si existiera (no revelar cuentas).
- El enlace venció o ya se usó: se informa y se ofrece pedir otro.
- Muchas solicitudes seguidas: se limita para evitar abuso.

## Reglas de negocio
- El enlace vence a los 30 minutos y sirve una sola vez.
- Pedir un enlace nuevo invalida los anteriores.
- Máximo 3 solicitudes por correo por hora.
- La contraseña nueva cumple la política vigente: mínimo 12 caracteres y no igual a la anterior.

## Datos
| Dato | Origen | Obligatorio | Personal (PII) | Retención / borrado |
|------|--------|-------------|----------------|---------------------|
| Correo | Usuario | Sí | Sí | El de la cuenta; no se duplica |
| Solicitud de recuperación (fecha, IP, estado) | Sistema | Sí | IP sí | 90 días, luego se borra |

## Integraciones
| Sistema | Dueño | Qué se intercambia | Contrato existente |
|---------|-------|--------------------|--------------------|
| Proveedor de correo transaccional | Infraestructura | Envío del correo | Sí, ya se usa para verificar cuentas |

## Restricciones
- Fecha: antes del cierre de mes.
- Presupuesto / horas: 24 horas de desarrollo.
- Tecnología impuesta (solo si es obligatoria): ninguna.
- Legal / normativa: aviso de privacidad vigente cubre el uso del correo.

## Requisitos no funcionales
- Volumen esperado (usuarios, registros, peticiones por minuto): hasta 20 solicitudes por minuto en picos.
- Tiempo de respuesta aceptable: el correo llega en menos de 2 minutos.
- Disponibilidad: la de la aplicación actual.
- Dispositivos / navegadores: web móvil y escritorio.
- Idioma y accesibilidad: español; WCAG 2.2 AA.

## Criterios de éxito
- Los tickets de soporte por contraseña bajan al menos 70% en 60 días.

## Fuera de alcance
- Recuperación por SMS o preguntas secretas.
- Cambio de correo de la cuenta.

## Supuestos
- Todos los usuarios activos tienen correo verificado (validado con soporte el 2026-12-14).

## Preguntas abiertas
| ID | Pregunta | Dueño | Estado |
|----|----------|-------|--------|
| P-01 | ¿Se cierran las sesiones abiertas al cambiar la contraseña? | Usuario | Resuelta |
| P-02 | ¿Cuánto vive el enlace? | Usuario | Resuelta |

## Registro de respuestas
| Fecha | Pregunta | Respuesta | Quién |
|-------|----------|-----------|-------|
| 2026-12-14 | P-01 | Sí, en todos los dispositivos | Usuario |
| 2026-12-14 | P-02 | 30 minutos, un solo uso | Usuario |
