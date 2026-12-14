# 001-recuperar-contrasena · Recuperar contraseña — Tareas

## Tareas

### T-01 — API de solicitud de enlace con rate limit
- Repo: backend
- Cubre: RF-01, RNF-01, RNF-02
- Depende de: —
- Pruebas: integración de CA-01.1 a CA-01.4; prueba del job de limpieza; script de carga para RNF-01
- Hecho cuando: migración aditiva entregada (no aplicada) y endpoint documentado en el README

### T-02 — API de confirmación de contraseña nueva
- Repo: backend
- Cubre: RF-02
- Depende de: T-01
- Pruebas: integración de CA-02.1 a CA-02.4, incluida la revocación de sesiones
- Hecho cuando: los códigos 204, 410 y 422 responden según el contrato de diseno.md

### T-03 — Pantallas de solicitud y de contraseña nueva
- Repo: frontend
- Cubre: CA-01.1, CA-02.1, CA-02.2, CA-02.3
- Depende de: T-01, T-02
- Pruebas: E2E del flujo completo y de enlace inválido; pruebas de accesibilidad de ambos formularios
- Hecho cuando: el enlace "Olvidé mi contraseña" aparece en la pantalla de inicio de sesión
