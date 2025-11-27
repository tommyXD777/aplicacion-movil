import { Component, OnInit } from "@angular/core"
import { IonicModule } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { FormsModule } from "@angular/forms"
import { ActivatedRoute, Router } from "@angular/router"
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera'
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage'
import { db, auth } from "../../firebase"
import { onAuthStateChanged } from 'firebase/auth'
import { collection, addDoc, getDocs, query, where, Timestamp } from "firebase/firestore"

@Component({
  selector: "app-camara",
  templateUrl: "./camara.page.html",
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class CamaraPage implements OnInit {
  photo: string | null = null
  uploading: boolean = false
  downloadUrl = ""
  recipientEmail = ""
  selectedContactEmail = ""
  contacts: any[] = []
  isFromChat = false

  constructor(private router: Router, private route: ActivatedRoute) {}

  async ngOnInit() {
    const chatEmail = this.route.snapshot.queryParams['chat']
    if (chatEmail) {
      this.recipientEmail = chatEmail
      this.isFromChat = true
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("User authenticated (camara), UID:", user.uid)
        await this.loadContacts()
      } else {
        console.log("No user authenticated (camara)")
      }
    })
  }

  async loadContacts() {
    console.log("Loading contacts for camera")
    try {
      const user = auth.currentUser
      if (!user) return

      const q = query(collection(db, "contacts"), where("userId", "==", user.uid))
      const querySnapshot = await getDocs(q)
      this.contacts = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      console.log("Contacts loaded for camera:", this.contacts.length)
    } catch (error) {
      console.error("Error loading contacts:", error)
    }
  }

  async takePhoto() {
    console.log("Attempting to take photo")
    try {
      // Check if we're on a mobile device/emulator or in Capacitor environment
      const isCapacitor = !!(window as any).Capacitor
      const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)

      console.log("Environment check:", { isCapacitor, isMobile, userAgent: navigator.userAgent })

      // Try to open camera even on web

      // Try to request camera permissions (only works in Capacitor)
      if (isCapacitor) {
        console.log("Requesting camera permissions...")
        try {
          const permissionResult = await Camera.requestPermissions()
          console.log("Camera permissions result:", permissionResult)

          if (permissionResult.camera !== 'granted') {
            alert("Se requieren permisos de cámara para tomar fotos. Por favor, concede los permisos en la configuración de tu dispositivo.")
            return
          }
        } catch (permError) {
          console.log("Permission request failed (expected in some environments):", permError)
        }
      }

      console.log("Getting photo from camera...")
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera
      })
      this.photo = image.dataUrl || null
      console.log("Photo taken successfully:", !!this.photo)
    } catch (error: any) {
      console.error("Error taking photo:", error)

      // Handle different error types
      if (error.message && error.message.includes('Not implemented on web')) {
        alert("La cámara no está disponible en este entorno web. Usa un dispositivo móvil o ejecuta la app como aplicación nativa.")
        // Fallback to placeholder
        this.photo = "https://via.placeholder.com/300x200?text=Camara+No+Disponible"
      } else if (error.message && error.message.includes('permission')) {
        alert("Error de permisos: " + error.message + ". Concede permisos de cámara en la configuración.")
      } else if (error.message && error.message.includes('cancelled')) {
        console.log("Photo taking cancelled by user")
      } else {
        alert("Error al acceder a la cámara: " + (error.message || "Error desconocido"))
      }
    }
  }

  async uploadPhoto() {
    if (!this.photo) {
      alert('Toma una foto primero')
      return
    }

    this.uploading = true
    console.log("Uploading photo to Firebase")
    try {
      const user = auth.currentUser
      if (!user) {
        console.error("No authenticated user for photo upload - auth.currentUser is null")
        alert("Debes estar autenticado")
        return
      }
      console.log("User authenticated for photo upload:", user.uid, "Email:", user.email)

      // Convert dataUrl to blob
      const response = await fetch(this.photo)
      const blob = await response.blob()
      console.log("Photo blob created, size:", blob.size)

      // Upload to Firebase Storage
      const storage = getStorage()
      const storageRef = ref(storage, `photos/${Date.now()}.jpg`)
      console.log("Uploading to storage path:", storageRef.fullPath)
      await uploadBytes(storageRef, blob)
      this.downloadUrl = await getDownloadURL(storageRef)
      console.log("Photo uploaded to storage, download URL obtained")

      alert('Foto subida exitosamente! Ahora selecciona un contacto para compartirla.')
    } catch (error: any) {
      console.error("Error uploading photo:", error)
      console.error("Error code:", error.code)
      console.error("Error message:", error.message)

      let errorMessage = "Error al subir foto"
      if (error.code === 'permission-denied') {
        errorMessage = "Error de permisos de Firebase. Verifica las reglas de seguridad."
      } else if (error.code === 'storage/unauthorized') {
        errorMessage = "No tienes permisos para subir archivos."
      }

      alert(errorMessage)
    } finally {
      this.uploading = false
    }
  }

  async sendPhoto() {
    if (!this.downloadUrl) {
      alert('Sube una foto primero')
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

      // Send as message
      const messageData = {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: finalRecipientEmail.toLowerCase().trim(),
        content: "📷 Foto enviada",
        type: 'image',
        imageUrl: this.downloadUrl,
        timestamp: Timestamp.now(),
        read: false
      }
      console.log("Sending photo as message:", messageData)
      await addDoc(collection(db, "messages"), messageData)

      alert('Foto enviada exitosamente!')
      if (this.isFromChat) {
        window.history.back()
      }
    } catch (error: any) {
      console.error("Error sending photo:", error)
      alert('Error al enviar la foto')
    }
  }

  clearPhoto() {
    this.photo = null
  }
}
