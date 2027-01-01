import { Injectable } from '@angular/core';

/**
 * Evita que la pantalla del dispositivo se apague mientras se juega
 * (Screen Wake Lock API). Si el navegador no la ofrece, no hace nada.
 */
@Injectable({ providedIn: 'root' })
export class PantallaService {
  private encendida = false;
  private bloqueo: WakeLockSentinel | null = null;

  constructor() {
    // El navegador suelta el bloqueo al cambiar de pestaña o de aplicación:
    // hay que volver a pedirlo cuando el jugador regresa.
    document.addEventListener('visibilitychange', () => {
      if (this.encendida && document.visibilityState === 'visible') {
        void this.pedirBloqueo();
      }
    });
  }

  mantenerEncendida(): void {
    this.encendida = true;
    void this.pedirBloqueo();
  }

  permitirApagado(): void {
    this.encendida = false;
    void this.bloqueo?.release();
    this.bloqueo = null;
  }

  private get bloqueoActivo(): boolean {
    return this.bloqueo !== null && !this.bloqueo.released;
  }

  private async pedirBloqueo(): Promise<void> {
    if (!('wakeLock' in navigator) || this.bloqueoActivo) {
      return;
    }
    try {
      const bloqueo = await navigator.wakeLock.request('screen');
      // Mientras se esperaba pudo pausarse el juego o llegar otro bloqueo.
      if (!this.encendida || this.bloqueoActivo) {
        await bloqueo.release();
        return;
      }
      this.bloqueo = bloqueo;
    } catch {
      // El sistema puede negarlo (por ejemplo, con batería baja): se juega igual.
    }
  }
}
