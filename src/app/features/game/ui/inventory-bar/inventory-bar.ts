import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BlockType } from '../../../../shared/models/game.model';
import { GameStore } from '../../game.store';

@Component({
  selector: 'app-inventory-bar',
  templateUrl: './inventory-bar.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [TitleCasePipe], // הוספנו את ה-Pipe לכאן
})
export class InventoryBar {
  readonly store = inject(GameStore);

  // Make BlockType available to the template if needed
  readonly BlockType = BlockType;

  // Display order
  readonly inventoryBlocks: BlockType[] = [
    BlockType.DIRT,
    BlockType.STONE,
    BlockType.WOOD,
    BlockType.LEAVES,
    BlockType.GRASS,
    BlockType.PLANKS,
  ];

  getBlockColor(type: BlockType): string {
    switch (type) {
      case BlockType.GRASS:
        return '#4ade80';
      case BlockType.DIRT:
        return '#854d0e';
      case BlockType.STONE:
        return '#64748b';
      case BlockType.WOOD:
        return '#451a03';
      case BlockType.LEAVES:
        return '#166534';
      case BlockType.PLANKS:
        return '#fdba74';
      default:
        return 'transparent';
    }
  }
}
