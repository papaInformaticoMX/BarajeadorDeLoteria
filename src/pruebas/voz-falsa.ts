/**
 * Imita a window.speechSynthesis en las pruebas: cada lectura dura
 * DURACION_MS y, como en los navegadores reales, al cancelar una lectura
 * llega poco después un aviso de error.
 */
export const DURACION_MS = 900;

export class VozFalsa {
  voces: Partial<SpeechSynthesisVoice>[] = [{ lang: 'es-MX', localService: true }];
  leidos: SpeechSynthesisUtterance[] = [];
  /** Si es true, nunca avisa que terminó de hablar. */
  muda = false;
  onvoiceschanged: (() => void) | null = null;

  private actual: SpeechSynthesisUtterance | null = null;
  private fin: ReturnType<typeof setTimeout> | undefined;

  get textos(): string[] {
    return this.leidos.map((lectura) => lectura.text);
  }

  getVoices() {
    return this.voces;
  }

  speak(lectura: SpeechSynthesisUtterance): void {
    this.leidos.push(lectura);
    if (this.muda) {
      return;
    }
    this.actual = lectura;
    this.fin = setTimeout(() => {
      this.actual = null;
      lectura.onend?.({} as SpeechSynthesisEvent);
    }, DURACION_MS);
  }

  cancel(): void {
    const cancelada = this.actual;
    this.actual = null;
    clearTimeout(this.fin);
    if (cancelada) {
      setTimeout(() => cancelada.onerror?.({} as SpeechSynthesisErrorEvent), 5);
    }
  }
}

/** Instala la voz falsa en el navegador simulado de las pruebas. */
export function instalarVozFalsa(): VozFalsa {
  const voz = new VozFalsa();
  vi.stubGlobal('speechSynthesis', voz);
  vi.stubGlobal(
    'SpeechSynthesisUtterance',
    class {
      constructor(readonly text: string) {}
    },
  );
  return voz;
}
