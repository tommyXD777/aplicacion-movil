import { Component } from "@angular/core"
import { Router } from "@angular/router"
import { IonicModule } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { FormsModule } from "@angular/forms"
import { auth } from "../../firebase"
import { createUserWithEmailAndPassword } from "firebase/auth"

@Component({
  selector: "app-registrar",
  templateUrl: "./register.page.html",
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class RegistrarPage {
  email = ""
  password = ""
  confirmPassword = ""
  errorMessage = ""
  loading = false

  constructor(private router: Router) {}

  async register() {
    if (!this.email || !this.password || !this.confirmPassword) {
      this.errorMessage = "Todos los campos son obligatorios"
      return
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage = "Las contraseñas no coinciden"
      return
    }

    if (this.password.length < 6) {
      this.errorMessage = "La contraseña debe tener al menos 6 caracteres"
      return
    }

    this.loading = true
    this.errorMessage = ""

    try {
      await createUserWithEmailAndPassword(auth, this.email, this.password)
      console.log("Usuario registrado exitosamente")
      this.router.navigate(["/inicio"])
    } catch (error: any) {
      console.error("Error al registrar:", error)
      if (error.code === 'auth/email-already-in-use') {
        this.errorMessage = "Este email ya está registrado"
      } else if (error.code === 'auth/invalid-email') {
        this.errorMessage = "Email inválido"
      } else if (error.code === 'auth/weak-password') {
        this.errorMessage = "La contraseña es muy débil"
      } else {
        this.errorMessage = "Error al registrar usuario"
      }
    } finally {
      this.loading = false
    }
  }

  goToLogin() {
    this.router.navigate(["/iniciar-sesion"])
  }
}
