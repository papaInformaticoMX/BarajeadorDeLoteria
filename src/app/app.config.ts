import { ApplicationConfig, isDevMode } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideServiceWorker } from '@angular/service-worker';

/** Configuración global de la aplicación. */
export const appConfig: ApplicationConfig = {
  providers: [
    // Necesario para leer src/assets/cartas.json con HttpClient.
    provideHttpClient(),
    // Guarda la app en el dispositivo para jugar sin internet (ver ngsw-config.json).
    // Sin "/" inicial, para que funcione en la subruta de GitHub Pages.
    provideServiceWorker('ngsw-worker.js', { enabled: !isDevMode() }),
  ],
};
