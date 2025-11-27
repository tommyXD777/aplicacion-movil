import { Component } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { FormsModule } from '@angular/forms';
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from 'src/app/firebase';

@Component({
  selector: 'app-recuperar',
  standalone: true,
  imports: [IonicModule, FormsModule],
  templateUrl: './recuperar.page.html'
})
export class RecuperarPage {

  email = '';

  async recuperar() {
    try {
      await sendPasswordResetEmail(auth, this.email);
      alert("Se envió el correo para recuperar tu contraseña");
    } catch (error: any) {
      alert(error.message);
    }
  }
}
