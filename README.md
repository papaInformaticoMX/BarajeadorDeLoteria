# 🎴 Lotería Mexicana · Cantor de cartas

Aplicación en **Angular** que baraja las 54 cartas de la lotería mexicana tradicional
y las canta en voz alta en español usando la **HTML5 Web Speech API**
(`window.speechSynthesis`).

## Cómo correrla

```bash
npm install     # solo la primera vez
npm start       # levanta el servidor de desarrollo
npm test        # corre las pruebas
```

Después abre <http://localhost:4200> en el navegador.
Para generar la versión de producción: `npm run build` (queda en `dist/`).

> La voz funciona mejor en Chrome y Edge. Si el navegador no tiene síntesis de voz,
> la aplicación sigue mostrando las cartas en pantalla y avisa con un mensaje.

## Instalarla y usarla sin internet

La versión publicada se puede instalar en el celular o la computadora desde el menú
del navegador (*Instalar aplicación* o *Agregar a pantalla de inicio*). Para que funcione
sin internet, déjala abierta cerca de un minuto la primera vez: en ese tiempo descarga
todas las cartas. Sin conexión solo suenan las voces en español
instaladas en el dispositivo; si no hay ninguna, las cartas avanzan en silencio.

Cuando se publica una versión nueva, aparece la segunda vez que se abre la app.

## Despliegue en GitHub Pages

La app se publica en <https://papainformaticomx.github.io/BarajeadorDeLoteria/>.

- **Automático**: cada push a `master` ejecuta `.github/workflows/deploy.yml`
  (build + publicación). Requiere que en *Settings > Pages > Source* esté
  seleccionado **GitHub Actions**.
- **Manual**: `npm run deploy` construye en producción y sube la carpeta a la
  rama `gh-pages` con `angular-cli-ghpages`. Para este modo, en
  *Settings > Pages > Source* hay que elegir la rama **gh-pages**.

El `baseHref` es relativo (`./` en `angular.json`), así la app funciona tanto en
`localhost` como en la subruta `/BarajeadorDeLoteria/`. Por eso las rutas de
`assets/cartas.json` y `barajas/…` se escriben sin `/` inicial.

## Cómo se juega

1. **Toca la carta** para comenzar: muestra y lee en voz alta cada carta, una por una.
   La baraja ya viene mezclada (algoritmo Fisher-Yates).
2. **Toca la carta otra vez** para pausar, y una vez más para continuar. Al continuar
   se repite la carta que está en pantalla.
3. **Toca la carta dos veces seguidas**, o usa el icono de flechas cruzadas que está
   sobre ella, para barajar de nuevo. Si hay una ronda a medias, queda en pausa y se
   pide confirmación antes de borrarla.

En el menú ☰, arriba a la izquierda:

- **Nueva ronda**: también baraja de nuevo.
- **Configuración**: ajusta la pausa, es decir, los segundos de silencio entre una
  carta y otra.
- **Modo nocturno**: cambia a colores oscuros. Mientras no lo elijas, la app usa el
  modo que tenga el dispositivo.

Debajo quedan las cartas que ya se cantaron, empezando por la más
reciente. La ronda y la pausa se guardan en el navegador: si se recarga la página, se
puede continuar donde iba. Mientras se canta, la pantalla no se apaga (si el navegador
lo permite).

## Dónde está cada cosa

```
barajas/                              Las 54 imágenes originales (1.ElGallo.jpg … 54.LaRana.jpg)
public/barajas/                       Las imágenes que usa la app (WebP), generadas de las originales
herramientas/                         Genera las imágenes WebP y los iconos (npm run imagenes)
src/assets/cartas.json                ★ Los textos: número, nombre e imagen de cada carta
src/app/modelos/carta.ts              La interfaz Carta (qué campos tiene una carta)
src/app/servicios/baraja.service.ts   Carga el JSON y baraja (Fisher-Yates)
src/app/servicios/voz.service.ts      Envoltorio de la Web Speech API (voz en español)
src/app/servicios/memoria.service.ts  Guarda la ronda y la pausa en el navegador
src/app/servicios/tema.service.ts     Cambia entre el modo claro y el nocturno
src/app/servicios/pantalla.service.ts Evita que se apague la pantalla mientras se canta
src/app/componentes/carta/            Dibuja una carta (grande o en miniatura)
src/app/app.component.*               La partida: orden, avance, botones y ajustes
src/styles.css                        Tailwind y la animación de las cartas
ngsw-config.json                      Qué archivos se guardan para usar la app sin internet
```

## Cómo modificarla

- **Cambiar nombres o el orden de los textos**: edita `src/assets/cartas.json`.
  No hay que tocar ningún `.ts`: la aplicación lee el JSON al arrancar.
- **Agregar o reemplazar imágenes**: deja el original en `barajas/`, corre
  `npm run imagenes` y apunta el campo `imagen` del JSON al archivo `.webp` generado
  (mismo nombre, otra extensión).
- **Cambiar colores**: edita las clases de Tailwind en los archivos `.html`.
- **Cambiar el idioma o la voz**: constantes y método `elegirVoz()`
  en `voz.service.ts` (por defecto `es-MX`, con respaldo a cualquier voz `es-*`).

## Notas técnicas

- Angular 22 con componentes *standalone* y *signals*, sin módulos NgModules.
- El contenido de `public/` y el JSON de `src/assets/` se publican como *assets*
  según el mapeo del archivo `angular.json` (se sirven en `/barajas/` y `/assets/`).
- `VozService` cancela la lectura anterior antes de hablar, para que dos cartas
  nunca se encimen, y avisa al componente cuando termina (`onend`) para programar
  la siguiente carta.
- Si el navegador no expone `speechSynthesis`, `VozService.soportada` es `false`
  y la interfaz muestra un aviso en lugar de fallar.
