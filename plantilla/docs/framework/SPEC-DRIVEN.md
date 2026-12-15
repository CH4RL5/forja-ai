# 🔄 Flujo spec-driven

> [📚 Documentación](README.md) › Flujo spec-driven

Cómo una idea se convierte en código aprobado, verificado y trazable. Las reglas exactas que sigue Claude
están en `.claude/rules/framework/spec-driven.md`.

---

## Principio

> [!IMPORTANT]
> **Nada se implementa sin una tarea de una spec aprobada.** El hook lo impone: bloquea cualquier delegación a un
> implementador cuyo brief no traiga `Tarea: <spec>#T-NN` de una spec aprobada y sin cambios.

## Etapas

| Etapa | Archivo en `specs/NNN-slug/` | Responde | Skill | Avanza cuando |
|---|---|---|---|---|
| Levantamiento | `requisitos.md` | ¿Qué problema, para quién, con qué reglas y límites? | `/levantar` | No quedan preguntas abiertas |
| Especificación | `spec.md` | ¿**Qué** debe hacer el sistema? | `/especificar` | Criterios EARS válidos; `revisor-spec` sin bloqueantes |
| Diseño | `diseno.md` | ¿**Cómo**? Datos, contratos, seguridad, pruebas | `/disenar` | Cada criterio tiene estrategia de prueba |
| Tareas | `tareas.md` | ¿En qué unidades delegables? | `/desglosar` | Todo criterio y requisito no funcional cubierto |
| Aprobación | `aprobacion.json` | ¿Lo apruebas tal cual? | `/aprobar` | Tú confirmas; se guarda el hash de cada archivo |

## Niveles

| Nivel | Cuándo | Archivos |
|---|---|---|
| **Completo** | Todo lo que no sea ligero | `requisitos.md` · `spec.md` · `diseno.md` · `tareas.md` |
| **Ligero** | Un solo repo; sin cambios de datos, contratos, roles ni pantallas nuevas; ≤ ~1 día; o un bug claro | `spec.md` · `tareas.md` |
| **HOTFIX** | Solo con riesgo activo en producción | Brief con `Tarea: HOTFIX — <motivo>`; el hook te pide confirmar; la spec ligera se registra después |

## Criterios de aceptación (EARS)

Cada criterio describe **un** comportamiento observable que una prueba puede demostrar.

| Patrón | Forma | Ejemplo |
|---|---|---|
| Ubicuo | `EL SISTEMA DEBE …` | EL SISTEMA DEBE guardar la fecha de cada solicitud. |
| Evento | `CUANDO <evento> EL SISTEMA DEBE …` | CUANDO el usuario envía su correo EL SISTEMA DEBE mostrar un mensaje neutro. |
| Estado | `MIENTRAS <estado> EL SISTEMA DEBE …` | MIENTRAS la cuenta esté bloqueada EL SISTEMA DEBE rechazar el inicio de sesión. |
| No deseado | `SI <condición> ENTONCES EL SISTEMA DEBE …` | SI el enlace venció ENTONCES EL SISTEMA DEBE ofrecer pedir otro. |
| Opcional | `DONDE <característica> EL SISTEMA DEBE …` | DONDE exista 2FA EL SISTEMA DEBE pedir el código. |

Los requisitos no funcionales llevan **métrica con número** y **cómo se verifica**
(p. ej. *p95 < 500 ms con 20 solicitudes por minuto; prueba de carga en staging*).

## Validación

| Quién | Qué revisa |
|---|---|
| `node scripts/spec.mjs validar` (determinista) | Marcadores sin llenar, `[NECESITA ACLARACIÓN]`, preguntas abiertas, formato EARS, IDs, RNF con número, estrategia de prueba por criterio, cobertura total por tareas, repos válidos, dependencias sin ciclos |
| `revisor-spec` (Sonnet, esfuerzo alto) | Ambigüedad, verificabilidad, huecos frente al levantamiento, contradicciones, decisiones de producto no tomadas, alcance del diseño, constitución |

## Aprobación y control de cambios

```mermaid
stateDiagram-v2
    [*] --> Borrador
    Borrador --> Aprobada: /aprobar (tú confirmas)
    Aprobada --> Modificada: se edita cualquier archivo
    Modificada --> Aprobada: historial de cambios + /aprobar
    Aprobada --> Implementada: todas las tareas terminadas
    Implementada --> [*]
```

- La aprobación guarda el hash de cada archivo en `aprobacion.json`. Ese archivo solo lo escribe
  `spec.mjs aprobar`, siempre con tu confirmación.
- Si alguien edita la spec después, el hook deja de permitir `/delegar` hasta que vuelvas a aprobar.
- Para cambiar algo aprobado: edita, agrega una fila en **Historial de cambios** de `spec.md` y corre `/aprobar`.

## De la tarea al cierre

| Paso | Qué se exige |
|---|---|
| `/delegar <spec>#T-NN` | Brief armado desde la spec: criterios literales y extracto del diseño |
| Implementador | Primero las pruebas de cada criterio; verificación del repo en verde; reporte por criterio |
| `/revisar` | Cada afirmación del reporte se comprueba contra la rama |
| `/revisar-rama` | Revisores según lo que tocó el diff y las zonas sensibles del repo |
| `/cerrar` | Evidencia por criterio **en el ambiente donde aplica** (staging o producción) |

## Ejemplo completo

[`ejemplo-spec/001-recuperar-contrasena/`](ejemplo-spec/001-recuperar-contrasena/requisitos.md): las cuatro
etapas de una funcionalidad real, válida y aprobable. Úsala como referencia del nivel de detalle esperado.

---

<sub>← [🚀 Guía rápida](GUIA-RAPIDA.md) · [📚 Índice](README.md) · Siguiente: [⚙️ Configuración](CONFIGURACION.md) →</sub>
