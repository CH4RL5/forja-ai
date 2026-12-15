<div align="center">

# 📚 Documentación de framework-ai

Desarrollo guiado por especificaciones para Claude Code.<br>
Esta carpeta es del framework: se actualiza sola con `framework-ai actualizar`.

</div>

---

## Por dónde empezar

| Si quieres… | Lee |
|---|---|
| Usarlo hoy mismo | 🚀 [Guía rápida](GUIA-RAPIDA.md) |
| Entender cómo se pasa de una idea a código aprobado | 🔄 [Flujo spec-driven](SPEC-DRIVEN.md) |
| Ajustarlo a tu proyecto: modelos, repos, revisores, skills | ⚙️ [Configuración](CONFIGURACION.md) |
| Saber por qué está hecho así y qué protege de verdad | 🏗️ [Arquitectura](ARQUITECTURA.md) |
| Resolver un error o un bloqueo | 🩺 [Solución de problemas](SOLUCION-PROBLEMAS.md) |
| Ver una spec completa de ejemplo | 📄 [001-recuperar-contrasena](ejemplo-spec/001-recuperar-contrasena/spec.md) |

## Mapa del framework

```mermaid
flowchart TB
    subgraph Sesión["Tu sesión de Claude Code (orquestador · opus)"]
        S[Skills<br/>/levantar … /cerrar]
        R[Reglas<br/>.claude/rules/]
    end
    subgraph Agentes["Subagentes (nunca el modelo del orquestador)"]
        I[Implementadores<br/>uno por repo · sonnet]
        V[Revisores<br/>solo lectura · sonnet]
        C[Cronista<br/>bitácora · haiku]
    end
    H{{Hooks<br/>guard · sesion}}
    W[(Workspace<br/>specs · ESTADO · bitácora)]
    Repos[(Repos hermanos)]

    S --> I & V & C
    H -. vigila cada llamada .-> S & I & V & C
    I --> Repos
    C --> W
    S --> W
    H -->|al iniciar y tras compactar| R
```

## Glosario

| Término | Significado |
|---|---|
| **Workspace** | La carpeta donde está instalado el framework y donde abres Claude Code. Coordina, no contiene código de producto. |
| **Repo hermano** | Cada repo del proyecto, en una carpeta junto al workspace (`../api`, `../web`). |
| **Orquestador** | Tu sesión de Claude Code. Conversa contigo, escribe specs y delega; no edita código. |
| **Implementador** | Subagente de un repo. Programa una tarea aprobada, en una rama, con pruebas. |
| **Revisor** | Subagente de solo lectura que revisa una rama o una spec y reporta hallazgos por severidad. |
| **Spec** | Carpeta `specs/NNN-slug/` con requisitos, especificación, diseño y tareas. |
| **CA** | Criterio de aceptación en formato EARS (`CUANDO … EL SISTEMA DEBE …`). |
| **Bitácora** | Historial en `docs/bitacora/`, una entrada por paso, escrita por el cronista. |
| **Archivo del framework** | Se reemplaza al actualizar. Si lo editas, la versión nueva queda como `*.framework-nuevo`. |
| **Archivo del proyecto** | Tuyo. El framework nunca lo toca al actualizar. |
