import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import cartas from '../assets/cartas.json';
import { DURACION_MS, VozFalsa, instalarVozFalsa } from '../pruebas/voz-falsa';
import { AppComponent } from './app.component';

/** Lo que tarda en salir la segunda carta, con la pausa inicial de 2 s. */
const SEGUNDA_CARTA_MS = DURACION_MS + 2000;

describe('AppComponent', () => {
  let falsa: VozFalsa;
  let fixture: ComponentFixture<AppComponent>;

  /** Abre la página como lo haría el jugador. */
  function abrir(): void {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('assets/cartas.json').flush(cartas);
    fixture.detectChanges();
  }

  function texto(): string {
    return fixture.nativeElement.textContent;
  }

  function boton(nombre: string): HTMLButtonElement | undefined {
    const botones: HTMLButtonElement[] = [...fixture.nativeElement.querySelectorAll('button')];
    return botones.find((b) => (b.ariaLabel ?? b.textContent?.trim()) === nombre);
  }

  function presionar(nombre: string): void {
    expect(boton(nombre), `botón "${nombre}"`).toBeDefined();
    boton(nombre)!.click();
    fixture.detectChanges();
  }

  /** La carta grande es el primer botón de la página. */
  function carta(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('main button');
  }

  function tocarCarta(): void {
    carta().click();
    fixture.detectChanges();
  }

  /** Dos toques rápidos, como un doble clic o doble tap. */
  function tocarDosVeces(): void {
    tocarCarta();
    esperar(150);
    tocarCarta();
  }

  function cambiarPausa(segundos: string): void {
    const control: HTMLInputElement = fixture.nativeElement.querySelector('input[type=range]');
    control.value = segundos;
    control.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function dialogoAbierto(): string | undefined {
    return fixture.nativeElement.querySelector('dialog[open] h2')?.textContent;
  }

  function esperar(ms: number): void {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    falsa = instalarVozFalsa();
    // jsdom no implementa showModal() ni <form method="dialog">.
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
      const cerrar = (evento: Event) => {
        evento.preventDefault();
        this.open = false;
      };
      this.querySelector('form')?.addEventListener('submit', cerrar, { once: true });
    };
    abrir();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('comienza a cantar al tocar la carta y avanza sola', () => {
    tocarCarta();
    expect(texto()).toContain('1 de 54');
    esperar(SEGUNDA_CARTA_MS);
    expect(texto()).toContain('2 de 54');
  });

  it('pausar y continuar a media lectura no salta cartas, aunque la pausa sea 0', () => {
    cambiarPausa('0');
    tocarCarta();
    esperar(400);
    tocarCarta();
    esperar(400);
    tocarCarta();
    esperar(DURACION_MS - 1);
    expect(texto()).toContain('1 de 54');
    esperar(10);
    expect(texto()).toContain('2 de 54');
  });

  it('canta las 54 cartas sin repetir y vuelve a barajar para la siguiente ronda', () => {
    cambiarPausa('0');
    tocarCarta();
    esperar(60_000);
    expect(texto()).toContain('¡Ronda terminada!');
    const ronda = falsa.textos.slice(0, 54);
    expect(new Set(ronda).size).toBe(54);
    expect(falsa.textos[54]).toContain('54 cartas');

    // Al terminar, un solo toque no borra la ronda; dos sí barajan de nuevo.
    tocarCarta();
    esperar(1000);
    expect(texto()).toContain('54 de 54');
    tocarDosVeces();
    expect(texto()).toContain('Toca la carta para comenzar');
    esperar(1000);
    tocarCarta();
    esperar(60_000);
    expect(falsa.textos.slice(55, 109)).not.toEqual(ronda);
  });

  it('al tocar la carta pausa, y al tocarla otra vez la repite y continúa', () => {
    tocarCarta();
    expect(carta().textContent).toContain('Pausar');
    esperar(400);
    tocarCarta();
    expect(carta().textContent).toContain('Continuar');
    esperar(60_000);
    expect(texto()).toContain('1 de 54');
    expect(falsa.leidos).toHaveLength(1);

    tocarCarta();
    expect(falsa.textos[1]).toBe(falsa.textos[0]);
    esperar(SEGUNDA_CARTA_MS);
    expect(texto()).toContain('2 de 54');
  });

  it.each([
    ['el doble toque', () => tocarDosVeces()],
    ['el icono de la carta', () => presionar('Barajar de nuevo')],
    ['el menú', () => presionar('Nueva ronda')],
  ])('%s baraja de nuevo, con confirmación si hay una ronda a medias', (_, pedir) => {
    tocarCarta();
    esperar(500);
    pedir();
    expect(dialogoAbierto()).toBe('¿Barajar una nueva ronda?');
    // La ronda espera en pausa mientras se decide.
    esperar(60_000);
    expect(texto()).toContain('1 de 54');
    presionar('Cancelar');
    expect(dialogoAbierto()).toBeUndefined();
    expect(carta().textContent).toContain('Continuar');

    pedir();
    presionar('Sí, barajar');
    expect(dialogoAbierto()).toBeUndefined();
    expect(texto()).toContain('Toca la carta para comenzar');
  });

  it('comenzar con doble clic solo comienza: no pausa ni baraja otra vez', () => {
    tocarDosVeces();
    expect(dialogoAbierto()).toBeUndefined();
    expect(carta().textContent).toContain('Pausar');
    expect(texto()).toContain('1 de 54');
  });

  it('la pausa se cambia en Configuración y se aplica al canto', () => {
    presionar('Configuración');
    expect(dialogoAbierto()).toBe('Configuración');
    cambiarPausa('5');
    expect(texto()).toContain('5 s');
    presionar('Listo');
    expect(dialogoAbierto()).toBeUndefined();

    tocarCarta();
    esperar(DURACION_MS + 4999);
    expect(texto()).toContain('1 de 54');
    esperar(1);
    expect(texto()).toContain('2 de 54');
  });

  it('muestra primero la carta cantada más reciente', () => {
    tocarCarta();
    esperar(SEGUNDA_CARTA_MS);
    const historial: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('ol li')];
    expect(historial).toHaveLength(2);
    expect(historial[0].textContent).toContain(falsa.textos[1]);
  });

  it('recupera la ronda y la pausa al recargar la página', () => {
    tocarCarta();
    esperar(SEGUNDA_CARTA_MS);
    cambiarPausa('3.5');
    abrir();
    expect(texto()).toContain('2 de 54');
    expect(fixture.nativeElement.querySelector('input').value).toBe('3.5');
    expect(carta().textContent).toContain('Continuar');
    tocarCarta();
    expect(falsa.textos.at(-1)).toBe(falsa.textos[1]);
  });

  it('ignora una ronda guardada que no corresponde a la baraja', () => {
    localStorage.setItem('loteria.ronda', '{"orden":[1,2,3],"indice":1}');
    abrir();
    expect(texto()).toContain('Toca la carta para comenzar');
  });

  it('el menú enciende y apaga el modo nocturno, y lo recuerda', () => {
    const raiz = document.documentElement.classList;
    presionar('Modo nocturno');
    expect(raiz.contains('oscuro')).toBe(true);
    expect(boton('Modo nocturno')?.getAttribute('aria-checked')).toBe('true');
    expect(localStorage.getItem('loteria.modoNocturno')).toBe('true');
    presionar('Modo nocturno');
    expect(raiz.contains('oscuro')).toBe(false);
    expect(localStorage.getItem('loteria.modoNocturno')).toBe('false');
  });
});
