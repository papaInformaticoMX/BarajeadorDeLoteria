import { TestBed } from '@angular/core/testing';

import { DURACION_MS, VozFalsa, instalarVozFalsa } from '../../pruebas/voz-falsa';
import { VozService } from './voz.service';

describe('VozService', () => {
  let falsa: VozFalsa;

  beforeEach(() => {
    vi.useFakeTimers();
    falsa = instalarVozFalsa();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('avisa una sola vez al terminar de leer', () => {
    const alTerminar = vi.fn();
    TestBed.inject(VozService).hablar('El Gallo', alTerminar);
    vi.advanceTimersByTime(DURACION_MS - 1);
    expect(alTerminar).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(alTerminar).toHaveBeenCalledTimes(1);
  });

  it('no avisa de una lectura cancelada por otra o por callar()', () => {
    const voz = TestBed.inject(VozService);
    const primera = vi.fn();
    const segunda = vi.fn();
    voz.hablar('El Gallo', primera);
    voz.hablar('La Dama', segunda);
    voz.callar();
    vi.advanceTimersByTime(60_000);
    expect(primera).not.toHaveBeenCalled();
    expect(segunda).not.toHaveBeenCalled();
  });

  it('sigue adelante si el navegador nunca avisa que terminó', () => {
    falsa.muda = true;
    const alTerminar = vi.fn();
    TestBed.inject(VozService).hablar('El Gallo', alTerminar);
    vi.advanceTimersByTime(60_000);
    expect(alTerminar).toHaveBeenCalledTimes(1);
  });

  it('prefiere la voz mexicana aunque venga escrita como es_MX', () => {
    falsa.voces = [{ lang: 'es_ES' }, { lang: 'es_US' }, { lang: 'es_MX' }];
    TestBed.inject(VozService).hablar('El Gallo');
    expect(falsa.leidos[0].voice?.lang).toBe('es_MX');
  });
});
