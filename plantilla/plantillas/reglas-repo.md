# Reglas del repo {{PARTE}} (../{{CARPETA}})

> Archivo del proyecto: lo crea `agregar-repo` y el framework no lo toca al actualizar.
> Se carga en cada sesión y en cada subagente: mantenlo en menos de 40 líneas. El detalle técnico
> vive en `../{{CARPETA}}/CLAUDE.md`; aquí va lo que el orquestador, el implementador y los revisores
> deben saber sin abrir el repo.

- **Stack:** {{STACK}}
- **Verificación antes de entregar:** `{{CMD_VERIFICAR}}`
- **Ramas:** trabajo → `{{RAMA_STAGING}}` → `{{RAMA_PROD}}`
- **Modelo del implementador:** {{MODELO}} (se cambia con `node scripts/modelos.mjs`)

## Convenciones
- {{Nombres, estructura de carpetas, manejo de errores, estilo de pruebas que este repo exige.}}

## Zonas sensibles y revisores obligatorios
| Ruta o patrón | Por qué | Revisor obligatorio |
|---------------|---------|---------------------|
| {{p. ej. src/billing/**}} | {{dinero}} | {{revisor-seguridad}} |

## Prohibido en este repo
- {{p. ej. SQL crudo fuera de src/db; dependencias nuevas sin ADR; tocar migraciones ya aplicadas.}}

## Contratos con otras partes
- {{Endpoint, evento o paquete que consume otra parte y quién lo consume. "Ninguno" si aplica.}}
