# 001-recuperar-contrasena · Recuperar contraseña

- Nivel: completo
- Creada: 2026-12-14
- Origen: requisitos.md

## Resumen
Un usuario registrado que olvidó su contraseña puede restablecerla solo, mediante un enlace de un
solo uso enviado a su correo, sin intervención de soporte y sin revelar qué correos tienen cuenta.

## Glosario
- Enlace de recuperación: URL de un solo uso, ligada a una cuenta, que vence a los 30 minutos.
- Solicitud: cada vez que alguien pide un enlace para un correo.

## Historias de usuario
- HU-01: Como usuario registrado, quiero recibir un enlace en mi correo para recuperar el acceso sin llamar a soporte.
- HU-02: Como usuario registrado, quiero que al cambiar la contraseña se cierren mis otras sesiones para que nadie más siga dentro.

## Requisitos funcionales
### RF-01 — Solicitar enlace de recuperación
Origen: HU-01 · requisitos.md §Flujos
- CA-01.1: CUANDO alguien envía un correo con formato válido EL SISTEMA DEBE mostrar el mensaje "Si el correo tiene cuenta, te enviamos un enlace" sin indicar si la cuenta existe.
- CA-01.2: CUANDO el correo pertenece a una cuenta verificada EL SISTEMA DEBE enviar un correo con un enlace de recuperación en menos de 2 minutos.
- CA-01.3: CUANDO se emite un enlace nuevo para una cuenta EL SISTEMA DEBE invalidar los enlaces anteriores de esa cuenta.
- CA-01.4: SI un mismo correo supera 3 solicitudes en 60 minutos ENTONCES EL SISTEMA DEBE dejar de enviar correos para ese correo hasta que pasen 60 minutos desde la primera, mostrando el mismo mensaje de CA-01.1.

### RF-02 — Definir contraseña nueva
Origen: HU-01, HU-02 · requisitos.md §Reglas de negocio
- CA-02.1: CUANDO el usuario abre un enlace vigente y no usado EL SISTEMA DEBE mostrar el formulario de contraseña nueva.
- CA-02.2: SI el enlace venció o ya se usó ENTONCES EL SISTEMA DEBE mostrar "El enlace ya no es válido" y la opción de pedir otro.
- CA-02.3: SI la contraseña nueva tiene menos de 12 caracteres o es igual a la anterior ENTONCES EL SISTEMA DEBE rechazarla e indicar la regla incumplida.
- CA-02.4: CUANDO el usuario guarda una contraseña válida EL SISTEMA DEBE marcar el enlace como usado y cerrar todas las sesiones activas de esa cuenta.

## Requisitos no funcionales
### RNF-01 — Capacidad de solicitudes
- Métrica: 20 solicitudes por minuto sostenidas durante 5 minutos con p95 menor a 500 ms en la respuesta de RF-01.
- Verificación: prueba de carga en staging.

### RNF-02 — Retención de solicitudes
- Métrica: ninguna solicitud con más de 90 días permanece almacenada.
- Verificación: consulta de solo lectura en prod tras la primera ejecución de la limpieza.

## Reglas de negocio
- RN-01: El enlace vence a los 30 minutos y es de un solo uso.
- RN-02: Política de contraseña vigente: mínimo 12 caracteres y distinta de la anterior.

## Casos borde y errores
- Correo con mayúsculas o espacios alrededor: se trata como el mismo correo.
- Dos enlaces abiertos en pestañas distintas: solo el más reciente funciona (CA-01.3).
- Falla del proveedor de correo: el usuario ve el mismo mensaje de CA-01.1; el fallo queda registrado para soporte.
- Cuenta deshabilitada: se comporta como correo inexistente.

## Fuera de alcance
- Recuperación por SMS o preguntas secretas.
- Cambio de correo de la cuenta.

## Historial de cambios
| Fecha | Cambio | Motivo | Aprobó |
|-------|--------|--------|--------|
| 2026-12-14 | Versión inicial | — | Usuario |
