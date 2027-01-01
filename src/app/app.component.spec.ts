import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import cartas from '../assets/cartas.json';
import { DURACION_MS, VozFalsa, instalarVozFalsa } from '../pruebas/voz-falsa';
import { AppComponent } from './app.component';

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
    return botones.find((b) => b.textContent?.trim() === nombre);
  }

  function presionar(nombre: string): void {
    expect(boton(nombre), `botón "${nombre}"`).toBeDefined();
    boton(nombre)!.click();
    fixture.detectChanges();
  }

  function escribirPausa(valor: string): string {
    const campo: HTMLInputElement = fixture.nativeElement.querySelector('input');
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    return campo.value;
  }

  function esperar(ms: number): void {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    falsa = instalarVozFalsa();
    abrir();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('comienza a cantar con un solo clic y avanza sola', () => {
    presionar('Comenzar a cantar');
    expect(texto()).toContain('Carta 1 de 54');
    esperar(DURACION_MS + 2000);
    expect(texto()).toContain('Carta 2 de 54');
  });

  it('"Siguiente carta" avanza solo una carta aunque la pausa sea 0', () => {
    escribirPausa('0');
    presionar('Comenzar a cantar');
    esperar(300);
    presionar('Siguiente carta');
    esperar(DURACION_MS - 1);
    expect(texto()).toContain('Carta 2 de 54');
    expect(falsa.leidos).toHaveLength(2);
  });

  it('canta las 54 cartas sin repetir y vuelve a barajar para la siguiente ronda', () => {
    escribirPausa('0');
    presionar('Comenzar a cantar');
    esperar(60_000);
    expect(texto()).toContain('¡Ronda terminada!');
    const ronda = falsa.textos.slice(0, 54);
    expect(new Set(ronda).size).toBe(54);
    expect(falsa.textos[54]).toContain('54 cartas');

    presionar('Comenzar a cantar');
    esperar(60_000);
    expect(falsa.textos.slice(55, 109)).not.toEqual(ronda);
  });

  it('pausa, continúa y repite la carta actual sin avanzar', () => {
    presionar('Comenzar a cantar');
    presionar('Pausar');
    esperar(60_000);
    presionar('Repetir carta');
    esperar(60_000);
    expect(texto()).toContain('Carta 1 de 54');
    expect(falsa.textos[1]).toBe(falsa.textos[0]);
    presionar('Continuar');
    esperar(DURACION_MS + 2000);
    expect(texto()).toContain('Carta 2 de 54');
  });

  it('pide confirmación antes de borrar una ronda a medias', () => {
    presionar('Siguiente carta');
    presionar('Barajar nueva ronda');
    expect(texto()).toContain('Carta 1 de 54');
    presionar('Cancelar');
    expect(texto()).toContain('Carta 1 de 54');
    presionar('Barajar nueva ronda');
    presionar('Sí, barajar');
    expect(texto()).toContain('Baraja lista');
  });

  it('ya no tiene el botón "Detener"', () => {
    presionar('Comenzar a cantar');
    expect(boton('Detener')).toBeUndefined();
  });

  it('muestra primero la carta cantada más reciente', () => {
    presionar('Siguiente carta');
    presionar('Siguiente carta');
    const historial: HTMLElement[] = [...fixture.nativeElement.querySelectorAll('ol li')];
    expect(historial).toHaveLength(2);
    expect(historial[0].textContent).toContain(falsa.textos[1]);
  });

  it('recupera la ronda y la pausa al recargar la página', () => {
    escribirPausa('3.5');
    presionar('Siguiente carta');
    presionar('Siguiente carta');
    abrir();
    expect(texto()).toContain('Carta 2 de 54');
    expect(fixture.nativeElement.querySelector('input').value).toBe('3.5');
    presionar('Repetir carta');
    expect(falsa.textos.at(-1)).toBe(falsa.textos[1]);
    expect(boton('Continuar')).toBeDefined();
  });

  it('ignora una ronda guardada que no corresponde a la baraja', () => {
    localStorage.setItem('loteria.ronda', '{"orden":[1,2,3],"indice":1}');
    abrir();
    expect(texto()).toContain('Baraja lista');
  });

  it('limita la pausa a entre 0 y 10 segundos y muestra el valor real', () => {
    expect(escribirPausa('50')).toBe('10');
    expect(escribirPausa('100')).toBe('10');
    expect(escribirPausa('')).toBe('10');
    expect(escribirPausa('-3')).toBe('0');
  });
});
