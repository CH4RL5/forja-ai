# Workspace de coordinación

Workspace de Claude Code que coordina los repos del proyecto con el flujo spec-driven de
[framework-ai](https://github.com/CH4RL5/framework-ai).

| | |
|---|---|
| 🚀 Cómo se usa | [Guía rápida](docs/framework/GUIA-RAPIDA.md) |
| 📚 Toda la documentación | [docs/framework](docs/framework/README.md) |
| 📐 Reglas del proyecto | [CLAUDE.md](CLAUDE.md) · `docs/constitucion.md` · `.claude/rules/repos/` |
| 📊 Estado | [ESTADO.md](ESTADO.md) · [LEDGER.md](LEDGER.md) · `docs/bitacora/` |

## Requisitos

Node.js ≥ 20 · Claude Code ≥ 2.1.295 · repos como carpetas hermanas de esta.

## Mantenimiento

```bash
npx github:CH4RL5/framework-ai doctor .              # diagnóstico del workspace
npx github:CH4RL5/framework-ai version .             # versión instalada y disponible
npx github:CH4RL5/framework-ai actualizar .          # plan de actualización (no escribe)
npx github:CH4RL5/framework-ai actualizar . --aplicar
npm test                                             # pruebas del hook y de los scripts
```

> Este README es del proyecto: el framework no lo sobrescribe al actualizar.
