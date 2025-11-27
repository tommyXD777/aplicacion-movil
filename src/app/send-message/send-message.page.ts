import { Component, OnInit, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, IonItem, IonLabel, IonSelect, IonSelectOption, IonInput, IonTextarea, IonButton, IonIcon, ModalController } from '@ionic/angular/standalone';
import { auth, db } from '../firebase';
import { addDoc, collection, Timestamp } from 'firebase/firestore';

interface Contact {
  id?: string
  name: string
  email?: string
  userId: string
}

@Component({
  selector: 'app-send-message',
  templateUrl: './send-message.page.html',
  styleUrls: ['./send-message.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonCard, IonCardHeader, IonCardTitle, IonCardSubtitle, IonCardContent, IonItem, IonLabel, IonSelect, IonSelectOption, IonInput, IonTextarea, IonButton, IonIcon, CommonModule, FormsModule]
})
export class SendMessagePage implements OnInit {
  @Input() contacts: Contact[] = []
  newMessage = ""
  recipientEmail = ""
  selectedContactEmail = ""
  sendingMessage = false
  userEmail = ""

  constructor(private modalController: ModalController) { }

  ngOnInit() {
    this.userEmail = auth.currentUser?.email?.toLowerCase() || ""
    // Contacts are passed via componentProps
  }

  async sendMessage() {
    const finalRecipientEmail = this.selectedContactEmail || this.recipientEmail

    if (!this.newMessage.trim() || !finalRecipientEmail) {
      alert("Por favor escribe un mensaje y selecciona o escribe el email del destinatario")
      return
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(finalRecipientEmail)) {
      alert("Por favor ingresa un email válido")
      return
    }

    if (finalRecipientEmail.toLowerCase() === this.userEmail.toLowerCase()) {
      alert("No puedes enviarte mensajes a ti mismo")
      return
    }

    this.sendingMessage = true

    try {
      const user = auth.currentUser
      if (!user) {
        alert("Debes estar autenticado para enviar mensajes")
        return
      }

      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: finalRecipientEmail.toLowerCase().trim(),
        content: this.newMessage.trim(),
        type: 'text',
        timestamp: Timestamp.now(),
        read: false
      })

      alert("Mensaje enviado exitosamente")
      this.modalController.dismiss()

    } catch (error: any) {
      console.error("Error sending message:", error)
      alert("Error al enviar mensaje")
    } finally {
      this.sendingMessage = false
    }
  }

  dismiss() {
    this.modalController.dismiss()
  }

}
