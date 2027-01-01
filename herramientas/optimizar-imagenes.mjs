// Convierte las imágenes originales de barajas/ a WebP, en tamaño grande y en
// miniatura, y genera los iconos de la aplicación. Uso: npm run imagenes
import { mkdir, readdir } from 'node:fs/promises';
import { join, parse } from 'node:path';
import sharp from 'sharp';

const raiz = join(import.meta.dirname, '..');
const origen = join(raiz, 'barajas');
const destino = join(raiz, 'public/barajas');
const miniaturas = join(destino, 'miniaturas');
const iconos = join(raiz, 'public/iconos');

/** Las miniaturas se ven a 74 px de ancho; se deja margen para pantallas densas. */
const ANCHO_MINIATURA = 185;

await mkdir(miniaturas, { recursive: true });
await mkdir(iconos, { recursive: true });

const archivos = (await readdir(origen)).filter((nombre) => /\.(jpe?g|png|webp)$/i.test(nombre));
for (const archivo of archivos) {
  const imagen = sharp(join(origen, archivo));
  const nombre = `${parse(archivo).name}.webp`;
  await imagen.clone().webp({ quality: 80, effort: 6 }).toFile(join(destino, nombre));
  await imagen
    .clone()
    .resize({ width: ANCHO_MINIATURA })
    .webp({ quality: 78, effort: 6 })
    .toFile(join(miniaturas, nombre));
}

for (const lado of [180, 192, 512]) {
  await sharp(join(import.meta.dirname, 'icono.svg'), { density: 144 })
    .resize(lado, lado)
    .png()
    .toFile(join(iconos, `icono-${lado}.png`));
}

console.log(`Listo: ${archivos.length} cartas y 3 iconos.`);
