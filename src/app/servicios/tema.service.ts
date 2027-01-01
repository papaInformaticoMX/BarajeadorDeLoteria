import { Injectable, inject, signal } from '@angular/core';

import { MemoriaService } from './memoria.service';

/** Clase de <html> que activa los estilos "dark:" (ver styles.css). */
const CLASE_OSCURO = 'oscuro';

/**
 * Cambia entre el modo claro y el nocturno, y recuerda la elección.
 * El modo inicial lo decide index.html, antes de que arranque la app.
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  private readonly memoria = inject(MemoriaService);
  private readonly raiz = document.documentElement;

  readonly nocturno = signal(this.raiz.classList.contains(CLASE_OSCURO));

  alternar(): void {
    this.nocturno.update((nocturno) => !nocturno);
    this.raiz.classList.toggle(CLASE_OSCURO, this.nocturno());
    this.memoria.guardarModoNocturno(this.nocturno());
  }
}
