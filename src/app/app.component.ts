import { Component, OnInit } from "@angular/core"
import { RouterOutlet, Router, RouterModule } from "@angular/router"
import { IonicModule, MenuController } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { auth } from "./firebase"
import { signOut } from "firebase/auth"
import { PushNotifications } from '@capacitor/push-notifications'

@Component({
  selector: "app-root",
  templateUrl: "./app.component.html",
  standalone: true,
  imports: [IonicModule, RouterOutlet, CommonModule, RouterModule],
})
export class AppComponent implements OnInit {
  constructor(
    private router: Router,
    private menu: MenuController,
  ) {}

  async ngOnInit() {
    console.log("Initializing push notifications")
    await this.initializePushNotifications()
  }

  async initializePushNotifications() {
    try {
      // Request permission
      const result = await PushNotifications.requestPermissions()
      if (result.receive === 'granted') {
        console.log('Push notification permission granted')
        await PushNotifications.register()
      } else {
        console.log('Push notification permission denied')
      }

      // Listen for registration
      PushNotifications.addListener('registration', (token) => {
        console.log('Push registration success, token: ' + token.value)
        // Here you would send the token to your server
      })

      // Listen for errors
      PushNotifications.addListener('registrationError', (error) => {
        console.error('Error on registration: ' + JSON.stringify(error))
      })

      // Listen for received notifications
      PushNotifications.addListener('pushNotificationReceived', (notification) => {
        console.log('Push notification received: ' + JSON.stringify(notification))
      })

      // Listen for action performed on notification
      PushNotifications.addListener('pushNotificationActionPerformed', (notification) => {
        console.log('Push notification action performed: ' + JSON.stringify(notification))
      })
    } catch (error) {
      console.error('Error initializing push notifications:', error)
    }
  }

  async navigateTo(path: string) {
    console.log("[v0] Navegando a:", path)
    try {
      await this.menu.close()
      await this.router.navigate([path])
      console.log("[v0] Navegación exitosa")
    } catch (error) {
      console.error("[v0] Error al navegar:", error)
    }
  }

  async logout() {
    try {
      console.log("Cerrando sesión...")
      console.log("Usuario actual antes del logout:", auth.currentUser?.email)

      // Clear local storage to ensure clean logout
      localStorage.clear()
      sessionStorage.clear()

      await signOut(auth)

      // Wait for auth state to update
      await new Promise(resolve => {
        const unsubscribe = auth.onAuthStateChanged((user) => {
          if (!user) {
            unsubscribe()
            resolve(void 0)
          }
        })
        // Timeout after 2 seconds
        setTimeout(() => resolve(void 0), 2000)
      })

      console.log("Usuario actual después del logout:", auth.currentUser?.email)
      console.log("Sesión cerrada exitosamente")

      await this.menu.close()
      await this.router.navigate(["/iniciar-sesion"])

    } catch (error) {
      console.error("Error al cerrar sesión:", error)
      // Force navigation and clear state even if signOut fails
      localStorage.clear()
      sessionStorage.clear()
      await this.router.navigate(["/iniciar-sesion"])
    }
  }
}
