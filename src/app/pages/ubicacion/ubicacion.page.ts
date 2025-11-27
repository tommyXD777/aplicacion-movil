import { Component, OnInit } from "@angular/core"
import { IonicModule } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { FormsModule } from "@angular/forms"
import { ActivatedRoute } from "@angular/router"
import { auth, db } from "../../firebase"
import { onAuthStateChanged } from 'firebase/auth'
import { collection, addDoc, query, where, getDocs, Timestamp } from "firebase/firestore"

@Component({
  selector: "app-ubicacion",
  templateUrl: "./ubicacion.page.html",
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class UbicacionPage implements OnInit {
  latitude: number | null = null
  longitude: number | null = null
  recipientEmail = ''
  selectedContactEmail = ''
  contacts: any[] = []
  sharing = false
  isFromChat = false

  constructor(private route: ActivatedRoute) {}

  ngOnInit() {
    const chatEmail = this.route.snapshot.queryParams['chat']
    if (chatEmail) {
      this.recipientEmail = chatEmail
      this.isFromChat = true
    }
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("User authenticated (ubicacion), UID:", user.uid)
        await this.loadContacts()
      } else {
        console.log("No user authenticated (ubicacion)")
      }
    })
  }

  async loadContacts() {
    console.log("Loading contacts for location sharing")
    try {
      const user = auth.currentUser
      if (!user) return

      const q = query(collection(db, "contacts"), where("userId", "==", user.uid))
      const querySnapshot = await getDocs(q)
      this.contacts = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      console.log("Contacts loaded for location:", this.contacts.length)
    } catch (error) {
      console.error("Error loading contacts:", error)
    }
  }

  async getLocation() {
    this.sharing = true
    try {
      // Check if geolocation is supported
      if (!navigator.geolocation) {
        alert("Geolocalización no soportada en este navegador")
        this.sharing = false
        return
      }

      console.log("Requesting location permissions...")

      // Get current position
      navigator.geolocation.getCurrentPosition(
        (position) => {
          this.latitude = position.coords.latitude
          this.longitude = position.coords.longitude

          console.log("Location obtained:", this.latitude, this.longitude)
          alert("Ubicación obtenida exitosamente! Ahora selecciona un contacto para compartirla.")
          this.sharing = false
        },
        (error) => {
          console.error("Error getting location:", error)
          let errorMessage = "Error al obtener ubicación."

          switch(error.code) {
            case error.PERMISSION_DENIED:
              errorMessage = "Permisos de ubicación denegados. Habilita los permisos de ubicación en la configuración de tu dispositivo."
              break
            case error.POSITION_UNAVAILABLE:
              errorMessage = "Ubicación no disponible. Verifica tu conexión GPS."
              break
            case error.TIMEOUT:
              errorMessage = "Tiempo de espera agotado al obtener ubicación."
              break
          }

          alert(errorMessage)
          this.sharing = false
        },
        {
          enableHighAccuracy: true,
          timeout: 10000,
          maximumAge: 300000 // 5 minutes
        }
      )
    } catch (error: any) {
      console.error("Error getting location:", error)
      alert("Error al obtener ubicación")
      this.sharing = false
    }
  }

  async sendLocation() {
    if (!this.latitude || !this.longitude) {
      alert("Obtén la ubicación primero")
      return
    }

    const finalRecipientEmail = this.selectedContactEmail || this.recipientEmail

    if (!finalRecipientEmail) {
      alert('Selecciona un contacto o escribe el email del destinatario')
      return
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(finalRecipientEmail)) {
      alert("Por favor ingresa un email válido")
      return
    }

    try {
      const user = auth.currentUser
      if (!user) {
        alert("Debes estar autenticado")
        return
      }

      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: finalRecipientEmail.toLowerCase().trim(),
        content: `📍 Ubicación compartida: ${this.latitude.toFixed(6)}, ${this.longitude.toFixed(6)}`,
        type: 'location',
        locationData: { lat: this.latitude, lng: this.longitude },
        timestamp: Timestamp.now(),
        read: false
      })

      alert("Ubicación compartida exitosamente!")
      if (this.isFromChat) {
        window.history.back()
      }
    } catch (error: any) {
      console.error("Error sending location:", error)
      alert('Error al compartir la ubicación')
    }
  }
}
