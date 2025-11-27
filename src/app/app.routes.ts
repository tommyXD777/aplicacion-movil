// Configuración de rutas de tu aplicación
import type { Routes } from "@angular/router"
import { authGuard } from "./auth.guard"

export const routes: Routes = [
  {
    path: "",
    redirectTo: "iniciar-sesion",
    pathMatch: "full",
  },
  {
    path: "iniciar-sesion",
    loadComponent: () => import("./pages/login/login.page").then((m) => m.IniciarSesionPage),
  },
  {
    path: "registrar",
    loadComponent: () => import("./pages/register/register.page").then((m) => m.RegistrarPage),
  },
  {
    path: "inicio",
    loadComponent: () => import("./pages/home/home.page").then((m) => m.InicioPage),
    canActivate: [authGuard],
  },
  {
    path: "camara",
    loadComponent: () => import("./pages/camara/camara.page").then((m) => m.CamaraPage),
    canActivate: [authGuard],
  },
  {
    path: "contactos",
    loadComponent: () => import("./pages/contactos/contactos.page").then((m) => m.ContactosPage),
    canActivate: [authGuard],
  },
  {
    path: "ubicacion",
    loadComponent: () => import("./pages/ubicacion/ubicacion.page").then((m) => m.UbicacionPage),
    canActivate: [authGuard],
  },
  {
    path: "subir-archivo",
    loadComponent: () => import("./pages/subir-archivo/subir-archivo.page").then((m) => m.SubirArchivoPage),
    canActivate: [authGuard],
  },
  {
    path: 'chats',
    loadComponent: () => import('./chats/chats.page').then( m => m.ChatsPage),
    canActivate: [authGuard]
  },
  {
    path: 'chat/:email',
    loadComponent: () => import('./chat/chat.page').then( m => m.ChatPage),
    canActivate: [authGuard]
  },
  {
    path: 'send-message',
    loadComponent: () => import('./send-message/send-message.page').then( m => m.SendMessagePage)
  },
  {
    path: 'estadisticas',
    loadComponent: () => import('./estadisticas/estadisticas.page').then( m => m.EstadisticasPage),
    canActivate: [authGuard]
  },
]
