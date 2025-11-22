import { ChangeDetectionStrategy, Component } from '@angular/core';
import { InventoryBar } from '../inventory-bar/inventory-bar';
import { InventoryModal } from '../inventory-modal/inventory-modal';

@Component({
  selector: 'app-game-ui',
  templateUrl: './game-ui.html',
  standalone: true,
  imports: [InventoryBar, InventoryModal],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
        position: fixed; /* מתעלם מההיררכיה של המשחק ונצמד למסך */
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 9999; /* הכי גבוה שאפשר */
        pointer-events: none; /* נותן ללחיצות לעבור דרך הרקע השקוף */
      }
    `,
  ],
})
export class GameUi {}
