import { patchState, signalStore, withMethods, withState } from '@ngrx/signals';
import { BlockType } from '../../shared/models/game.model';

type GameState = {
  isInventoryOpen: boolean;
  selectedBlock: BlockType;
  inventory: Record<string, number>; // שיניתי ל-string כדי למנוע בעיות אינדקס
};

const initialState: GameState = {
  isInventoryOpen: false,
  selectedBlock: BlockType.DIRT,
  inventory: {
    [BlockType.DIRT]: 0,
    [BlockType.GRASS]: 0,
    [BlockType.STONE]: 0,
    [BlockType.WOOD]: 0,
    [BlockType.LEAVES]: 0,
    [BlockType.PLANKS]: 0,
    [BlockType.CRAFTING_TABLE]: 0,
  },
};

export const GameStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withMethods((store) => ({
    toggleInventory(): void {
      patchState(store, (state) => ({ isInventoryOpen: !state.isInventoryOpen }));
    },
    setInventoryOpen(isOpen: boolean): void {
      patchState(store, { isInventoryOpen: isOpen });
    },
    setSelectedBlock(block: BlockType): void {
      patchState(store, { selectedBlock: block });
    },
    collectItem(block: BlockType, amount: number = 1): void {
      patchState(store, (state) => ({
        inventory: {
          ...state.inventory,
          [block]: (state.inventory[block] || 0) + amount,
        },
      }));
    },
    useItem(block: BlockType): boolean {
      const currentCount = store.inventory()[block] || 0;
      if (currentCount > 0) {
        patchState(store, (state) => ({
          inventory: {
            ...state.inventory,
            [block]: state.inventory[block] - 1,
          },
        }));
        return true;
      }
      return false;
    },
    // --- פונקציה חדשה: יצירת חפצים ---
    craftItem(input: BlockType, inputCost: number, output: BlockType, outputAmount: number): void {
      const currentInput = store.inventory()[input] || 0;

      if (currentInput >= inputCost) {
        patchState(store, (state) => ({
          inventory: {
            ...state.inventory,
            [input]: (state.inventory[input] || 0) - inputCost,
            [output]: (state.inventory[output] || 0) + outputAmount,
          },
        }));
      }
    },
  }))
);
