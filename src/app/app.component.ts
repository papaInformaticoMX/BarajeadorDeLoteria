import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';

import { CartaComponent } from './componentes/carta/carta.component';
import { Carta } from './modelos/carta';
import { BarajaService } from './servicios/baraja.service';
import { MemoriaService } from './servicios/memoria.service';
import { PantallaService } from './servicios/pantalla.service';
import { TemaService } from './servicios/tema.service';
import { VozService } from './servicios/voz.service';

/** Cuántas de las cartas que siguen se descargan por adelantado. */
const CARTAS_POR_ADELANTADO = 3;

/** Dos toques con menos separación que esta cuentan como doble toque. */
const DOBLE_TOQUE_MS = 350;

/**
 * Componente raíz: dirige la partida.
 * Mantiene el orden barajado de la ronda, muestra la carta que toca
 * y la canta en voz alta con el VozService.
 *
 * La app corre sin zone.js: el estado que usa la plantilla debe vivir en
 * signals para que la pantalla se actualice.
 */
@Component({
  selector: 'app-root',
  templateUrl: './app.component.html',
  imports: [CartaComponent],
})
export class AppComponent implements OnInit, OnDestroy {
  private readonly baraja = inject(BarajaService);
  private readonly memoria = inject(MemoriaService);
  private readonly pantalla = inject(PantallaService);

  /** Expuesto en la plantilla para el interruptor del modo nocturno. */
  readonly tema = inject(TemaService);

  /** Expuesto en la plantilla para avisar si el navegador no tiene voz. */
  readonly voz = inject(VozService);

  /** Baraja completa tal como viene del JSON. */
  private cartasBase: Carta[] = [];

  /** Orden aleatorio de la ronda (vacío hasta que se carga el JSON). */
  readonly orden = signal<Carta[]>([]);

  /** Posición dentro de `orden` (-1 = aún no se canta ninguna). */
  readonly indice = signal(-1);

  /** true mientras el canto automático está activo. */
  readonly cantando = signal(false);

  /** true cuando ya se cantaron todas las cartas. */
  readonly rondaTerminada = signal(false);

  /** Mensaje visible si falla la carga del JSON. */
  readonly errorCarga = signal('');

  /** Segundos de silencio entre carta y carta. */
  readonly pausaSegundos = signal(this.memoria.leerPausa() ?? 2);

  /** Diálogo que pregunta antes de borrar una ronda a medias. */
  private readonly confirmacion = viewChild.required<ElementRef<HTMLDialogElement>>('confirmacion');

  /** Momento del último toque a la carta, para reconocer el doble toque. */
  private ultimoToque = 0;

  /** true si el último toque suelto fue el que comenzó la ronda. */
  private toqueDeInicio = false;

  /** Temporizador del canto automático (para poder cancelarlo). */
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  // ---- Lecturas de estado para la plantilla ----

  readonly cartaActual = computed<Carta | undefined>(() => this.orden()[this.indice()]);

  /** Cartas que ya se cantaron, de la más reciente a la más antigua. */
  readonly cantadas = computed(() => this.orden().slice(0, this.indice() + 1).reverse());

  /** Avance de la ronda en porcentaje (0 a 100). */
  readonly progreso = computed(() =>
    this.orden().length ? ((this.indice() + 1) / this.orden().length) * 100 : 0,
  );

  /** true si ya se cantó alguna carta y todavía quedan por cantar. */
  readonly rondaEnCurso = computed(() => this.indice() >= 0 && !this.rondaTerminada());

  constructor() {
    // Descarga las imágenes que siguen para que no aparezcan en blanco. Solo
    // unas cuantas: pedir las 54 a la vez retrasa la que está en pantalla.
    effect(() => {
      const siguiente = this.indice() + 1;
      for (const carta of this.orden().slice(siguiente, siguiente + CARTAS_POR_ADELANTADO)) {
        new Image().src = `barajas/${carta.imagen}`;
      }
    });
  }

  ngOnInit(): void {
    this.baraja.cargarCartas().subscribe({
      next: (cartas) => {
        this.cartasBase = cartas;
        this.recuperarRonda();
      },
      error: () => this.errorCarga.set('No se pudo leer el archivo assets/cartas.json.'),
    });
  }

