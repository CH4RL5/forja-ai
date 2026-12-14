# Workspace de coordinación

Workspace de Claude Code para coordinar los repos del proyecto con el flujo spec-driven de
[framework-ai](https://github.com/CH4RL5/framework-ai).

- **Cómo se usa:** [`docs/framework/GUIA-RAPIDA.md`](docs/framework/GUIA-RAPIDA.md)
- **Cómo está hecho y sus límites:** [`docs/framework/ARQUITECTURA.md`](docs/framework/ARQUITECTURA.md)
- **Reglas del proyecto:** [`CLAUDE.md`](CLAUDE.md) · [`docs/constitucion.md`](docs/constitucion.md)
- **Estado:** [`ESTADO.md`](ESTADO.md) · [`LEDGER.md`](LEDGER.md) · `node scripts/spec.mjs listar`

## Requisitos
Node.js ≥ 20 · Claude Code ≥ 2.1.295 · repos como carpetas hermanas de esta.

## Mantenimiento
```bash
npm test                                   # pruebas del hook y de los scripts
node scripts/verificar-plantilla.mjs       # configuración del workspace
npx github:CH4RL5/framework-ai version .   # versión instalada y disponible
npx github:CH4RL5/framework-ai doctor .    # diagnóstico del workspace
npx github:CH4RL5/framework-ai actualizar . [--aplicar]
```

Este README es del proyecto: el framework no lo sobrescribe al actualizar.
