/**
 * ¿Este módulo es el script que se ejecutó (y no un import)?
 *
 * Comparar `import.meta.url` con `pathToFileURL(process.argv[1])` falla cuando el script se invoca
 * por un enlace simbólico (npm .bin), con otra mayúscula de unidad en Windows (D:\ vs d:\) o con
 * barras distintas. En un hook eso es grave: si main() no corre, el hook no bloquea nada.
 * Aquí se comparan las rutas reales y, en Windows, sin distinguir mayúsculas.
 */
import { realpathSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const real = (p) => {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
};

export function esEntrada(metaUrl, argv1 = process.argv[1], plataforma = process.platform) {
  if (!argv1) return false;
  const a = real(argv1);
  const b = real(fileURLToPath(metaUrl));
  return plataforma === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}
