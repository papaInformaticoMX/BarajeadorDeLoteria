# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Comandos

- `npm install` — solo la primera vez (npm; `angular.json` declara `packageManager: npm`).
- `npm start` — `ng serve` en http://localhost:4200 (configuración `development`).
- `npm run build` — build de producción (`defaultConfiguration: production`), salida en `dist/loteria-mexicana/browser`.
- `npm run watch` — build continuo en modo development.
- `npm run build:gh-pages` / `npm run deploy` — build de producción con `baseHref` relativo; `deploy` además sube la carpeta a la rama `gh-pages` con `angular-cli-ghpages` (ver más abajo).

No hay tests ni linter configurados: no existe script `test` ni `lint`, ni Karma/Jest/Vitest en `package.json`. No hay forma de correr un test individual; si se añade una herramienta de pruebas, documentar aquí su comando.

## Arquitectura

App Angular 22 de una sola página (sin NgModules, componentes standalone, `bootstrapApplication` en `src/main.ts`). Es un cantor de la Lotería Mexicana: baraja las 54 cartas y las canta con la Web Speech API.

**Sin zone.js.** No hay `zone.js` en dependencias ni `provideZoneChangeDetection` en `app.config.ts`. Por eso, cualquier cambio de estado que ocurra fuera de la plantilla (temporizadores, callbacks de la voz) debe notificarse con `ChangeDetectorRef.detectChanges()`, como hace `AppComponent`. Si olvidas esto, la UI no se actualiza. `VozService` inyecta `NgZone` y envuelve sus callbacks en `zona.run(...)`, pero eso no sustituye el `detectChanges` manual.

**Flujo de una partida** (todo vive en `AppComponent`, que es una máquina de estados pequeña: `orden`, `indice`, `cantando`, `rondaTerminada`):

1. `ngOnInit` carga `assets/cartas.json` vía `BarajaService` (HttpClient).
2. `nuevaRonda()` baraja una copia con Fisher-Yates (`BarajaService.barajar`).
3. `cantarActual()` pide a `VozService.hablar(texto, alTerminar)`. El texto sale de `textoDe()` y depende de `decirNumero`.
4. Al terminar la voz (`onend` u `onerror`), `alTerminar` llama a `programarSiguiente()`, que arma un `setTimeout` de `pausaSegundos` y después `avanzarYCantar()`.
5. Al llegar al final del orden, `terminarRonda()` cambia a `rondaTerminada` y canta el cierre.

`pausar()` cancela el temporizador y la voz sin mover `indice`; `detener()` además regresa `indice` a -1. `VozService.hablar` siempre cancela la lectura anterior antes de hablar, para que dos cartas no se encimen.

**Datos y assets.** La fuente de verdad de las cartas es `src/assets/cartas.json` (`numero`, `nombre`, `imagen`), con la interfaz en `src/app/modelos/carta.ts`. Las imágenes viven en `barajas/`. `angular.json` las copia a `/barajas` y el JSON a `/assets` durante el build. Cambiar los textos o imágenes no requiere tocar TypeScript, pero el mensaje de cierre de `terminarRonda()` dice "54 cartas" de forma fija, y también lo hace el README: si cambia el número de cartas, hay que actualizarlos.

**Rutas relativas.** Las URLs de `assets/...` y `barajas/...` van sin `/` inicial a propósito: el build usa `baseHref: "./"` y la app se sirve tanto en `localhost` como en la subruta `/BarajeadorDeLoteria/` de GitHub Pages. No las cambies a rutas absolutas.

**Despliegue.** Dos caminos:
- `.github/workflows/deploy.yml` se dispara con cada push a `master`: `npm ci`, `build:gh-pages`, copia `index.html` a `404.html` (GitHub Pages no sirve rutas profundas) y publica con `actions/deploy-pages`. Requiere *Settings > Pages > Source = GitHub Actions*.
- El target `deploy` de `angular.json` (`angular-cli-ghpages`) usa `baseHref: "/BarajeadorDeLoteria/"` y publica en la rama `gh-pages`. Requiere *Settings > Pages > Source = rama gh-pages*. Los dos modos son alternativos: elige uno.

**Estilos.** Tailwind v4 vía `@tailwindcss/postcss` (`.postcssrc.json`), con colores globales como variables CSS en `:root` de `src/styles.css`. El presupuesto de estilos por componente es 8 kB (advertencia) y 16 kB (error) en producción.

**Idioma.** La UI, los comentarios y los nombres de clases, métodos y propiedades están en español (`cantar`, `barajar`, `pausaSegundos`). Mantén ese criterio al añadir código. La voz usa `es-MX` como preferencia y cae a cualquier `es-*` disponible.

**Compatibilidad.** La voz depende de `window.speechSynthesis`. Si el navegador no la tiene, `VozService.soportada` es `false` y la UI avisa en vez de fallar. El README recomienda Chrome o Edge.
