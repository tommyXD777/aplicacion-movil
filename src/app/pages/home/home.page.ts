import { Component, type OnInit } from "@angular/core"
import { IonicModule, AlertController, ModalController } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { FormsModule } from "@angular/forms"
import { Router } from "@angular/router"
import { auth, db } from "../../firebase"
import { onAuthStateChanged } from 'firebase/auth'
import { collection, addDoc, getDocs, query, where, orderBy, onSnapshot, Timestamp, deleteDoc, doc } from "firebase/firestore"
import { SendMessagePage } from "../../send-message/send-message.page"

interface Message {
  id?: string
  senderId: string
  senderEmail?: string
  receiverEmail: string
  content: string
  type: 'text' | 'image' | 'file' | 'location' | 'audio'
  imageUrl?: string
  fileUrl?: string
  fileName?: string
  fileSize?: number
  locationData?: { lat: number; lng: number }
  audioUrl?: string
  timestamp: Timestamp
  read?: boolean
  deletedBy?: string[]
}

interface Contact {
  id?: string
  name: string
  email?: string
  userId: string
}

interface Conversation {
  email: string
  lastMessage: Message
  unreadCount: number
}

@Component({
  selector: "app-inicio",
  templateUrl: "./home.page.html",
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class InicioPage implements OnInit {
  userEmail = ""
  conversations: Conversation[] = []
  contacts: Contact[] = []
  newMessage = ""
  recipientEmail = ""
  selectedContactEmail = ""
  sendingMessage = false

  constructor(private router: Router, private alertController: AlertController, private modalController: ModalController) {}

  ngOnInit() {
    console.log("Home page initialized")
    // Use onAuthStateChanged to ensure we react when Auth is ready
    onAuthStateChanged(auth, (user) => {
      if (user) {
        this.userEmail = user.email?.toLowerCase() || "usuario"
        console.log("User authenticated (home):", this.userEmail)
        this.loadContacts()
        this.loadConversations()
      } else {
        console.error("No user logged in (home)")
        this.userEmail = ""
        this.contacts = []
        this.conversations = []
      }
    })
  }

  loadConversations() {
    // Query all messages and filter in code (since Firestore doesn't support OR)
    const q = query(collection(db, 'messages'))

    onSnapshot(q, (querySnapshot) => {
      const allMessages = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[]

      // Filter messages where user is involved and not deleted by user
      const userMessages = allMessages.filter(msg =>
        (msg.senderEmail === this.userEmail || msg.receiverEmail === this.userEmail) &&
        (!msg.deletedBy || !msg.deletedBy.includes(this.userEmail))
      )

      // Clear map
      this.conversationMap.clear()

      // Group by conversation partner
      userMessages.forEach(msg => {
        const otherEmail = msg.senderEmail === this.userEmail ? msg.receiverEmail : msg.senderEmail
        if (!otherEmail) return

        if (!this.conversationMap.has(otherEmail)) {
          this.conversationMap.set(otherEmail, {
            email: otherEmail,
            lastMessage: msg,
            unreadCount: 0
          })
        }
        const conv = this.conversationMap.get(otherEmail)!
        // Update last message if more recent
        if (!conv.lastMessage.timestamp || msg.timestamp > conv.lastMessage.timestamp) {
          conv.lastMessage = msg
        }
        // Count unread (only if user is receiver)
        if (msg.receiverEmail === this.userEmail && !msg.read) {
          conv.unreadCount++
        }
      })

      this.updateConversations()
    }, (error) => {
      console.error('Error loading conversations:', error)
    })
  }

  private conversationMap = new Map<string, Conversation>()

  private updateConversations() {
    this.conversations = Array.from(this.conversationMap.values()).sort((a, b) => {
      const timeA = a.lastMessage.timestamp?.toMillis?.() || 0
      const timeB = b.lastMessage.timestamp?.toMillis?.() || 0
      return timeB - timeA
    })
    console.log('Conversations updated:', this.conversations.length)
  }

  async loadContacts() {
    console.log("Loading contacts for messaging")
    try {
      const user = auth.currentUser
      if (!user) return

      const q = query(collection(db, "contacts"), where("userId", "==", user.uid))
      const querySnapshot = await getDocs(q)
      this.contacts = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Contact[]
      console.log("Contacts loaded for messaging:", this.contacts.length)
    } catch (error) {
      console.error("Error loading contacts:", error)
    }
  }


  openChat(email: string) {
    this.router.navigate(['/chat', email])
  }

  async openSendMessage() {
    const modal = await this.modalController.create({
      component: SendMessagePage,
      componentProps: {
        contacts: this.contacts
      }
    })
    await modal.present()
  }

  async oldOpenSendMessage() {
    const inputs: any[] = []

    inputs.push({
      name: 'message',
      type: 'textarea',
      placeholder: 'Escribe tu mensaje...',
      value: ''
    })

    if (this.contacts.length > 0) {
      inputs.push({
        name: 'contact',
        type: 'radio',
        label: 'Seleccionar contacto registrado',
        value: 'select',
        checked: true
      })
      this.contacts.forEach((c, index) => {
        inputs.push({
          name: `contact_${index}`,
          type: 'radio',
          label: `${c.name} (${c.email})`,
          value: c.email,
          checked: false
        })
      })
    }

    inputs.push({
      name: 'email',
      type: 'email',
      placeholder: 'O escribe email directamente',
      value: ''
    })

    const alert = await this.alertController.create({
      header: 'Enviar Mensaje',
      inputs,
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Enviar',
          handler: async (data) => {
            let recipientEmail = data.email
            for (const key in data) {
              if (key.startsWith('contact_') && data[key]) {
                recipientEmail = data[key]
                break
              }
            }
            const message = data.message

            if (!recipientEmail || !message.trim()) {
              await this.showAlert('Error', 'Por favor completa todos los campos')
              return false
            }

            // Validate email
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
            if (!emailRegex.test(recipientEmail)) {
              await this.showAlert('Error', 'Por favor ingresa un email válido')
              return false
            }

            // Don't allow sending to yourself
            if (recipientEmail.toLowerCase() === this.userEmail.toLowerCase()) {
              await this.showAlert('Error', 'No puedes enviarte mensajes a ti mismo')
              return false
            }

            try {
              const user = auth.currentUser
              if (!user) {
                await this.showAlert('Error', 'Debes estar autenticado')
                return false
              }

              await addDoc(collection(db, "messages"), {
                senderId: user.uid,
                senderEmail: user.email,
                receiverEmail: recipientEmail.toLowerCase().trim(),
                content: message.trim(),
                type: 'text',
                timestamp: Timestamp.now(),
                read: false
              })

              await this.showAlert('Éxito', 'Mensaje enviado correctamente')
              return true
            } catch (error: any) {
              console.error('Error sending message:', error)
              await this.showAlert('Error', 'No se pudo enviar el mensaje')
              return false
            }
          }
        }
      ]
    })

    await alert.present()
  }

  async sendMessage() {
    // Use either selected contact email or manually entered email
    const finalRecipientEmail = this.selectedContactEmail || this.recipientEmail

    if (!this.newMessage.trim() || !finalRecipientEmail) {
      console.warn("Message or recipient email not provided")
      alert("Por favor escribe un mensaje y selecciona o escribe el email del destinatario")
      return
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(finalRecipientEmail)) {
      alert("Por favor ingresa un email válido")
      return
    }

    // Don't allow sending to yourself
    if (finalRecipientEmail.toLowerCase() === this.userEmail.toLowerCase()) {
      alert("No puedes enviarte mensajes a ti mismo")
      return
    }

    console.log("Sending message to:", finalRecipientEmail)
    this.sendingMessage = true

    try {
      const user = auth.currentUser
      if (!user) {
        console.error("No authenticated user for sending message - auth.currentUser is null")
        alert("Debes estar autenticado para enviar mensajes")
        return
      }
      console.log("User authenticated for message sending:", user.uid, "Email:", user.email)

      const messageData = {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: finalRecipientEmail.toLowerCase().trim(),
        content: this.newMessage.trim(),
        type: 'text',
        timestamp: Timestamp.now(),
        read: false
      }
      console.log("Message data to save:", messageData)
      console.log("Attempting to save to Firestore collection 'messages'...")

      await addDoc(collection(db, "messages"), messageData)
      console.log("✅ Message sent successfully")

      // Clear form
      this.newMessage = ""
      this.recipientEmail = ""
      this.selectedContactEmail = ""
      alert("Mensaje enviado exitosamente")

    } catch (error: any) {
      console.error("Error sending message:", error)
      console.error("Error code:", error.code)
      console.error("Error message:", error.message)

      let errorMessage = "Error al enviar mensaje"
      if (error.code === 'permission-denied') {
        errorMessage = "❌ Error de permisos de Firebase. Las reglas de seguridad no permiten enviar mensajes.\n\nSOLUCIÓN: Ve a Firebase Console > Firestore > Rules y pega estas reglas:\n\nrules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n    match /{document=**} {\n      allow read, write: if request.auth != null;\n    }\n  }\n}"
      } else if (error.code === 'unavailable') {
        errorMessage = "Servicio no disponible. Verifica tu conexión a internet."
      } else if (error.code === 'invalid-argument') {
        errorMessage = "Datos inválidos. Verifica el formato del email."
      }

      alert(errorMessage)
    } finally {
      this.sendingMessage = false
    }
  }

  async showAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ['OK']
    })
    await alert.present()
  }



}
