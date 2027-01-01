# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Comandos

- `npm install` — solo la primera vez (npm; `angular.json` declara `packageManager: npm`).
- `npm start` — `ng serve` en http://localhost:4200 (configuración `development`).
- `npm run build` — build de producción (`defaultConfiguration: production`), salida en `dist/loteria-mexicana/browser`.
- `npm run watch` — build continuo en modo development.
- `npm run build:gh-pages` / `npm run deploy` — build de producción con `baseHref` relativo; `deploy` además sube la carpeta a la rama `gh-pages` con `angular-cli-ghpages` (ver más abajo).
- `npm test` — todas las pruebas, una sola vez (Vitest + jsdom con `@angular/build:unit-test`). Un solo archivo: `npx ng test --no-watch --include src/app/servicios/voz.service.spec.ts`. Por nombre: `npx ng test --no-watch --filter "pausa"`.
- `npm run imagenes` — regenera `public/barajas/` (WebP y miniaturas) y `public/iconos/` a partir de `barajas/` y `herramientas/icono.svg`. Correrlo al cambiar una imagen y subir el resultado a git.

Las pruebas usan `src/pruebas/voz-falsa.ts`, que imita a `speechSynthesis`, incluido el aviso de error tardío de las lecturas canceladas. No hay linter.

## Arquitectura

App Angular 22 de una sola página (sin NgModules, componentes standalone, `bootstrapApplication` en `src/main.ts`). Es un cantor de la Lotería Mexicana: baraja las 54 cartas y las canta con la Web Speech API.

**Sin zone.js.** No hay `zone.js` en dependencias. Todo estado que use la plantilla debe vivir en un `signal` o `computed`; un campo normal cambiado desde un temporizador o desde la voz no actualiza la UI.

**Flujo de una partida** (todo vive en `AppComponent`, una máquina de estados pequeña con signals: `orden`, `indice`, `cantando`, `rondaTerminada`):

1. `ngOnInit` carga `assets/cartas.json` vía `BarajaService` (HttpClient). Después `recuperarRonda()` retoma en pausa la ronda guardada o, si no hay, llama a `nuevaRonda()`.
2. `nuevaRonda()` baraja una copia con Fisher-Yates (`BarajaService.barajar`) y deja `indice` en -1. `pedirNuevaRonda()` es la entrada desde el menú, el icono y el doble toque: si hay una ronda en curso, la pausa y pide confirmación.
3. La carta grande es el botón principal: `tocarCarta()` alterna entre `comenzar()` y `pausar()`. `comenzar()` llama a `avanzarYCantar()`, que mueve `indice`, guarda la ronda y llama a `cantarActual()`. Este pide a `VozService.hablar(carta.nombre, alTerminar)`.
4. Al terminar la voz, `alTerminar` llama a `programarSiguiente()`, que arma un `setTimeout` de `pausaSegundos` y después `avanzarYCantar()`.
5. Al llegar al final del orden, `terminarRonda()` cambia a `rondaTerminada` y canta el cierre.

`pausar()` cancela el temporizador y la voz sin mover `indice`; al reanudar se vuelve a cantar la carta actual. Con la ronda terminada un toque suelto no hace nada, para no borrar el historial que sirve para verificar al ganador.

El doble toque se reconoce en `tocarCarta()` por tiempo (`DOBLE_TOQUE_MS`) y no con el evento `dblclick`, que no es confiable en pantallas táctiles. El primer toque actúa de inmediato, sin esperar al segundo.

**Menú y diálogos.** Usan lo que ya trae el navegador: el atributo `popover` para el menú y `<dialog>` con `showModal()` para Configuración y la confirmación. Cerrar al tocar fuera o con Escape no necesita código.

**Voz.** `VozService.hablar` cancela la lectura anterior, y una lectura cancelada nunca debe ejecutar su `alTerminar`: el navegador dispara `onerror` también al cancelar, y si se atendiera se saltarían cartas. Por eso cada aviso se compara con `lecturaActual`. Si el navegador no avisa que terminó, un límite de 10 s da la lectura por terminada.

**Otros servicios.** `MemoriaService` guarda la ronda y la pausa en `localStorage` y descarta una ronda que no corresponda a la baraja actual. `PantallaService` mantiene la pantalla encendida (Wake Lock) mientras se canta.

**Modo nocturno.** La variante `dark:` depende de la clase `oscuro` en `<html>`, no del sistema. Un script en `index.html` la pone antes de dibujar (elección guardada o, si no hay, la del dispositivo) y `TemaService` la alterna. Ambos comparten la clave `loteria.modoNocturno`. Todo color nuevo en una plantilla necesita su par `dark:`.

**Sin internet (PWA).** `ngsw-config.json` guarda la app y todas las imágenes; la descarga empieza cuando la página queda quieta y no sirve sin conexión hasta completarse. El service worker solo se activa en producción. En `localhost` Angular retiene las peticiones hasta terminar esa descarga, así que al probar allí el build de producción las cartas tardan en aparecer; en el sitio publicado no pasa. `AppComponent` precarga solo las cartas que siguen. Una versión nueva aparece en la segunda carga.

**Datos y assets.** La fuente de verdad de las cartas es `src/assets/cartas.json` (`numero`, `nombre`, `imagen`), con la interfaz en `src/app/modelos/carta.ts`. Las imágenes originales viven en `barajas/` y no se publican; la app usa las versiones WebP de `public/barajas/` y `public/barajas/miniaturas/`, generadas con `npm run imagenes`. El campo `imagen` del JSON lleva el nombre del `.webp`. Cambiar textos o imágenes no requiere tocar TypeScript, pero el README, `index.html` y `manifest.webmanifest` dicen "54 cartas" de forma fija.

**Rutas relativas.** Las URLs de `assets/...` y `barajas/...` van sin `/` inicial a propósito: el build usa `baseHref: "./"` y la app se sirve tanto en `localhost` como en la subruta `/BarajeadorDeLoteria/` de GitHub Pages. No las cambies a rutas absolutas.

**Despliegue.** Dos caminos:
- `.github/workflows/deploy.yml` se dispara con cada push a `master`: `npm ci`, `build:gh-pages`, copia `index.html` a `404.html` (GitHub Pages no sirve rutas profundas) y publica con `actions/deploy-pages`. Requiere *Settings > Pages > Source = GitHub Actions*.
- El target `deploy` de `angular.json` (`angular-cli-ghpages`) usa `baseHref: "/BarajeadorDeLoteria/"` y publica en la rama `gh-pages`. Requiere *Settings > Pages > Source = rama gh-pages*. Los dos modos son alternativos: elige uno.

**Estilos.** Tailwind v4 vía `@tailwindcss/postcss` (`.postcssrc.json`). Los colores son clases de Tailwind en las plantillas; `src/styles.css` tiene el color de fondo, la animación de las cartas y la variante `dark:`. El presupuesto de estilos por componente es 8 kB (advertencia) y 16 kB (error) en producción.

**Idioma.** La UI, los comentarios y los nombres de clases, métodos y propiedades están en español (`cantar`, `barajar`, `pausaSegundos`). Mantén ese criterio al añadir código. La voz usa `es-MX` como preferencia y cae a cualquier `es-*` disponible.

**Compatibilidad.** La voz depende de `window.speechSynthesis`. Si el navegador no la tiene, `VozService.soportada` es `false` y la UI avisa en vez de fallar. El README recomienda Chrome o Edge.
