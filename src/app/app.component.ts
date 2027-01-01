import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';

import { CartaComponent } from './componentes/carta/carta.component';
import { Carta } from './modelos/carta';
import { BarajaService } from './servicios/baraja.service';
import { MemoriaService } from './servicios/memoria.service';
import { PantallaService } from './servicios/pantalla.service';
import { VozService } from './servicios/voz.service';

const PAUSA_MAXIMA = 10;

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

  /** true mientras se pregunta si de verdad se quiere borrar la ronda. */
  readonly confirmando = signal(false);

  /** Mensaje visible si falla la carga del JSON. */
  readonly errorCarga = signal('');

  /** Segundos de silencio entre carta y carta. */
  readonly pausaSegundos = signal(this.memoria.leerPausa() ?? 2);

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

  ngOnInit(): void {
    this.baraja.cargarCartas().subscribe({
      next: (cartas) => {
        this.cartasBase = cartas;
        this.precargarImagenes(cartas);
        this.recuperarRonda();
      },
      error: () => this.errorCarga.set('No se pudo leer el archivo assets/cartas.json.'),
    });
  }

  ngOnDestroy(): void {
    this.pausar();
  }

  // ---- Acciones de los botones ----

  /** Arranca (o reanuda) el canto automático de cartas. */
  comenzar(): void {
    if (this.rondaTerminada()) {
      this.nuevaRonda();
    }
    this.cantando.set(true);
    this.pantalla.mantenerEncendida();
    if (this.rondaEnCurso()) {
      this.cantarActual();
    } else {
      this.avanzarYCantar();
    }
  }

  /** Detiene el canto automático y silencia la voz, sin perder el avance. */
  pausar(): void {
    this.cantando.set(false);
    clearTimeout(this.temporizador);
    this.voz.callar();
    this.pantalla.permitirApagado();
  }

  /** Avanza una carta a mano y la canta una sola vez. */
  siguienteManual(): void {
    this.pantalla.mantenerEncendida();
    this.avanzarYCantar();
  }

  /** Prepara una ronda nueva; si hay una a medias, antes pide confirmación. */
  pedirNuevaRonda(): void {
    if (this.rondaEnCurso()) {
      this.confirmando.set(true);
    } else {
      this.nuevaRonda();
    }
  }

  /** Baraja de nuevo y deja la ronda lista para comenzar, en silencio. */
  nuevaRonda(): void {
    this.pausar();
    this.confirmando.set(false);
    this.orden.set(this.baraja.barajar(this.cartasBase));
    this.indice.set(-1);
    this.rondaTerminada.set(false);
    this.memoria.olvidarRonda();
  }

  /** Canta la carta que está mostrando la pantalla. */
  cantarActual(): void {
    const carta = this.cartaActual();
    if (!carta) {
      return;
    }
    clearTimeout(this.temporizador);
    this.voz.hablar(carta.nombre, () => this.programarSiguiente());
  }

  // ---- Ajustes desde la plantilla ----

  cambiarPausa(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    if (campo.value !== '') {
      this.pausaSegundos.set(Math.min(PAUSA_MAXIMA, Math.max(0, Number(campo.value))));
      this.memoria.guardarPausa(this.pausaSegundos());
    }
    // El campo muestra siempre el valor que de verdad se usa.
    campo.value = String(this.pausaSegundos());
  }

  // ---- Mecánica interna del canto ----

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
    this.confirmando.set(false);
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

  /**
   * Descarga las imágenes de todas las cartas de antemano, para que al
   * cambiar de carta la imagen ya esté en caché y no aparezca en blanco.
   */
  private precargarImagenes(cartas: Carta[]): void {
    for (const carta of cartas) {
      const imagen = new Image();
      imagen.src = `barajas/${carta.imagen}`;
    }
  }
}
