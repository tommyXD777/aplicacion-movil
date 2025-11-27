import type { ApplicationConfig } from "@angular/core"
import { provideRouter } from "@angular/router"
import { RouteReuseStrategy } from "@angular/router"
import { IonicRouteStrategy, provideIonicAngular } from "@ionic/angular/standalone"
import { routes } from "./app.routes"

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: RouteReuseStrategy, useClass: IonicRouteStrategy },
    provideIonicAngular(),
    provideRouter(routes),
  ],
}
