import { Component, OnDestroy } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { NgxSpinnerModule } from 'ngx-spinner';
import { MenuItem } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { MenubarModule } from 'primeng/menubar';
import { TemaService } from '../../../services/tema.service';
import { TooltipModule } from 'primeng/tooltip';
import { UsuariosService } from '../../../services/usuarios.service';
import { environment } from '../../../environments/environment';
import { APP_VERSION } from '../../../version';
import { Subscription, timer } from 'rxjs';
import { NotasEmpaquePendientesService, ResumenNotasEmpaque } from '../../../services/notas-empaque-pendientes.service';
import { ID_PROCESO } from '../../contenido/ventas/models/venta.constants';

@Component({
  selector: 'app-navegacion',
  standalone: true,
  imports: [
    MenubarModule,
    ButtonModule,
    NgxSpinnerModule,
    TooltipModule
  ],
  templateUrl: './navegacion.component.html',
  styleUrl: './navegacion.component.scss',
})
export class NavegacionComponent implements OnDestroy {
  items: MenuItem[] = [];
  esDark: boolean = false;
  activo: string = 'inicio';
  nombreUsuario: string = '';
  cargoUsuario: string = '';

  // Pill de ambiente en el menú: solo se muestra fuera de producción real. No usamos
  // environment.production para esto porque environment.test.ts también lo deja en true
  // (build optimizado apuntando a la API de test) - ver environment.envName.
  nombreEntorno: string = environment.envName.toUpperCase();
  esProduccion: boolean = environment.envName === 'production';
  version: string = APP_VERSION;

  // Notas de Empaque pendientes de control (oct-2026): badge en "Ventas" y acceso rápido al
  // listado filtrado. Ver NotasEmpaquePendientesService.
  pendientes: ResumenNotasEmpaque = { total: 0, atrasadas: 0, porFacturar: 0 };
  private subs = new Subscription();
  private readonly REFRESCO_PENDIENTES_MS = 60_000;

  // Pastilla "N NE pendientes" de la barra superior: oculta de momento (pedido de Nahu,
  // oct-2026), el badge del menú Ventas alcanza. Para volver a mostrarla alcanza con true.
  readonly MOSTRAR_PASTILLA_PENDIENTES = false;

  constructor(
    private router:Router,
    private temaService:TemaService,
    private usuariosService:UsuariosService,
    private pendientesService:NotasEmpaquePendientesService,
  ){}

  ngOnInit() {
    const sesion = this.usuariosService.GetSesion();
    if (!sesion) {
      this.router.navigateByUrl('/ingresar');
      return;
    }

    // Se sacó el chequeo de "más de 30 min desde el login -> forzar logout" (IsSesionValida):
    // era un parche para el viejo session.json que se pisaba entre logins concurrentes, y quedó
    // inconsistente con el JWT (expira a las 12hs, validado en el backend). El único disparador
    // de logout forzado ahora es el 401 real de un token vencido/inválido (ver
    // http-error-handler.service.ts / api.service.ts).
    this.subs.add(this.router.events.subscribe(event => {
      if (event instanceof NavigationEnd) {
        this.ActualizarActivo(event.urlAfterRedirects);
        // Al navegar también se refresca el contador (ej. después de guardar una NE nueva).
        this.pendientesService.Actualizar();
      }
    }));

    // Contador de NE pendientes: se re-arma el menú cada vez que cambia, y se refresca solo
    // cada minuto por si otro usuario carga o aprueba notas.
    this.subs.add(this.pendientesService.resumen$.subscribe(resumen => {
      this.pendientes = resumen;
      this.items = this.ConstruirItems();
    }));
    this.subs.add(timer(0, this.REFRESCO_PENDIENTES_MS).subscribe(() => this.pendientesService.Actualizar()));

    this.esDark = localStorage.getItem('theme') === 'dark';
    this.nombreUsuario = this.usuariosService.GetNombreSesion();
    this.cargoUsuario = this.usuariosService.GetCargoSesion();
    this.items = this.ConstruirItems();
  }

