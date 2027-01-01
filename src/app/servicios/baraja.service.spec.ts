import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';

import cartas from '../../assets/cartas.json';
import { BarajaService } from './baraja.service';

describe('BarajaService', () => {
  let baraja: BarajaService;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient()] });
    baraja = TestBed.inject(BarajaService);
  });

  it('conserva las 54 cartas, sin repetir ni perder ninguna', () => {
    const orden = baraja.barajar(cartas);
    expect(orden).toHaveLength(54);
    expect(new Set(orden.map((carta) => carta.numero)).size).toBe(54);
  });

  it('no modifica la baraja original', () => {
    const copia = [...cartas];
    baraja.barajar(cartas);
    expect(cartas).toEqual(copia);
  });

  it('reparte las cartas de manera pareja entre las posiciones', () => {
    const tres = cartas.slice(0, 3);
    const conteo = new Map<string, number>();
    for (let i = 0; i < 6000; i++) {
      const clave = baraja.barajar(tres).map((carta) => carta.numero).join();
      conteo.set(clave, (conteo.get(clave) ?? 0) + 1);
    }
    // Hay 6 órdenes posibles: cada uno debe salir cerca de 1000 veces.
    expect(conteo.size).toBe(6);
    for (const veces of conteo.values()) {
      expect(veces).toBeGreaterThan(800);
      expect(veces).toBeLessThan(1200);
    }
  });
});
