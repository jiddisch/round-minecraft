import { TitleCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BlockType, CraftingRecipe } from '../../../../shared/models/game.model';
import { GameStore } from '../../game.store';

@Component({
  selector: 'app-inventory-modal',
  templateUrl: './inventory-modal.html',
  standalone: true,
  imports: [TitleCasePipe], // חובה לייבא כדי שהפייפ יעבוד
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InventoryModal {
  readonly store = inject(GameStore);
  readonly BlockType = BlockType;

  // רשימת הבלוקים להצגה במלאי
  readonly inventoryBlocks: BlockType[] = [
    BlockType.DIRT,
    BlockType.STONE,
    BlockType.WOOD,
    BlockType.PLANKS,
    BlockType.CRAFTING_TABLE,
    BlockType.LEAVES,
    BlockType.GRASS,
  ];

  // רשימת המתכונים ליצירה
  readonly recipes: CraftingRecipe[] = [
    { input: BlockType.WOOD, inputCount: 1, output: BlockType.PLANKS, outputCount: 4 },
    { input: BlockType.PLANKS, inputCount: 4, output: BlockType.CRAFTING_TABLE, outputCount: 1 },
    { input: BlockType.STONE, inputCount: 2, output: BlockType.DIRT, outputCount: 1 }, // סתם דוגמה להמרה הפוכה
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
      case BlockType.CRAFTING_TABLE:
        return '#8d6e63';
      default:
        return 'transparent';
    }
  }

  craft(recipe: CraftingRecipe): void {
    this.store.craftItem(recipe.input, recipe.inputCount, recipe.output, recipe.outputCount);
  }

  canCraft(recipe: CraftingRecipe): boolean {
    const current = this.store.inventory()[recipe.input] || 0;
    return current >= recipe.inputCount;
  }
}
