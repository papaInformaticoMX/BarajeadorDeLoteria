import { Injectable } from '@angular/core';

/** Idiomas de voz aceptados, del más al menos deseado. */
const IDIOMAS_PREFERIDOS = ['es-mx', 'es-419', 'es-us', 'es'];

/**
 * Tiempo máximo que se espera a que el navegador avise que terminó de hablar.
 * Algunos nunca avisan, y sin este límite el canto se quedaría trabado.
 */
const LIMITE_LECTURA_MS = 10_000;

/** Tiempo que se deja la carta en pantalla cuando no se pudo leer en voz alta. */
const ESPERA_SIN_VOZ_MS = 1_000;

/**
 * Envoltorio amigable alrededor de la HTML5 Web Speech API
 * (window.speechSynthesis) para cantar las cartas en español.
 */
@Injectable({ providedIn: 'root' })
export class VozService {
  /** null cuando el navegador no ofrece síntesis de voz. */
  private readonly sintesis: SpeechSynthesis | null =
    typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;

  private voces: SpeechSynthesisVoice[] = [];

  /**
   * Lectura en curso. Sirve para ignorar los avisos de lecturas ya canceladas
   * y para que Chrome no la descarte de memoria antes de avisar que terminó.
   */
  private lecturaActual: SpeechSynthesisUtterance | null = null;

  /** Temporizador que da por terminada la lectura si el navegador no avisa. */
  private limite: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    if (this.sintesis) {
      // Algunos navegadores cargan las voces de forma asíncrona.
      this.sintesis.onvoiceschanged = () => this.cargarVoces();
      this.cargarVoces();
    }
  }

  /** true si el navegador puede hablar; si no, la app solo muestra las cartas. */
  get soportada(): boolean {
    return this.sintesis !== null;
  }

  /**
   * Lee el texto en voz alta en español. Cancela la lectura anterior, para
   * que dos cartas nunca se encimen.
   * @param alTerminar Se ejecuta una sola vez al acabar la lectura, o si falla.
   *                   No se ejecuta si otra lectura o `callar()` la cancelan.
   */
  hablar(texto: string, alTerminar?: () => void): void {
    this.callar();
    if (!this.sintesis) {
      this.limite = setTimeout(() => alTerminar?.(), ESPERA_SIN_VOZ_MS);
      return;
    }

    const lectura = new SpeechSynthesisUtterance(texto);
    lectura.lang = 'es-MX';
    const voz = this.elegirVoz();
    if (voz) {
      lectura.voice = voz;
    }

    const terminar = () => {
      // El navegador también avisa de las lecturas canceladas: se ignoran.
      if (this.lecturaActual === lectura) {
        this.lecturaActual = null;
        clearTimeout(this.limite);
        alTerminar?.();
      }
    };
    lectura.onend = terminar;
    lectura.onerror = () => {
      if (this.lecturaActual === lectura) {
        clearTimeout(this.limite);
        this.limite = setTimeout(terminar, ESPERA_SIN_VOZ_MS);
      }
    };

    this.lecturaActual = lectura;
    this.limite = setTimeout(terminar, LIMITE_LECTURA_MS);
    this.sintesis.speak(lectura);
  }

  /** Silencia la voz de inmediato. */
  callar(): void {
    this.lecturaActual = null;
    clearTimeout(this.limite);
    this.sintesis?.cancel();
  }

  private cargarVoces(): void {
    this.voces = this.sintesis?.getVoices() ?? [];
  }

  /** Elige la mejor voz en español disponible (prefiere es-MX). */
  private elegirVoz(): SpeechSynthesisVoice | undefined {
    // Sin internet solo sirven las voces instaladas en el dispositivo.
    const disponibles = navigator.onLine
      ? this.voces
      : this.voces.filter((voz) => voz.localService);

    for (const idioma of IDIOMAS_PREFERIDOS) {
      // Algunos Android escriben "es_MX" en lugar de "es-MX".
      const voz = disponibles.find((v) =>
        v.lang.replace('_', '-').toLowerCase().startsWith(idioma),
      );
      if (voz) {
        return voz;
      }
    }
    return undefined;
  }
}
