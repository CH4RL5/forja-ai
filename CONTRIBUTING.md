# 🤝 Contribuir a framework-ai

Cómo proponer cambios al framework sin romper los workspaces que ya lo usan.

---

## Flujo de un cambio

```mermaid
flowchart LR
    A[Rama desde main] --> B[Cambio + pruebas] --> C["npm test en verde"] --> D[PR con plantilla] --> E[CI Linux + Windows] --> F[Revisión CODEOWNERS] --> G[Merge] --> H[Release vX.Y.Z]
```

| Paso | Detalle |
|---|---|
| Rama | `feat/…`, `fix/…` o `docs/…` desde `main` |
| Pruebas | `npm test` corre el instalador, el paquete vía `npm exec`, los enlaces de la documentación y las pruebas de la plantilla |
| PR | Llena la plantilla: tipo de cambio, checklist y cómo se probó |
| CI | Linux y Windows con Node 20 y 22, más una instalación de prueba |
| Revisión | Los cambios a `plantilla/.claude/hooks/`, `settings.json` y `lib/` los revisa quien aparece en CODEOWNERS |
| Release | Sube `version` en `package.json`, mueve las notas al encabezado de la versión en `CHANGELOG.md`, mergea y publica la release `vX.Y.Z` sobre `main` |

## Reglas

| Regla | Por qué |
|---|---|
| **El hook primero en pruebas** | Cada comando que deba pasar, preguntar o bloquearse entra como caso en `plantilla/.claude/hooks/*.test.mjs` antes del cambio |
| **Fallar cerrado** | Si el hook no puede decidir, bloquea. No se agregan excepciones genéricas por comodidad |
| **Framework vs. proyecto** | Todo lo nuevo en `plantilla/` se actualiza en cada workspace; lo que deba ser del proyecto va en `SEMILLAS` (`lib/instalador.mjs`) |
| **Compatibilidad** | Un cambio que obliga a migrar a mano es versión mayor y lleva pasos de migración en el CHANGELOG |
| **Sin dependencias externas** | El hook y los scripts corren con Node puro en cualquier máquina |
| **Detectar el script con `esEntrada()`** | Nunca `import.meta.url === pathToFileURL(process.argv[1])`: falla por enlaces de npm y mayúsculas de unidad en Windows |
| **Versiones con `#` en la documentación** | `github:CH4RL5/framework-ai#vX.Y.Z`; una prueba rechaza la forma con `@` |
| **Enlaces que funcionan** | Una prueba revisa que todo enlace relativo en la documentación apunte a un archivo existente |
| **Español** | Docs, mensajes y nombres de dominio; los identificadores de código pueden ir en inglés si ya lo están |

## Estilo de la documentación

- Cada página empieza con el título, la ruta (`📚 Documentación › Página`) y una frase de propósito.
- Tablas para comparar o listar; avisos de GitHub (`[!IMPORTANT]`, `[!TIP]`, `[!NOTE]`, `[!WARNING]`, `[!CAUTION]`)
  para lo que no se debe pasar por alto.
- Diagramas en Mermaid cuando un flujo se entiende mejor visto.
- Navegación al pie: anterior · índice · siguiente.
- Una sola fuente por tema: el README del repo enlaza a la documentación en lugar de repetirla.

## Probar en Claude Code real

Las pruebas automáticas ejecutan los hooks como procesos. Antes de una release, corre en una sesión real los casos
de [Arquitectura › Verificación](plantilla/docs/framework/ARQUITECTURA.md#verificación) y anota el resultado en el PR.
