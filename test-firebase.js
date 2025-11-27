// 🔥 TEST DE FIREBASE - Ejecuta esto en la consola del navegador
// para verificar que Firebase funciona correctamente

console.log("🧪 Iniciando pruebas de Firebase...")

// Test 1: Verificar autenticación
const testAuth = async () => {
  console.log("1️⃣ Probando autenticación...")
  try {
    const user = firebase.auth().currentUser
    if (user) {
      console.log("✅ Usuario autenticado:", user.email)
      return true
    } else {
      console.log("❌ No hay usuario autenticado")
      return false
    }
  } catch (error) {
    console.log("❌ Error de autenticación:", error.message)
    return false
  }
}

// Test 2: Verificar Firestore (guardar contacto)
const testFirestore = async () => {
  console.log("2️⃣ Probando Firestore...")
  try {
    const user = firebase.auth().currentUser
    if (!user) {
      console.log("❌ No hay usuario autenticado para Firestore")
      return false
    }

    // Intentar guardar un contacto de prueba
    const testContact = {
      name: "Test Contact",
      phone: "123456789",
      email: "test@example.com",
      userId: user.uid,
      createdAt: firebase.firestore.Timestamp.now()
    }

    const docRef = await firebase.firestore().collection("contacts").add(testContact)
    console.log("✅ Contacto guardado exitosamente, ID:", docRef.id)

    // Limpiar el contacto de prueba
    await firebase.firestore().collection("contacts").doc(docRef.id).delete()
    console.log("🧹 Contacto de prueba eliminado")

    return true
  } catch (error) {
    console.log("❌ Error en Firestore:", error.message)
    console.log("💡 Posible causa: Reglas de seguridad incorrectas")
    return false
  }
}

// Test 3: Verificar envío de mensaje
const testMessaging = async () => {
  console.log("3️⃣ Probando envío de mensajes...")
  try {
    const user = firebase.auth().currentUser
    if (!user) {
      console.log("❌ No hay usuario autenticado para mensajes")
      return false
    }

    // Intentar enviar un mensaje de prueba a sí mismo
    const testMessage = {
      senderId: user.uid,
      senderEmail: user.email,
      receiverEmail: user.email, // Enviar a sí mismo para probar
      content: "Mensaje de prueba - " + new Date().toISOString(),
      type: 'text',
      timestamp: firebase.firestore.Timestamp.now(),
      read: false
    }

    const docRef = await firebase.firestore().collection("messages").add(testMessage)
    console.log("✅ Mensaje enviado exitosamente, ID:", docRef.id)

    // Limpiar el mensaje de prueba
    await firebase.firestore().collection("messages").doc(docRef.id).delete()
    console.log("🧹 Mensaje de prueba eliminado")

    return true
  } catch (error) {
    console.log("❌ Error enviando mensaje:", error.message)
    console.log("💡 Posible causa: Reglas de seguridad incorrectas")
    return false
  }
}

// Ejecutar todas las pruebas
const runAllTests = async () => {
  console.log("🚀 Ejecutando todas las pruebas...\n")

  const authResult = await testAuth()
  const firestoreResult = await testFirestore()
  const messagingResult = await testMessaging()

  console.log("\n📊 RESULTADOS:")
  console.log("Autenticación:", authResult ? "✅ PASS" : "❌ FAIL")
  console.log("Firestore:", firestoreResult ? "✅ PASS" : "❌ FAIL")
  console.log("Mensajes:", messagingResult ? "✅ PASS" : "❌ FAIL")

  if (authResult && firestoreResult && messagingResult) {
    console.log("\n🎉 ¡Todas las pruebas pasaron! Firebase está funcionando correctamente.")
  } else {
    console.log("\n⚠️ Algunas pruebas fallaron. Revisa las reglas de Firebase.")
    console.log("🔧 SOLUCIÓN: Ve a Firebase Console > Firestore > Rules y pega:")
    console.log(`
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}
    `)
  }
}

// Ejecutar las pruebas automáticamente
runAllTests()