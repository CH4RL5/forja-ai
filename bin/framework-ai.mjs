#!/usr/bin/env node
// Punto de entrada del paquete. Corre siempre: npm lo invoca a través de un enlace en
// node_modules/.bin, así que no se puede comparar process.argv[1] con la ruta real del archivo.
import { main } from '../lib/cli.mjs';

main(process.argv.slice(2))
  .then((code) => process.exit(code))
  .catch((e) => {
    console.error(`Error: ${e.message}`);
    process.exit(1);
  });
