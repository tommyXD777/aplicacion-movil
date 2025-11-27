import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonicModule } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { getStorage, ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db } from '../../firebase';
import { onAuthStateChanged } from 'firebase/auth'
import { collection, addDoc, query, where, getDocs, Timestamp } from 'firebase/firestore';

@Component({
  selector: 'app-subir-archivo',
  templateUrl: './subir-archivo.page.html',
  styleUrls: ['./subir-archivo.page.scss'],
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule]
})
export class SubirArchivoPage implements OnInit {
  selectedFile: File | null = null;
  uploadProgress = 0;
  uploading = false;
  downloadUrl = '';
  recipientEmail = '';
  selectedContactEmail = '';
  contacts: any[] = [];
  isFromChat = false;

  constructor(private route: ActivatedRoute, private router: Router) { }

  ngOnInit() {
    const chatEmail = this.route.snapshot.queryParams['chat']
    if (chatEmail) {
      this.recipientEmail = chatEmail
      this.isFromChat = true
    }

    onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("User authenticated (subir-archivo), UID:", user.uid)
        await this.loadContacts()
      } else {
        console.log("No user authenticated (subir-archivo)")
      }
    })
  }

  async loadContacts() {
    console.log("Loading contacts for file upload")
    try {
      const user = auth.currentUser
      if (!user) return

      const q = query(collection(db, "contacts"), where("userId", "==", user.uid))
      const querySnapshot = await getDocs(q)
      this.contacts = querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      }))
      console.log("Contacts loaded for file upload:", this.contacts.length)
    } catch (error) {
      console.error("Error loading contacts:", error)
    }
  }

  onFileSelected(event: any) {
    this.selectedFile = event.target.files[0];
    console.log("Archivo seleccionado:", this.selectedFile);
  }

  async uploadFile() {
    if (!this.selectedFile) {
      alert('Por favor selecciona un archivo primero');
      return;
    }

    this.uploading = true;
    this.uploadProgress = 0;

    try {
      const user = auth.currentUser
      if (!user) {
        console.error("No authenticated user for file upload - auth.currentUser is null")
        alert("Debes estar autenticado")
        return
      }
      console.log("User authenticated for file upload:", user.uid, "Email:", user.email)

      const storage = getStorage();
      const storageRef = ref(storage, `files/${Date.now()}_${this.selectedFile.name}`);
      console.log("Uploading file to storage path:", storageRef.fullPath, "Size:", this.selectedFile.size)

      // Simulate progress
      const progressInterval = setInterval(() => {
        this.uploadProgress += 10;
        if (this.uploadProgress >= 90) {
          clearInterval(progressInterval);
        }
      }, 200);

      console.log("Subiendo archivo:", this.selectedFile.name);
      await uploadBytes(storageRef, this.selectedFile);
      this.downloadUrl = await getDownloadURL(storageRef);
      console.log("File uploaded to storage, download URL obtained")

      this.uploadProgress = 100;

      alert('Archivo subido exitosamente! Ahora selecciona un contacto para compartirlo.');
    } catch (error: any) {
      console.error("Error al subir archivo:", error);
      console.error("Error code:", error.code);
      console.error("Error message:", error.message);

      let errorMessage = 'Error al subir el archivo';
      if (error.code === 'storage/unauthorized') {
        errorMessage = 'No tienes permisos para subir archivos. Verifica las reglas de seguridad de Firebase Storage.';
      } else if (error.code === 'storage/canceled') {
        errorMessage = 'La subida fue cancelada.';
      } else if (error.code === 'storage/quota-exceeded') {
        errorMessage = 'Has excedido el límite de almacenamiento.';
      } else if (error.message && error.message.includes('CORS')) {
        errorMessage = 'Error de CORS. Configura las reglas CORS de Firebase Storage para localhost.';
      }

      alert(errorMessage);
    } finally {
      this.uploading = false;
    }
  }

  async sendFile() {
    if (!this.downloadUrl) {
      alert('Primero sube un archivo');
      return;
    }

    const finalRecipientEmail = this.selectedContactEmail || this.recipientEmail;

    if (!finalRecipientEmail) {
      alert('Por favor selecciona un contacto o escribe el email del destinatario');
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(finalRecipientEmail)) {
      alert("Por favor ingresa un email válido");
      return;
    }

    try {
      const user = auth.currentUser
      if (!user) {
        alert("Debes estar autenticado")
        return
      }

      // Send file as message
      const messageData = {
        senderId: user.uid,
        senderEmail: user.email,
        receiverEmail: finalRecipientEmail.toLowerCase().trim(),
        content: `📎 Archivo: ${this.selectedFile!.name}`,
        type: 'file',
        fileUrl: this.downloadUrl,
        fileName: this.selectedFile!.name,
        fileSize: this.selectedFile!.size,
        timestamp: Timestamp.now(),
        read: false
      }
      console.log("Sending file as message:", messageData)
      await addDoc(collection(db, "messages"), messageData);

      alert('Archivo enviado exitosamente!');
      if (this.isFromChat) {
        window.history.back()
      }
    } catch (error: any) {
      console.error("Error al enviar archivo:", error);
      alert('Error al enviar el archivo');
    }
  }

  clearFile() {
    this.selectedFile = null;
    this.uploadProgress = 0;
    this.downloadUrl = '';
  }
}
