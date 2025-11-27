import { Component } from "@angular/core"
import { Router } from "@angular/router"
import { IonicModule } from "@ionic/angular"
import { FormsModule } from "@angular/forms"
import { CommonModule } from "@angular/common"
import { auth } from "../../firebase"
import { signInWithEmailAndPassword } from "firebase/auth"

@Component({
  selector: "app-iniciar-sesion",
  templateUrl: "./login.page.html",
  standalone: true,
  imports: [IonicModule, FormsModule, CommonModule],
})
export class IniciarSesionPage {
  email = ""
  password = ""
  errorMessage = ""

  constructor(private router: Router) {}

  async login() {
    try {
      await signInWithEmailAndPassword(auth, this.email, this.password)
      this.router.navigate(["/inicio"])
    } catch (error: any) {
      this.errorMessage = "Error al iniciar sesión. Verifica tus credenciales."
      console.error("Error de login:", error)
    }
  }

  goToRegister() {
    this.router.navigate(["/registrar"])
  }
}
