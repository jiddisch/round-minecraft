export enum BlockType {
  GRASS = 'grass',
  DIRT = 'dirt',
  STONE = 'stone',
  WOOD = 'wood',
  LEAVES = 'leaves',
  PLANKS = 'planks',
  CRAFTING_TABLE = 'crafting_table', // הבלוק החדש
}

export interface BlockConfig {
  color: number;
  type: BlockType;
  label?: string; // שם יפה לתצוגה
}

export const BLOCK_DEFINITIONS: Record<BlockType, BlockConfig> = {
  [BlockType.GRASS]: { color: 0x4caf50, type: BlockType.GRASS, label: 'Grass' },
  [BlockType.DIRT]: { color: 0x795548, type: BlockType.DIRT, label: 'Dirt' },
  [BlockType.STONE]: { color: 0x9e9e9e, type: BlockType.STONE, label: 'Stone' },
  [BlockType.WOOD]: { color: 0x5d4037, type: BlockType.WOOD, label: 'Wood Log' },
  [BlockType.LEAVES]: { color: 0x388e3c, type: BlockType.LEAVES, label: 'Leaves' },
  [BlockType.PLANKS]: { color: 0xffb74d, type: BlockType.PLANKS, label: 'Wood Planks' },
  [BlockType.CRAFTING_TABLE]: {
    color: 0x8d6e63,
    type: BlockType.CRAFTING_TABLE,
    label: 'Crafting Table',
  },
};

export interface Inventory {
  [key: string]: number;
}

// הגדרת מתכון ליצירה
export interface CraftingRecipe {
  input: BlockType;
  inputCount: number;
  output: BlockType;
  outputCount: number;
}
