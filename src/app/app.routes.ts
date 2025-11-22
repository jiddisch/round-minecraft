import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/game/game-scene/game-scene').then((m) => m.GameScene),
  },
];
