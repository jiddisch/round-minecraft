import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { GameStore } from '../../game.store';
import { InventoryBar } from '../inventory-bar/inventory-bar';
import { InventoryModal } from '../inventory-modal/inventory-modal';

@Component({
  selector: 'app-game-ui',
  templateUrl: './game-ui.html',
  standalone: true,
  imports: [InventoryBar], // InventoryModal הוסר מכאן כי הוא נפתח דינמית
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
        position: fixed;
        top: 0;
        left: 0;
        width: 100vw;
        height: 100vh;
        z-index: 999;
        pointer-events: none;
      }
    `,
  ],
})
export class GameUi {
  private readonly dialog = inject(MatDialog);
  private readonly store = inject(GameStore);
  private dialogRef?: MatDialogRef<InventoryModal>;

  constructor() {
    // אפקט שמסנכרן בין ה-Store לבין הדיאלוג
    effect(() => {
      const isOpen = this.store.isInventoryOpen();

      if (isOpen && !this.dialogRef) {
        this.openInventory();
      } else if (!isOpen && this.dialogRef) {
        this.dialogRef.close();
        this.dialogRef = undefined;
      }
    });
  }

  private openInventory(): void {
    this.dialogRef = this.dialog.open(InventoryModal, {
      width: '900px',
      maxWidth: '95vw',
      height: 'auto',
      maxHeight: '90vh',
      panelClass: 'game-inventory-dialog', // קלאס לעיצוב גלובלי אם צריך
      backdropClass: 'backdrop-blur-sm', // טשטוש רקע
      disableClose: false,
      autoFocus: false,
    });

    this.dialogRef.afterClosed().subscribe(() => {
      this.dialogRef = undefined;
      this.store.setInventoryOpen(false);
    });
  }
}