  // Modelo único para p-menubar. Se reconstruye en cada navegación (ver ActualizarActivo)
  // para poder marcar con styleClass el dominio top-level activo, ya que p-menubar no
  // resalta automáticamente un padre cuando la ruta activa es de un hijo suyo.
  ConstruirItems(): MenuItem[] {
    // Badge de NE pendientes de control: rojo si hay de días anteriores (el cliente se
    // comprometió a revisarlas todas antes de cerrar el día), amarillo si son solo de hoy.
    const badgePendientes = this.pendientes.total > 0 ? String(this.pendientes.total) : undefined;
    const claseBadgePendientes = this.pendientes.atrasadas > 0 ? 'p-badge-danger' : 'p-badge-warn';
    // Pendientes de facturar (NE aprobadas): azul, informativo. En el menú "Ventas" va un solo
    // globito y manda el de control; el azul solo aparece si no hay nada por controlar.
    const badgePorFacturar = this.pendientes.porFacturar > 0 ? String(this.pendientes.porFacturar) : undefined;
    const badgeVentas = badgePendientes ?? badgePorFacturar;
    const claseBadgeVentas = badgePendientes ? claseBadgePendientes : 'p-badge-info';

    return [
      {
        label: 'Fondos',
        icon: 'pi pi-chart-bar',
        styleClass: this.activo === 'fondos' ? 'activo' : undefined,
        routerLink: '/fondos',
      },
      {
        label: 'Ventas',
        icon: 'pi pi-money-bill',
        styleClass: this.activo === 'ventas' ? 'activo' : undefined,
        badge: badgeVentas,
        badgeStyleClass: claseBadgeVentas,
        items: [
          {
            label: 'Facturación',
            items: [
              { label: 'Facturar', icon: 'pi pi-plus', routerLink: ['/ventas/administrar', 0], queryParams: { tipo: 'factura' } },
              { label: 'Listado', icon: 'pi pi-list', routerLink: ['/ventas'], queryParams: { tipo: 'factura' } }
            ]
          },
          {
            label: 'Pre-Facturación',
            items: [
              { label: 'Nuevo', icon: 'pi pi-plus', routerLink: ['/ventas/administrar', 0], queryParams: { tipo: 'pre' } },
              { label: 'Listado', icon: 'pi pi-list', routerLink: ['/ventas'], queryParams: { tipo: 'pre' } },
              {
                label: 'Pendientes de control',
                icon: 'pi pi-exclamation-circle',
                routerLink: ['/ventas'],
                queryParams: this.QueryPendientes,
                badge: badgePendientes,
                badgeStyleClass: claseBadgePendientes
              },
              {
                label: 'Pendientes de facturar',
                icon: 'pi pi-receipt',
                routerLink: ['/ventas'],
                queryParams: this.QueryPorFacturar,
                badge: badgePorFacturar,
                badgeStyleClass: 'p-badge-info'
              }
            ]
          },
          {
            // Obsequio (dic-2026): salida de mercadería sin cargo a cualquier cliente, proceso aparte de la ESC.
            label: 'Obsequio',
            items: [
              { label: 'Nuevo', icon: 'pi pi-plus', routerLink: ['/ventas/administrar', 0], queryParams: { tipo: 'obsequio' } },
              { label: 'Listado', icon: 'pi pi-list', routerLink: ['/ventas'], queryParams: { tipo: 'obsequio' } }
            ]
          },
        ]
      },
      {
        label: 'Compras',
        icon: 'pi pi-shopping-cart',
        styleClass: this.activo === 'compras' ? 'activo' : undefined,
        items: [
          {
            label: 'Compras',
            items: [
              { label: 'Nueva', icon: 'pi pi-plus', routerLink: '/compras/add' },
              { label: 'Listado', icon: 'pi pi-list', routerLink: '/compras' }
            ]
          },
          {
            label: 'Proveedores',
            items: [
              { label: 'Nuevo', icon: 'pi pi-plus', routerLink: '/proveedores/add' },
              { label: 'Listado', icon: 'pi pi-list', routerLink: '/proveedores' },
              { label: 'Cuentas Corrientes', icon: 'pi pi-wallet', routerLink: '/compras/cuentas' }
            ]
          },
        ]
      },
      {
        label: 'Stock',
        icon: 'pi pi-box',
        styleClass: this.activo === 'stock' ? 'activo' : undefined,
        items: [
          {
            label: 'Productos',
            items: [
              { label: 'Nuevo', icon: 'pi pi-plus', routerLink: '/productos/add' },
              { label: 'Listado', icon: 'pi pi-list', routerLink: '/productos' },
              { label: 'Prod Presupuesto', icon: 'pi pi-wallet', routerLink: '/productos-presupuesto' }
            ]
          },
          { label: 'Servicios', routerLink: '/servicios' },
          {
            label: 'Órdenes de Ingreso',
            items: [
              { label: 'Nuevo', icon: 'pi pi-plus', routerLink: ['/ordenes-ingreso/adm', 0] },
              { label: 'Listado', icon: 'pi pi-list', routerLink: '/ordenes-ingreso' }
            ]
          },
          { label: 'Ajuste de Stock', icon: 'pi pi-sliders-h', routerLink: '/stock-ajuste' }
        ]
      },
      {
        label: 'Clientes',
        icon: 'pi pi-users',
        styleClass: this.activo === 'clientes' ? 'activo' : undefined,
        items: [
          { label: 'Nuevo', icon: 'pi pi-plus', routerLink: '/clientes/add' },
          { label: 'Listado', icon: 'pi pi-list', routerLink: '/clientes' },
          { label: 'Cuentas Corrientes', icon: 'pi pi-wallet', routerLink: '/cuentas' }
        ]
      },
      {
        label: 'Administración',
        icon: 'pi pi-briefcase',
        styleClass: this.activo === 'administracion' ? 'activo' : undefined,
        routerLink: '/administracion',
      },

    ];
  }

