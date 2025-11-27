import { Component, OnInit, AfterViewInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel, IonInput, IonButton, IonIcon, IonFooter, IonMenuButton, IonButtons, IonImg, IonSearchbar, AlertController, ActionSheetController } from '@ionic/angular/standalone';
import { ActivatedRoute, Router } from '@angular/router';
import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db } from '../firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, where, onSnapshot, addDoc, Timestamp, orderBy, getDocs, deleteDoc, updateDoc, doc } from 'firebase/firestore';

interface Message {
  id?: string;
  senderId: string;
  senderEmail?: string;
  receiverEmail: string;
  content: string;
  type: 'text' | 'image' | 'file' | 'location' | 'audio' | 'contact';
  timestamp: any;
  read?: boolean;
  imageUrl?: string;
  fileUrl?: string;
  fileName?: string;
  fileSize?: number;
  locationData?: { lat: number; lng: number };
  audioUrl?: string;
  deletedBy?: string[];
}

@Component({
  selector: 'app-chat',
  templateUrl: './chat.page.html',
  styleUrls: ['./chat.page.scss'],
  standalone: true,
  imports: [IonContent, IonHeader, IonTitle, IonToolbar, IonList, IonItem, IonLabel, IonInput, IonButton, IonIcon, IonFooter, IonMenuButton, IonButtons, IonImg, IonSearchbar, CommonModule, FormsModule]
})
export class ChatPage implements OnInit, AfterViewInit {
  @ViewChild(IonContent) content!: IonContent;
  chatEmail = '';
  userEmail = '';
  messages: Message[] = [];
  filteredMessages: Message[] = [];
  searchTerm = '';
  showSearch = false;
  newMessage = '';
  sending = false;

  constructor(private route: ActivatedRoute, private router: Router, private alertController: AlertController, private actionSheetController: ActionSheetController) { }

  ngOnInit() {
    this.chatEmail = this.route.snapshot.paramMap.get('email') || '';

    onAuthStateChanged(auth, (user) => {
      if (user) {
        this.userEmail = user.email?.toLowerCase() || '';
        this.loadMessages();
      }
    });
  }

  ngAfterViewInit() {
    // Scroll to bottom after view is initialized
    setTimeout(() => {
      this.content.scrollToBottom(300);
    }, 500);
  }

  loadMessages() {
    // Query para mensajes entre userEmail y chatEmail
    const q = query(
      collection(db, 'messages'),
      where('receiverEmail', 'in', [this.userEmail, this.chatEmail]),
      where('senderEmail', 'in', [this.userEmail, this.chatEmail])
    );

    onSnapshot(q, (querySnapshot) => {
      const allMessages = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as Message[];

      // Filtrar solo mensajes entre estos dos usuarios y no eliminados por el usuario
      this.messages = allMessages.filter(msg =>
        ((msg.senderEmail === this.userEmail && msg.receiverEmail === this.chatEmail) ||
        (msg.senderEmail === this.chatEmail && msg.receiverEmail === this.userEmail)) &&
        (!msg.deletedBy || !msg.deletedBy.includes(this.userEmail))
      ).sort((a, b) => {
        const timeA = a.timestamp?.toMillis?.() || 0;
        const timeB = b.timestamp?.toMillis?.() || 0;
        return timeA - timeB;
      });

      console.log('Chat messages loaded:', this.messages.length);

      // Mark unread messages as read
      this.markMessagesAsRead();

      // Initialize filtered messages
      this.filteredMessages = this.messages;
      // Scroll to bottom
      setTimeout(() => {
        this.content.scrollToBottom(300);
      }, 500);
    }, (error) => {
      console.error('Error loading chat messages:', error);
    });
  }

  async markMessagesAsRead() {
    const unreadMessages = this.messages.filter(msg => !msg.read && msg.receiverEmail === this.userEmail && msg.id);
    if (unreadMessages.length > 0) {
      const updatePromises = unreadMessages.map(msg => updateDoc(doc(db, 'messages', msg.id!), { read: true }));
      await Promise.all(updatePromises);
      console.log('Marked', unreadMessages.length, 'messages as read');
    }
  }

  async sendMessage() {
    if (!this.newMessage.trim() || this.sending) return;

    this.sending = true;
    try {
      const user = auth.currentUser;
      if (!user) {
        alert('Debes estar autenticado');
        return;
      }

      await addDoc(collection(db, 'messages'), {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: this.chatEmail,
        content: this.newMessage.trim(),
        type: 'text',
        timestamp: Timestamp.now(),
        read: false
      });

      this.newMessage = '';
      console.log('Message sent in chat');
    } catch (error) {
      console.error('Error sending message:', error);
      alert('Error al enviar mensaje');
    } finally {
      this.sending = false;
    }
  }

