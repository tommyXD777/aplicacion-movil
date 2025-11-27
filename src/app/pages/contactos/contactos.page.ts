import { Component, OnInit } from "@angular/core"
import { IonicModule, AlertController } from "@ionic/angular"
import { CommonModule } from "@angular/common"
import { FormsModule } from "@angular/forms"
import { db, auth } from "../../firebase"
import { onAuthStateChanged } from 'firebase/auth'
import { collection, addDoc, getDocs, deleteDoc, doc, query, where, orderBy, Timestamp, updateDoc } from "firebase/firestore"

interface Contact {
  id?: string
  name: string
  phone: string
  email?: string
  userId: string
  createdAt: Timestamp
}

@Component({
  selector: "app-contactos",
  templateUrl: "./contactos.page.html",
  standalone: true,
  imports: [IonicModule, CommonModule, FormsModule],
})
export class ContactosPage implements OnInit {
  contacts: Contact[] = []
  loading = false

  newContact = {
    name: "",
    phone: "",
    email: "",
  }

  constructor(private alertController: AlertController) {}

  async ngOnInit() {
    // Wait for auth state change to ensure currentUser is ready before loading contacts
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        console.log("User authenticated (contactos), UID:", user.uid)
        await this.loadContacts()
      } else {
        console.log("No user authenticated (contactos)")
        this.contacts = []
      }
    })
  }

  async loadContacts() {
    this.loading = true
    console.log("Loading contacts for user")
    try {
      const user = auth.currentUser
      if (!user) {
        console.error("Usuario no autenticado - auth.currentUser is null")
        this.contacts = [] // Clear contacts if no user
        return
      }
      console.log("User authenticated, UID:", user.uid)

      // Simplificar query sin orden para evitar problemas de índice
      console.log("Creating simplified query for contacts...")
      const q = query(collection(db, "contacts"), where("userId", "==", user.uid))
      console.log("Query created, executing getDocs...")

      const querySnapshot = await getDocs(q)
      const allContacts = querySnapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      })) as Contact[]
      
      // Ordenar manualmente en JavaScript
      this.contacts = allContacts.sort((a, b) => {
        const timeA = a.createdAt?.toMillis?.() || 0
        const timeB = b.createdAt?.toMillis?.() || 0
        return timeB - timeA // Orden descendente
      })
      
      console.log("✅ Contacts loaded successfully:", this.contacts.length, "for user:", user.uid)
    } catch (error: any) {
      console.error("❌ Error al cargar contactos:", error)
      console.error("Error code:", error.code)
      console.error("Error message:", error.message)
      if (error.code === 'permission-denied') {
        await this.showAlert("Error", "No tienes permisos para acceder a los contactos. Verifica las reglas de seguridad de Firebase.")
      } else if (error.code === 'failed-precondition') {
        await this.showAlert("Error", "Error de índice en Firestore. La query requiere un índice compuesto. Ve a Firebase Console > Firestore > Indexes y crea un índice para 'contacts' con campos 'userId' (ascendente) y 'createdAt' (descendente).")
      } else {
        await this.showAlert("Error", "No se pudieron cargar los contactos: " + error.message)
      }
      this.contacts = [] // Clear contacts on error
    } finally {
      this.loading = false
    }
  }

  async addContact() {
    console.log("Starting to add contact...")
    if (!this.newContact.name.trim() || !this.newContact.phone.trim()) {
      await this.showAlert("Error", "El nombre y teléfono son obligatorios")
      return
    }

    this.loading = true
    console.log("Loading set to true")
    try {
      const user = auth.currentUser
      if (!user) {
        console.error("No authenticated user - cannot add contact")
        console.error("auth.currentUser is null")
        await this.showAlert("Error", "Usuario no autenticado")
        return
      }
      console.log("User authenticated for contact creation:", user.uid, "Email:", user.email)

      const contactData = {
        name: this.newContact.name.trim(),
        phone: this.newContact.phone.trim(),
        email: this.newContact.email.trim(),
        userId: user.uid,
        createdAt: Timestamp.now(),
      }
      console.log("Contact data to save:", contactData)
      console.log("Attempting to save to Firestore collection 'contacts'...")

      const docRef = await addDoc(collection(db, "contacts"), contactData)
      console.log("✅ Contact added successfully with ID:", docRef.id)

      // Reset form
      this.newContact = { name: "", phone: "", email: "" }

      await this.showAlert("Éxito", "Contacto agregado correctamente")
      await this.loadContacts()
    } catch (error: any) {
      console.error("Error al agregar contacto:", error)
      console.error("Error code:", error.code)
      console.error("Error message:", error.message)

      let errorMessage = "No se pudo agregar el contacto"
      if (error.code === 'permission-denied') {
        errorMessage = "Error de permisos de Firebase. Las reglas de seguridad no permiten guardar contactos. Configura las reglas de Firestore correctamente."
      } else if (error.code === 'unavailable') {
        errorMessage = "Servicio no disponible. Verifica tu conexión a internet."
      } else if (error.code === 'auth/network-request-failed') {
        errorMessage = "Error de red. Verifica tu conexión a internet."
      }

      await this.showAlert("Error", errorMessage)
    } finally {
      console.log("Setting loading to false")
      this.loading = false
    }
  }

  // Debug helper to test adding a contact and deleting it right away
  async testAddContact() {
    console.log('Running testAddContact()...')
    try {
      const user = auth.currentUser
      if (!user) {
        await this.showAlert('Error', 'Usuario no autenticado para pruebas')
        return
      }
      const testContact = {
        name: 'Test Contact ' + Date.now(),
        phone: '000000000',
        email: `test-${Date.now()}@example.com`,
        userId: user.uid,
        createdAt: Timestamp.now()
      }

      const docRef = await addDoc(collection(db, 'contacts'), testContact)
      console.log('✅ Test contact created, ID:', docRef.id)
      await deleteDoc(doc(db, 'contacts', docRef.id))
      await this.showAlert('Prueba OK', 'Contacto de prueba creado y eliminado correctamente')
    } catch (error: any) {
      console.error('❌ Error en testAddContact():', error, JSON.stringify(error, Object.getOwnPropertyNames(error), 2))
      await this.showAlert('Error', String(error?.code || error?.message || error))
    }
  }

  async editContact(contact: Contact) {
    const alert = await this.alertController.create({
      header: "Editar Contacto",
      inputs: [
        {
          name: 'name',
          type: 'text',
          placeholder: 'Nombre',
          value: contact.name
        },
        {
          name: 'phone',
          type: 'tel',
          placeholder: 'Teléfono',
          value: contact.phone
        },
        {
          name: 'email',
          type: 'email',
          placeholder: 'Email (opcional)',
          value: contact.email || ''
        }
      ],
      buttons: [
        {
          text: "Cancelar",
          role: "cancel",
        },
        {
          text: "Guardar",
          handler: async (data) => {
            if (!data.name.trim() || !data.phone.trim()) {
              await this.showAlert("Error", "El nombre y teléfono son obligatorios")
              return false
            }
            try {
              if (contact.id) {
                await updateDoc(doc(db, "contacts", contact.id), {
                  name: data.name.trim(),
                  phone: data.phone.trim(),
                  email: data.email.trim()
                })
                await this.showAlert("Éxito", "Contacto actualizado")
                await this.loadContacts()
              }
              return true
            } catch (error) {
              console.error("Error al editar contacto:", error)
              await this.showAlert("Error", "No se pudo actualizar el contacto")
              return false
            }
          },
        },
      ],
    })

    await alert.present()
  }

  async deleteContact(contact: Contact) {
    const alert = await this.alertController.create({
      header: "Confirmar",
      message: `¿Estás seguro de eliminar a ${contact.name}?`,
      buttons: [
        {
          text: "Cancelar",
          role: "cancel",
        },
        {
          text: "Eliminar",
          role: "destructive",
          handler: async () => {
            try {
              if (contact.id) {
                await deleteDoc(doc(db, "contacts", contact.id))
                await this.showAlert("Éxito", "Contacto eliminado")
                await this.loadContacts()
              }
            } catch (error) {
              console.error("Error al eliminar contacto:", error)
              await this.showAlert("Error", "No se pudo eliminar el contacto")
            }
          },
        },
      ],
    })

    await alert.present()
  }

  async showAlert(header: string, message: string) {
    const alert = await this.alertController.create({
      header,
      message,
      buttons: ["OK"],
    })
    await alert.present()
  }
}
