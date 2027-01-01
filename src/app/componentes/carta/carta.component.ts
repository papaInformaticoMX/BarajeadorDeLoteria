import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Carta } from '../../modelos/carta';

/**
 * Muestra la imagen de una carta, ajustada al espacio disponible.
 * Con [miniatura]="true" se dibuja pequeña y con su número y nombre debajo,
 * para el historial de cartas cantadas.
 */
@Component({
  selector: 'app-carta',
  templateUrl: './carta.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CartaComponent {
  /** La carta a mostrar. */
  carta = input.required<Carta>();

  /** Dibujo reducido para listas; por defecto se muestra en grande. */
  miniatura = input(false);

  /**
   * Las imágenes viven en public/barajas/, y su versión pequeña en miniaturas/.
   * Ruta sin "/" inicial para que respete el <base href> de GitHub Pages.
   */
  readonly rutaImagen = computed(
    () => `barajas/${this.miniatura() ? 'miniaturas/' : ''}${this.carta().imagen}`,
  );
}