  async shareLocation() {
    // Get location and send directly
    if (!navigator.geolocation) {
      alert("Geolocalización no soportada")
      return
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude
        const lng = position.coords.longitude

        const user = auth.currentUser
        if (!user) {
          alert("Debes estar autenticado")
          return
        }

        await addDoc(collection(db, "messages"), {
          senderId: user.uid,
          senderEmail: user.email,
          receiverEmail: this.chatEmail,
          content: `📍 Ubicación compartida: ${lat.toFixed(6)}, ${lng.toFixed(6)}`,
          type: 'location',
          locationData: { lat, lng },
          timestamp: Timestamp.now(),
          read: false
        })

        alert("Ubicación enviada")
      },
      (error) => {
        alert("Error obteniendo ubicación")
      }
    )
  }

  async takePhotoDirect() {
    try {
      const image = await Camera.getPhoto({
        quality: 90,
        allowEditing: false,
        resultType: CameraResultType.DataUrl,
        source: CameraSource.Camera
      })

      const photo = image.dataUrl
      if (!photo) return

      const user = auth.currentUser
      if (!user) {
        alert("Debes estar autenticado")
        return
      }

      // Convert to blob and upload
      const response = await fetch(photo)
      const blob = await response.blob()

      const storage = getStorage()
      const storageRef = ref(storage, `photos/${Date.now()}.jpg`)
      await uploadBytes(storageRef, blob)
      const downloadURL = await getDownloadURL(storageRef)

      await addDoc(collection(db, "messages"), {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: this.chatEmail,
        content: "📷 Foto enviada",
        type: 'image',
        imageUrl: downloadURL,
        timestamp: Timestamp.now(),
        read: false
      })

      alert("Foto enviada")
    } catch (error) {
      console.error("Error taking photo:", error)
      alert("Error al tomar foto")
    }
  }

  async shareFileDirect() {
    const input = document.createElement('input')
    input.type = 'file'
    input.onchange = async (event: any) => {
      const file = event.target.files[0]
      if (!file) return

      const user = auth.currentUser
      if (!user) {
        alert("Debes estar autenticado")
        return
      }

      try {
        const storage = getStorage()
        const storageRef = ref(storage, `files/${Date.now()}_${file.name}`)
        await uploadBytes(storageRef, file)
        const downloadURL = await getDownloadURL(storageRef)

        await addDoc(collection(db, "messages"), {
          senderId: user.uid,
          senderEmail: user.email,
          receiverEmail: this.chatEmail,
          content: `📎 Archivo: ${file.name}`,
          type: 'file',
          fileUrl: downloadURL,
          fileName: file.name,
          fileSize: file.size,
          timestamp: Timestamp.now(),
          read: false
        })

        alert("Archivo enviado")
      } catch (error) {
        console.error("Error uploading file:", error)
        alert("Error al subir archivo")
      }
    }
    input.click()
  }

  shareFile() {
    // Navigate to file upload page with chat context
    this.router.navigate(['/subir-archivo'], { queryParams: { chat: this.chatEmail } });
  }

  takePhoto() {
    // Navigate to camera page with chat context
    this.router.navigate(['/camara'], { queryParams: { chat: this.chatEmail } });
  }

  shareContact() {
    // For now, placeholder - could open contact selector
    alert('Función para compartir contacto próximamente');
  }

  recordAudio() {
    // Placeholder for audio recording
    alert('Función para grabar audio próximamente');
  }

  async deleteChat() {
    const alert = await this.alertController.create({
      header: 'Eliminar Chat',
      message: `¿Estás seguro de eliminar el chat con ${this.chatEmail}? Los mensajes se ocultarán solo para ti.`,
      buttons: [
        {
          text: 'Cancelar',
          role: 'cancel'
        },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            try {
              // Query all messages between user and chatEmail
              const q = query(
                collection(db, 'messages'),
                where('receiverEmail', 'in', [this.userEmail, this.chatEmail]),
                where('senderEmail', 'in', [this.userEmail, this.chatEmail])
              )

              const querySnapshot = await getDocs(q)
              const updatePromises = querySnapshot.docs.map(doc => {
                const data = doc.data() as Message
                const deletedBy = data.deletedBy || []
                if (!deletedBy.includes(this.userEmail)) {
                  deletedBy.push(this.userEmail)
                }
                return updateDoc(doc.ref, { deletedBy })
              })

              await Promise.all(updatePromises)

              await this.showAlert('Éxito', 'Chat eliminado exitosamente')
              // Navigate to home
              this.router.navigate(['/inicio'])
            } catch (error) {
              console.error('Error deleting chat:', error)
              await this.showAlert('Error', 'Error al eliminar el chat')
            }
          }
        }
      ]
    })

    await alert.present()
  }

  toggleSearch() {
    this.showSearch = !this.showSearch;
    if (!this.showSearch) {
      this.searchTerm = '';
      this.filteredMessages = this.messages;
    }
  }

  filterMessages() {
    if (this.searchTerm.trim()) {
      this.filteredMessages = this.messages.filter(msg =>
        msg.content.toLowerCase().includes(this.searchTerm.toLowerCase())
      );
    } else {
      this.filteredMessages = this.messages;
    }
  }

  async openActionSheet() {
    const actionSheet = await this.actionSheetController.create({
      header: 'Opciones',
      buttons: [
        {
          text: 'Buscar mensajes',
          icon: 'search-outline',
          handler: () => {
            this.toggleSearch()
          }
        },
        {
          text: 'Eliminar chat',
          icon: 'trash-outline',
          role: 'destructive',
          handler: () => {
            this.deleteChat()
          }
        },
        {
          text: 'Enviar ubicación',
          icon: 'location-outline',
          handler: () => {
            this.shareLocation()
          }
        },
        {
          text: 'Tomar foto',
          icon: 'camera-outline',
          handler: () => {
            this.takePhotoDirect()
          }
        },
        {
          text: 'Subir archivo',
          icon: 'document-outline',
          handler: () => {
            this.shareFileDirect()
          }
        },
        {
          text: 'Grabar audio',
          icon: 'mic-outline',
          handler: () => {
            this.recordAudio()
          }
        },
        {
          text: 'Cancelar',
          icon: 'close',
          role: 'cancel'
        }
      ]
    })
    await actionSheet.present()
  }

  openLocation(locationData: { lat: number; lng: number }) {
    if (locationData) {
      const url = `https://www.google.com/maps?q=${locationData.lat},${locationData.lng}`
      window.open(url, '_blank')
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
