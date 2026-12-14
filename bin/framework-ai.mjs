#!/usr/bin/env node
/**
 * framework-ai: instala y actualiza el framework en un workspace de Claude Code.
 *
 *   framework-ai instalar [destino]                  instala en una carpeta nueva o existente
 *   framework-ai actualizar [destino] [--aplicar] [--forzar]
 *                                                    sin --aplicar solo muestra el plan
 *   framework-ai version [destino]                   versión disponible e instalada
 *   framework-ai doctor [destino]                    diagnóstico del workspace (entorno, configuración, hooks)
 */
import { parseArgs } from 'node:util';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOCK, aplicar, planificar, resumen, version } from '../lib/instalador.mjs';
import { diagnosticar, formatoDiagnostico } from '../lib/doctor.mjs';

const AYUDA = `Uso:
  framework-ai instalar [destino]                     (por defecto, la carpeta actual)
  framework-ai actualizar [destino] [--aplicar] [--forzar]
  framework-ai version [destino]
  framework-ai doctor [destino]

Más información: README.md del repo framework-ai.`;

const SIGUIENTES = (destino) => `
Siguientes pasos:
  cd ${destino}
  node scripts/agregar-repo.mjs --parte <parte> --carpeta <carpeta-hermana> --stack "<stack>" --verificar "<comando>"
  (llena los marcadores de CLAUDE.md)
  npx github:CH4RL5/framework-ai doctor .
  claude          # acepta el diálogo de confianza y corre /constitucion
Guía: docs/framework/GUIA-RAPIDA.md`;

export async function main(argv, salida = console) {
  const [cmd, ...resto] = argv;
  const { values, positionals } = parseArgs({
    args: resto,
    allowPositionals: true,
    options: { aplicar: { type: 'boolean', default: false }, forzar: { type: 'boolean', default: false } },
  });
  const destino = resolve(positionals[0] ?? '.');
  const v = version();
  const instalada = () => (existsSync(join(destino, LOCK)) ? JSON.parse(readFileSync(join(destino, LOCK), 'utf8')).version : null);

  switch (cmd) {
    case 'instalar': {
      if (instalada()) {
        salida.error(`Ya hay un framework instalado en ${destino} (v${instalada()}). Usa "actualizar".`);
        return 1;
      }
      mkdirSync(destino, { recursive: true });
      const plan = await planificar(destino);
      aplicar(destino, plan, { version: v });
      salida.log(`framework-ai v${v} instalado en ${destino}\n\n${resumen(plan)}\n${SIGUIENTES(destino)}`);
      return 0;
    }
    case 'actualizar': {
      if (!instalada()) {
        salida.error(`No hay framework instalado en ${destino}. Usa "instalar".`);
        return 1;
      }
      const plan = await planificar(destino);
      const titulo = `v${instalada()} → v${v}`;
      if (!values.aplicar) {
        salida.log(`Plan de actualización ${titulo} (no se escribió nada):\n\n${resumen(plan)}\n\nAplica con: framework-ai actualizar ${positionals[0] ?? '.'} --aplicar`);
        return 0;
      }
      aplicar(destino, plan, { version: v, forzar: values.forzar });
      const conflictos = plan.acciones.filter((a) => a.tipo === 'conflicto').length;
      salida.log(`Actualizado ${titulo}.\n\n${resumen(plan)}`);
      if (conflictos && !values.forzar) {
        salida.log(`\n${conflictos} archivo(s) con cambios tuyos: compáralos con su *.framework-nuevo, fusiona a mano y borra el .framework-nuevo.`);
      }
      salida.log('\nVerifica: npm test && node scripts/verificar-plantilla.mjs');
      return 0;
    }
    case 'doctor': {
      const res = diagnosticar(positionals[0] ?? '.');
      salida.log(formatoDiagnostico(res));
      return res.some((r) => r.nivel === 'error') ? 1 : 0;
    }
    case 'version':
      salida.log(`Disponible: v${v}\nInstalada en ${destino}: ${instalada() ? `v${instalada()}` : 'ninguna'}`);
      return 0;
    default:
      salida.log(AYUDA);
      return cmd ? 64 : 0;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2))
    .then((code) => process.exit(code))
    .catch((e) => {
      console.error(`Error: ${e.message}`);
      process.exit(1);
    });
}
