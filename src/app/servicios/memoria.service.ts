import { Injectable } from '@angular/core';

import { Carta } from '../modelos/carta';

const CLAVE_RONDA = 'loteria.ronda';
const CLAVE_PAUSA = 'loteria.pausaSegundos';
/** También la lee index.html, antes de que arranque la app. */
const CLAVE_MODO_NOCTURNO = 'loteria.modoNocturno';

/** Una ronda empezada: el orden de las cartas y hasta dónde se cantó. */
export interface Ronda {
  orden: Carta[];
  indice: number;
  terminada: boolean;
}

/**
 * Recuerda la ronda y los ajustes en el navegador (localStorage), para no
 * perderlos si se recarga o se cierra la página.
 */
@Injectable({ providedIn: 'root' })
export class MemoriaService {
  guardarRonda({ orden, indice, terminada }: Ronda): void {
    this.escribir(CLAVE_RONDA, { orden: orden.map((carta) => carta.numero), indice, terminada });
  }

  /**
   * Devuelve la ronda guardada, o null si no hay o si ya no corresponde a la
   * baraja actual (por ejemplo, porque se cambiaron las cartas del JSON).
   */
  leerRonda(baraja: Carta[]): Ronda | null {
    const datos = this.leer(CLAVE_RONDA) as {
      orden?: unknown;
      indice?: unknown;
      terminada?: unknown;
    } | null;
    if (!Array.isArray(datos?.orden) || datos.orden.length !== baraja.length) {
      return null;
    }
    const numeros = new Set<unknown>(datos.orden);
    const indice = datos.indice as number;
    if (
      !baraja.every((carta) => numeros.has(carta.numero)) ||
      !Number.isInteger(indice) ||
      indice < 0 ||
      indice >= baraja.length
    ) {
      return null;
    }
    const porNumero = new Map<unknown, Carta>(baraja.map((carta) => [carta.numero, carta]));
    const orden = datos.orden.map((numero) => porNumero.get(numero)!);
    return { orden, indice, terminada: datos.terminada === true };
  }

  olvidarRonda(): void {
    try {
      localStorage.removeItem(CLAVE_RONDA);
    } catch {
      // Sin almacenamiento no hay nada que olvidar.
    }
  }

  guardarPausa(segundos: number): void {
    this.escribir(CLAVE_PAUSA, segundos);
  }

  leerPausa(): number | null {
    const segundos = this.leer(CLAVE_PAUSA);
    return typeof segundos === 'number' ? segundos : null;
  }

  guardarModoNocturno(nocturno: boolean): void {
    this.escribir(CLAVE_MODO_NOCTURNO, nocturno);
  }

  private escribir(clave: string, valor: unknown): void {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      // Almacenamiento lleno o bloqueado: se juega igual, sin recordar.
    }
  }

  private leer(clave: string): unknown {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? 'null');
    } catch {
      return null;
    }
  }
}