  // Filtros del acceso rápido a las NE sin controlar (ver ListadoVentasComponent.ngOnInit).
  get QueryPendientes() {
    return { tipo: 'pre', idProceso: ID_PROCESO.NOTA_EMPAQUE, estado: 'Pendiente' };
  }

  // Filtros del acceso rápido a las NE aprobadas (controladas) que faltan facturar.
  get QueryPorFacturar() {
    return { tipo: 'pre', idProceso: ID_PROCESO.NOTA_EMPAQUE, estado: 'Aprobada' };
  }

  get TooltipPendientes(): string {
    return this.pendientes.atrasadas > 0
      ? `Notas de empaque sin controlar - ${this.pendientes.atrasadas} de días anteriores`
      : 'Notas de empaque sin controlar (todas de hoy)';
  }

  IrAPendientes() {
    this.router.navigate(['/ventas'], { queryParams: this.QueryPendientes });
  }

  ngOnDestroy(): void {
    this.subs.unsubscribe();
  }

  ActualizarActivo(url: string) {
    if (url.startsWith('/inicio')) {
      this.activo = 'inicio';
    } else if (url.startsWith('/ventas')) {
      this.activo = 'ventas';
    } else if (url.startsWith('/productos') || url.startsWith('/servicios') || url.startsWith('/ordenes-ingreso') || url.startsWith('/stock-ajuste')) {
      this.activo = 'stock';
    } else if (url.startsWith('/compras') || url.startsWith('/proveedores')) {
      this.activo = 'compras';
    } else if (url.startsWith('/clientes') || url.startsWith('/cuentas')) {
      // /cuentas (Cuentas Corrientes) cuelga del ítem "Clientes" en el menú.
      this.activo = 'clientes';
    } else if (url.startsWith('/fondos')) {
      this.activo = 'fondos';
    } else if (url.startsWith('/administracion')) {
      this.activo = 'administracion';
    } else {
      this.activo = '';
    }
    this.items = this.ConstruirItems();
  }

  Navegar(ruta:string){
    this.router.navigateByUrl(ruta);
  }

  // El botón ya existía pero solo navegaba a /ingresar sin limpiar la sesión (el
  // token JWT quedaba en localStorage). Aprovechamos este cambio para corregirlo.
  CerrarSesion(){
    this.usuariosService.CerrarSesion();
    this.router.navigateByUrl('ingresar');
  }

  //#region PERSONALIZACIÓN TEMA
  CambiarModo() {
    this.AplicarTema();
    this.temaService.SetTema(this.esDark ? 'light' : 'dark');
    this.esDark = !this.esDark;
  }

  AplicarTema(){
    const element = document.querySelector('html');
    element!.classList.toggle('dark-mode');

    // También aplica la clase al body para mayor especificidad
    document.body.classList.toggle('dark-mode');
  }
  //#endregion
}
