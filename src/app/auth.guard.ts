import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';

export const authGuard = (route: any, state: any) => {
  const router = inject(Router);
  return new Promise<boolean>((resolve) => {
    onAuthStateChanged(auth, (user) => {
      if (user) {
        resolve(true);
      } else {
        router.navigate(['/iniciar-sesion']);
        resolve(false);
      }
    });
  });
};