  ngOnDestroy(): void {
    this.pausar();
  }

  // ---- Acciones de la carta y los botones ----

  /**
   * La carta es el botón principal: un toque comienza, pausa o continúa el
   * canto, y dos toques seguidos piden barajar de nuevo. El primer toque actúa
   * de inmediato, sin esperar a ver si llega otro.
   */
  tocarCarta(): void {
    const ahora = Date.now();
    const esSegundoToque = ahora - this.ultimoToque < DOBLE_TOQUE_MS;
    this.ultimoToque = ahora;

    if (esSegundoToque) {
      // Quien comienza la ronda con doble clic no quiere barajar otra vez.
      if (!this.toqueDeInicio) {
        this.pedirNuevaRonda();
      }
      return;
    }

    this.toqueDeInicio = !this.cartaActual();
    if (this.cantando()) {
      this.pausar();
    } else if (!this.rondaTerminada()) {
      this.comenzar();
    }
  }

  /** Baraja de nuevo; si hay una ronda a medias, la pausa y pide confirmación. */
  pedirNuevaRonda(): void {
    if (this.rondaEnCurso()) {
      this.pausar();
      this.confirmacion().nativeElement.showModal();
    } else {
      this.nuevaRonda();
    }
  }

  /**
   * Arranca el canto automático de cartas. Si estaba en pausa, lo reanuda
   * cantando otra vez la carta que está en pantalla.
   */
  private comenzar(): void {
    this.cantando.set(true);
    this.pantalla.mantenerEncendida();
    if (this.rondaEnCurso()) {
      this.cantarActual();
    } else {
      this.avanzarYCantar();
    }
  }

  /** Detiene el canto automático y silencia la voz, sin perder el avance. */
  private pausar(): void {
    this.cantando.set(false);
    clearTimeout(this.temporizador);
    this.voz.callar();
    this.pantalla.permitirApagado();
  }

  /** Baraja de nuevo y deja la ronda lista para comenzar, en silencio. */
  nuevaRonda(): void {
    this.pausar();
    this.orden.set(this.baraja.barajar(this.cartasBase));
    this.indice.set(-1);
    this.rondaTerminada.set(false);
    this.memoria.olvidarRonda();
  }

  // ---- Ajustes desde la plantilla ----

  cambiarPausa(evento: Event): void {
    this.pausaSegundos.set(Number((evento.target as HTMLInputElement).value));
    this.memoria.guardarPausa(this.pausaSegundos());
  }

  // ---- Mecánica interna del canto ----

  /** Canta la carta que está mostrando la pantalla. */
  private cantarActual(): void {
    const carta = this.cartaActual();
    if (!carta) {
      return;
    }
    clearTimeout(this.temporizador);
    this.voz.hablar(carta.nombre, () => this.programarSiguiente());
  }

  /** Pasa a la siguiente carta del orden y la canta. */
  private avanzarYCantar(): void {
    if (this.indice() + 1 >= this.orden().length) {
      this.terminarRonda();
      return;
    }
    this.indice.update((indice) => indice + 1);
    this.guardarRonda();
    this.cantarActual();
  }

  /** Agenda la siguiente carta después de la pausa configurada. */
  private programarSiguiente(): void {
    if (!this.cantando()) {
      return;
    }
    this.temporizador = setTimeout(() => this.avanzarYCantar(), this.pausaSegundos() * 1000);
  }

  private terminarRonda(): void {
    this.pausar();
    this.rondaTerminada.set(true);
    this.guardarRonda();
    this.voz.hablar(`Se cantaron las ${this.orden().length} cartas. ¡Fin de la ronda!`);
  }

  private guardarRonda(): void {
    this.memoria.guardarRonda({
      orden: this.orden(),
      indice: this.indice(),
      terminada: this.rondaTerminada(),
    });
  }

  /** Retoma en pausa la ronda que quedó a medias; si no hay, baraja una. */
  private recuperarRonda(): void {
    const ronda = this.memoria.leerRonda(this.cartasBase);
    if (!ronda) {
      this.nuevaRonda();
      return;
    }
    this.orden.set(ronda.orden);
    this.indice.set(ronda.indice);
    this.rondaTerminada.set(ronda.terminada);
  }
}
