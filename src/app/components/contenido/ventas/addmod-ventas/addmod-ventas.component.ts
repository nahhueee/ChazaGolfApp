
import { EtiquetaAdelantoAplicado, MontoSegunComprobante } from '../../../../services/helpers/precios-venta.helper';
import { Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FORMS_IMPORTS } from '../../../../imports/forms.import';
import { AccordionModule } from 'primeng/accordion';
import { Table, TableModule } from 'primeng/table';
import { DatePickerModule } from 'primeng/datepicker';
import { AbstractControl, FormArray, FormControl, FormGroup, Validators } from '@angular/forms';
import { Cliente } from '../../../../models/Cliente';
import { ClientesService } from '../../../../services/clientes.service';
import { ColorDisponible, LineasTalle, Producto, ProductoBusqueda } from '../../../../models/Producto';
import { ProductosService } from '../../../../services/productos.service';
import { MiscService } from '../../../../services/misc.service';
import { BadgeModule } from 'primeng/badge';
import { OverlayBadgeModule } from 'primeng/overlaybadge';
import { AdelantoVenta, PagosFactura, ProductosFactura, ServiciosFactura, Venta } from '../../../../models/Factura';
import { ConfirmPopupModule } from 'primeng/confirmpopup';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { NotificacionesService } from '../../../../services/notificaciones.service';
import { Servicio } from '../../../../models/Servicio';
import { GlobalesService } from '../../../../services/globales.service';
import { SplitButtonModule } from 'primeng/splitbutton';
import { Dialog } from 'primeng/dialog';
import { DividerModule } from 'primeng/divider';
import { AddModClientesComponent } from '../../clientes/addmod-clientes/addmod-clientes.component';
import { VentasService } from '../../../../services/ventas.service';
import { ActivatedRoute, Router } from '@angular/router';
import { TipoComprobante } from '../../../../models/TipoComprobante';
import { MetodoPago } from '../../../../models/MetodoPago';
import { ProcesoVenta } from '../../../../models/ProcesoVenta';
import { ObjFacturar } from '../../../../models/ObjFacturar';
import { FacturarVentaComponent } from '../facturar-venta/facturar-venta.component';
import { FacturaService } from '../../../../services/factura.service';
import { PrepararPreciosVenta } from '../../../../services/helpers/precios-venta.helper';
import { FacturaVenta } from '../../../../models/FacturaVenta';
import { TagModule } from 'primeng/tag';
import { ServiciosService } from '../../../../services/servicios.service';
import { PuntoVenta } from '../../../../models/PuntoVenta';
import { TipoDescuento } from '../../../../models/TipoDescuento';
import { TooltipModule } from 'primeng/tooltip';
import { ProductoPresupuesto } from '../../../../models/ProductoPresupuesto';
import { VistaPreviaComponent } from '../vista-previa/vista-previa.component';
import { Empresa } from '../../../../models/Empresa';
import { combineLatest, firstValueFrom, forkJoin, of, Subject, switchMap, take, takeUntil } from 'rxjs';
import { CuentasCorrientesService } from '../../../../services/cuentas-corriente.service';
import { UsuariosService } from '../../../../services/usuarios.service';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectButtonModule } from 'primeng/selectbutton';
import { TextareaModule } from 'primeng/textarea';

import {
  METODO_PAGO,
  TIPO_COMPROBANTE,
  CONDICION_IVA,
  CONDICION_EMPRESA,
  COMPROBANTE_POR_CONDICION_IVA,
  ESTADO_VENTA,
  ID_PROCESO,
  estadoVenta,
  EstadoVenta,
  LISTA_PRECIO,
  LISTA_PRECIO_CONFIG,
  IdListaPrecio,
  descuentoListaPrecioNeto,
  listaPrecioEditablePorItem,
  listaPrecioBloqueaDescuentoGeneral,
  DESCUENTO_LISTA_EDITABLE_MIN_DEFAULT,
  DESCUENTO_LISTA_EDITABLE_MAX_DEFAULT,
  CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN,
  CLAVE_PARAMETRO_DESCUENTO_LISTA_MAX,
  CondicionIva,
  TIPO_RELACIONADO,
  ESTADO_FACTURA,
  ID_CONDICION_PAGO,
  MAX_TALLES,
  TIPO_METODO_PAGO,
  esMetodoDeCobro,
  TALLES_ESTANDAR,
  TIPO_ITEM,
  esMayoristaConListaPropia,
  puedeEditarseVenta,
  DESCRIPCION_ITEM_ADELANTO,
  DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA,
  PORCENTAJE_RECARGO_TRANSFERENCIA,
  CONDICION_IVA_RESPONSABLE_INSCRIPTO,
  MOTIVO_ENTREGA_SIN_CARGO,
  CATEGORIAS_CON_ENTREGA_SIN_CARGO,
} from '../models/venta.constants';
import { DialogChequeComponent, DatosCheque } from '../dialog-cheque/dialog-cheque.component';
import { TotalesVenta } from '../models/venta.types';
import { ParametrosService } from '../../../../services/parametros.service';
import { CatalogosService } from '../../../../services/catalogos.service';

// Resumen de los adelantos facturados vinculados a una Nota de Empaque (ver RecalcularResumenAdelantos).
interface ResumenAdelantos {
  cantidad: number;
  totalAdelantos: number;
  netoAdelantos: number;
  totalNE: number;
  saldoTotal: number;
  saldoNeto: number;
  saldoIva: number;
  // Solo cuando el estimado le suma el 21% al total de la nota (mayorista con lista propia en A/B):
  // total de la nota SIN IVA e IVA sumado, para mostrar la apertura. Si no, sumaIva es false.
  sumaIva: boolean;
  totalNESinIva: number;
  ivaNE: number;
  discrimina: boolean;
  excedido: boolean;
}

interface SubtotalAcumulado {
  total:    number;
  descuento: number;
}

@Component({
  selector: 'app-addmod-ventas',
  standalone: true,
  imports: [
    ...FORMS_IMPORTS,
    AccordionModule,
    DatePickerModule,
    TableModule,
    BadgeModule,
    OverlayBadgeModule,
    ConfirmPopupModule,
    SplitButtonModule,
    Dialog,
    TagModule,
    DividerModule,
    AddModClientesComponent,
    FacturarVentaComponent,
    TooltipModule,
    ConfirmDialogModule,
    VistaPreviaComponent,
    CheckboxModule,
    DialogChequeComponent,
    TextareaModule,
    SelectButtonModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './addmod-ventas.component.html',
  styleUrl: './addmod-ventas.component.scss',
})
export class AddModVentasComponent {
  sesion:any;

  tipo: 'factura' | 'pre' = 'factura';
  icono: string = "pi pi-plus-circle";
  titulo: string = "";
  proximoNroVenta:number = 0;
  nroRelacionado:number = 0;
  tipoRelacionado:string = "";
  // true cuando se está facturando un Pedido relacionado (ver ConfirmarFacturacionRelacionado):
  // el cliente queda fijo al del pedido, no se puede cambiar. Se resetea en ReiniciarTodo().
  clienteBloqueadoPorRelacion: boolean = false;
  // true cuando la venta se está armando a partir de un Presupuesto: los ítems son una
  // copia fiel y no se pueden tocar (decisión de negocio, ago-2026 - el presupuesto se
  // verifica ANTES de relacionarlo; si después se pudiera editar, esa verificación no
  // valdría nada). Aplica a productos Y servicios.
  // OJO: esto es solo la capa de UI. La validación real la hace el backend
  // (ValidarFacturacionDePresupuesto en ventasRepository) - sin ella, un POST armado a
  // mano se saltea todo esto.
  itemsBloqueadosPorRelacion: boolean = false;

  // Descuento pactado POR ÍTEM (no de cabecera) en el documento relacionado (Presupuesto/
  // Pedido/Nota de Empaque) - viaja bloqueado igual que ya viaja bloqueado el descuento de
  // cabecera (ver AplicarDescuentoRelacionado), pero es un flag propio: itemsBloqueadosPorRelacion
  // arriba sigue siendo solo el lock total de Presupuesto→Factura y no se toca. Ago-2026,
  // decisión del usuario: lo pactado en Presupuesto/Pedido no se edita al facturar.
  itemsDescuentoBloqueadoPorRelacion: boolean = false;
  talles = TALLES_ESTANDAR;

  decimal_mask: any;
  modificando:boolean;

  saldoAFavor:number = 0;
  saldoAplicado:number = 0;
  aplicaSaldoAFavor:boolean = false;

  venta:Venta = new Venta();
  totales: TotalesVenta = this.totalesVacios();

  vistaPreviaVisible:boolean = false;
  modalClienteVisible:boolean = false;
  modalAddClienteVisible:boolean = false;
  // Alta rapida de cliente (solo Presupuesto): alcanza con el nombre, ver GuardarClienteRapido.
  modalClienteRapidoVisible:boolean = false;
  clienteRapido = { nombre: '', telefono: '' };
  guardandoClienteRapido:boolean = false;
  modalFacturarVisible:boolean = false;
  // F4.2 fix (sep-2026, HANDOFF blindaje facturacion y logs) - guarda el estado previo
  // a la mutación optimista que hace AbrirModalFacturar(), para poder revertirla si
  // /ventas/emitir falla con un error recuperable (ver GuardarFacturar()).
  private estadoVentaAntesDeFacturar?: string;

  
  //PANTALLA 1
  formGenerales:FormGroup;
  procesos:ProcesoVenta[] = [];
  puntos:PuntoVenta[] = [];

  clienteSeleccionado:Cliente | undefined;
  clientes:Cliente[]=[];
  clientesFiltrados:Cliente[]=[];
  ventasCliente:Venta[]=[];

  // Tope min/max (%) del descuento editable de Lista 3.0 (ver ActualizarDescuentoManual).
  // Parametrizable vía tabla `parametros` (CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN/MAX,
  // ver ngOnInit) - arrancan en el default de código por si la lectura falla o el
  // valor todavía no está sembrado.
  descuentoListaEditableMin: number = DESCUENTO_LISTA_EDITABLE_MIN_DEFAULT;
  descuentoListaEditableMax: number = DESCUENTO_LISTA_EDITABLE_MAX_DEFAULT;

  // ADELANTO "SIN PRODUCTOS O SERVICIOS" (oct-2026, ver puedeAdelantoSinProductos): Factura
  // fiscal por un importe libre con motivo (ej. "Adelanto de producción"), sin cargar
  // productos ni servicios. Se persiste como UNA línea no catalogada (tipoItem=PRESUPUESTO,
  // sin stock, ver armado en ActualizarAdelanto) para que total = suma de líneas y los
  // reportes/NC fiscal funcionen sin tratamiento especial. El motivo viaja además en
  // ventas.observacion (ver ArmarObjetoVenta).
  adelantoSinProductos = false;
  // Permiso por usuario (2-dic-2026, en principio OMAR y GABRIELA): se lee una vez de la
  // sesión en ngOnInit, no en el getter (que corre en cada detección de cambios).
  private permiteFacturaSinProductos = false;
  // Catálogo 'motivos-sin-productos' (solo activos, ya ordenados). Se carga en ngOnInit.
  motivosAdelanto: string[] = [];
  formAdelanto: FormGroup = new FormGroup({
    motivo: new FormControl(''),
    total: new FormControl(''),
  });

  // ADELANTOS FACTURADOS (solo Nota de Empaque, oct-2026): facturas "sin productos" ya emitidas al
  // cliente que se vinculan a esta NE para que el sistema sepa cuánto está adelantado y cuál es el
  // saldo (la facturación por saldo es la fase siguiente). Ver ventasAdelantos.ts en el backend.
  adelantosDisponibles: AdelantoVenta[] = [];
  adelantosSeleccionados: AdelantoVenta[] = [];
  // Cliente al que pertenece la selección actual: si cambia, la selección se descarta.
  adelantosIdCliente?: number;
  resumenAdelantos: ResumenAdelantos | null = null;

  // Adelantos ya facturados que se descuentan en la Factura final de una Nota de Empaque (F3). Salen
  // de venta.adelantos de la NE que se está facturando; con ellos la factura es por el SALDO.
  adelantosAplicados: AdelantoVenta[] = [];

  // Datos de facturación de la Nota de Empaque (nov-2026): son orientativos. Al facturar desde la NE se
  // precargan pero se pueden cambiar (a veces en la NE todavía no se sabe con qué se va a facturar).
  // Comprobante que impone el documento relacionado (los de la NE, o Cotización por defecto para
  // Presupuesto/Pedido). Lo consume PrepararFacturacionCliente una sola vez: sus HTTP son asíncronos
  // y sin esto pisarían lo elegido con el comprobante que corresponde por condición de IVA.
  private comprobanteDeRelacion?: number;
  // En una NE con adelantos vinculados, empresa y comprobante son los del adelanto (el saldo se factura así).
  get adelantosFuerzanDatosNota(): boolean {
    return this.esNotaEmpaque && (this.adelantosSeleccionados?.length ?? 0) > 0;
  }
  get aplicaAdelantos(): boolean {
    return this.tipo === 'factura'
      && this.tipoRelacionado === TIPO_RELACIONADO.NOTA_EMPAQUE
      && this.adelantosAplicados.length > 0;
  }
  // Σ total (con IVA) de los adelantos aplicados; 0 si no corresponde.
  get totalAdelantosAplicados(): number {
    return this.aplicaAdelantos
      ? Math.round(this.adelantosAplicados.reduce((acc, a) => acc + (a.total ?? 0), 0) * 100) / 100
      : 0;
  }
  // Lo que se descuenta del comprobante final. En una Factura es todo lo adelantado (y se factura el saldo).
  // En la Cotización de cierre (nov-2026, adelantos que cubren el total) se descuenta lo que vale la
  // entrega, sin pasarse de lo adelantado: el total queda en $0.
  private AdelantoAplicadoSobre(netoEntrega: number): number {
    const adelantado = this.totalAdelantosAplicados;
    if (adelantado <= 0 || this.ProcesoControl?.id !== ID_PROCESO.COTIZACION) return adelantado;
    return Math.round(Math.min(adelantado, Math.max(netoEntrega, 0)) * 100) / 100;
  }
  get etiquetaAdelantosAplicados(): string {
    return EtiquetaAdelantoAplicado({ adelantos: this.adelantosAplicados } as Venta);
  }

  //PANTALLA 2
  formProductos:FormGroup;
  productosFiltrados:ProductoBusqueda[]=[];
  resultadoBusqueda:Producto[]=[];
  variantesDisponibles:Producto[]=[];
  coloresDisponibles: ColorDisponible[] = [];

  productoSeleccionado:Producto = new Producto();
  tallesBase: string[] = Array(MAX_TALLES).fill("X");
  tallesProducto:string[] = [];

  productosFactura:ProductosFactura[]=[];
  lineasTalles: LineasTalle[] = [];

  productosPreFiltrados:ProductoPresupuesto[]=[];

  // FiltrarProductos dispara un request por tecla sin cancelar el anterior (ni BuscarProductos ni
  // BuscarProductosPresupuesto usan switchMap). Si la respuesta de un texto viejo tarda más que la
  // del texto actual, llega después y pisa productosFiltrados/productosPreFiltrados con resultados
  // de otra búsqueda (mismo bug reportado en ajuste-stock.component.ts). Se corrige con un id
  // incremental: se descarta cualquier respuesta que no sea la del último request emitido.
  private ultimaBusquedaProductosId = 0;

  //PANTALLA 3
  formServicios:FormGroup;
  servicios:Servicio[]=[];
  serviciosFiltrado:Servicio[]=[];
  serviciosFactura:ServiciosFactura[]=[];

  //PANTALLA 4
  formFacturacion:FormGroup;
  formPagos:FormGroup;
  pagosFactura:PagosFactura[]=[];
  // Motivos de una Entrega sin cargo (D3). Los valores viajan al backend tal cual.
  readonly motivosEntrega = [
    { valor: MOTIVO_ENTREGA_SIN_CARGO.EMBAJADOR, etiqueta: 'Embajador' },
    { valor: MOTIVO_ENTREGA_SIN_CARGO.EVENTO,    etiqueta: 'Evento' },
    { valor: MOTIVO_ENTREGA_SIN_CARGO.OTRO,      etiqueta: 'Otro' },
  ];
  redondeo:FormControl = new FormControl('');
  empresas:Empresa[]=[];
  tiposDescuento:TipoDescuento[]=[];
  comprobantes:TipoComprobante[]=[];
  metodosPago: MetodoPago[] = [];
  metodosPagoOriginal: MetodoPago[] = [];

  // Dialog cheque
  dialogChequeVisible: boolean = false;
  dialogChequeImporte: number = 0;
  dialogChequeDatos: any = null;
  private _pagoAgregarPendiente: PagosFactura | null = null;
  private _editarChequeIndex: number = -1;
  private _pendingIdProceso: number | null = null;

  objFacturar:ObjFacturar = new ObjFacturar();
  // Pestaña reservada por "Confirmar y ver comprobante" (ver MostrarComprobanteGuardado). undefined = el operador
  // eligió "Confirmar" a secas; null = pidió verlo pero el navegador bloqueó la pestaña.
  ventanaParaComprobante: Window | null | undefined = undefined;

  @ViewChild('inputCodigo') inputCodigo: ElementRef<HTMLInputElement>; //Para usar el input de codigo
  @ViewChild('tablaProductos') tablaProductos: Table | undefined;
  private destroy$ = new Subject<void>();

  constructor(
    private router:Router,
    private clientesService:ClientesService,
    private productosService:ProductosService,
    private miscService:MiscService,
    private confirmationService: ConfirmationService,
    private Notificaciones: NotificacionesService,
    private globalesService:GlobalesService,
    private ventasService:VentasService,
    private rutaActiva:ActivatedRoute,
    private serviciosService:ServiciosService,
    private cuentasService:CuentasCorrientesService,
    private usuariosService:UsuariosService,
    private parametrosService:ParametrosService,
    private catalogosService:CatalogosService,
    private facturaService:FacturaService
  ){
    this.ArmarFormularios();
  }

  //#region CICLO DE VIDA
  // ngOnInit(): void {
  //   this.sesion = this.usuariosService.GetSesion().data;

  //   this.rutaActiva.queryParams
  //   .pipe(takeUntil(this.destroy$)) 
  //   .subscribe(params => {
  //     this.tipo = params['tipo'] ?? 'factura';

  //     this.ReiniciarTodo();
  //     setTimeout(() => {
  //       this.ObtenerProcesosVenta();
  //     },10);
  //   });
  
  // }

  // ngAfterViewInit(): void {
  //   // Configurar redondeo 
  //   this.redondeo.valueChanges
  //     .pipe(takeUntil(this.destroy$))
  //     .subscribe(() => this.CalcularTotalGeneral());

  //   // Cargar todos los datos maestros en paralelo,
  //   // luego resolver si es edición o creación nueva
  //   this.cargarDatosMaestros()
  //   .pipe(
  //     take(1),
  //     takeUntil(this.destroy$)
  //   )
  //   .subscribe(datos => {
  //     this.poblarDatosMaestros(datos);
  //   });

  //   // Reacción a cambios de ruta — continua durante toda la vida del componente
  // this.rutaActiva.paramMap
  //   .pipe(takeUntil(this.destroy$))
  //   .subscribe(params => {
  //     const id = Number(params.get('id'));

  //     if (id && id !== 0) {
  //       this.modificando = true;
  //       this.ObtenerVenta(id);
  //     } else {
  //       this.ReiniciarTodo();
  //       this.ObtenerProcesosVenta();
  //     }
  //   });
  // }


  ngOnInit(): void {
    this.sesion = this.usuariosService.GetSesion().data;
    this.permiteFacturaSinProductos = this.usuariosService.PuedeFacturarSinProductos();
    // El adelanto sin productos se recalcula desde el valor YA actualizado del form: con
    // (input) en el template, el handler corría antes de que la máscara (imask) escribiera el
    // control y el total quedaba un dígito atrasado (2.500.000 se veía como 250.000).
    this.formAdelanto.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => { if (this.adelantoSinProductos) this.ActualizarAdelanto(); });
    this.ObtenerTopeDescuentoListaEditable();
    this.CargarMotivosAdelanto();
  }

  private CargarMotivosAdelanto(): void {
    this.catalogosService.Listar('motivos-sin-productos', true)
      .pipe(takeUntil(this.destroy$))
      .subscribe(motivos => this.motivosAdelanto = (motivos ?? []).map(m => m.descripcion));
  }

  // Lee el tope min/max parametrizable del descuento editable de Lista 3.0 (tabla
  // `parametros`). Si la clave todavía no está sembrada o falla la lectura, se queda
  // con el default de código (descuentoListaEditableMin/Max ya inicializados) - no
  // bloquea la carga de la pantalla por esto.
  private ObtenerTopeDescuentoListaEditable(): void {
    this.parametrosService.ObtenerParametro(CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: valor => { if (valor != null && valor !== '') this.descuentoListaEditableMin = parseFloat(valor); },
        error: () => {},
      });

    this.parametrosService.ObtenerParametro(CLAVE_PARAMETRO_DESCUENTO_LISTA_MAX)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: valor => { if (valor != null && valor !== '') this.descuentoListaEditableMax = parseFloat(valor); },
        error: () => {},
      });
  }

  ngAfterViewInit(): void {
    // Configurar redondeo
    this.redondeo.valueChanges
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.CalcularTotalGeneral());

    combineLatest([
      this.rutaActiva.paramMap,
      this.rutaActiva.queryParams
    ])
    .pipe(
      takeUntil(this.destroy$),

      switchMap(([params, query]) => {

        const id = Number(params.get('id'));
        // Obsequio (dic-2026): la ruta usa tipo=obsequio, pero la pantalla internamente se comporta como
        // 'factura' (mismos bloques de cliente, productos y totales) con el proceso fijo en Obsequio. El tipo de
        // ruta solo decide la lista de procesos y a qué listado se vuelve (tipoListado).
        const tipoRuta = query['tipo'] ?? 'factura';
        this.modoObsequio = tipoRuta === 'obsequio';
        const tipo = this.modoObsequio ? 'factura' : tipoRuta;
        // Facturar desde el listado de Notas de Empaque (fase 4): llega el id de la NE.
        const idNotaEmpaque = id === 0 && tipo !== 'pre' ? Number(query['notaEmpaque']) || 0 : 0;
        // Pasar a Nota de Empaque desde el listado de Pedidos (nov-2026): llega el id del Pedido.
        const idPedido = id === 0 && tipo === 'pre' ? Number(query['pedido']) || 0 : 0;

        this.tipo = tipo;

        this.ReiniciarTodo();

        return forkJoin({
          maestros: this.cargarDatosMaestros(),
          procesos: this.miscService.ObtenerProcesosVenta(tipoRuta),
          venta: id > 0
            ? this.ventasService.ObtenerVenta(id)
            : of(null),
          notaEmpaque: idNotaEmpaque > 0
            ? this.ventasService.ObtenerVenta(idNotaEmpaque)
            : of(null),
          pedido: idPedido > 0
            ? this.ventasService.ObtenerVenta(idPedido)
            : of(null)
        });
      })
    )
    .subscribe({
      next: ({ maestros, procesos, venta, notaEmpaque, pedido }) => {

        // Datos maestros
        this.poblarDatosMaestros(maestros);

        // Procesos
        this.procesos = procesos;

        if (venta) {

          // Una Nota de Empaque Asociada/Facturada no se puede reabrir para editar (ver
          // puedeEditarseVenta): guardarla la devolvería a Pendiente y permitiría facturarla
          // de nuevo. El lápiz del listado ya viene deshabilitado; esto cubre abrir la URL a
          // mano. El backend igual la rechaza en ModificarBody.
          if (this.tipo === 'pre' && !puedeEditarseVenta(venta.idProceso, venta.estado)) {
            this.Notificaciones.Warn(`La nota de empaque Nro ${venta.nroProceso} está ${venta.estado} y ya no se puede modificar.`);
            this.router.navigate(['/ventas'], { queryParams: { tipo: this.tipoListado } });
            return;
          }

          this.modificando = true;
          this.venta = venta;

          this.CompletarCampos();

          // 'descuento'/'codPromo' (input nativo con formControlName) y 'redondeo'
          // (FormControl standalone) no respetan el [disabled] del template: al usar
          // formControlName/[formControl], Angular sincroniza el disabled del DOM con
          // el estado real del FormControl (setDisabledState), pisando ese binding.
          // Los p-select/p-checkbox/p-autocomplete no tienen este problema porque
          // manejan su propio @Input() disabled internamente. Por eso estos 3 controles
          // se deshabilitan acá de forma explícita en vez de confiar en el template.
          if (this.soloLecturaPorEdicion) {
            this.formFacturacion.get('descuento')?.disable();
            this.formFacturacion.get('codPromo')?.disable();
            this.redondeo.disable();
          }

        } else {

          this.modificando = false;
          this.AplicarValoresDefaultNuevaVenta();

          if (this.procesos.length > 1) {
            this.formGenerales
              .get('proceso')
              ?.setValue(this.ProcesoPorDefecto());
            // El setValue programático no dispara el (onChange) del selector; en Obsequio el selector no existe,
            // así que se resuelve acá el número de comprobante y los campos forzados de la ESC/Obsequio.
            if (this.modoObsequio) this.SetearTitulo();
          }

          if (notaEmpaque) this.PrecargarNotaEmpaque(notaEmpaque);
          if (pedido) this.PrecargarPedido(pedido);
        }
      },
      error: err => {
        console.error(err);
      }
    });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  ArmarFormularios(){
    this.formGenerales = new FormGroup({
      proceso: new FormControl('', [Validators.required]),
      punto: new FormControl('', [Validators.required]),
      nroNota: new FormControl({ value: '', disabled: true }),
      fecha: new FormControl(new Date(), [Validators.required]),
      // Fecha de entrega y observaciones: solo aplican a tipo === 'pre'
      // (Presupuesto/Pedido/Nota de Empaque), opcionales.
      fechaEntrega: new FormControl(null),
      observacion: new FormControl(''),
      // Solo ESC (D3): se valida a mano en ValidarEntregaSinCargo(), no con Validators.required
      // para no invalidar el formulario del resto de los procesos.
      motivoEntrega: new FormControl(null),
      cliente: new FormControl([null], [Validators.required]),
    });

    this.formProductos = new FormGroup({
      codigoBarras: new FormControl(''),
      producto: new FormControl([null]),
      descuento: new FormControl(''),
      colorSeleccionado: new FormControl([null]),

      //Solo para presupuestos
      precio: new FormControl(''),
      cantidad: new FormControl(''),
    });

    this.formServicios = new FormGroup({
      servicio: new FormControl([null]),
      cantidad: new FormControl(''),
      precio: new FormControl(''),
    });

    this.formFacturacion = new FormGroup({
      empresa: new FormControl('', [Validators.required]),
      tComprobante: new FormControl('', [Validators.required]),
      tDescuento: new FormControl(1),
      descuento: new FormControl('', [Validators.min(0), Validators.max(100)]),
      codPromo: new FormControl(''),
      ajuste: new FormControl('false')
    });

    this.formPagos = new FormGroup({
      metodo: new FormControl('', [Validators.required]),
      monto: new FormControl('', [Validators.min(0)])
    });
  }
  //#endregion

  //#region GETTERS
    get TipoDescuentoControl(){return this.formFacturacion.get('tDescuento')?.value;}
    get DescuentoControl(){return this.formFacturacion.get('descuento')?.value;}
    get ServicioControl(){return this.formServicios.get('servicio')?.value ?? '';}
    get ProcesoControl(){return this.formGenerales.get('proceso')?.value;}
    get PuntoControl(){return this.formGenerales.get('punto')?.value;}
    get ProductoControl(){return this.formProductos.get('producto')?.value ?? '';}
    get TipoComprobanteControl(){return this.formFacturacion.get('tComprobante')?.value ?? '';}
    get EmpresaControl(){return this.formFacturacion.get('empresa')?.value ?? '';}
    get esPresupuesto(): boolean {return this.ProcesoControl?.id === ID_PROCESO.PRESUPUESTO;}

    // Datos que ARCA exige del receptor para emitir una Factura fiscal. Un cliente creado con el
    // alta rapida de Presupuesto nace sin ellos: hasta completarlos no se puede facturar.
    get datosFiscalesFaltantes(): string[] {
      const c = this.clienteSeleccionado;
      if (!c) return [];
      const faltan: string[] = [];
      if (!c.idCondicionIva) faltan.push('condición de IVA');
      if (!c.idTipoDocumento) faltan.push('tipo de documento');
      if (!c.documento) faltan.push('número de documento');
      return faltan;
    }

    private get esFacturaFiscal(): boolean {
      const comprobante = this.TipoComprobanteControl;
      return this.tipo === 'factura'
        && this.ProcesoControl?.id === ID_PROCESO.FACTURA
        && (comprobante === TIPO_COMPROBANTE.FACTURA_A
          || comprobante === TIPO_COMPROBANTE.FACTURA_B
          || comprobante === TIPO_COMPROBANTE.FACTURA_C);
    }

    private AvisarDatosFiscalesFaltantes(): void {
      this.Notificaciones.Warn(
        `El cliente ${this.clienteSeleccionado?.nombre} no tiene cargados datos obligatorios para facturar: ` +
        `${this.datosFiscalesFaltantes.join(', ')}. Completalos desde la ficha del cliente antes de facturar.`
      );
    }

    // Entrega sin cargo (ESC, oct-2026, ver HANDOFF-entrega-sin-cargo.md): se emite desde
    // Facturación a partir de una Nota de Empaque aprobada. Descuenta stock y queda registrada
    // valorizada, pero NO genera pagos, deuda ni movimientos de fondos: sin formulario de pago,
    // sin alta automática de cuenta corriente, sin chequeo de pagos vs. total y sin descuento
    // general, redondeo ni recargo por transferencia (se valoriza a precio de lista).
    // Desde dic-2026 cubre también el Obsequio (proceso 10): sale sin cargo con las mismas reglas de pantalla
    // (sin pagos, comprobante 99, sin descuento/redondeo, NE obligatoria). Lo que difiere (motivo, pregunta
    // SÍ/NO, textos, observación obligatoria) se resuelve con esObsequio / modoObsequio.
    get esEntregaSinCargo(): boolean {
      const id = this.ProcesoControl?.id;
      return id === ID_PROCESO.ENTREGA_SIN_CARGO || id === ID_PROCESO.OBSEQUIO;
    }
    get esObsequio(): boolean {return this.ProcesoControl?.id === ID_PROCESO.OBSEQUIO;}
    // La pantalla se abrió desde Ventas → Obsequio (tipo=obsequio en la ruta).
    modoObsequio = false;
    // Listado al que se vuelve al guardar/cerrar.
    get tipoListado(): string {return this.modoObsequio ? 'obsequio' : this.tipo;}

    // Entrega sin cargo restringida a clientes Embajador / Acuerdo (dic-2026, HANDOFF-obsequio-y-restriccion-esc.md).
    // Ya no es un botón del selector de proceso: se activa con una pregunta SÍ/NO obligatoria que aparece al elegir
    // un cliente de esas categorías. SÍ fuerza internamente el proceso ESC; NO vuelve al proceso anterior. El
    // backend revalida la categoría leyéndola de la base. Strings 'SI'/'NO' y no boolean: el false del SelectButton
    // se confunde fácil con "sin valor".
    respuestaEntregaSinCargo: 'SI' | 'NO' | null = null;
    preguntaEntregaSinResponder = false;
    readonly opcionesEntregaSinCargo = [{ etiqueta: 'SÍ', valor: 'SI' }, { etiqueta: 'NO', valor: 'NO' }];
    private procesoAntesDeEntrega: ProcesoVenta | null = null;
    private idClienteRespuestaEntrega: number | null = null;

    get clienteAdmiteEntregaSinCargo(): boolean {
      return CATEGORIAS_CON_ENTREGA_SIN_CARGO.includes(this.clienteSeleccionado?.idCategoria ?? -1);
    }
    // Solo en Facturación, en un comprobante nuevo y con el proceso en Factura / Cotización / la propia ESC.
    get mostrarPreguntaEntregaSinCargo(): boolean {
      const id = this.ProcesoControl?.id;
      return this.tipo === 'factura' && !this.modoObsequio && !this.modificando && this.clienteAdmiteEntregaSinCargo &&
        (id === ID_PROCESO.FACTURA || id === ID_PROCESO.COTIZACION || id === ID_PROCESO.ENTREGA_SIN_CARGO);
    }

    get esNotaEmpaque(): boolean {return this.tipo === 'pre' && this.ProcesoControl?.id === ID_PROCESO.NOTA_EMPAQUE;}
    // Pedido y Nota de Empaque no se guardan sin fecha de entrega (nov-2026); el Presupuesto no la exige.
    get fechaEntregaObligatoria(): boolean {return this.tipo === 'pre' && (this.ProcesoControl?.id === ID_PROCESO.PEDIDO || this.ProcesoControl?.id === ID_PROCESO.NOTA_EMPAQUE);}

    // La sección de adelantos aparece solo en una NE con cliente y con adelantos para elegir.
    get mostrarAdelantos(): boolean {
      return this.esNotaEmpaque && !!this.clienteSeleccionado && this.adelantosDisponibles.length > 0;
    }

    // Se ofrece la opción "Sin productos o servicios" solo en una Factura fiscal (A/B/C)
    // NUEVA, sin documento relacionado y mientras no haya ítems cargados (así el tildado
    // nunca descarta datos tipeados). Cotización/Sin comprobante/Entrega sin cargo y la
    // edición de una venta existente quedan afuera. Desde dic-2026, además, solo para los
    // usuarios con permiso (ver UsuariosService.PuedeFacturarSinProductos).
    get puedeAdelantoSinProductos(): boolean {
      const comprobante = this.TipoComprobanteControl;
      const esFiscal = comprobante === TIPO_COMPROBANTE.FACTURA_A
        || comprobante === TIPO_COMPROBANTE.FACTURA_B
        || comprobante === TIPO_COMPROBANTE.FACTURA_C;
      return this.permiteFacturaSinProductos
        && this.tipo === 'factura'
        && this.ProcesoControl?.id === ID_PROCESO.FACTURA
        && esFiscal
        && !this.modificando
        && !this.nroRelacionado
        && this.productosFactura.length === 0
        && this.serviciosFactura.length === 0;
    }

    // Pedido: permite acordar un precio distinto al de lista con el cliente (ej. combo
    // cerrado, negociación puntual), sin perder el precio de lista original (producto.precio),
    // que viaja como precioLista al backend para poder auditar el desvío después.
    get permiteEditarPrecio(): boolean {return this.esPresupuesto || this.ProcesoControl?.id === ID_PROCESO.PEDIDO;}

    // Una venta de Facturación/Pre-Factura ya guardada solo permite editar fecha y punto de venta.
    // No aplica a tipo='pre' (Presupuesto/Pedido/Nota de Empaque), que sigue su flujo incremental actual.
    get soloLecturaPorEdicion(): boolean {return this.modificando && this.tipo === 'factura';}

    // Los ítems (productos y servicios) no se pueden tocar. Dos motivos independientes:
    // la venta ya está guardada, o se está facturando un Presupuesto y la factura tiene
    // que ser una copia fiel. Se usa en los guards de agregar/eliminar/editar cantidad y
    // en el template; NO reemplaza a soloLecturaPorEdicion, que además bloquea campos de
    // cabecera (fecha, punto de venta) que acá sí siguen editables.
    get itemsSoloLectura(): boolean {return this.soloLecturaPorEdicion || this.itemsBloqueadosPorRelacion;}

    // Solo lectura específico de la columna "Desc. %" por ítem: además de itemsSoloLectura,
    // se agrega cuando el descuento venía pactado por ítem en el documento relacionado
    // (ver itemsDescuentoBloqueadoPorRelacion/AplicarDescuentoRelacionado), o cuando el
    // cliente tiene una lista de precio fija (Lista 4.0/4.5/5.0 - ver listaFijaBloqueaEdicionItem).
    get itemsDescuentoSoloLectura(): boolean {
      return this.itemsSoloLectura || this.itemsDescuentoBloqueadoPorRelacion || this.listaFijaBloqueaEdicionItem;
    }

    // true si la lista de precio del cliente es "fija" (tiene LISTA_PRECIO_CONFIG con
    // editable:false - hoy Lista 4.0/4.5/5.0): el % de descuento por ítem se precarga
    // solo y no se puede tocar. Ver AplicarDescuentoDeLista.
    get listaFijaBloqueaEdicionItem(): boolean {
      const idLista = this.clienteSeleccionado?.idListaPrecio;
      if (idLista == null) return false;
      const config = LISTA_PRECIO_CONFIG[idLista as IdListaPrecio];
      return !!config && !config.editable;
    }

    // true si hay que ocultar la columna "Desc. %" de la grilla: lista fija (el % es parte
    // del precio, ver PrecioItemSegunComprobante) Y ningún ítem trae un descuento propio. Si
    // algún ítem lo trae (documento relacionado/pedido viejo que viajó con el descuento
    // pactado en el esquema anterior) la columna sigue visible para no esconder plata.
    // Factura A discrimina el IVA (el resto de los comprobantes con IVA lo muestra incluido) - mismo
    // criterio que el comprobante impreso (ver ivaDiscriminado en factura.service.ts).
    // Monto en neto para Factura A (igual que el impreso y la vista previa) - solo presentación, ver
    // MontoSegunComprobante.
    Visible(monto?: number | null): number { return MontoSegunComprobante(monto, this.ivaDiscriminado); }

    get ivaDiscriminado(): boolean {
      return this.tipo === 'factura' && this.TipoComprobanteControl === TIPO_COMPROBANTE.FACTURA_A;
    }

    get ocultarColumnaDescuento(): boolean {
      return this.listaFijaBloqueaEdicionItem && !this.hayDescuentoPorItem;
    }

    // true si el tope de descuento de catálogo del ítem es MENOR al % de la lista fija del
    // cliente: el precio se calculó con el tope, no con el % de la lista (oct-2026).
    TopeListaLimitaItem(item: { topeDescuento?: number }): boolean {
      const descLista = descuentoListaPrecioNeto(this.clienteSeleccionado?.idListaPrecio);
      return descLista > 0 && this.TopeDescuentoDe(item) < descLista;
    }

    // Texto del mini indicador (tooltip) que acompaña al nombre del ítem en la grilla.
    TextoTopeDescuento(item: { topeDescuento?: number }): string {
      const tope = this.TopeDescuentoDe(item);
      const descLista = descuentoListaPrecioNeto(this.clienteSeleccionado?.idListaPrecio);
      return `Este ítem tiene un tope máximo de descuento del ${tope}%: el precio se calculó con ese tope en lugar del ${descLista}% de la lista del cliente.`;
    }

    // true si la lista de precio del cliente prohíbe el descuento general de cabecera de
    // forma incondicional (toda lista con entrada en LISTA_PRECIO_CONFIG, fija o editable -
    // ver listaPrecioBloqueaDescuentoGeneral). A diferencia de hayDescuentoPorItem, esto
    // bloquea aunque todavía no haya ningún ítem cargado.
    get listaBloqueaDescuentoGeneral(): boolean {
      return listaPrecioBloqueaDescuentoGeneral(this.clienteSeleccionado?.idListaPrecio);
    }

    // true si algún ítem tiene descuento manual propio > 0 - bloquea el descuento general
    // de cabecera (mutua exclusión, ver DescuentoBaseDe y el [disabled] del template). Al
    // limpiar el último ítem con descuento manual, el general se reactiva solo: es un
    // getter, se re-evalúa en cada change detection sin código adicional.
    get hayDescuentoPorItem(): boolean {
      return [...this.productosFactura, ...this.serviciosFactura].some(i => (i.descuentoManual ?? 0) > 0);
    }

    // Complemento de hayDescuentoPorItem para el template: true si el descuento general de
    // cabecera tiene un valor > 0 cargado - usado para deshabilitar la columna "Desc. %" por
    // ítem (mutua exclusión en el otro sentido).
    get hayDescuentoGeneralActivo(): boolean {
      return (parseFloat(this.DescuentoControl) || 0) > 0;
    }

    // Opciones visibles en el combo de Proceso. NOTA DE CREDITO/DEBITO se excluyen porque no son
    // procesos que el usuario deba elegir a mano al crear una venta: la NC se genera desde
    // listado-ventas (EmitirNotaCredito -> notas-venta.component, idProceso=3 asignado por código)
    // y la ND no tiene flujo de creación implementado. this.procesos (sin filtrar) se mantiene
    // intacto para no romper el .find() por id que resuelve el valor del combo al editar una venta.
    get procesosSeleccionables(): ProcesoVenta[] {
      // La Devolución de entrega (9) nunca se emite desde acá: va por el diálogo de la fila de la ESC (F3).
      // La Entrega sin cargo (8) tampoco es un botón (dic-2026): se activa con la pregunta SÍ/NO para clientes
      // Embajador / Acuerdo (ver ResponderEntregaSinCargo).
      const lista = this.procesos.filter(p =>
        p.id !== ID_PROCESO.NOTA_CREDITO && p.id !== ID_PROCESO.NOTA_DEBITO && p.id !== ID_PROCESO.DEVOLUCION_ENTREGA
        && p.id !== ID_PROCESO.ENTREGA_SIN_CARGO && p.id !== ID_PROCESO.OBSEQUIO && p.id !== ID_PROCESO.DEVOLUCION_OBSEQUIO);
      // Pre-facturación: Nota de Empaque | Pedido | Presupuesto (de más a menos cercano a facturar).
      return this.tipo === 'pre' ? [...lista].sort((a, b) => (b.id ?? 0) - (a.id ?? 0)) : lista;
    }

    // Nota de Empaque es el proceso por defecto de pre-facturación (oct-2026); en facturación
    // se mantiene la posición histórica.
    private ProcesoPorDefecto(): ProcesoVenta | undefined {
      if (this.modoObsequio) return this.procesos.find(p => p.id === ID_PROCESO.OBSEQUIO);
      if (this.tipo === 'pre') return this.procesos.find(p => p.id === ID_PROCESO.NOTA_EMPAQUE) ?? this.procesos[1];
      // Por id y no por posición: la lista viene ordenada por descripción, y al sumarse procesos nuevos
      // (Entrega sin cargo / Devolución de entrega) el índice 1 dejó de ser Factura.
      return this.procesos.find(p => p.id === ID_PROCESO.FACTURA) ?? this.procesos[1];
    }

    // Totales para el footer de las tablas de Productos/Servicios.
    // producto.cantidad ya se mantiene como suma de t1..t10 (ver ActualizarCantidad),
    // y también se usa directo en presupuesto, así que sirve igual en ambos casos.
    get totalUnidadesProductos(): number {return this.productosFactura.reduce((acc, p) => acc + (p.cantidad ?? 0), 0);}
    get totalUnidadesServicios(): number {return this.serviciosFactura.reduce((acc, s) => acc + (s.cantidad ?? 0), 0);}

    // Cuenta Corriente no es plata real todavía (queda pendiente de cobro), así
    // que no puede contar como "pago completo" - mismo criterio que ya usa
    // getSaldoPendiente más abajo. Antes esto no excluía CUENTA_CORRIENTE: una
    // venta pagada (total o parcialmente) a cuenta corriente daba
    // pagoCompleto=true, y eso hacía que ArmarObjetoVenta() nunca marcara
    // venta.impaga=1 - la deuda quedaba invisible para EntregaDinero
    // (ObtenerVentasImpagas filtra por impaga=1), aunque el listado de cuentas
    // siguiera mostrándola bien (no depende de impaga). Bug real: Venta #109,
    // cliente Club Náutico San Isidro, corregido 07/2026.
    get pagoCompleto(): boolean {
    if(this.pagosFactura.length > 0){
      const totalPagos = this.pagosFactura
      .filter(p => p.tipo !== TIPO_METODO_PAGO.CUENTA_CORRIENTE)
      .reduce(
        (acc, p) => acc + (p.monto || 0),
        0
      );
      return totalPagos >= this.totales.aPagar;
    }

    return false;
  }

  get getSaldoPendiente(): number {
    if(this.pagosFactura.length > 0){
      const totalPagos = this.pagosFactura
      .filter(p => p.tipo !== TIPO_METODO_PAGO.CUENTA_CORRIENTE)
      .reduce(
        (acc, p) => acc + (p.monto || 0),
        0
      );
      return Math.max(this.totales.aPagar - totalPagos, 0);
    }
    
    return this.totales.aPagar;
  }

  get montoRestante(): number {
    const entregado = this.pagosFactura
      ?.reduce((acc, item) => acc + (item.monto || 0), 0) || 0;

    return Math.max(this.totales.aPagar - entregado, 0);
  }

  // Suma de TODOS los métodos de pago cargados, sin excluir Cuenta Corriente
  // (a diferencia de pagoCompleto/getSaldoPendiente, que la excluyen a propósito
  // por no ser plata real todavía). Se usa solo para chequear que lo cargado en
  // pantalla siga coincidiendo con el total al momento de guardar.
  get totalMetodosPagoCargados(): number {
    return this.pagosFactura?.reduce((acc, item) => acc + (item.monto || 0), 0) || 0;
  }

  // AgregarPago() ya impide cargar de más contra montoRestante al momento de la
  // carga, pero productos/servicios, descuento, redondeo o el tipo de comprobante
  // pueden cambiar el total después (todos disparan CalcularTotalGeneral) sin que
  // los montos ya cargados se actualicen solos. Tolerancia de 1 centavo por
  // acumulación de redondeos entre ítems.
  get pagosCoincidenConTotal(): boolean {
    return Math.abs(this.totalMetodosPagoCargados - this.totales.aPagar) < 0.01;
  }

  // Condición de pago del cliente (dato maestro), no el método de pago elegido en
  // la venta. Es el único criterio que exime la validación de coincidencia
  // exacta de pagosCoincidenConTotal: cualquier cliente puede recibir el método
  // "Cuenta Corriente" como uno más entre sus pagos (parcial o total) y ahí sigue
  // aplicando la coincidencia exacta igual que con cualquier otro método - lo que
  // se exime es solo al cliente cuya ficha ya lo define como CC, para el cual el
  // saldo pendiente se autocompleta más abajo en Guardar().
  get clienteEsCuentaCorriente(): boolean {
    return this.clienteSeleccionado?.idCondicionPago === ID_CONDICION_PAGO.CUENTA_CORRIENTE;
  }
  //#endregion

  // Alcance §3.a del handoff: el recargo por transferencia solo aplica a
  // empresas monotributistas - si se aplicara en una Factura A (Responsable
  // Inscripto) sería base gravada y generaría IVA al 21%, circuito no resuelto
  // hoy (ver comentario de ajusteTransferencia en recalcularTotales). Se
  // resuelve por empresas.condicion, no por una lista de ids ni por el tipo de
  // comprobante seleccionado - así no depende de que el operador haya elegido
  // Factura C todavía.
  get empresaPuedeAplicarRecargoTransferencia(): boolean {
    const empresa = this.empresas?.find(e => e.id == this.formFacturacion.get('empresa')?.value);
    return !!empresa && empresa.condicion !== CONDICION_IVA_RESPONSABLE_INSCRIPTO;
  }
  
  //#region INICIALIZACION
  private cargarDatosMaestros() {
    return forkJoin({
      empresas:       this.miscService.ObtenerEmpresas(),
      puntos:         this.miscService.ObtenerPuntosVenta(),
      clientes:       this.clientesService.SelectorClientes(),
      lineasTalle:    this.miscService.ObtenerLineasTalle(true),
      servicios:      this.serviciosService.Selector(),
      tiposDescuento: this.miscService.ObtenerTiposDescuento(),
    });
  }

  private poblarDatosMaestros(datos: {
    empresas:       Empresa[];
    puntos:         PuntoVenta[];
    clientes:       Cliente[];
    lineasTalle:    LineasTalle[];
    servicios:      Servicio[];
    tiposDescuento: TipoDescuento[];
  }): void {
    this.empresas = datos.empresas;
    this.puntos   = datos.puntos;
    this.clientes = datos.clientes;
    this.servicios = datos.servicios;
    this.lineasTalles = datos.lineasTalle;
    this.tiposDescuento = datos.tiposDescuento;

    // Cargar métodos de pago de la empresa por defecto
    this.ObtenerMetodosPago(this.empresas[0]?.id!);

    // Máscara decimal
    this.decimal_mask = {
      mask: Number,
      scale: 2,
      thousandsSeparator: '.',
      radix: ',',
      normalizeZeros: true,
      padFractionalZeros: true,
      lazy: false,
      signed: true,
    };
  }

  // Valores por defecto de formulario, solo para alta nueva.
  // Se agenda con setTimeout porque los p-select necesitan que sus opciones
  // ([options]="empresas"/"puntos") ya estén renderizadas para reconocer el setValue.
  // IMPORTANTE: no debe ejecutarse en edición — pisaría los valores reales que
  // CompletarCampos() ya seteó sincrónicamente (ver bug de empresa/comprobante mal cargados).
  private AplicarValoresDefaultNuevaVenta(): void {
    setTimeout(() => {
      this.formFacturacion.get('empresa')?.setValue(this.empresas[0]?.id);
      this.formPagos.get('metodo')?.setValue(this.metodoEfectivo ?? this.metodosPago[0]);
      this.formFacturacion.get('tDescuento')?.setValue(1);
      //this.formGenerales.get('punto')?.setValue(this.puntos[0]);
    });
  }

  ReiniciarTodo() {
    if(this.tipo == "factura"){
      this.titulo = "Nueva Facturación";
    }else{
      this.titulo = "Nueva PreFacturación"
    }

    this.modificando = false;
    this._pendingIdProceso = null;
    this.venta = new Venta();
    this.venta.id = 0;

    this.redondeo.setValue('');
    this.redondeo.enable(); // re-habilita si quedó disabled por soloLecturaPorEdicion en una edición previa
    this.totales = this.totalesVacios();
    this.productosFactura = [];
    this.serviciosFactura = [];
    this.pagosFactura = [];
    this.adelantoSinProductos = false;
    this.comprobanteDeRelacion = undefined;
    this.formAdelanto.reset();
    this.adelantosDisponibles = [];
    this.adelantosSeleccionados = [];
    this.adelantosIdCliente = undefined;
    this.resumenAdelantos = null;
    this.adelantosAplicados = [];
    this.clienteSeleccionado = undefined;
    this.respuestaEntregaSinCargo = null;
    this.preguntaEntregaSinResponder = false;
    this.procesoAntesDeEntrega = null;
    this.idClienteRespuestaEntrega = null;
    this.clienteBloqueadoPorRelacion = false;
    this.itemsBloqueadosPorRelacion = false;
    // Mismo motivo que itemsBloqueadosPorRelacion arriba: sin este reset, el flag de
    // descuento por ítem bloqueado quedaba pegado de la venta relacionada anterior al
    // reutilizar la instancia del componente para "nueva venta" sin recargar la página.
    this.itemsDescuentoBloqueadoPorRelacion = false;

    // Bug real (ago-2026): estos dos campos no se reseteaban acá. Al reutilizar
    // la misma instancia del componente para "nueva venta" sin recargar la
    // página (ver switchMap de paramMap/queryParams en ngAfterViewInit), el
    // nroRelacionado/tipoRelacionado de la venta relacionada anterior quedaba
    // pegado y se colaba en la siguiente venta aunque el operador nunca haya
    // tocado el selector de relación. Ver diagnóstico de Facturas mal
    // relacionadas a Pedidos de otro cliente.
    this.nroRelacionado = 0;
    this.tipoRelacionado = "";

    // Bug real (ago-2026): estos dos campos no se reseteaban acá. Al reutilizar
    // la misma instancia del componente para "nueva venta" sin recargar la
    // página (ver switchMap de paramMap/queryParams en ngAfterViewInit), el
    // nroRelacionado/tipoRelacionado de la venta relacionada anterior quedaba
    // pegado y se colaba en la siguiente venta aunque el operador nunca haya
    // tocado el selector de relación. Ver diagnóstico de Facturas mal
    // relacionadas a Pedidos de otro cliente.
    this.nroRelacionado = 0;
    this.tipoRelacionado = "";

    this.ArmarFormularios();
    this.CalcularTotalGeneral();
  }
  //#endregion

  //#region UI
  SelectContent(event: FocusEvent) {
    const input = event.target as HTMLInputElement;
    input.select();
  }

  GetSeverity(estado: string): 'info' | 'warn' | 'success' {
    if (!estado) return 'info';
    const e = estado as EstadoVenta; 

    if (estadoVenta.esFacturado(e))  return 'success';
    if (estadoVenta.esAsociado(e))   return 'warn';
    if (estadoVenta.esPendiente(e))  return 'warn';

    return 'info';
  }
  
  ObtenerToolTip(idProceso: number): string {
    const procesoActual = this.ProcesoControl.id;

    if (
      idProceso === ID_PROCESO.PRESUPUESTO &&
      [ID_PROCESO.PEDIDO, ID_PROCESO.NOTA_EMPAQUE].includes(procesoActual)
    ) {
      return 'Click para Relacionar';
    }

    if (
      idProceso === ID_PROCESO.PRESUPUESTO &&
      [ID_PROCESO.FACTURA, ID_PROCESO.COTIZACION].includes(procesoActual)
    ) {
      return 'Click para Facturar';
    }

    if (idProceso === ID_PROCESO.PEDIDO && procesoActual === ID_PROCESO.NOTA_EMPAQUE) {
      return 'Click para armar la Nota de Empaque';
    }

    if (
      idProceso === ID_PROCESO.PEDIDO &&
      [ID_PROCESO.FACTURA, ID_PROCESO.COTIZACION, ID_PROCESO.NOTA_CREDITO].includes(procesoActual)
    ) {
      return 'Click para Facturar';
    }

    if (idProceso === procesoActual) {
      return 'Click para Editar';
    }

    return '';
  }

  EliminarItem(event: Event, lista: 'productos' | 'servicios' | 'pagos', indice: number): void {
    // Los pagos NO se bloquean al facturar un presupuesto: lo inmutable son los ítems
    // (qué se vende y a qué precio), no cómo lo paga el cliente.
    if (lista !== 'pagos' && this.itemsSoloLectura) {
      this.Notificaciones.Warn(this.itemsBloqueadosPorRelacion
        ? "Los ítems vienen del presupuesto y no se pueden modificar. Si hay que cambiar algo, corregí el presupuesto antes de relacionarlo."
        : "No puedes editar los ítems de una venta ya guardada.");
      return;
    }

    if (lista === 'pagos' && this.soloLecturaPorEdicion) {
      this.Notificaciones.Warn("No puedes editar los ítems de una venta ya guardada.");
      return;
    }

    this.confirmationService.confirm({
      target: event.target as EventTarget,
      message: '¿Borrar el registro?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Sí',
      rejectLabel: 'No',
      rejectButtonProps: {
        severity: 'secondary',
        outlined: true,
      },
      accept: () => {
        // Reasignación de referencia (no .splice() in-place): la tabla de Productos usa
        // groupRowsBy, que en PrimeNG solo refresca su estado interno cuando [value]
        // recibe una referencia nueva. Mutar in-place deja una fila fantasma renderizada.
        switch (lista) {
          case 'productos':
            this.productosFactura = this.productosFactura.filter((_, i) => i !== indice);
            break;
          case 'servicios':
            this.serviciosFactura = this.serviciosFactura.filter((_, i) => i !== indice);
            break;
          case 'pagos':
            this.pagosFactura = this.pagosFactura.filter((_, i) => i !== indice);
            break;
        }

        if (lista !== 'pagos') {
          this.CalcularTotalGeneral();
          // Si el ítem borrado era el único con descuento manual, el general se
          // reactiva acá (ver SincronizarBloqueoDescuentoGeneral).
          this.SincronizarBloqueoDescuentoGeneral();
        }

        this.Notificaciones.Success("Registro eliminado correctamente");
      },
    });
  }
  //#endregion

  //#region OBTENER SELECCIONABLES Y MISC
  ObtenerProcesosVenta(){
    this.miscService.ObtenerProcesosVenta(this.tipo)
      .pipe(takeUntil(this.destroy$)) 
      .subscribe(response => {
        this.procesos = response;
        this.formGenerales.get('proceso')?.setValue(this.procesos[1]);
      });
  }
  ObtenerClientes(): void {
    this.clientesService.SelectorClientes()
      .pipe(takeUntil(this.destroy$))
      .subscribe(response => {
        this.clientes = response;
      });
  }

  // Método de pago "Efectivo" del listado ya cargado, usado como default de
  // "pago al contado"/valores iniciales. Se busca por `tipo` (string, estable
  // entre empresas) y NO por id ni por índice [0]: `metodos_pago` es una tabla
  // por empresa con auto-increment propio, así que ni el id ni el orden en que
  // el backend devuelve las filas es el mismo para todas las empresas (ver
  // METODO_PAGO.CUENTA_CORRIENTE/SALDO_A_FAVOR, ids fijos que solo son
  // correctos para la empresa 1).
  private get metodoEfectivo(): MetodoPago | undefined {
    return this.metodosPago.find(m => m.tipo === TIPO_METODO_PAGO.EFECTIVO);
  }

  // Método de pago "Cuenta Corriente" de la empresa actual, buscado por tipo
  // por el mismo motivo. Se usa al armar la línea de saldo pendiente (ver
  // CompletarVenta) en vez de asumir METODO_PAGO.CUENTA_CORRIENTE (id fijo de
  // empresa 1).
  private get metodoCuentaCorriente(): MetodoPago | undefined {
    return this.metodosPagoOriginal.find(m => m.tipo === TIPO_METODO_PAGO.CUENTA_CORRIENTE);
  }

  ObtenerMetodosPago(idEmpresa: number): void {
    this.miscService.ObtenerMetodosPago(idEmpresa)
      .pipe(takeUntil(this.destroy$))
      .subscribe(response => {
        // Solo métodos de cobro a clientes: el endpoint también trae los de Compras
        // (TARJETA_PROVEEDOR, CHEQUE_PROPIO), ver esMetodoDeCobro en venta.constants.ts
        const metodosCobro       = response.filter((m: any) => esMetodoDeCobro(m.tipo));
        this.metodosPago         = metodosCobro;
        this.metodosPagoOriginal = [...metodosCobro];
        this.formPagos.get('metodo')?.setValue(this.metodoEfectivo ?? this.metodosPago[0]);
      });
  }
  //#endregion  

  //#region TOTALES

  //Reinicia los valores de totalesVenta
  private totalesVacios(): TotalesVenta {
    return {
      items: 0,
      descuento: 0,
      subtotal: 0,
      iva: 0,
      general: 0,
      ajusteTransferencia: 0,
      adelantoAplicado: 0,
      aPagar: 0,
      cantItems: 0,
      mostrarIva: false,
    };
  }

  // Tope de descuento (%) efectivo de un ítem. Único lugar donde se resuelve, porque el
  // mismo criterio hace falta en dos cálculos distintos (aplicarDescuentoAItems, que
  // persiste el importe, y calcularSubtotales dentro de recalcularTotales, que arma los
  // totales de pantalla) y desincronizarlos haría que el resumen no cierre contra lo
  // guardado - bug ya visto en la Venta #114. Por eso se mantiene como función aunque
  // hoy sea una sola línea: son dos call sites que TIENEN que coincidir siempre.
  //
  // Regla única para todos los ítems: manda el topeDescuento del catálogo, y sin tope
  // definido se permite el descuento pleno. Vale igual para productos, para servicios
  // (que traen su propio tope de la tabla `servicios`, típicamente 0) y para los ítems
  // de presupuesto.
  //
  // Los ítems de presupuesto no tienen columna topeDescuento en `productos_presupuesto`,
  // así que caen al `?? 100`: reciben el descuento general completo. Decisión del
  // usuario (ago-2026), que revierte una anterior de ese mismo mes en la que estos ítems
  // iban forzados a tope 0 por considerarse que su precio ya venía pactado a mano.
  // Público (no private): además de los dos call sites internos que motivaron el comentario
  // de arriba, lo usa ahora el template para el [max] del input de "Desc. %" por ítem
  // (columna nueva, ver ActualizarDescuentoManual) - Angular no puede invocar métodos
  // private desde el HTML.
  TopeDescuentoDe(item: { topeDescuento?: number }): number {
    return item.topeDescuento ?? 100;
  }

  // Descuento (%) efectivo de un ítem ANTES de aplicarle el tope. Si el ítem tiene su
  // propio descuento manual (ver ActualizarDescuentoManual/columna "Desc. %"), manda ese
  // valor por sobre el descuento general de cabecera - son mutuamente excluyentes (ver
  // hayDescuentoPorItem y el [disabled] del control "Descuento" en el template). El tope
  // de catálogo (TopeDescuentoDe) se sigue aplicando igual en los dos casos, en el call site.
  private DescuentoBaseDe(item: { descuentoManual?: number }, descuentoGeneral: number): number {
    return (item.descuentoManual ?? 0) > 0 ? item.descuentoManual! : descuentoGeneral;
  }

  // true si la venta actual va a un comprobante fiscal que discrimina/suma IVA
  // explícitamente (Factura A o B). Cotización (siempre TIPO_COMPROBANTE.SIN_COMPROBANTE,
  // ver PrepararFacturacionCliente), Factura C, Sin Comprobante, NC/ND internas, y
  // cualquier Presupuesto/Pedido/Nota de Empaque (this.tipo !== 'factura', no tienen
  // concepto de comprobante fiscal) dan false. Mismo criterio que ya usaba
  // recalcularTotales() para decidir si discrimina IVA de los totales - extraído acá para
  // reusarlo también en el precio por ítem (ver PrecioItemSegunComprobante).
  private EsComprobanteConIvaExplicito(): boolean {
    const esFacturaConIva =
      this.tipo === 'factura' &&
      this.TipoComprobanteControl !== TIPO_COMPROBANTE.SIN_COMPROBANTE;
    const esComprobanteConIva =
      this.TipoComprobanteControl === TIPO_COMPROBANTE.FACTURA_A ||
      this.TipoComprobanteControl === TIPO_COMPROBANTE.FACTURA_B;
    return esFacturaConIva && esComprobanteConIva;
  }

  // Precio de catálogo (el mismo que ve Consumidor Final, sin ajustes) con el 21% de IVA
  // sumado arriba SI el cliente es mayorista con lista propia o Lista 3.0 (ver
  // esMayoristaConListaPropia) Y el comprobante actual lo amerita (Factura A o B - ver
  // EsComprobanteConIvaExplicito). "Precio lista minorista + IVA" (ago-2026). Si cambian
  // el comprobante a C/Cotización, o están en Presupuesto/Pedido/Nota de Empaque, el
  // precio vuelve al normal (sin el ajuste) - pedido explícito del usuario: la grilla
  // tiene que reaccionar al tipo de comprobante, no quedar fija desde que se agregó el
  // ítem (ver RecalcularPreciosSegunComprobante, que reaplica esto a los ítems ya
  // cargados cuando cambia comprobante o cliente). Se aplica ANTES del descuento de lista
  // (AplicarDescuentoDeLista, que sigue igual para todos, sin reaccionar a esto).
  // Consumidor Final y el resto de comprobantes/procesos: precio de catálogo tal cual.
  //
  // Oct-2026 (pedido del cliente): para listas FIJAS (4.0/4.5/5.0, ver listaConPrecioNeto)
  // el % de la lista ya no es un descuento visible sino parte del precio - se aplica acá,
  // sobre el precio ya con IVA si corresponde: unitario = catálogo × (1,21 si A/B) × (1 - %).
  // El % efectivo respeta el tope de descuento del ítem (item.topeDescuento, mismo criterio
  // que antes con descuentoManual: manda el más restrictivo - ver TopeListaLimitaItem para el
  // aviso al operador). Redondeado a 2 decimales para que Cantidad × Precio cierre al centavo.
  // `item` solo hace falta para el tope (productos de catálogo y servicios lo traen; un ítem
  // libre de Presupuesto no tiene tope y cae al `?? 100` de TopeDescuentoDe).
  private PrecioItemSegunComprobante(precioCatalogo: number, item: { topeDescuento?: number } = {}): number {
    const necesitaIva =
      this.EsComprobanteConIvaExplicito() &&
      esMayoristaConListaPropia(this.clienteSeleccionado?.idCategoria, this.clienteSeleccionado?.idListaPrecio);
    const conIva = necesitaIva ? precioCatalogo * 1.21 : precioCatalogo;

    const descLista = descuentoListaPrecioNeto(this.clienteSeleccionado?.idListaPrecio);
    if (descLista <= 0) return conIva;
    const pct = Math.min(descLista, this.TopeDescuentoDe(item));
    return Math.round(conIva * (1 - pct / 100) * 100) / 100;
  }

  // Reaplica PrecioItemSegunComprobante a cada ítem YA CARGADO en el carrito, a partir de
  // su precio de catálogo ancla (item.precio - ver que ahora se setea siempre al agregar
  // un ítem, talles/item libre/servicio). Se llama cada vez que cambia algo que afecta esa
  // decisión: tipo de comprobante (CambioTipoComprobante) o cliente/lista
  // (SeleccionarCliente, PrepararFacturacionCliente) - mismos 3 lugares donde ya se
  // reaplica AplicarDescuentoDeLista, mismo criterio.
  // Ítems SIN `precio` ancla (ventas cargadas antes de este fix, datos legacy) se dejan
  // como están - no hay desde dónde recalcular sin arriesgarse a pisar un valor válido con
  // uno inventado. Ítems con precioEditadoManualmente (ver ActualizarValoresPresupuesto)
  // tampoco se tocan - mismo criterio que descuentoManual, lo que el usuario editó a mano
  // no se pisa con un recálculo automático.
  private RecalcularPreciosSegunComprobante(): void {
    const recalcular = (item: { precio?: number; cantidad?: number; unitario?: number; total?: number; precioMostrar?: number; precioEditadoManualmente?: boolean; topeDescuento?: number; descuentoManual?: number }) => {
      if (item.precio == null || item.precioEditadoManualmente) return;
      // Lista fija + ítem que ya trae un descuento propio (documento viejo que viajó con el
      // esquema anterior: precio bruto + descuento pactado) - no se re-hornea el % en el
      // precio o se descontaría dos veces.
      if (this.listaFijaBloqueaEdicionItem && (item.descuentoManual ?? 0) > 0) return;
      const nuevoUnitario = this.PrecioItemSegunComprobante(item.precio, item);
      item.unitario = nuevoUnitario;
      item.precioMostrar = nuevoUnitario;
      item.total = nuevoUnitario * (item.cantidad ?? 0);
    };
    (this.productosFactura ?? []).forEach(recalcular);
    (this.serviciosFactura ?? []).forEach(recalcular);
  }

  // Precarga (o fuerza) el descuento por ítem según la lista de precio del cliente
  // (ago-2026, ver LISTA_PRECIO_CONFIG). Reemplaza al viejo esquema que horneaba el %
  // directo en `unitario` vía calcularPrecioCliente() - `unitario` ya no depende de la
  // lista, siempre es el precio de catálogo bruto (ver AgregarProducto/AgregarPresupuesto).
  //
  // Lista fija (editable:false): se fuerza siempre, topeada contra TopeDescuentoDe del
  // ítem - no es editable, no hay nada del usuario que proteger de un pisado. Sin este
  // tope, un ítem con topeDescuento de catálogo más bajo que el % de la lista mostraría
  // en pantalla un % que en los totales termina recortado igual (ver aplicarDescuentoAItems/
  // calcularSubtotales, que también aplican Math.min contra TopeDescuentoDe) - guardar acá
  // ya el valor efectivo evita esa desprolijidad visual.
  // Lista editable (editable:true, hoy Lista 3.0): solo sugiere el % si el ítem todavía
  // no tiene uno propio (descuentoManual == null) - si el usuario ya lo cambió a mano,
  // no se lo pisa en una recarga posterior (cambio de empresa, tipo de comprobante, etc.).
  // Consumidor Final u otra sin entrada en LISTA_PRECIO_CONFIG: no toca nada.
  private AplicarDescuentoDeLista(item: { descuentoManual?: number; topeDescuento?: number }, idListaPrecio?: number | null): void {
    if (idListaPrecio == null) return;
    const config = LISTA_PRECIO_CONFIG[idListaPrecio as IdListaPrecio];
    if (!config) return;

    if (config.editable) {
      if (item.descuentoManual == null) item.descuentoManual = config.descuento;
    } else {
      // Lista fija (oct-2026): el % es parte del PRECIO (ver PrecioItemSegunComprobante), ya
      // no se precarga como descuento. Solo se limpia un descuentoManual que haya quedado de
      // una lista editable anterior (cambio de cliente con el carrito cargado), salvo que
      // venga pactado de un documento relacionado - ahí es plata ya acordada, no se toca.
      if (!this.itemsDescuentoBloqueadoPorRelacion) item.descuentoManual = undefined;
    }
  }

  // true si alguno de los ítems dados tiene un descuento pactado por ítem (importeDescuento
  // > 0 ya persistido). Único lugar que resuelve este criterio - lo usan AplicarDescuentoRelacionado
  // (relacionar en vivo) y CompletarCampos (reabrir un documento ya guardado con nroRelacionado)
  // para bloquear la columna "Desc. %" cuando corresponde. Ago-2026, decisión del usuario:
  // lo pactado en Presupuesto/Pedido viaja bloqueado hasta la Factura, igual que ya pasa con
  // el descuento de cabecera - ver AplicarDescuentoRelacionado.
  private HayDescuentoPorItemPactado(items: { importeDescuento?: number }[]): boolean {
    return items.some(i => (i.importeDescuento ?? 0) > 0);
  }

  // Reconstruye descuentoManual (%) de cada ítem a partir del importeDescuento($) ya
  // persistido - mismo criterio "el $ es la fuente de verdad, el % se re-deriva" que ya usa
  // listado-ventas.calcularPrecioItem. Solo tiene sentido llamarla cuando
  // HayDescuentoPorItemPactado dio true (si no, no hay nada que reconstruir).
  private ReconstruirDescuentoManual(items: { total?: number; importeDescuento?: number; descuentoManual?: number }[]): void {
    items.forEach(item => {
      const total = item.total ?? 0;
      // 6 decimales (antes 2): en Presupuesto el % se deriva del Unitario tipeado (ver ActualizarUnitarioNeto)
      // y con 2 decimales el unitario reconstruido podia variar centavos al reabrir.
      item.descuentoManual = total > 0 ? Math.round(((item.importeDescuento ?? 0) / total) * 100 * 1e6) / 1e6 : 0;
    });
  }

  //Aplica descuentoAplicado (%) e importeDescuento ($) a cada ítem según su tope individual.
  //importeDescuento es el que consume vista-previa.component.ts para mostrar el descuento.
  private aplicarDescuentoAItems(): void {
    const descuentoUsuario = parseFloat(this.DescuentoControl) || 0;
    [...this.productosFactura, ...this.serviciosFactura].forEach(item => {
      item.descuentoAplicado = Math.min(this.DescuentoBaseDe(item, descuentoUsuario), this.TopeDescuentoDe(item));
      item.importeDescuento  = (item.total ?? 0) * item.descuentoAplicado / 100;
      // totalMostrar = total NETO de descuento, solo para la columna "Total" de la
      // grilla (ver template) - total sigue siendo el bruto, no se toca: es la base de
      // cálculo de todo lo demás (recalcularTotales, impresión). Mismo campo/semántica
      // que ya usa listado-ventas.component.ts (calcularPrecioItem) para la vista de
      // solo lectura - acá estaba declarado pero sin mantenerse actualizado. Pedido del
      // cliente (ago-2026): ver el total ya descontado línea por línea, no de cabeza.
      item.totalMostrar      = (item.total ?? 0) - item.importeDescuento;
    });
  }

  //Calcula todos los totales de la venta a partir del estado actual.
  private recalcularTotales(): TotalesVenta {
    const descuentoUsuario = parseFloat(this.DescuentoControl) || 0;

    const calcularSubtotales = (
    items: { total?: number; topeDescuento?: number; descuentoManual?: number }[]
    ): SubtotalAcumulado =>
      (items ?? []).reduce<SubtotalAcumulado>(
        (acc, item) => {
          const totalItem    = item.total || 0;
          const descAplicado = Math.min(this.DescuentoBaseDe(item, descuentoUsuario), this.TopeDescuentoDe(item));
          return {
            total:    acc.total    + totalItem,
            descuento: acc.descuento + (totalItem * descAplicado) / 100,
          };
        },
        { total: 0, descuento: 0 } 
      );

    // Mismo filtro que se aplica al persistir (ver ArmarObjetoVenta ~línea 2058):
    // una fila de producto con cantidad=0 (ej. talle sin cargar) no se guarda, pero
    // sin este filtro acá su `total` sí se sumaba al cálculo en pantalla -> totales.aPagar
    // (y por lo tanto venta.total) quedaba mayor a la suma real de lo persistido.
    // Root cause de ventas #15 ($10.000) y #69 ($4.000) - jul-2026.
    const productos = calcularSubtotales(this.productosFactura.filter(p => (p.cantidad ?? 0) > 0));
    const servicios  = calcularSubtotales(this.serviciosFactura);

    const items = productos.total + servicios.total;
    const descuento = productos.descuento + servicios.descuento;
    // Factura final de una NE con adelantos (F3): se factura el SALDO. El adelanto resta de la base
    // (IVA incluido) como un descuento separado, así Neto/IVA/Total salen del saldo y coinciden con
    // lo que se informa a ARCA. El recargo por transferencia (si hay) se calcula sobre el saldo.
    const adelantoAplicado = this.AdelantoAplicadoSobre(items - descuento);
    const base = items - descuento - adelantoAplicado;

    const ajusteTransferencia =
      this.formFacturacion.get('ajuste')?.value === true ? Number((base * PORCENTAJE_RECARGO_TRANSFERENCIA).toFixed(2)) : 0;

    // IVA aplica solo cuando hay un comprobante fiscal real (A o B) - ver
    // EsComprobanteConIvaExplicito(), que centraliza este mismo criterio (también lo usa
    // PrecioItemSegunComprobante para el precio por ítem).
    // OJO: antes exigía productosFactura.length > 0, lo que dejaba sin discriminar
    // IVA a toda venta 100% servicio facturada A/B (bug real, no solo un tema de
    // reporte - ver Venta #230, jul-2026: AFIP sí discriminó IVA en el CAE real,
    // pero acá quedaba neto=total/iva=0 porque nunca entraba a este cálculo).
    // El IVA no depende de si el ítem es producto o servicio, solo del tipo de
    // comprobante - por eso se saca la condición de productos.
    let subtotal   = base;
    let iva        = 0;
    let general    = base;
    let mostrarIva = false;

    if (this.EsComprobanteConIvaExplicito()) {
      // IVA incluido (ago-2026, decisión comercial): el precio de catálogo ya trae el 21%
      // sumado para CUALQUIER lista/categoría de cliente - antes esto solo aplicaba a
      // Consumidor Final, mayorista con lista propia sumaba el IVA arriba de un precio
      // neto (rama eliminada, ver historial de git de EsMayoristaConListaPropia). El
      // descuento de lista (LISTA_PRECIO_CONFIG) se sigue aplicando igual sobre `base`,
      // solo cambia cómo se discrimina el IVA. Aplica igual para Factura A y B.
      iva        = base * 21 / 121;
      subtotal   = base - iva;
      general    = base;
      mostrarIva = true;
      // FACTURA_C y SIN_COMPROBANTE: sin IVA, subtotal = base, general = base
    }

    const redondeoVal = this.globalesService.EstandarizarDecimal(this.redondeo.value);
    const aPagar      = general + ajusteTransferencia + redondeoVal;

    const cantItems =
      (this.productosFactura ?? []).reduce((a, i) => a + (i.cantidad || 0), 0) +
      (this.serviciosFactura  ?? []).reduce((a, i) => a + (i.cantidad || 0), 0);

    return { items, descuento, subtotal, iva, general, ajusteTransferencia, adelantoAplicado, aPagar, cantItems, mostrarIva };
  }

  CalcularTotalGeneral() {
    this.aplicarDescuentoAItems();
    this.totales = this.recalcularTotales();
    this.RecalcularResumenAdelantos();
  }

  // Carga los adelantos que se pueden vincular a esta NE (los libres del cliente + los ya vinculados a
  // ella) y conserva la selección por idFactura. Se llama al elegir cliente y al cambiar de proceso.
  // Si el cliente cambió con adelantos tildados, se descartan (son del cliente anterior).
  CargarAdelantosDisponibles(): void {
    if (!this.esNotaEmpaque || !this.clienteSeleccionado) {
      this.adelantosDisponibles = [];
      this.adelantosSeleccionados = [];
      this.RecalcularResumenAdelantos();
      return;
    }

    const idCliente = this.clienteSeleccionado.id;
    if (this.adelantosIdCliente != null && this.adelantosIdCliente !== idCliente && this.adelantosSeleccionados.length > 0) {
      this.Notificaciones.Warn('Se cambió el cliente: se quitaron los adelantos vinculados a la nota de empaque.');
      this.adelantosSeleccionados = [];
    }
    this.adelantosIdCliente = idCliente;

    const idsPrevios = new Set(this.adelantosSeleccionados.map(a => a.idFactura));
    this.ventasService.ObtenerAdelantosDisponibles(idCliente, this.modificando ? this.venta.id : undefined)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response: AdelantoVenta[]) => {
          this.adelantosDisponibles = response ?? [];
          this.adelantosSeleccionados = this.adelantosDisponibles.filter(a => idsPrevios.has(a.idFactura));
          this.RecalcularResumenAdelantos();
        },
        error: () => {
          this.adelantosDisponibles = [];
          this.adelantosSeleccionados = [];
          this.RecalcularResumenAdelantos();
          this.Notificaciones.Warn('No se pudieron obtener los adelantos facturados del cliente.');
        }
      });
  }

  // "Factura A 0012-00000123" para mostrar en la tabla de adelantos.
  EtiquetaAdelanto(a: AdelantoVenta): string {
    const letra = a.tipoFactura === TIPO_COMPROBANTE.FACTURA_A ? 'A'
                : a.tipoFactura === TIPO_COMPROBANTE.FACTURA_B ? 'B'
                : a.tipoFactura === TIPO_COMPROBANTE.FACTURA_C ? 'C' : '';
    const pto = String(a.ptoVenta ?? 0).padStart(4, '0');
    const nro = String(a.ticket ?? 0).padStart(8, '0');
    return `Factura ${letra} ${pto}-${nro}`.replace('  ', ' ');
  }

  // Saldo ESTIMADO de la NE: el total de la NE no incluye IVA (no tiene comprobante), pero al facturar
  // se le suma el 21% si el cliente es mayorista con lista propia y el comprobante es A/B (ver
  // PrecioItemSegunComprobante). El comprobante lo fija el adelanto (misma factura que el saldo).
  // Es solo informativo: la facturación por saldo valida contra el total real de la factura (fase 3).
  RecalcularResumenAdelantos(): void {
    const seleccion = this.adelantosSeleccionados ?? [];
    if (!this.esNotaEmpaque || seleccion.length === 0) {
      this.resumenAdelantos = null;
      return;
    }
    const redondear = (n: number) => Math.round(n * 100) / 100;
    const tipo = seleccion[0].tipoFactura;
    const discrimina = tipo === TIPO_COMPROBANTE.FACTURA_A || tipo === TIPO_COMPROBANTE.FACTURA_B;
    const sumaIva = discrimina && esMayoristaConListaPropia(this.clienteSeleccionado?.idCategoria, this.clienteSeleccionado?.idListaPrecio);

    const totalNE = redondear(sumaIva ? this.totales.aPagar * 1.21 : this.totales.aPagar);
    const netoNE = discrimina ? redondear(totalNE / 1.21) : totalNE;
    const totalAdelantos = redondear(seleccion.reduce((acc, a) => acc + (a.total ?? 0), 0));
    const netoAdelantos = redondear(seleccion.reduce((acc, a) => acc + (a.neto ?? 0), 0));
    const saldoTotal = redondear(totalNE - totalAdelantos);

    this.resumenAdelantos = {
      cantidad: seleccion.length,
      totalAdelantos,
      netoAdelantos,
      totalNE,
      saldoTotal,
      saldoNeto: redondear(netoNE - netoAdelantos),
      saldoIva: redondear(saldoTotal - redondear(netoNE - netoAdelantos)),
      sumaIva,
      totalNESinIva: redondear(this.totales.aPagar),
      ivaNE: redondear(totalNE - this.totales.aPagar),
      discrimina,
      excedido: saldoTotal < -0.01,
    };
  }
  //#endregion

  //#region EVENTOS DE CAMBIO
  CambioEmpresa(){
    const idEmpresa = this.formFacturacion.get('empresa')?.value;

    const condicion = this.clienteSeleccionado?.idCondicionIva ?? CONDICION_IVA.SIN_CLIENTE;

    // El comprobante se re-evalúa para la empresa nueva RESPETANDO el proceso elegido (dic-2026): si está en
    // Cotización/Entrega sin cargo, el comprobante sigue siendo Sin comprobante. Antes se forzaba
    // esCotizacion=false y la empresa monotributista dejaba Factura C con el proceso en Cotización, lo que
    // emitía una Factura C real guardada como Cotización (ventas 1644 y 2366). El proceso solo cambia en
    // CambioTipoComprobante(), y este método no lo llama.
    this.PrepararFacturacionCliente(condicion);
    this.ObtenerMetodosPago(idEmpresa);
    // Cálculo inmediato (estado actual mientras la HTTP resuelve);
    // PrepararFacturacionCliente recalcula de nuevo al terminar con el comprobante correcto
    this.CalcularTotalGeneral();
  }

  CambioTipoComprobante(){
    // En la Nota de Empaque el comprobante es un dato más de la nota: no cambia el proceso (seguiría
    // siendo NE) ni aplica el resto de las reglas de facturación. Solo se recalculan los totales.
    if (this.esNotaEmpaque) {
      this.CalcularTotalGeneral();
      return;
    }
    // Entrega sin cargo (dic-2026): nunca lleva comprobante fiscal y el proceso lo decide la pregunta SÍ/NO; sin
    // esto, tocar el comprobante la convertía en Factura/Cotización (idProceso equivocado) sin avisar.
    if (this.esEntregaSinCargo) {
      this.formFacturacion.get('tComprobante')?.setValue(TIPO_COMPROBANTE.SIN_COMPROBANTE);
      this.CalcularTotalGeneral();
      return;
    }
    // El adelanto sin productos solo existe en comprobantes fiscales: si se pasa a Sin
    // comprobante (Cotización) se descarta, para no dejar un importe libre sin sentido.
    if (this.adelantoSinProductos && this.TipoComprobanteControl == TIPO_COMPROBANTE.SIN_COMPROBANTE) {
      this.adelantoSinProductos = false;
      this.ToggleAdelanto();
    }

    if (
      !this.modificando &&
      this.clienteSeleccionado?.idCondicionIva == CONDICION_IVA.RESPONSABLE_INSCRIPTO &&
      this.productosFactura.length > 0
    ) {
      this.productosFactura.forEach(element => {
        this.AplicarDescuentoDeLista(element, this.clienteSeleccionado?.idListaPrecio);
      });
    }

    // Por id y no por posición (oct-2026): this.procesos viene ordenado por descripción y al
    // sumarse Entrega sin cargo / Devolución de entrega, el índice 1 dejó de ser Factura (ver
    // ProcesoPorDefecto). Con el índice, volver de Cotización a un comprobante fiscal dejaba el
    // proceso en "Devolución de entrega" - la venta se armaba con idProceso equivocado.
    const idProcesoDestino = this.TipoComprobanteControl == TIPO_COMPROBANTE.SIN_COMPROBANTE
      ? ID_PROCESO.COTIZACION
      : ID_PROCESO.FACTURA;
    this.formGenerales.get('proceso')?.setValue(this.procesos.find(p => p.id === idProcesoDestino));

    // El precio con IVA sumado (mayorista/Lista 3.0) tiene que reaccionar al comprobante
    // elegido - Factura A/B lo muestra, C/Cotización/Sin Comprobante vuelve al precio
    // normal (pedido del usuario, ago-2026). Sin gate de RI/cantidad de ítems a propósito
    // (a diferencia del AplicarDescuentoDeLista de arriba): cubre también servicios, y es
    // un no-op inofensivo para Consumidor Final (necesitaIva siempre da false).
    this.RecalcularPreciosSegunComprobante();
    this.CalcularTotalGeneral();
  }
  //#endregion

  //#region CLIENTES
  FiltrarClientes(event: any) {
    const query = event.query.toLowerCase();
    this.clientesFiltrados = this.clientes.filter(c => {
      const nombre = (c.nombre ?? '').toLowerCase();
      const dni = (c.documento ?? '').toString();
      const razon = (c.razonSocial ?? '').toLowerCase();
      return nombre.includes(query) || dni.includes(query) || razon.includes(query);
    });
  }

  ObtenerSaldoCliente(){
    this.cuentasService.ObtenerSaldoTotalCliente(this.clienteSeleccionado!.id)
      .pipe(takeUntil(this.destroy$)) 
      .subscribe(response => {
        this.saldoAFavor = response * -1;
        this.aplicaSaldoAFavor = false;

        this.metodosPago = this.saldoAFavor > 0
        ? [...this.metodosPagoOriginal]
        : this.metodosPagoOriginal.filter(m => m.tipo !== TIPO_METODO_PAGO.SALDO_FAVOR);
      });
  }

  SeleccionarCliente(comprobante?:number, alTerminar?: () => void){
    const seleccionado = this.formGenerales.get('cliente')?.value;
    this.clientesService.ObtenerCliente(seleccionado.id)
        .pipe(takeUntil(this.destroy$)) 
        .subscribe(response => {
          this.clienteSeleccionado = response;
          // Dic-2026: la respuesta a "¿Es una entrega sin cargo?" es por cliente. Si cambió, se borra y se vuelve al
          // proceso anterior; con el mismo cliente (ej. al precargar desde una NE) se conserva.
          if (this.respuestaEntregaSinCargo !== null && this.clienteSeleccionado?.id !== this.idClienteRespuestaEntrega)
            this.ReiniciarRespuestaEntregaSinCargo();
          if(this.tipo === 'factura' && this.ProcesoControl?.id === ID_PROCESO.FACTURA && this.datosFiscalesFaltantes.length > 0)
            this.AvisarDatosFiscalesFaltantes();
          if(this.clienteSeleccionado?.idListaPrecio == LISTA_PRECIO.CONSUMIDOR_FINAL) this.formFacturacion.get('ajuste')?.setValue(false);
          this.PrepararFacturacionCliente(this.clienteSeleccionado?.idCondicionIva!, comprobante);
          this.ObtenerSaldoCliente();
          
          //Obtenemos sus ventas relacionadas
          let nroVenta = this.modificando ? this.venta.id : 0;
          this.ventasService.ObtenerVentasCliente(this.clienteSeleccionado?.id!, nroVenta!)
          .pipe(takeUntil(this.destroy$)) 
          .subscribe(response => {
            this.ventasCliente = response;
          });
          
          if(!this.modificando){
            if(this.productosFactura.length > 0){
              this.productosFactura.forEach(element => {
                this.AplicarDescuentoDeLista(element, this.clienteSeleccionado?.idListaPrecio);
              });
            }
            this.CalcularTotalGeneral();
          }

          this.SincronizarBloqueoDescuentoGeneral();
          this.CargarAdelantosDisponibles();
          alTerminar?.();
        });
  }

  PrepararFacturacionCliente(
    condIvaCliente: number, 
    comprobanteExistente?: number,
    esCotizacion: boolean = this.ProcesoControl?.id === ID_PROCESO.COTIZACION || this.esEntregaSinCargo
  ) 
  {
    // Comprobante impuesto por el documento relacionado: se usa una sola vez (ver comprobanteDeRelacion).
    const deRelacion = comprobanteExistente == null && this.comprobanteDeRelacion != null;
    if (deRelacion) comprobanteExistente = this.comprobanteDeRelacion;
    this.comprobanteDeRelacion = undefined;

    let seleccionada = this.empresas.find(e => e.id == this.formFacturacion.get('empresa')?.value);
    if(!seleccionada){
      seleccionada = this.empresas[0];
      this.formFacturacion.get('empresa')?.setValue(seleccionada.id);
    } 

    this.miscService.ObtenerComprobantes(seleccionada.abrevCondicion!, condIvaCliente)
      .pipe(takeUntil(this.destroy$)) 
      .subscribe(response => {
        this.comprobantes = response;

      if (this.esNotaEmpaque) {
        // Nota de Empaque (nov-2026): el comprobante lo elige el operador y arranca en Cotización. Si al
        // cambiar empresa o cliente el elegido ya no corresponde (ej. Factura A a un consumidor final),
        // vuelve a Cotización avisando, para que no cambie en silencio.
        const previo = comprobanteExistente ?? this.TipoComprobanteControl;
        const sigueValido = !!previo && (previo == TIPO_COMPROBANTE.SIN_COMPROBANTE || this.comprobantes.some(c => c.id == previo));
        if (previo && !sigueValido)
          this.Notificaciones.Warn('El tipo de comprobante elegido no corresponde a la empresa o al cliente: se volvió a Cotización. Revisalo.');
        this.formFacturacion.get('tComprobante')?.setValue(sigueValido ? previo : TIPO_COMPROBANTE.SIN_COMPROBANTE);

        // Igual que en el resto de los procesos no cotización: el descuento de lista se reaplica al
        // cambiar de empresa o cliente.
        if (!this.modificando && this.productosFactura.length > 0) {
          this.productosFactura.forEach(element => {
            this.AplicarDescuentoDeLista(element, this.clienteSeleccionado?.idListaPrecio);
          });
        }
      } else if (!esCotizacion) {
        // Comprobante de la nota que ya no es válido para esta empresa/cliente: se cae al que corresponde.
        if (deRelacion && comprobanteExistente != null && !this.comprobantes.some(c => c.id == comprobanteExistente)) {
          this.Notificaciones.Warn('El comprobante de la nota de empaque no corresponde a la empresa o al cliente actual. Revisá la nota.');
          comprobanteExistente = undefined;
        }
        const comprobanteFinal = comprobanteExistente
          ?? COMPROBANTE_POR_CONDICION_IVA[condIvaCliente as CondicionIva];

        this.formFacturacion.get('tComprobante')?.setValue(comprobanteFinal);

        if (!this.modificando && this.productosFactura.length > 0) {
          this.productosFactura.forEach(element => {
            this.AplicarDescuentoDeLista(element, this.clienteSeleccionado?.idListaPrecio);
          });
        }

        // Estas reglas derivan el comprobante a partir de empresa+condición IVA,
        // y solo tienen sentido en alta nueva. En edición, el comprobante guardado
        // (comprobanteExistente, ya aplicado arriba) no debe re-derivarse/sobrescribirse.
        // Con un comprobante ya definido (el de la nota controlada) no se re-deriva: se respeta tal cual.
        if (!this.modificando && comprobanteExistente == null) {
          if (seleccionada?.abrevCondicion === CONDICION_EMPRESA.RESPONSABLE_INSCRIPTO) {
            if (condIvaCliente === CONDICION_IVA.RESPONSABLE_INSCRIPTO) {
              this.formFacturacion.get('tComprobante')?.setValue(TIPO_COMPROBANTE.FACTURA_A);
            } else if (condIvaCliente === CONDICION_IVA.CONSUMIDOR_FINAL) {
              this.formFacturacion.get('tComprobante')?.setValue(TIPO_COMPROBANTE.FACTURA_B);
            }
          }

          if (seleccionada?.abrevCondicion === CONDICION_EMPRESA.MONOTRIBUTO) {
            this.formFacturacion.get('tComprobante')?.setValue(TIPO_COMPROBANTE.FACTURA_C);
          }
        }

      } else {
        // Es cotización → siempre sin comprobante fiscal
        this.formFacturacion.get('tComprobante')?.setValue(TIPO_COMPROBANTE.SIN_COMPROBANTE);
      }

      // Factura final de una NE con adelantos (F3): el saldo se factura con el MISMO comprobante que
      // el adelanto, pase lo que pase con las reglas de arriba.
      if (this.aplicaAdelantos && !esCotizacion) {
        const tipoAdelanto = this.adelantosAplicados[0]?.tipoFactura;
        if (tipoAdelanto != null) this.formFacturacion.get('tComprobante')?.setValue(tipoAdelanto);
      }

      // Recalcular siempre al final: cubre cambio de empresa, de cliente
      // y cualquier otro caller asíncrono de este método. RecalcularPreciosSegunComprobante
      // va ANTES de CalcularTotalGeneral() a propósito: acá ya están finales tanto
      // clienteSeleccionado (lista) como tComprobante (recién seteado arriba) - los dos
      // datos que necesita PrecioItemSegunComprobante (ver CambioTipoComprobante, mismo
      // criterio).
      this.RecalcularPreciosSegunComprobante();
      this.CalcularTotalGeneral();
      this.SincronizarBloqueoDescuentoGeneral();
      this.EvaluarCierreConCotizacion();
    });
  }
  //#endregion

  //#region PROCESOS RELACIONADOS

  // El flag precioEditadoManualmente vive solo en memoria (no se persiste, ver
  // ActualizarValoresPresupuesto): se pierde al recargar una venta guardada (editar un
  // Pedido, facturar un Pedido/Nota de Empaque relacionado), así que se reconstruye acá
  // comparando el precio final contra el precio de catálogo (`precio`, el ancla que viaja
  // como precioLista al backend): si difieren, es porque alguien lo editó a mano.
  //
  // Hasta ago-2026 este flag también protegía 3 recálculos de precio-por-lista
  // (CambioTipoComprobante/SeleccionarCliente/PrepararFacturacionCliente, vía un guard
  // NoRecalcularPrecio ya eliminado) de pisar un precio pactado a mano en Pedido. Esos
  // recálculos dejaron de tocar `unitario` (el descuento de lista ahora se precarga en
  // descuentoManual, ver AplicarDescuentoDeLista) - la reconstrucción de acá abajo ya no
  // tiene ningún lector en el código (deuda técnica señalada, no resuelta: se deja para no
  // tocar de más la funcionalidad de "editar precio a mano" de Pedido, que es independiente
  // de este cambio y no fue pedida).
  //
  // CORRECCIÓN oct-2026: el comentario de arriba quedó desactualizado - el flag SÍ tiene
  // lector: RecalcularPreciosSegunComprobante saltea los ítems marcados. Y desde que las
  // listas fijas (4.0/4.5/5.0) hornean el % en el precio (ver PrecioItemSegunComprobante),
  // comparar `unitario` contra el catálogo crudo marcaba como "editado a mano" TODO ítem de
  // un Pedido de esos clientes: al facturarlo A/B no se le sumaba el 21% (caso real: Pedido
  // 408, Star Golf, Lista 5 - neto 2.499.173 en vez de 3.024.000). Ahora solo se marca si
  // `unitario` no coincide con ningún precio que el propio sistema pudo haber calculado a
  // partir del catálogo: con/sin IVA (según el comprobante con que se guardó el documento)
  // x con/sin el % de la lista fija (esquema nuevo vs. documentos viejos con el % como
  // descuento aparte). La lista sale del documento cargado (venta.idListaPrecio, persistida)
  // con fallback al cliente seleccionado.
  private MarcarPreciosEditados(productos: ProductosFactura[]) {
    const idLista = this.venta?.idListaPrecio ?? this.clienteSeleccionado?.idListaPrecio;
    const descLista = descuentoListaPrecioNeto(idLista);
    (productos ?? []).forEach(p => {
      if (p.precio == null) return;
      const pctLista = descLista > 0 ? Math.min(descLista, this.TopeDescuentoDe(p)) : 0;
      const derivables = [p.precio, p.precio * 1.21].flatMap(base => [
        base,
        Math.round(base * (1 - pctLista / 100) * 100) / 100
      ]);
      const unitario = p.unitario ?? 0;
      if (!derivables.some(d => Math.abs(unitario - d) <= 0.01)) {
        p.precioEditadoManualmente = true;
      }
    });
  }

  // Copia el descuento del documento relacionado y lo bloquea SOLO si había algo
  // realmente pactado (> 0%, de cabecera o por ítem). Si el origen no tenía descuento, se
  // deja editable en el destino: no hay nada que "proteger" y el vendedor puede seguir
  // negociando un descuento nuevo al facturar/pedir (ago-2026, pedido del cliente). El
  // .enable() del else cubre el caso de relacionar dos veces seguidas con distinto origen
  // (uno con descuento, después otro sin) sin recargar la página.
  //
  // itemsOrigen: SOLO se pasa cuando los ítems del origen viajan tal cual al documento
  // nuevo (ConfirmarFacturacionRelacionado). En el caso de Presupuesto→
  // Pedido/Nota de Empaque "armado a mano" (RelacionarActualizarProceso) los ítems NO se
  // heredan - se cargan de cero en el documento nuevo - así que no hay descuento por ítem
  // que reconstruir ni bloquear ahí: se llama sin este parámetro y el comportamiento queda
  // idéntico al de antes de este cambio (ago-2026, decisión del usuario: descuento por
  // ítem pactado en Presupuesto/Pedido viaja bloqueado hasta la Factura, igual que el de
  // cabecera - ver itemsDescuentoBloqueadoPorRelacion).
  private AplicarDescuentoRelacionado(
    origen: { descuento?: number; idTipoDescuento?: number },
    itemsOrigen: { total?: number; importeDescuento?: number; descuentoManual?: number }[] = []
  ): void {
    const descuentoOrigen = origen.descuento ?? 0;
    const hayDescuentoPorItemOrigen = this.HayDescuentoPorItemPactado(itemsOrigen);

    this.formFacturacion.get('descuento')?.setValue(descuentoOrigen);
    this.formFacturacion.get('tDescuento')?.setValue(origen.idTipoDescuento ?? this.tiposDescuento[0]?.id);

    if (descuentoOrigen > 0 || hayDescuentoPorItemOrigen) {
      this.formFacturacion.get('descuento')?.disable();
      this.formFacturacion.get('tDescuento')?.disable();
    } else {
      this.formFacturacion.get('descuento')?.enable();
      this.formFacturacion.get('tDescuento')?.enable();
    }

    this.itemsDescuentoBloqueadoPorRelacion = hayDescuentoPorItemOrigen;
    if (hayDescuentoPorItemOrigen) {
      this.ReconstruirDescuentoManual(itemsOrigen);
    }
  }

  ObtenerVenta(idVenta){
    this.ventasService.ObtenerVenta(idVenta)
      .pipe(takeUntil(this.destroy$)) 
      .subscribe(response => {
        this.venta = response;
        this.CompletarCampos();
      });
  }

  CompletarCampos(){
    this.formGenerales.get('proceso')?.setValue(this.procesos.find(p => p.id == this.venta.idProceso));
    this.formGenerales.get('punto')?.setValue(this.puntos.find(p => p.id == this.venta.idPunto));
    this.formGenerales.get('fecha')?.setValue(new Date(this.venta.fecha ?? ''));
    this.formGenerales.get('fechaEntrega')?.setValue(this.venta.fechaEntrega ? new Date(this.venta.fechaEntrega) : null);
    this.formGenerales.get('observacion')?.setValue(this.venta.observacion ?? '');
    this.formFacturacion.get('empresa')?.setValue(this.venta.idEmpresa);
    // ?? tiposDescuento[0]?.id / ?? 0: defensivo contra datos legacy con idTDescuento/
    // descuento NULL (ventas guardadas antes de este fix o antes de habilitarse
    // descuento en 'pre') - sin esto, el select de Tipo Descuento queda vacío y el
    // template cae a la rama de Código Promocional en vez de mostrar el % (ver
    // TipoDescuentoControl en el template).
    this.formFacturacion.get('tDescuento')?.setValue(this.venta.idTipoDescuento ?? this.tiposDescuento[0]?.id);
    this.formFacturacion.get('descuento')?.setValue(this.venta.descuento ?? 0);
    this.formFacturacion.get('codPromo')?.setValue(this.venta.codPromocion);
    this.formFacturacion.get('ajuste')?.setValue(this.venta.ajuste == 1 ? true : false);
    this.redondeo.setValue(this.venta.redondeo?.toLocaleString('es-AR'));

    this.nroRelacionado = this.venta.nroRelacionado!;
    this.tipoRelacionado = this.venta.tipoRelacionado!;

    // Si este documento nació de una relación (nroRelacionado > 0) Y tenía un descuento
    // pactado (> 0%, de cabecera o por ítem) heredado al crearlo (ver
    // AplicarDescuentoRelacionado), tiene que seguir bloqueado acá también al reabrirlo
    // para editar, no solo en el momento de relacionar en vivo. Si no tenía descuento,
    // queda editable (ver mismo criterio). Para tipo === 'factura' el caso bloqueado ya
    // queda cubierto por soloLecturaPorEdicion más abajo, pero tipo === 'pre' nunca activa
    // soloLecturaPorEdicion (ver su getter), así que sin este chequeo el descuento heredado
    // quedaba editable de nuevo al reabrir un Pedido/Nota de Empaque ya guardado.
    const itemsVentaActual = [...(this.venta.productos ?? []), ...(this.venta.servicios ?? [])];
    // Descuento global y por ítem son excluyentes. Si la venta tiene descuento de cabecera (> 0), los
    // importeDescuento por ítem son ese global repartido (ver aplicarDescuentoAItems), no un descuento
    // pactado por ítem: reconstruirlos como descuentoManual bloqueaba el global y la columna Desc. %
    // a la vez al reabrir (dic-2026).
    const hayDescuentoPorItemVenta = (this.venta.descuento ?? 0) <= 0 && this.HayDescuentoPorItemPactado(itemsVentaActual);

    if (this.nroRelacionado && ((this.venta.descuento ?? 0) > 0 || hayDescuentoPorItemVenta)) {
      this.formFacturacion.get('descuento')?.disable();
      this.formFacturacion.get('tDescuento')?.disable();
    } else {
      this.formFacturacion.get('descuento')?.enable();
      this.formFacturacion.get('tDescuento')?.enable();
    }

    this.itemsDescuentoBloqueadoPorRelacion = !!this.nroRelacionado && hayDescuentoPorItemVenta;
    // Reconstruir el % siempre que haya descuento por ítem persistido, esté o no
    // bloqueado por relación: lo de arriba solo decide si la columna queda editable, no
    // si hay que mostrar lo que ya está guardado. Antes esto vivía adentro del if de
    // arriba, así que reabrir para editar un Presupuesto/Pedido standalone (sin
    // nroRelacionado) con descuento por ítem mostraba "Desc. %" en 0 y el Total de la
    // grilla en bruto, aunque importeDescuento estuviera bien persistido - bug reportado
    // por el usuario (ago-2026): "cuando entro a editar el descuento no aparece aplicado".
    if (hayDescuentoPorItemVenta) {
      this.ReconstruirDescuentoManual(itemsVentaActual);
    }

    if(this.tipoRelacionado == TIPO_RELACIONADO.NOTA_EMPAQUE)
      this.formGenerales.get('nroNota')?.setValue(this.nroRelacionado);

    // NE armada desde un Pedido: el cliente sigue atado al Pedido, pero los ítems se pueden editar (dic-2026):
    // el backend deja registrado en qué difiere del Pedido (modificadaRespectoOrigen). Se asigna siempre (no solo
    // en true) para no arrastrar el bloqueo de un documento anterior al reutilizar la pantalla.
    const esNotaDesdePedido = this.venta.idProceso === ID_PROCESO.NOTA_EMPAQUE && this.tipoRelacionado === TIPO_RELACIONADO.PEDIDO;
    this.itemsBloqueadosPorRelacion = false;
    this.clienteBloqueadoPorRelacion = esNotaDesdePedido;
    if (this.venta.modificadaRespectoOrigen) {
      this.Notificaciones.Warn(`Esta nota de empaque fue modificada respecto de ${esNotaDesdePedido ? 'el pedido' : 'su documento de origen'} Nro ${this.venta.nroRelacionado}.`);
    }

    this.formGenerales.get('cliente')?.setValue(this.venta.cliente);

    this.CargarProductosDesdeVenta();
    this.MarcarPreciosEditados(this.productosFactura);
    this.OrdenarProductosPorLineaTalle();
    if(this.venta.servicios) this.serviciosFactura = this.venta.servicios;
    if(this.venta.pagos) this.pagosFactura = this.venta.pagos;

    // Adelantos ya vinculados a esta NE (se reconcilian con los disponibles en CargarAdelantosDisponibles).
    this.adelantosSeleccionados = this.venta.adelantos ?? [];
    this.adelantosIdCliente = this.venta.cliente?.id;
    // Factura final de una NE con adelantos ya guardada: los adelantos aplicados vienen en venta.adelantos.
    this.adelantosAplicados = this.venta.idProceso === ID_PROCESO.FACTURA && this.tipoRelacionado === TIPO_RELACIONADO.NOTA_EMPAQUE
      ? (this.venta.adelantos ?? [])
      : [];

    this.ObtenerMetodosPago(this.venta.idEmpresa!);
    this.SeleccionarCliente(this.venta.idTipoComprobante);

    this.titulo = "Editar " + this.ProcesoControl.descripcion + " Nro: " + this.venta.nroProceso;
    this.CalcularTotalGeneral();
  }

  SetearTitulo(){
    if(this.venta.id == 0) this.formFacturacion.get('empresa')?.setValue(this.empresas[0].id);
    
    const esCotizacion = this.ProcesoControl?.id === ID_PROCESO.COTIZACION || this.esEntregaSinCargo;
    this.PrepararFacturacionCliente(
      this.clienteSeleccionado?.idCondicionIva ?? CONDICION_IVA.SIN_CLIENTE,
      undefined,
      esCotizacion  
    );

    if (this.esEntregaSinCargo) this.PrepararEntregaSinCargo();
    else this.formGenerales.get('motivoEntrega')?.setValue(null);

    this.ventasService.ObtenerProximoNroProceso(this.ProcesoControl.id)
    .pipe(takeUntil(this.destroy$)) 
    .subscribe(response => {
      this.proximoNroVenta = response;

      if(this.venta.id == 0){
        let antelacion = this.ProcesoControl.id === ID_PROCESO.PRESUPUESTO || this.ProcesoControl.id === ID_PROCESO.PEDIDO ? "Nuevo " : "Nueva ";
        this.titulo = antelacion + this.ProcesoControl.descripcion + " Nro: " + this.proximoNroVenta;
      }
    });
  }

  // Pasar a NE desde el listado de Pedidos (nov-2026): precarga el Pedido Aprobado elegido como origen de
  // una Nota de Empaque nueva, sin pedir confirmación (el clic en "Pasar a NE" ya lo es). Mismo camino que
  // elegirlo a mano en Relacionados: ítems y cliente quedan bloqueados (ver CargarVentaRelacionada).
  PrecargarPedido(pedido:Venta){
    if(pedido.idProceso !== ID_PROCESO.PEDIDO || pedido.estado !== ESTADO_VENTA.APROBADO){
      this.Notificaciones.Warn(`El pedido Nro ${pedido.nroProceso} no está aprobado, no se puede pasar a nota de empaque.`);
      return;
    }
    const procesoNota = this.procesos.find(p => p.id === ID_PROCESO.NOTA_EMPAQUE);
    if (procesoNota) this.formGenerales.get('proceso')?.setValue(procesoNota);
    this.nroRelacionado = pedido.nroProceso!;
    this.tipoRelacionado = TIPO_RELACIONADO.PEDIDO;
    this.formGenerales.get('cliente')?.setValue(pedido.cliente);
    this.SeleccionarCliente(undefined, () => this.ConfirmarFacturacionRelacionado(pedido, true));
  }

  // Fase 4: precarga una NE Aprobada elegida en el listado, sin pedir confirmación (el clic
  // en "Facturar" ya es la confirmación). Reutiliza el mismo camino que elegirla a mano.
  // Empresa, comprobante y pagos se completan en esta pantalla como siempre.
  PrecargarNotaEmpaque(nota:Venta){
    if(nota.idProceso !== ID_PROCESO.NOTA_EMPAQUE || nota.estado !== ESTADO_VENTA.APROBADA){
      this.Notificaciones.Warn(`La nota de empaque Nro ${nota.nroProceso} no está aprobada, no se puede facturar.`);
      return;
    }
    this.nroRelacionado = nota.nroProceso!;
    this.tipoRelacionado = TIPO_RELACIONADO.NOTA_EMPAQUE;
    // Con adelantos, el saldo se factura con la misma empresa que el adelanto: se fija antes de
    // preparar el cliente para que los comprobantes se carguen de esa empresa.
    const idEmpresaAdelanto = nota.adelantos?.[0]?.idEmpresa;
    if (idEmpresaAdelanto != null) this.formFacturacion.get('empresa')?.setValue(idEmpresaAdelanto);
    // Primero el cliente (lista de precios, condición IVA, comprobante), igual que cuando
    // se elige a mano; recién después se cargan los ítems de la nota.
    this.formGenerales.get('cliente')?.setValue(nota.cliente);
    this.SeleccionarCliente(undefined, () => this.ConfirmarFacturacionRelacionado(nota, true));
  }

  RelacionarActualizarProceso(venta:Venta){
    if (this.soloLecturaPorEdicion) return;
    if(venta.nroProceso == this.nroRelacionado) return;

    // Bug real (oct/nov-2026): nroRelacionado/tipoRelacionado se asignan ANTES de que el
    // operador confirme el diálogo. Si cancelaba (o cerraba con la X / Esc), la relación
    // quedaba seteada sin que se hubiera cargado nada del documento relacionado, y al guardar
    // una venta armada a mano el backend cerraba ese Pedido (caso Pedido 453 / Factura 554).
    // restaurarRelacion() devuelve ambos campos a lo que había antes de elegir.
    const nroRelacionadoPrevio = this.nroRelacionado;
    const tipoRelacionadoPrevio = this.tipoRelacionado;
    const restaurarRelacion = () => {
      this.nroRelacionado = nroRelacionadoPrevio;
      this.tipoRelacionado = tipoRelacionadoPrevio;
    };

    this.nroRelacionado = venta.nroProceso!;

    if (venta.idProceso === this.ProcesoControl.id) {
      this.confirmationService.confirm({
        key: 'cerrarDialog',
        message: '¿Estas seguro de pasar a editar el nro de proceso ' + venta.nroProceso + "?",
        header: 'Confirmación',
        closable: true,
        closeOnEscape: true,
        icon: 'pi pi-exclamation-triangle',
        rejectButtonProps: {
            label: 'Cancelar',
            severity: 'secondary',
            outlined: true,
        },
        acceptButtonProps: {
            label: 'Aceptar',
        },
        accept: () => {
          this.venta = venta;
          this.CompletarCampos();
          this.modificando = true;
          this.Notificaciones.Info("Proceso cargado correctamente para edición.");
        },
        reject: restaurarRelacion,
      });
      return;
    }

    if(venta.idProceso == ID_PROCESO.PRESUPUESTO){
      this.tipoRelacionado = TIPO_RELACIONADO.PRESUPUESTO;

      // Un Presupuesto puede facturarse directo (Factura/Cotización) además de
      // usarse para armar un Pedido/Nota de Empaque. En el primer caso se
      // precargan productos/servicios igual que con Pedido/Nota relacionados;
      // en el segundo, el Presupuesto solo aporta el nro. relacionado y el
      // operador arma el nuevo proceso a mano (comportamiento sin cambios).
      const esParaFacturar = this.ProcesoControl.id === ID_PROCESO.FACTURA || this.ProcesoControl.id === ID_PROCESO.COTIZACION;
      if(esParaFacturar){
        this.ConfirmarFacturacionRelacionado(venta, false, restaurarRelacion);
        return;
      }

      // Pedido/Nota de Empaque armado desde un Presupuesto: los ítems se siguen armando
      // a mano acá (comportamiento sin cambios, ver comentario arriba), pero si el
      // Presupuesto tenía un descuento pactado, viaja y queda bloqueado - ver
      // AplicarDescuentoRelacionado.
      this.AplicarDescuentoRelacionado(venta);
      this.CalcularTotalGeneral();

      this.Notificaciones.Info("Se relacionará con el presupuesto Nro: " + venta.nroProceso);
    }

    if(venta.idProceso == ID_PROCESO.PEDIDO){
      this.tipoRelacionado = TIPO_RELACIONADO.PEDIDO;
      this.ConfirmarFacturacionRelacionado(venta, false, restaurarRelacion);
      return;
    }

    if(venta.idProceso == ID_PROCESO.NOTA_EMPAQUE){
      this.tipoRelacionado = TIPO_RELACIONADO.NOTA_EMPAQUE;
      this.ConfirmarFacturacionRelacionado(venta, false, restaurarRelacion);
      return;
    }
  }

  // alCancelar: se ejecuta si el operador cancela o cierra el diálogo (ver restaurarRelacion en
  // RelacionarActualizarProceso).
  ConfirmarFacturacionRelacionado(venta:Venta, sinConfirmar = false, alCancelar?: () => void){
    const aceptar = () => this.CargarVentaRelacionada(venta);
    if(sinConfirmar){ aceptar(); return; }
    // Pedido elegido desde una Nota de Empaque (nov-2026): no se factura, se arma la NE a partir de él.
    const armaNotaDesdePedido = venta.idProceso === ID_PROCESO.PEDIDO && this.ProcesoControl.id === ID_PROCESO.NOTA_EMPAQUE;
    this.confirmationService.confirm({
      key: 'cerrarDialog',
      message: armaNotaDesdePedido
        ? '¿Estas seguro de armar la nota de empaque a partir del pedido nro ' + venta.nroProceso + "?"
        : '¿Estas seguro de pasar a facturar el proceso nro ' + venta.nroProceso + "?",
      header: 'Confirmación',
      closable: true,
      closeOnEscape: true,
      icon: 'pi pi-exclamation-triangle',
      rejectButtonProps: {
          label: 'Cancelar',
          severity: 'secondary',
          outlined: true,
      },
      acceptButtonProps: {
          label: 'Aceptar',
      },
      accept: aceptar,
      reject: () => alCancelar?.(),
    });
  }


  // Factura final de una NE con adelantos: misma empresa y mismo comprobante que el adelanto (el
  // backend también lo exige). Si la empresa cambia, CambioEmpresa vuelve a cargar los
  // comprobantes y PrepararFacturacionCliente reaplica el del adelanto.
  private ForzarEmpresaYComprobanteDeAdelantos(): void {
    const adelanto = this.adelantosAplicados[0];
    if (!adelanto) return;
    const empresa = this.formFacturacion.get('empresa');
    if (adelanto.idEmpresa != null && empresa?.value != adelanto.idEmpresa) {
      empresa?.setValue(adelanto.idEmpresa);
      this.CambioEmpresa();
      return;
    }
    if (adelanto.tipoFactura != null) this.formFacturacion.get('tComprobante')?.setValue(adelanto.tipoFactura);
  }

  // Nota de Empaque: empresa y tipo de comprobante obligatorios (la NE es el control previo a facturar).
  // Con adelantos vinculados tienen que ser los del adelanto; el backend lo exige igual.
  private ValidarDatosFacturacionNota(): boolean {
    const empresa = this.formFacturacion.get('empresa')?.value;
    const comprobante = this.formFacturacion.get('tComprobante')?.value;
    if (!empresa) {
      this.Notificaciones.Warn('Elegí la empresa con la que se va a facturar.');
      return false;
    }
    if (comprobante === null || comprobante === undefined || comprobante === '') {
      this.Notificaciones.Warn('Elegí el tipo de comprobante con el que se va a facturar.');
      return false;
    }
    const adelanto = this.adelantosSeleccionados?.[0];
    if (adelanto && (empresa != adelanto.idEmpresa || comprobante != adelanto.tipoFactura)) {
      this.Notificaciones.Warn(`La nota tiene adelantos vinculados: tiene que ser de la misma empresa y el mismo comprobante que el adelanto (${adelanto.empresa ?? ''} - ${this.EtiquetaAdelanto(adelanto)}).`);
      return false;
    }
    return true;
  }

  // Al tildar adelantos en la NE, empresa y comprobante pasan a ser los del adelanto.
  AlCambiarAdelantosNE(seleccion: AdelantoVenta[]): void {
    const adelanto = seleccion?.[0];
    if (!adelanto || !this.esNotaEmpaque) return;
    const empresa = this.formFacturacion.get('empresa');
    if (adelanto.idEmpresa != null && empresa?.value != adelanto.idEmpresa) {
      // Cambia la empresa: los comprobantes se recargan (HTTP) y recién ahí se aplica el del adelanto.
      this.comprobanteDeRelacion = adelanto.tipoFactura;
      empresa?.setValue(adelanto.idEmpresa);
      this.CambioEmpresa();
    } else if (adelanto.tipoFactura != null && this.formFacturacion.get('tComprobante')?.value != adelanto.tipoFactura) {
      this.formFacturacion.get('tComprobante')?.setValue(adelanto.tipoFactura);
    }
    this.CalcularTotalGeneral();
  }

  // Al facturar desde un documento relacionado (nov-2026): una NE con datos de facturación los precarga
  // (empresa, comprobante) y se pueden cambiar; Presupuesto, Pedido o NE vieja sin datos arrancan en Cotización.
  // Una NE con adelantos ya se resuelve con ForzarEmpresaYComprobanteDeAdelantos.
  private AplicarDatosFacturacionRelacion(venta: Venta): void {
    if (this.adelantosAplicados.length > 0) return;

    const esNota = venta.idProceso === ID_PROCESO.NOTA_EMPAQUE;
    const tieneDatos = esNota && !!venta.idEmpresa && !!venta.idTipoComprobante;
    // Entrega sin cargo (dic-2026): el proceso lo decide la pregunta SÍ/NO y no se pisa al cargar la NE; el
    // comprobante es siempre Sin comprobante (se ignora el que traiga la NE).
    const esEsc = this.esEntregaSinCargo;
    const idComprobante = (tieneDatos && !esEsc) ? venta.idTipoComprobante! : TIPO_COMPROBANTE.SIN_COMPROBANTE;

    const proceso = esEsc ? undefined : this.procesos.find(p => p.id === (idComprobante === TIPO_COMPROBANTE.SIN_COMPROBANTE ? ID_PROCESO.COTIZACION : ID_PROCESO.FACTURA));
    if (proceso) this.formGenerales.get('proceso')?.setValue(proceso);
    if (tieneDatos) this.formFacturacion.get('empresa')?.setValue(venta.idEmpresa);

    // Se recargan los comprobantes de la empresa y se aplica el impuesto por la relación.
    this.comprobanteDeRelacion = idComprobante;
    this.PrepararFacturacionCliente(
      this.clienteSeleccionado?.idCondicionIva ?? CONDICION_IVA.SIN_CLIENTE,
      undefined,
      idComprobante === TIPO_COMPROBANTE.SIN_COMPROBANTE
    );
    this.ObtenerMetodosPago(this.formFacturacion.get('empresa')?.value);
  }

  // Si los adelantos de la NE cubren todo lo que se entrega no queda saldo para una Factura (ARCA no emite
  // comprobantes por $0): el circuito se cierra con una Cotización por $0 (nov-2026). Se pasa solo a Cotización.
  private EvaluarCierreConCotizacion(): void {
    if (!this.aplicaAdelantos || this.ProcesoControl?.id !== ID_PROCESO.FACTURA) return;
    if (this.productosFactura.length + this.serviciosFactura.length === 0) return;
    if (this.totales.aPagar >= 0.01) return;
    const proceso = this.procesos.find(p => p.id === ID_PROCESO.COTIZACION);
    if (!proceso) return;
    this.formGenerales.get('proceso')?.setValue(proceso);
    this.Notificaciones.Info('Los adelantos cubren el total de la nota de empaque: se cierra con una Cotización por $0.');
    this.PrepararFacturacionCliente(this.clienteSeleccionado?.idCondicionIva ?? CONDICION_IVA.SIN_CLIENTE, undefined, true);
  }

  // Validación previa a guardar/facturar una Factura final con adelantos (F3).
  private ValidarAdelantosAplicados(): boolean {
    if (!this.aplicaAdelantos) return true;
    const adelanto = this.adelantosAplicados[0];
    if (this.ProcesoControl.id === ID_PROCESO.COTIZACION) {
      // Cierre con Cotización: solo si los adelantos cubren todo lo que se entrega.
      const netoEntrega = this.totales.items - this.totales.descuento;
      if (this.totalAdelantosAplicados + 0.01 < netoEntrega) {
        this.Notificaciones.Warn("Los adelantos no cubren el total de la nota de empaque: se factura el saldo con Factura A/B/C.");
        return false;
      }
      if (this.formFacturacion.get('empresa')?.value != adelanto.idEmpresa) {
        this.Notificaciones.Warn(`La cotización de cierre se emite con la misma empresa que el adelanto (${adelanto.empresa ?? ''}).`);
        return false;
      }
      return true;
    }
    if (this.ProcesoControl.id !== ID_PROCESO.FACTURA) {
      this.Notificaciones.Warn("La nota de empaque tiene adelantos facturados: solo se puede facturar con Factura A/B/C (o cerrar con Cotización si los adelantos cubren el total).");
      return false;
    }
    if (this.formFacturacion.get('empresa')?.value != adelanto.idEmpresa || this.formFacturacion.get('tComprobante')?.value != adelanto.tipoFactura) {
      this.Notificaciones.Warn(`El saldo se factura con la misma empresa y el mismo comprobante que el adelanto (${adelanto.empresa ?? ''} - ${this.EtiquetaAdelanto(adelanto)}).`);
      return false;
    }
    if (this.totales.aPagar < 0.01) {
      this.Notificaciones.Warn("Los adelantos cubren el total de la nota de empaque: no queda saldo para facturar.");
      return false;
    }
    return true;
  }

  private CargarVentaRelacionada(venta:Venta){
        // Una NE con adelantos solo se factura con Factura A/B/C por el saldo (Cotización y Entrega sin
        // cargo no cobran el adelanto, el backend también lo bloquea).
        const nePendienteDeAdelantos = venta.idProceso == ID_PROCESO.NOTA_EMPAQUE && (venta.adelantos?.length ?? 0) > 0;
        if (nePendienteDeAdelantos && this.ProcesoControl.id !== ID_PROCESO.FACTURA && this.ProcesoControl.id !== ID_PROCESO.COTIZACION) {
          this.nroRelacionado = 0;
          this.tipoRelacionado = "";
          this.Notificaciones.Warn(`La nota de empaque Nro ${venta.nroProceso} tiene adelantos facturados: solo se puede facturar con Factura A/B/C (o cerrar con Cotización si los adelantos cubren el total). Cambiá el proceso a Factura (si estabas en una entrega sin cargo, respondé NO a la pregunta) o desvinculá los adelantos en la nota.`);
          return;
        }
        this.adelantosAplicados = nePendienteDeAdelantos ? venta.adelantos! : [];
        if (this.adelantosAplicados.length > 0) this.ForzarEmpresaYComprobanteDeAdelantos();
        this.AplicarDatosFacturacionRelacion(venta);

        // Copia superficial y no la referencia: `venta` es el ítem de la lista de Relacionados (ventasCliente) y
        // ArmarObjetoVenta() pisa idProceso/proceso de this.venta. Sin copia, al confirmar y volver, la NE de
        // la lista pasaba a mostrarse como "OBSEQUIO 33" / "FACTURA 33" (dic-2026).
        this.venta = Object.assign(new Venta(), venta);
        this.CargarProductosDesdeVenta();
        this.MarcarPreciosEditados(this.productosFactura);
        this.OrdenarProductosPorLineaTalle();
        if(this.venta.servicios) this.serviciosFactura = this.venta.servicios;
        this.formGenerales.get('punto')?.setValue(this.puntos.find(p => p.id == this.venta.idPunto));
        // Si el documento relacionado (Presupuesto/Pedido/Nota de Empaque) tenía un
        // descuento pactado, viaja y queda bloqueado acá - ver AplicarDescuentoRelacionado.
        this.AplicarDescuentoRelacionado(venta, [...this.productosFactura, ...this.serviciosFactura]);
        if (this.esEntregaSinCargo) this.PrepararEntregaSinCargo();
        // Fix ago/sep-2026: sin esto, un Pedido/Nota relacionado de un cliente mayorista
        // con lista propia (o Lista 3.0) se facturaba con el precio del Pedido tal cual,
        // sin sumarle el 21% de IVA (ver PrecioItemSegunComprobante) - la factura salía
        // corta contra AFIP. Mismo criterio que ya usa PrepararFacturacionCliente: va
        // ANTES de CalcularTotalGeneral().
        this.RecalcularPreciosSegunComprobante();
        this.CalcularTotalGeneral();
        this.EvaluarCierreConCotizacion();

        if(venta.idProceso == ID_PROCESO.PEDIDO){
          // Facturar un Pedido relacionado no debe permitir cambiar el cliente: el precio
          // pactado (y el propio pedido) están atados a ese cliente puntual. Se maneja por
          // template ([disabled] en el input de cliente) y no con .disable() del FormControl
          // porque ese control ya tiene [disabled]="soloLecturaPorEdicion" en el html: mezclar
          // ambos mecanismos hace que la próxima detección de cambios pise el .disable().
          this.clienteBloqueadoPorRelacion = true;
          if (this.ProcesoControl.id === ID_PROCESO.NOTA_EMPAQUE) {
            // Nota de Empaque armada desde un Pedido: los ítems se pueden editar (dic-2026); el backend registra
            // en qué difiere del Pedido. El cliente sigue bloqueado.
            this.itemsBloqueadosPorRelacion = false;
            this.Notificaciones.Info("Se armará la nota de empaque a partir del pedido Nro: " + venta.nroProceso + ". Si modificás los ítems, la nota quedará marcada como distinta del pedido.");
          } else {
            this.Notificaciones.Info("Se facturará el pedido Nro: " + venta.nroProceso);
          }
        }
        if(venta.idProceso == ID_PROCESO.NOTA_EMPAQUE){
          this.formGenerales.get('nroNota')?.setValue(venta.nroProceso);
          // Conversión fiel de la nota aprobada: ítems y cliente bloqueados (oct-2026).
          // Un cliente distinto al de la nota es justo el tipo de error de carga que el
          // control previo tiene que atajar; se valida también en el backend.
          this.itemsBloqueadosPorRelacion = true;
          this.clienteBloqueadoPorRelacion = true;
          this.Notificaciones.Info("Se relacionará con la nota de empaque Nro: " + venta.nroProceso + ". Los ítems no se pueden modificar.");
        }
        if(venta.idProceso == ID_PROCESO.PRESUPUESTO){
          // La factura es una conversión FIEL del presupuesto: se bloquean los ítems
          // (productos y servicios). Si hay que cambiar algo, se corrige el presupuesto
          // antes de relacionarlo. Pedido sigue admitiendo ajuste al facturar (el
          // precio de un Pedido se negocia, ver permiteEditarPrecio) y eso no se toca; la Nota
          // de Empaque pasó a bloquearse igual que el Presupuesto en oct-2026 (ver arriba).
          this.itemsBloqueadosPorRelacion = true;
          this.clienteBloqueadoPorRelacion = true;
          this.Notificaciones.Info("Se facturará el presupuesto Nro: " + venta.nroProceso + ". Los ítems no se pueden modificar.");
        }
  }

  Actualizar(valor:boolean){
    if(valor)
      this.ObtenerClientes();

    this.modalAddClienteVisible = false;
  }

  // El "+" de Cliente: en Presupuesto abre el alta rapida (solo nombre); en el resto de los
  // procesos sigue abriendo el formulario completo.
  AbrirAltaCliente(){
    if(this.esPresupuesto){
      this.clienteRapido = { nombre: '', telefono: '' };
      this.modalClienteRapidoVisible = true;
    }else{
      this.modalAddClienteVisible = true;
    }
  }

  GuardarClienteRapido(){
    const nombre = this.clienteRapido.nombre.trim();
    if(!nombre){
      this.Notificaciones.Warn("Ingresá el nombre del cliente.");
      return;
    }
    if(this.guardandoClienteRapido) return;
    this.guardandoClienteRapido = true;

    this.clientesService.AgregarRapido({ nombre, telefono: this.clienteRapido.telefono.trim() })
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.guardandoClienteRapido = false;
          if(!response?.ok){
            this.Notificaciones.Warn(response?.mensaje ?? "No se pudo crear el cliente.");
            return;
          }
          // Recargo el listado y dejo seleccionado el cliente nuevo en el formulario.
          this.clientesService.SelectorClientes()
            .pipe(takeUntil(this.destroy$))
            .subscribe(clientes => {
              this.clientes = clientes;
              const nuevo = this.clientes.find(c => c.id === response.id);
              if(nuevo){
                this.formGenerales.get('cliente')?.setValue(nuevo);
                this.SeleccionarCliente();
              }
              this.modalClienteRapidoVisible = false;
              this.Notificaciones.Success("Cliente creado y seleccionado. Quedan pendientes sus datos fiscales para poder facturar.");
            });
        },
        error: () => { this.guardandoClienteRapido = false; }
      });
  }
  //#endregion

  //#region PRODUCTOS
  FiltrarProductos(event: any) {
    const query = event.query.toLowerCase();
    if(query.length == 0){
      this.productosFiltrados = [];
      this.productoSeleccionado = new Producto();
      return;
    }
    
    const idBusqueda = ++this.ultimaBusquedaProductosId;

    if(this.ProcesoControl.id === ID_PROCESO.PRESUPUESTO){
      this.productosService.BuscarProductosPresupuesto(query)
      .pipe(takeUntil(this.destroy$))
      .subscribe(response => {
        if(idBusqueda !== this.ultimaBusquedaProductosId) return;
        this.productosPreFiltrados = response;
      });
    }else{
      this.productosService.BuscarProductos(query)
      .pipe(takeUntil(this.destroy$))
      .subscribe(response => {
        if(idBusqueda !== this.ultimaBusquedaProductosId) return;
        this.resultadoBusqueda = response;
        this.productosFiltrados = this.AgruparProductos(this.resultadoBusqueda);
      });
    }
    
  }

  AgruparProductos(productos: Producto[]) {
      const mapa = new Map<string, { codigo: string, nombre: string }>();

      for (const p of productos) {
          const key = `${p.codigo}|${p.nombre}`;
          if (!mapa.has(key)) {
              mapa.set(key, {
                  codigo: p.codigo ?? "",
                  nombre: p.nombre ?? ""
              });
          }
      }

      return Array.from(mapa.values());
  }


  SeleccionarProducto(){
    const seleccionado = this.formProductos.get('producto')?.value;
    if(this.ProcesoControl.id === ID_PROCESO.PRESUPUESTO){
      this.productoSeleccionado = seleccionado;
      return;
    }

    this.variantesDisponibles = this.resultadoBusqueda.filter(p=> p.codigo == seleccionado.codigo)
    this.coloresDisponibles = this.variantesDisponibles.map(p => {
        const cd = new ColorDisponible();
        cd.idProducto = p.id;
        cd.color = p.color?.descripcion ?? 'Sin color';
        cd.hexa = p.color?.hexa ?? '#000000';
        return cd;
    })
    .sort((a, b) => a.color.localeCompare(b.color));

    console.log(this.variantesDisponibles);
    if(this.coloresDisponibles.length == 1){
      this.productoSeleccionado = this.variantesDisponibles.find(v=>v.id === this.coloresDisponibles[0].idProducto)!;
      this.formProductos.get('colorSeleccionado')?.setValue(this.coloresDisponibles[0]);
      this.SeleccionarVariante(this.productoSeleccionado.id!)
    }
  }

  SeleccionarVariante(idProducto){
   
    this.productoSeleccionado = this.variantesDisponibles.find(v=>v.id === idProducto)!;
    let linea = this.lineasTalles.find(l => l.id === this.productoSeleccionado.talles![0].idLineaTalle);
    if(!linea) return;
    this.tallesProducto = linea.talles!;

    // Refrescar stock real (con disponible neteado contra Pedidos vigentes, ver
    // ObtenerStockDisponiblePorProducto) al momento de seleccionar el producto, en vez
    // de confiar en el snapshot que trajo la busqueda inicial - ese snapshot puede
    // haber quedado desactualizado si paso tiempo o si otra venta consumio el mismo
    // talle mientras esta pantalla seguia abierta. Antes esto solo corria para Nota de
    // Empaque; se extiende a todo proceso que puede llegar a facturar (Factura,
    // Cotizacion, Nota de Credito, Presupuesto) - Pedido queda afuera a proposito, es
    // venta a futuro y puede exceder el stock actual (mismo criterio que el escaneo
    // por codigo de barras, ver AgregarProducto). Caso real que motivo esto: Factura A
    // PtoVenta 12 Nro 80 (sep-2026) - CAE ya emitido en ARCA cuando el guardado
    // rechazo por stock insuficiente.
    if(this.ProcesoControl.id !== ID_PROCESO.PEDIDO){
      this.productosService.ObtenerStockDisponiblePorProducto(this.productoSeleccionado.id!.toString(), this.venta?.id || undefined)
      .pipe(takeUntil(this.destroy$)) 
      .subscribe(response => {
        this.productoSeleccionado.talles = response;
      });
    }
  }

  ObtenerCantidad(talle: string, proceso:string) {
    if (!this.productoSeleccionado?.talles) return 0;

    const encontrado = this.productoSeleccionado.talles.find((t: any) => t.talle === talle);
    if(proceso=="stock")
      return encontrado ? encontrado.cantidad : 0;
    else if(proceso=="agregar")
      return encontrado && encontrado.cantAgregar! > 0 ? encontrado.cantAgregar : 0;
    else if(proceso=="disponible")
      return encontrado ? encontrado.disponible : 0;
    else if(proceso=="reservado")
      return encontrado ? (encontrado.reservado ?? 0) : 0;

    return 0;
  }

  // La venta sale de una Nota de Empaque: ese documento ya tiene reservado su stock, así que
  // el tope en pantalla es el stock físico y el backend valida el excedente (ValidarDisponibleReservas).
  get tieneOrigenQueReserva(): boolean {
    // El Pedido no reserva (nov-2026): facturar desde un Pedido se topea por disponible, como una venta directa.
    return !!this.nroRelacionado && this.tipoRelacionado === TIPO_RELACIONADO.NOTA_EMPAQUE;
  }

  // Máximo de unidades que se pueden cargar de un talle (reserva de stock, oct-2026): el stock físico
  // menos lo reservado por NE Aprobadas (`disponible`). Si el talle no trae `disponible` (fila
  // guardada, escaneo sin refresco) se usa el físico y la reserva la hace cumplir el backend al guardar.
  // Los Pedidos no se topean (venta a futuro): los callers ya los excluyen.
  TopeStockTalle(talle: any): number {
    const fisico = talle?.cantidad ?? 0;
    if (this.tieneOrigenQueReserva) return fisico;
    return Math.min(fisico, talle?.disponible ?? fisico);
  }

  MensajeSinStock(talle: any): string {
    const fisico = talle?.cantidad ?? 0;
    const tope = this.TopeStockTalle(talle);
    return tope < fisico
      ? `La cantidad ingresada supera el stock disponible (${tope}) para el talle ${talle.talle}: hay ${fisico} en stock pero ${fisico - tope} están reservadas por notas de empaque aprobadas.`
      : `La cantidad ingresada supera el stock disponible (${fisico}) para el talle ${talle.talle}.`;
  }

  DefinirCantidadAgregarTalle(talle:string){
    if (!this.productoSeleccionado?.talles) return 0;
    
    let encontrado = this.productoSeleccionado.talles.find((t: any) => t.talle === talle);
    if (encontrado) {
      const tope = this.TopeStockTalle(encontrado);
      if(tope <= 0) {
        // Hay stock físico pero está todo reservado: avisar por qué no suma
        if((encontrado.cantidad ?? 0) > 0) this.Notificaciones.Warn(this.MensajeSinStock(encontrado));
        return;
      }
      if(encontrado.cantAgregar! >= tope) return; //Si la cantidad a agregar es mayor o igual a lo disponible no agregamos

      encontrado.cantAgregar = (encontrado.cantAgregar || 0) + 1;
    }

    return;
  }

  async AgregarProducto() {
    if (this.tablaProductos) this.tablaProductos.editingCell = null;

    if (this.itemsSoloLectura) {
      this.Notificaciones.Warn(this.itemsBloqueadosPorRelacion
        ? "Los ítems vienen del presupuesto y no se pueden modificar. Si hay que cambiar algo, corregí el presupuesto antes de relacionarlo."
        : "No puedes editar los ítems de una venta ya guardada.");
      return;
    }

    if(this.ProcesoControl.id === ID_PROCESO.PRESUPUESTO){
      if (!this.productoSeleccionado) return;
      // Un Presupuesto facturado directo ahora cierra en FACTURADO (antes caía en
      // RELACIONADO, que esAsociado ya cubría). AgregarServicio y Guardar ya
      // chequean esFacturado antes de esAsociado - acá faltaba, así que se podía
      // seguir armando la grilla en pantalla de un presupuesto ya facturado (el
      // guardado igual lo iba a rechazar en Guardar, pero recién ahí).
      if (estadoVenta.esFacturado(this.venta.estado as EstadoVenta)) {
        this.Notificaciones.Warn("No puedes editar un presupuesto ya facturado.");
        return;
      }
      if (estadoVenta.esAsociado(this.venta.estado as EstadoVenta)) {
        this.Notificaciones.Warn("No puedes editar un presupuesto en estado asociado.");
        return;
      }

      const cantidad = this.formProductos.get('cantidad')?.value || 1;
      // precioCatalogo: el ancla sin ajustes (viaja como precioLista al backend, ver
      // MarcarPreciosEditados). precio: lo que se muestra/usa según comprobante+lista -
      // en la práctica siempre igual al ancla acá porque Presupuesto es tipo 'pre' (sin
      // comprobante fiscal, ver EsComprobanteConIvaExplicito), pero se calcula igual por
      // consistencia con talles/servicios y por si este ítem se recalcula más adelante
      // (ver RecalcularPreciosSegunComprobante).
      const precioCatalogo = this.globalesService.EstandarizarDecimal(this.formProductos.get('precio')?.value ?? '');
      const precio = this.PrecioItemSegunComprobante(precioCatalogo);
      const nuevo = new ProductosFactura({
        idProducto: this.productoSeleccionado.id,
        // Marca el origen en la línea misma. Sin esto, el idProducto (que apunta a
        // productos_presupuesto) queda indistinguible de un id del catálogo real y, al
        // facturar, el sistema lo resuelve contra la tabla equivocada. Ver TIPO_ITEM.
        tipoItem: TIPO_ITEM.PRESUPUESTO,
        // Snapshot del nombre: viaja al backend y se congela en la venta, así el
        // comprobante no depende de que el ítem siga existiendo en el catálogo.
        descripcion: this.productoSeleccionado.nombre,
        codProducto: this.productoSeleccionado.codigo,
        nomProducto: this.productoSeleccionado.nombre,
        cantidad: cantidad,
        precio: precioCatalogo,
        unitario: precio,
        total: precio * cantidad,
      });

      if(nuevo.unitario === 0){
        nuevo.precio = this.ProductoControl.sugerido;
        nuevo.unitario = this.PrecioItemSegunComprobante(nuevo.precio ?? 0);
        nuevo.total = nuevo.unitario! * nuevo.cantidad!;
      }

      // Ítem libre (sin catálogo): también participa del descuento de lista, igual
      // que los ítems de catálogo - ver AplicarDescuentoDeLista.
      this.AplicarDescuentoDeLista(nuevo, this.clienteSeleccionado?.idListaPrecio);

      this.productosFactura.push(nuevo);
      // Reasignar referencia: p-table no detecta la fila nueva si se muta el array
      // in-place (ver comentario en OrdenarProductosPorLineaTalle, mismo problema).
      this.productosFactura = [...this.productosFactura];
    }
    else{
      if (estadoVenta.esFacturado(this.venta.estado as EstadoVenta)) {
        this.Notificaciones.Warn("No puedes editar una venta en estado facturada.");
        return;
      }
      
      const codigo = this.formProductos.get('codigoBarras')?.value ?? "";
      if (!codigo.trim() && !this.productoSeleccionado?.talles) return;

      let idTalle = 0;
      if(codigo != ""){
        const response = await firstValueFrom(this.productosService.ValidarCodigo(codigo));
        if(response){
          idTalle = parseInt(codigo.slice(6, 9));
          this.productoSeleccionado = response;
          // ValidarCodigo trae el stock físico pero no lo reservado: se refresca para que el tope
          // del escaneo (abajo) respete lo reservado por NE aprobadas. Pedido no se topea.
          if(this.ProcesoControl.id !== ID_PROCESO.PEDIDO && this.productoSeleccionado.talles){
            const frescos = await firstValueFrom(
              this.productosService.ObtenerStockDisponiblePorProducto(this.productoSeleccionado.id!.toString(), this.venta?.id || undefined));
            this.productoSeleccionado.talles = this.productoSeleccionado.talles.map((t: any) => {
              const f = (frescos ?? []).find((x: any) => x.talle === t.talle);
              return f ? { ...t, cantidad: f.cantidad, disponible: f.disponible, reservado: f.reservado } : t;
            });
          }
        }else{
          this.Notificaciones.Warn("No se encontraron productos con este código");
          this.inputCodigo.nativeElement.select();
          return
        }
      }
     

      let tallesSeleccionados:any[] = [];
      if(this.ProcesoControl.id == ID_PROCESO.PEDIDO){
        // Tomar todos los talles disponibles
        tallesSeleccionados = this.productoSeleccionado.talles!;
      }else{
        if(idTalle === 0){
          // Tomar solo los talles que el usuario seleccionó
          tallesSeleccionados = this.productoSeleccionado.talles!.filter((t: any) => t.cantAgregar > 0);
          if(tallesSeleccionados.length === 0) {
            this.Notificaciones.Warn("Asegurate de seleccionar al menos un talle.");
            return;
          }
        }else{
          // Tomar solo el talle seleccionado
          const talleEscaneado = this.productoSeleccionado.talles!.find((t: any) => t.idTalle === idTalle);
          if (!talleEscaneado) {
            this.Notificaciones.Warn("No se encontró el talle escaneado para este producto.");
            return;
          }

          // Mismo chequeo que ActualizarCantidad (más abajo): el escaneo por código de
          // barras venía sin validar contra el stock disponible, a diferencia de la
          // selección manual de talle (DefinirCantidadAgregarTalle). Eso permitía
          // escanear un talle sin stock (o repetir el escaneo superándolo) y llegar a
          // negativo directo desde caja - caso real producto 827 (sep-2026). Pedido
          // queda afuera a propósito: es venta a futuro, puede exceder el stock actual.
          const linea = this.lineasTalles.find(l => l.id === talleEscaneado.idLineaTalle);
          const indexTalle = linea?.talles ? linea.talles!.indexOf(talleEscaneado.talle ?? '') : -1;
          const campoTx = indexTalle >= 0 ? `t${indexTalle + 1}` : null;
          const yaCargado = campoTx
            ? this.productosFactura
                .filter(p => p.idProducto === this.productoSeleccionado.id)
                .reduce((acc, p) => acc + ((p as any)[campoTx] ?? 0), 0)
            : 0;

          if (this.ProcesoControl.id !== ID_PROCESO.PEDIDO && (yaCargado + 1) > this.TopeStockTalle(talleEscaneado)) {
            this.Notificaciones.Warn(this.MensajeSinStock(talleEscaneado));
            return;
          }

          tallesSeleccionados.push(talleEscaneado);
          tallesSeleccionados[0].cantAgregar = 1;
        }
      }

      tallesSeleccionados.forEach((talleSel: any) => {
        const cantidad = talleSel.cantAgregar ?? 0;
        // `talleSel.precio` es el precio de catálogo (el de Consumidor Final, sin
        // ajustes) - el descuento de lista ya no se hornea acá (ago-2026, ver
        // AplicarDescuentoDeLista más abajo). Antes esto pisaba `precio` con
        // `calcularPrecioCliente(precio, idListaPrecio)`. Para mayorista con lista
        // propia/Lista 3.0, Y con Factura A/B seleccionada, SÍ hace falta sumarle el 21%
        // de IVA acá (ver PrecioItemSegunComprobante) - a diferencia del descuento, el
        // ajuste de IVA no es lo mismo para todas las listas/comprobantes.
        const precio = this.PrecioItemSegunComprobante(talleSel.precio, this.productoSeleccionado);

        // Ver si ya existe ese producto con ese precio en el detalle
        let existente = this.productosFactura.find(
          (p: ProductosFactura) =>
            p.idProducto === this.productoSeleccionado.id && p.unitario === precio
        );

        if (existente) {
          // Sumar cantidad y total
          existente.cantidad = (existente.cantidad ?? 0) + cantidad;
          existente.total = (existente.unitario ?? 0) * (existente.cantidad ?? 0);
          existente.totalMostrar = existente.total;

          // Asignar cantidad a tX
          this.AsignarTalle(existente, talleSel.talle, cantidad, talleSel.idLineaTalle);

          // Agregar el talle si no estaba ya en tallesSeleccionados
          const tallesExistentes = existente.tallesSeleccionados ? existente.tallesSeleccionados.split(",").map(t => t.trim()) : [];
          if (!tallesExistentes.includes(talleSel.talle)) {
            tallesExistentes.push(talleSel.talle);
            existente.tallesSeleccionados = tallesExistentes.join(", ");
          }
        } else {
          console.log(this.productoSeleccionado);
          // Crear nueva línea de producto
          const nuevo = new ProductosFactura({
            idProducto: this.productoSeleccionado.id,
            codProducto: this.productoSeleccionado.codigo,
            nomProducto: this.productoSeleccionado.nombre,
            topeDescuento: this.productoSeleccionado.topeDescuento,
            talles: this.productoSeleccionado.talles,
            idColor: this.productoSeleccionado.color!.id,
            color: this.productoSeleccionado.color!.descripcion,
            hexa: this.productoSeleccionado.color!.hexa,
            idLineaTalle: talleSel.idLineaTalle,
            cantidad: cantidad,
            precio: talleSel.precio,
            unitario: precio,
            total: precio * cantidad,
            precioMostrar: precio,
            totalMostrar: precio * cantidad,
            tallesSeleccionados: talleSel.talle
          });

          console.log('Agregando nuevo producto a la factura:', nuevo);

          // Precarga (o fuerza) el % de descuento según la lista del cliente - ver
          // AplicarDescuentoDeLista. Sin cliente seleccionado, no hace nada.
          this.AplicarDescuentoDeLista(nuevo, this.clienteSeleccionado?.idListaPrecio);

          // Asignar cantidad a tX
          this.AsignarTalle(nuevo, talleSel.talle, cantidad, talleSel.idLineaTalle);
          this.productosFactura.push(nuevo);

        }
      });

      this.OrdenarProductosPorLineaTalle();
    }

    this.CalcularTotalGeneral();
    this.productoSeleccionado = new Producto();
    this.formProductos.reset();
    setTimeout(() => {
        if (this.tablaProductos) this.tablaProductos.editingCell = null;
        // inputCodigo no existe en el flujo de Presupuesto (el input de código de
        // barras no se renderiza para ese proceso, ver template línea ~170).
        if (this.inputCodigo) this.inputCodigo.nativeElement.focus();
    }, 0);
  }

  // Deshabilitado (01-jul-2026): sumaba 21% al precio mostrado en esta celda según
  // TipoComprobanteControl/EsMayoristaConListaPropia, desalineado con producto.total (que nunca
  // reflejó este ajuste) y sin uso real detectado - nadie lo había reportado. Se deja la función
  // (no se toca el template) por si en el futuro hace falta retomar la distinción neto/bruto acá,
  // pero por ahora se muestra el precio tal cual está guardado.
  getPrecioMostrado(precioBase: number): number {
    return precioBase;
  }

  AsignarTalle(productoFactura: ProductosFactura, talle: string, cantidad: number, idLineaTalle: number) {
    const linea = this.lineasTalles.find(l => l.id === idLineaTalle);
    if (!linea) return;

    const index = linea.talles!.indexOf(talle);
    if (index === -1) return;

    const campo = `t${index + 1}` as keyof ProductosFactura;
    (productoFactura as any)[campo] = ((productoFactura as any)[campo] ?? 0) + cantidad;
  }

  // Talles reales (en el mismo orden posicional que t1..t10) de la línea de talle de un producto.
  // t1..t10 son posiciones dentro de la escala propia de cada línea (ver AsignarTalle), no "XS..6XL"
  // fijo. Se usa en el groupheader de la tabla de Productos para mostrar el talle real de cada
  // columna cuando se agrupa por idLineaTalle, en vez del header fijo de TALLES_ESTANDAR.
  ObtenerTallesDeLinea(idLineaTalle?: number): string[] {
    return this.lineasTalles.find(l => l.id === idLineaTalle)?.talles ?? [];
  }

  // Mantiene productosFactura agrupado de forma contigua por idLineaTalle. rowGroupMode="subheader"
  // de PrimeNG no agrupa los datos por sí mismo: solo dibuja un subheader cada vez que cambia el
  // valor de groupRowsBy entre filas adyacentes, así que si dos filas de la misma línea no quedan
  // contiguas se ven como dos grupos separados. Sort estable: no altera el orden de carga dentro
  // de cada línea, solo el orden relativo entre líneas distintas.
  // Reasigna una NUEVA referencia de array (no sort in-place). p-table de PrimeNG solo
  // re-evalúa su lógica de sort/groupRowsBy dentro de ngOnChanges, que Angular dispara
  // únicamente cuando cambia la referencia del [value] vinculado. Mutar productosFactura
  // in-place (push + sort sobre el mismo array) deja esa recomputación interna "stale"
  // tras el primer bind, aunque el *ngFor de las filas siga viendo los datos nuevos.
  private OrdenarProductosPorLineaTalle() {
    this.productosFactura = [...this.productosFactura].sort((a, b) => (a.idLineaTalle ?? 0) - (b.idLineaTalle ?? 0));
  }

  // Detecta si la fila en rowIndex es la "continuación" de la misma variante (idProducto +
  // idColor) que la fila anterior. Pasa cuando un producto tiene precios distintos entre
  // talles de una misma línea (ver AgregarProducto: agrupa por precio, no solo por producto)
  // y termina partido en 2+ filas. Se usa solo para no repetir Código/Nombre/Color en la
  // grilla, así el operador ve claramente que es el mismo producto y no un duplicado/bug.
  EsContinuacionMismoProducto(rowIndex: number): boolean {
    if (rowIndex <= 0) return false;
    const anterior = this.productosFactura[rowIndex - 1];
    const actual = this.productosFactura[rowIndex];
    return !!anterior && !!actual
      && anterior.idProducto === actual.idProducto
      && anterior.idColor === actual.idColor;
  }

  // Complemento de EsContinuacionMismoProducto: true si la fila SIGUIENTE es la continuación
  // de esta. Se usa para sacarle el border-bottom a esta fila (la línea visible entre ambas
  // filas es el border-bottom de la de arriba, con border-collapse -no alcanza con sacarle
  // el border-top solo a la fila de abajo).
  PrecedeContinuacion(rowIndex: number): boolean {
    const actual = this.productosFactura[rowIndex];
    const siguiente = this.productosFactura[rowIndex + 1];
    return !!actual && !!siguiente
      && actual.idProducto === siguiente.idProducto
      && actual.idColor === siguiente.idColor;
  }

  ActualizarCantidad(producto: any, field: string, event: any) {
    const input = event.target as HTMLInputElement;

    // Facturando un presupuesto las cantidades tampoco se tocan. Se revierte el valor
    // en el input para que la grilla no quede mostrando algo distinto del modelo.
    if (this.itemsBloqueadosPorRelacion) {
      input.value = producto[field];
      this.Notificaciones.Warn("Las cantidades vienen del presupuesto y no se pueden modificar.");
      return;
    }

    const value = Number(input.value) || 0;

    const talleReal = this.ObtenerTalleDesdeField(producto, field);
    if (!talleReal) return;

    const talleEncontrado = producto.talles.find((t: any) => t.talle === talleReal);
    if (!talleEncontrado) {
      this.Notificaciones.Warn(
        `No está habilitado el talle ${talleReal} para el producto ${producto.nomProducto}.`
      );
      return;
    }

    if (talleEncontrado.precio !== producto.precio) {
      this.Notificaciones.Warn(
        'No coincide el precio del talle con el unitario del producto.'
      );
      return;
    }

    if (
      this.ProcesoControl.id !== ID_PROCESO.PEDIDO &&
      value > this.TopeStockTalle(talleEncontrado)
    ) {
      this.Notificaciones.Warn(this.MensajeSinStock(talleEncontrado));
      input.value = producto[field];
      return;
    }

    producto[field] = value;

    this.AgregarTalleSeleccionado(producto, talleReal);
    this.RecalcularProducto(producto);
  }

  private ObtenerTalleDesdeField(producto: any, field: string): string | null {
    if (producto[field] !== undefined) {
      return this.ObtenerTalleReal(field, producto);
    }

    const linea = this.lineasTalles.find(l => l.id === producto.idLineaTalle);
    if (!linea) return null;

    const index = parseInt(field.replace('t', '')) - 1;
    return linea.talles?.[index] ?? null;
  }

  private AgregarTalleSeleccionado(producto: any, talle: string) {
    const talles = producto.tallesSeleccionados
      ? producto.tallesSeleccionados.split(',').map((t: string) => t.trim())
      : [];

    if (!talles.includes(talle)) {
      talles.push(talle);
      producto.tallesSeleccionados = talles.join(', ');
    }
  }

  private RecalcularProducto(producto: any) {
    producto.cantidad = Array.from({ length: MAX_TALLES }, (_, i) => producto[`t${i + 1}`] || 0)
      .reduce((a, b) => a + b, 0);

    producto.total = producto.cantidad * producto.unitario;
    this.CalcularTotalGeneral();
  }


  ActualizarValoresPresupuesto(producto: any, event: any, tipo: 'cantidad' | 'precio') {
    const input = event.target as HTMLInputElement;
    const value = this.globalesService.EstandarizarDecimal(input.value);
    if(value <= 0) return;

    if(tipo === 'cantidad')
      producto.cantidad = value;

    if(tipo === 'precio'){
      // Edición manual: se toma el valor tal cual lo tipeó el usuario, SIN pasar por
      // PrecioItemSegunComprobante - es una edición explícita del precio final de la
      // línea, mismo criterio que descuentoManual (ver ActualizarDescuentoManual): si el
      // usuario ya lo tocó a mano, no se lo pisa con ningún cálculo automático. Por eso
      // RecalcularPreciosSegunComprobante respeta precioEditadoManualmente (seteado 2
      // líneas más abajo) y no lo pisa si cambia el comprobante después.
      producto.unitario = value;
      // Marca el ítem como editado a mano para que los recálculos automáticos de precio
      // (cambio de cliente / tipo de comprobante, ver CambioTipoComprobante, SeleccionarCliente,
      // PrepararFacturacionCliente) no lo pisen. producto.precio (precio de lista) no se toca acá:
      // sigue siendo el ancla que viaja al backend como precioLista.
      producto.precioEditadoManualmente = true;
    }

    producto.total = producto.cantidad * producto.unitario;
    this.CalcularTotalGeneral();
  }

  // Descuento (%) tipeado a mano en la columna "Desc. %" de un ítem puntual (producto o
  // servicio) - alternativa al descuento general de cabecera, mutuamente excluyente con
  // él (ver hayDescuentoPorItem/DescuentoBaseDe). Mismo patrón que ActualizarValoresPresupuesto
  // (p-cellEditor + EstandarizarDecimal), pero clampeando siempre contra el tope de catálogo
  // del ítem en vez de contra 0.
  ActualizarDescuentoManual(item: ProductosFactura | ServiciosFactura, event: any) {
    if (this.itemsDescuentoSoloLectura) {
      this.Notificaciones.Warn(this.itemsDescuentoBloqueadoPorRelacion
        ? "El descuento viene pactado del documento relacionado y no se puede modificar acá."
        : "No puedes editar los ítems de una venta ya guardada.");
      return;
    }
    if ((parseFloat(this.DescuentoControl) || 0) > 0) {
      this.Notificaciones.Warn("Ya hay un descuento general aplicado. Para usar descuento por ítem, primero poné el descuento general en 0.");
      return;
    }

    const input = event.target as HTMLInputElement;
    this.AsignarDescuentoManual(item, this.globalesService.EstandarizarDecimal(input.value));
  }

  // Aplica un % de descuento por ítem respetando tope de catálogo y rango de la lista editable.
  // Compartido por la columna "Desc. %" y, en Presupuesto, por la columna "Unitario"
  // (ActualizarUnitarioNeto): las dos son la misma información vista de dos formas.
  private AsignarDescuentoManual(item: ProductosFactura | ServiciosFactura, valorInicial: number) {
    let value = valorInicial;
    if (value < 0) value = 0;

    const tope = this.TopeDescuentoDe(item);
    if (value > tope) {
      const nombre = (item as any).nomProducto ?? (item as any).nomServicio ?? 'este ítem';
      this.Notificaciones.Warn(`El descuento máximo para ${nombre} es ${tope}%.`);
      value = tope;
    }

    // Lista de precio editable (hoy Lista 3.0): el % se mueve dentro de un rango
    // parametrizable (descuentoListaEditableMin/Max), además del tope de catálogo de
    // arriba - manda siempre lo más restrictivo. El mínimo de la lista nunca puede
    // forzar un valor por encima del tope del producto puntual (ej. tope catálogo 5%
    // con mínimo de lista 10%: gana el tope, el ítem queda en 5%, no en 10%).
    if (listaPrecioEditablePorItem(this.clienteSeleccionado?.idListaPrecio)) {
      const maxEfectivo = Math.min(this.descuentoListaEditableMax, tope);
      const minEfectivo = Math.min(this.descuentoListaEditableMin, tope);

      if (value > maxEfectivo) {
        this.Notificaciones.Warn(`El descuento máximo para este ítem es ${maxEfectivo}%.`);
        value = maxEfectivo;
      }
      if (value < minEfectivo) {
        this.Notificaciones.Warn(`El descuento mínimo para este ítem es ${minEfectivo}%.`);
        value = minEfectivo;
      }
      item.descuentoManual = value;
    } else {
      item.descuentoManual = value > 0 ? value : undefined;
    }

    this.CalcularTotalGeneral();
    this.SincronizarBloqueoDescuentoGeneral();
  }

  // Presupuesto: precio unitario NETO = sugerido (unitario, solo lectura) menos el descuento que
  // efectivamente se aplica al ítem (por ítem o general, con su tope). Es derivado: no se persiste,
  // lo que se guarda sigue siendo unitario + importeDescuento.
  UnitarioNeto(item: ProductosFactura): number {
    const general = parseFloat(this.DescuentoControl) || 0;
    const desc = Math.min(this.DescuentoBaseDe(item, general), this.TopeDescuentoDe(item));
    return Math.round((item.unitario ?? 0) * (1 - desc / 100) * 100) / 100;
  }

  // Edición del Unitario neto en Presupuesto: el % de descuento se adapta (sugerido fijo). No puede
  // superar al sugerido (decisión: descuento >= 0). Mismas reglas/bloqueos que la columna "Desc. %".
  ActualizarUnitarioNeto(item: ProductosFactura, event: any) {
    if (this.itemsDescuentoSoloLectura) {
      this.Notificaciones.Warn(this.itemsDescuentoBloqueadoPorRelacion
        ? "El descuento viene pactado del documento relacionado y no se puede modificar acá."
        : "No puedes editar los ítems de una venta ya guardada.");
      return;
    }
    if ((parseFloat(this.DescuentoControl) || 0) > 0) {
      this.Notificaciones.Warn("Ya hay un descuento general aplicado. Para usar descuento por ítem, primero poné el descuento general en 0.");
      return;
    }

    const sugerido = item.unitario ?? 0;
    if (sugerido <= 0) return;

    const input = event.target as HTMLInputElement;
    let neto = this.globalesService.EstandarizarDecimal(input.value);
    if (!(neto > 0)) return;

    if (neto > sugerido) {
      this.Notificaciones.Warn(`El unitario no puede superar el precio sugerido ($${sugerido}).`);
      neto = sugerido;
    }

    this.AsignarDescuentoManual(item, Math.round((1 - neto / sugerido) * 100 * 1e6) / 1e6);
  }

  // Habilita/deshabilita en vivo el FormControl 'descuento' de cabecera según
  // hayDescuentoPorItem. Hace falta llamarlo explícito (no alcanza con el [disabled] del
  // template): Angular reactive forms resuelve el disabled real de un control con
  // formControlName por su propio estado (.enable()/.disable()), no por el binding de
  // atributo del host - el resto de este archivo (AplicarDescuentoRelacionado,
  // CompletarCampos) ya lo hacía así por el mismo motivo. Sin este método, cargar un
  // descuento manual en un ítem no bloqueaba el campo "Descuento" general aunque el
  // template mostrara [disabled]="... || hayDescuentoPorItem" (bug reportado, ago-2026).
  // Se llama después de tocar productosFactura/serviciosFactura (ActualizarDescuentoManual,
  // EliminarItem), nunca desde el propio control de cabecera - ese lado ya funciona con el
  // *ngIf simple de la columna "Desc. %" (sin formControlName, sin este problema).
  private SincronizarBloqueoDescuentoGeneral(): void {
    if (this.hayDescuentoPorItem || this.listaBloqueaDescuentoGeneral || this.esEntregaSinCargo) {
      this.formFacturacion.get('descuento')?.disable();
      this.formFacturacion.get('tDescuento')?.disable();
    } else {
      this.formFacturacion.get('descuento')?.enable();
      this.formFacturacion.get('tDescuento')?.enable();
    }
  }

  // Entrega sin cargo: deja la venta lista para valorizarse a precio de lista y sin cobro. Se llama al
  // elegir el proceso (SetearTitulo) y al cargar la Nota de Empaque relacionada, que trae su propio
  // descuento general (AplicarDescuentoRelacionado). El backend vuelve a forzar estos valores.
  private PrepararEntregaSinCargo(): void {
    this.pagosFactura = [];
    this.formFacturacion.get('descuento')?.setValue(0);
    this.formFacturacion.get('ajuste')?.setValue(false);
    this.redondeo.setValue('');
    this.SincronizarBloqueoDescuentoGeneral();
    this.CalcularTotalGeneral();
  }

  // Reglas de la ESC que se pueden chequear en pantalla antes de guardar/facturar. La Nota de Empaque es opcional
  // (dic-2026): ESC y Obsequio se pueden emitir directo; si se relaciona una NE, el backend valida cliente e ítems.
  private ValidarEntregaSinCargo(): boolean {
    const nombre = this.esObsequio ? 'Un obsequio' : 'Una entrega sin cargo';
    if (!this.clienteSeleccionado) {
      this.Notificaciones.Warn(`${nombre} necesita un cliente.`);
      return false;
    }
    if (this.esObsequio) {
      if (!(this.formGenerales.get('observacion')?.value ?? '').trim()) {
        this.Notificaciones.Warn("Indicá la observación del obsequio (qué se regala y por qué).");
        this.formGenerales.get('observacion')?.markAsTouched();
        return false;
      }
      return true;
    }
    if (!this.formGenerales.get('motivoEntrega')?.value) {
      this.Notificaciones.Warn("Indicá el motivo de la entrega sin cargo.");
      this.formGenerales.get('motivoEntrega')?.markAsTouched();
      return false;
    }
    return true;
  }

  // Respuesta a "¿Es una entrega sin cargo?" (dic-2026). SÍ fuerza el proceso ESC (que ya no está en el selector);
  // NO vuelve al proceso que había antes; null (se destildó el botón) borra la respuesta.
  ResponderEntregaSinCargo(valor: 'SI' | 'NO' | null): void {
    if (valor == null) { this.ReiniciarRespuestaEntregaSinCargo(); return; }
    if (valor === 'SI') {
      const esc = this.procesos.find(p => p.id === ID_PROCESO.ENTREGA_SIN_CARGO);
      if (!esc) { this.Notificaciones.Error("No se encontró el proceso Entrega sin cargo."); return; }
      if (!this.esEntregaSinCargo) this.procesoAntesDeEntrega = this.ProcesoControl;
      this.CambiarProcesoSinSelector(esc);
    } else if (this.esEntregaSinCargo) {
      this.CambiarProcesoSinSelector(this.procesoAntesDeEntrega ?? this.ProcesoPorDefecto());
      this.procesoAntesDeEntrega = null;
    }
    this.respuestaEntregaSinCargo = valor;
    this.idClienteRespuestaEntrega = this.clienteSeleccionado?.id ?? null;
    this.preguntaEntregaSinResponder = false;
  }

  private ReiniciarRespuestaEntregaSinCargo(): void {
    if (this.esEntregaSinCargo) this.CambiarProcesoSinSelector(this.procesoAntesDeEntrega ?? this.ProcesoPorDefecto());
    this.respuestaEntregaSinCargo = null;
    this.preguntaEntregaSinResponder = false;
    this.procesoAntesDeEntrega = null;
    this.idClienteRespuestaEntrega = null;
  }

  // El setValue programático no dispara el (onChange) del selector de proceso, por eso se llama SetearTitulo()
  // a mano. SetearTitulo pisa la empresa con la primera de la lista en una venta nueva: se restaura para no
  // perder la que trae una NE (empresa y comprobante precargados).
  private CambiarProcesoSinSelector(proceso: ProcesoVenta | undefined): void {
    if (!proceso) return;
    const empresa = this.formFacturacion.get('empresa')?.value;
    this.formGenerales.get('proceso')?.setValue(proceso);
    this.SetearTitulo();
    if (empresa != null) this.formFacturacion.get('empresa')?.setValue(empresa);
    this.CargarAdelantosDisponibles();
  }

  // Un cliente Embajador / Acuerdo no puede facturar ni cotizar sin decidir si es una entrega sin cargo.
  private ValidarRespuestaEntregaSinCargo(): boolean {
    if (!this.mostrarPreguntaEntregaSinCargo || this.respuestaEntregaSinCargo !== null) return true;
    this.preguntaEntregaSinResponder = true;
    this.Notificaciones.Warn("Tenés que indicar si es una entrega sin cargo.");
    return false;
  }

  ObtenerTalleReal(tx: string, objeto: any): string | null {
    const talles = objeto.tallesSeleccionados.split(',').map(t => t.trim());
    const clavesConValor = Object.keys(objeto)
    .filter(k => /^t\d+$/.test(k) && objeto[k] != null && objeto[k] !== undefined)
    .sort((a,b) => Number(a.replace('t','')) - Number(b.replace('t','')));
    const index = clavesConValor.indexOf(tx);
    return talles[index] ?? null;
  }
  //#endregion

  //#region SERVICIOS VENTA
  FiltrarServicios(event: any) {
    const query = event.query.toLowerCase();
    this.serviciosFiltrado = this.servicios.filter(c => {
      const nombre = c.descripcion!.toLowerCase();
      const codigo = c.codigo!.toLowerCase();
      return nombre.includes(query) || codigo.includes(query);
    });
  }

  AgregarServicio() {
    if (this.itemsSoloLectura) {
      this.Notificaciones.Warn(this.itemsBloqueadosPorRelacion
        ? "Los servicios vienen del presupuesto y no se pueden modificar. Si hay que cambiar algo, corregí el presupuesto antes de relacionarlo."
        : "No puedes editar los ítems de una venta ya guardada.");
      return;
    }
    if (estadoVenta.esFacturado(this.venta.estado as EstadoVenta)) {
      this.Notificaciones.Warn("No puedes editar una venta en estado facturada.");
      return;
    }
    if (estadoVenta.esAsociado(this.venta.estado as EstadoVenta)) {
      this.Notificaciones.Warn("No puedes editar un presupuesto en estado asociado.");
      return;
    }

    const seleccionado = this.formServicios.get('servicio')?.value;
    // Sin esto, seleccionado.id explota si el control quedó en null (p.ej.
    // después de formServicios.reset() al confirmar el servicio anterior, si
    // se clickea "Confirmar Servicio" sin volver a elegir uno de la lista).
    // El error no se veía en pantalla - quedaba como si el botón no hiciera nada.
    if (!seleccionado?.id) {
      this.Notificaciones.Warn("Seleccioná un servicio de la lista.");
      return;
    }

    const nuevoServicio:ServiciosFactura = new ServiciosFactura();
    nuevoServicio.idServicio = seleccionado.id;
    nuevoServicio.codServicio = seleccionado.codigo;
    nuevoServicio.nomServicio = seleccionado.descripcion;
    nuevoServicio.cantidad = this.formServicios.get('cantidad')?.value || 1;
    // precio: ancla sin ajustes (igual que ProductosFactura.precio, ver
    // MarcarPreciosEditados). unitario: lo que se muestra/usa según comprobante+lista -
    // ver PrecioItemSegunComprobante/RecalcularPreciosSegunComprobante.
    nuevoServicio.precio = this.globalesService.EstandarizarDecimal(this.formServicios.get('precio')?.value ?? '');
    // topeDescuento ANTES del precio: PrecioItemSegunComprobante lo usa para topear el % de
    // una lista fija (oct-2026).
    nuevoServicio.topeDescuento = seleccionado.topeDescuento;
    nuevoServicio.unitario = this.PrecioItemSegunComprobante(nuevoServicio.precio ?? 0, nuevoServicio);
    if(nuevoServicio.unitario === 0){
      nuevoServicio.precio = seleccionado.sugerido;
      nuevoServicio.unitario = this.PrecioItemSegunComprobante(nuevoServicio.precio ?? 0, nuevoServicio);
    }
    nuevoServicio.total = nuevoServicio.cantidad! * nuevoServicio.unitario!;

    // Reasignar referencia: p-table no detecta la fila nueva si se muta el
    // array in-place (mismo problema que en productos, ver AgregarProducto).
    this.serviciosFactura = [...this.serviciosFactura, nuevoServicio];
    this.CalcularTotalGeneral();
    this.formServicios.reset();
  }
  //#endregion

  //#region PAGOS
  AgregarPagoContado(){
    if(this.totales.aPagar == 0) return;
    const nuevoPago = new PagosFactura();
    const seleccionado = this.metodoEfectivo ?? this.metodosPago[0];
    nuevoPago.idMetodo = seleccionado.id;
    nuevoPago.metodo = seleccionado.descripcion;
    nuevoPago.tipo = seleccionado.tipo;
    nuevoPago.monto = this.totales.aPagar;
    this.pagosFactura.push(nuevoPago);
  }

  AgregarPagoAFavor() {
    if (this.totales.aPagar === 0) return;

    const metodo = this.metodosPago.find(x => x.tipo === TIPO_METODO_PAGO.SALDO_FAVOR)!;
    this.saldoAplicado = Math.min(this.saldoAFavor, this.totales.aPagar);

    this.pagosFactura.push(new PagosFactura({
      idMetodo: metodo.id,
      metodo:   metodo.descripcion,
      tipo:     metodo.tipo,
      monto:    this.saldoAplicado,
    }));

    this.aplicaSaldoAFavor = true;
    this.CalcularTotalGeneral();
  }

  AgregarPago() {
    if (this.formPagos.invalid) return;

    const montoIngresado = this.formPagos.get('monto')?.value;
    const montoFinal = montoIngresado
      ? this.globalesService.EstandarizarDecimal(montoIngresado)
      : this.montoRestante;

    if (montoFinal <= 0) return;

    if (montoFinal > this.montoRestante) {
      this.Notificaciones.Warn(
        "La entrega por pago no puede superar el total a pagar."
      );
      return;
    }

    const seleccionado: MetodoPago = this.formPagos.get('metodo')?.value;

    const nuevoPago = new PagosFactura();
    nuevoPago.idMetodo = seleccionado.id;
    nuevoPago.metodo   = seleccionado.descripcion;
    nuevoPago.tipo     = seleccionado.tipo;
    nuevoPago.monto    = montoFinal;

    // CHEQUE: abrir diálogo antes de confirmar el pago
    if (seleccionado.tipo === TIPO_METODO_PAGO.CHEQUE) {
      this._pagoAgregarPendiente = nuevoPago;
      this.dialogChequeImporte   = montoFinal;
      this.dialogChequeVisible   = true;
      return; // espera confirmación del diálogo
    }

    this.pagosFactura.push(nuevoPago);
    this.formPagos.reset();
  }

  onChequeConfirmado(datos: DatosCheque): void {
    if (this._editarChequeIndex >= 0) {
      // Modo edición: actualizar cheque existente
      this.pagosFactura[this._editarChequeIndex].cheque = datos;
      this._editarChequeIndex = -1;
    } else if (this._pagoAgregarPendiente) {
      // Modo alta: agregar nuevo pago
      this._pagoAgregarPendiente.cheque = datos;
      this.pagosFactura.push(this._pagoAgregarPendiente);
      this._pagoAgregarPendiente = null;
      this.formPagos.reset();
    }
    this.dialogChequeDatos = null;
  }

  onChequeCancelado(): void {
    // El usuario canceló — no se agrega/edita el pago
    this._pagoAgregarPendiente = null;
    this._editarChequeIndex    = -1;
    this.dialogChequeDatos     = null;
  }

  EditarCheque(rowIndex: number): void {
    const pago = this.pagosFactura[rowIndex];
    if (!pago?.cheque) return;
    this._editarChequeIndex  = rowIndex;
    this.dialogChequeDatos   = pago.cheque;
    this.dialogChequeImporte = pago.monto ?? 0;
    this.dialogChequeVisible = true;
  }
  //#endregion

  //#region GUARDAR Y FACTURAR
  // Al tildar/destildar "Sin productos o servicios" se limpia lo cargado en el modo que se
  // oculta, para no arrastrar datos de uno al otro. El descuento general se fuerza a 0: el
  // adelanto es un importe pactado, el descuento no aplica (y la línea además va con
  // topeDescuento = 0, ver ActualizarAdelanto).
  ToggleAdelanto(): void {
    this.productosFactura = [];
    this.serviciosFactura = [];
    this.formAdelanto.reset();
    if (this.adelantoSinProductos) this.formFacturacion.get('descuento')?.setValue(0);
    this.CalcularTotalGeneral();
  }

  AdelantoValido(): boolean {
    const motivo = this.formAdelanto.get('motivo')?.value;
    const total = this.globalesService.EstandarizarDecimal(this.formAdelanto.get('total')?.value ?? '');
    return !!motivo && total > 0;
  }

  // Arma (o limpia) la única línea del adelanto a partir de motivo + total. tipoItem
  // PRESUPUESTO => no mueve stock ni valida talles (ver InsertProductoVenta/ActualizarInventario
  // en el backend); topeDescuento 0 y precioEditadoManualmente evitan que el descuento general,
  // el descuento de lista o el recálculo por comprobante (RecalcularPreciosSegunComprobante)
  // toquen el importe tipeado. Para A/B el importe es el TOTAL con IVA incluido (mismo criterio
  // que cualquier línea: neto/IVA se derivan en recalcularTotales).
  ActualizarAdelanto(): void {
    if (!this.AdelantoValido()) {
      this.productosFactura = [];
    } else {
      const motivo = this.formAdelanto.get('motivo')?.value as string;
      const total = Number(this.globalesService.EstandarizarDecimal(this.formAdelanto.get('total')?.value ?? '').toFixed(2));
      const linea = new ProductosFactura({
        idProducto: null,
        tipoItem: TIPO_ITEM.PRESUPUESTO,
        descripcion: motivo,
        nomProducto: motivo,
        cantidad: 1,
        precio: total,
        precioMostrar: total,
        unitario: total,
        total: total,
        totalMostrar: total,
        descuentoAplicado: 0,
        importeDescuento: 0,
        topeDescuento: 0,
        tallesSeleccionados: '',
      });
      linea.precioEditadoManualmente = true;
      this.productosFactura = [linea];
    }
    this.CalcularTotalGeneral();
  }

  Guardar(factura?:FacturaVenta, finalizando:boolean = false){
    // F4.2 - HANDOFF blindaje facturacion y logs. Un `factura` Aprobado CON idVenta
    // viene de /ventas/emitir: el backend YA persistio la venta (alta o modificacion,
    // segun `modificando`) en la misma transaccion que pidio el CAE. Volver a llamar
    // a Agregar()/Modificar() acá duplicaría el alta. El camino de Cotización sigue
    // intacto más abajo (factura.estado === 'Cotizacion', sin idVenta, nunca pasó por
    // /emitir) y también el guardado sin facturar (factura undefined).
    if (factura && factura.estado === ESTADO_VENTA.APROBADO && factura.idVenta) {
      this.venta.factura = factura;
      this.venta.estado = ESTADO_VENTA.FACTURADA;
      this.venta.id = Number(factura.idVenta);
      this.Notificaciones.Success(
        !this.modificando ? "Se guardaron los cambios y se facturó correctamente" : "Venta actualizada y facturada correctamente"
      );
      this.MostrarComprobanteGuardado(this.venta.id);
      this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado);
      return;
    }

    if (this.modificando) {
      if (estadoVenta.esFacturado(this.venta.estado as EstadoVenta)) {
        this.Notificaciones.Warn("No puedes editar una venta en estado facturada.");
        return;
      }
      if (estadoVenta.esAsociado(this.venta.estado as EstadoVenta)) {
        this.Notificaciones.Warn("No puedes editar un presupuesto en estado asociado.");
        return;
      }
    }

    this.markFormTouched(this.formGenerales);
    const validarFacturacion = this.tipo === 'factura';

    if (validarFacturacion) {
      this.markFormTouched(this.formFacturacion);
    } else {
      // tipo === 'pre': formFacturacion no se valida entero (empresa/tComprobante no
      // aplican acá), pero el control de descuento sí tiene sus propios Validators
      // (min 0/max 100, ver ArmarFormularios) y hay que respetarlos igual. Si vino
      // bloqueado por una relación (ver CompletarCampos/ConfirmarFacturacionRelacionado),
      // Angular ya lo excluye de la validación por estar disabled - nada que chequear.
      this.formFacturacion.get('descuento')?.markAsTouched();
    }

    if (!this.clienteSeleccionado) {
      this.Notificaciones.Warn("Seleccioná un cliente antes de guardar.");
      this.formGenerales.get('cliente')?.markAsTouched();
      this.formGenerales.get('cliente')?.markAsDirty();
      return;
    }

    if (this.fechaEntregaObligatoria && !this.formGenerales.get('fechaEntrega')?.value) {
      this.Notificaciones.Warn("Ingresá la fecha de entrega.");
      this.formGenerales.get('fechaEntrega')?.markAsTouched();
      return;
    }

    if (this.esNotaEmpaque && !this.ValidarDatosFacturacionNota()) return;

    if (!this.ValidarRespuestaEntregaSinCargo()) return;

    if (this.esEntregaSinCargo && !this.ValidarEntregaSinCargo()) return;

    if (this.adelantoSinProductos && !this.AdelantoValido()) {
      this.Notificaciones.Warn("Elegí el motivo e ingresá el total del comprobante sin productos.");
      return;
    }

    if (!this.ValidarAdelantosAplicados()) return;

    if (this.esNotaEmpaque && this.resumenAdelantos?.excedido) {
      this.Notificaciones.Warn("Los adelantos vinculados superan el total estimado de la nota de empaque. Revisá la selección.");
      return;
    }

    const descuentoPreInvalido = !validarFacturacion && !!this.formFacturacion.get('descuento')?.invalid;

    const formularioInvalido =
      this.formGenerales.invalid ||
      (validarFacturacion && this.formFacturacion.invalid) ||
      descuentoPreInvalido;

    if (formularioInvalido) {
      this.Notificaciones.Warn("Falta completar datos obligatorios.");
      return;
    }

    this.ArmarObjetoVenta();
    if(factura && factura.estado === ESTADO_VENTA.APROBADO)
      this.venta.factura = factura;
      
    if(this.venta.factura)
      this.venta.estado = ESTADO_VENTA.FACTURADA;

    if(this.ProcesoControl.id == ID_PROCESO.COTIZACION || this.esEntregaSinCargo)
      this.venta.estado = ESTADO_VENTA.FINALIZADA;


    // Solo aplica a Factura/Cotización/NC/ND (tipo === 'factura'): Presupuesto/
    // Pedido/Nota de Empaque no muestran el formulario de pago (pagosFactura
    // siempre vacío).
    if (this.tipo === 'factura') {
      // Alta automática de CC: SOLO para el cliente cuya ficha ya lo define con
      // condición de pago Cuenta Corriente. Para cualquier otro cliente, vender a
      // cuenta corriente es una decisión manual del operador (agregar el método
      // "Cuenta Corriente" a mano) - no se le arma sola. El chequeo de
      // coincidencia de más abajo es lo que obliga a esa carga manual.
      if (!this.esEntregaSinCargo && this.clienteEsCuentaCorriente) {
        const pendiente = this.getSaldoPendiente;
        // ObtenerMetodosPago() de este componente (a diferencia del de
        // entrega-dinero.component.ts) no excluye CUENTA_CORRIENTE del combo, así
        // que el operador puede cargarla a mano como método de la venta. Como
        // getSaldoPendiente la excluye siempre del cálculo de "ya pagado" (por
        // diseño), "pendiente" da el total completo aunque ya haya una línea CC
        // manual - sin este chequeo, se agregaba una SEGUNDA línea CC por el mismo
        // importe y la deuda del cliente quedaba duplicada. Bug real: 2 ventas con
        // servicios/Factura C el 08/07/2026, corregido el mismo día.
        const yaTieneCuentaCorriente = this.pagosFactura.some(p => p.tipo === TIPO_METODO_PAGO.CUENTA_CORRIENTE);
        if (!this.pagoCompleto && pendiente > 0 && !yaTieneCuentaCorriente) {
          // Se busca el método "Cuenta Corriente" de la empresa actual por tipo,
          // no por METODO_PAGO.CUENTA_CORRIENTE (id fijo que solo es correcto
          // para la empresa 1) - con metodos_pago por empresa, ese id puede no
          // existir o pertenecer a otro método en otra empresa. Si no aparece
          // (dato faltante en metodos_pago para esta empresa), se cae al id fijo
          // como último recurso para no romper el alta, pero queda logueado.
          const metodoCC = this.metodoCuentaCorriente;
          if (!metodoCC) {
            console.warn(`No se encontró método CUENTA_CORRIENTE para la empresa actual - usando id fijo ${METODO_PAGO.CUENTA_CORRIENTE} como fallback.`);
          }
          this.venta.pagos.push(new PagosFactura({
            idMetodo: metodoCC?.id ?? METODO_PAGO.CUENTA_CORRIENTE,
            metodo:   metodoCC?.descripcion ?? "Cuenta Corriente",
            tipo:     TIPO_METODO_PAGO.CUENTA_CORRIENTE,
            monto:    pendiente,
          }));
        }
      }

      // Los métodos de pago se cargan en un momento dado, pero agregar/quitar un
      // producto o servicio, aplicar un descuento, cambiar el redondeo o el tipo
      // de comprobante recalculan el total (CalcularTotalGeneral) sin tocar los
      // montos ya cargados. Sin este chequeo se guardaba una venta con el total y
      // los pagos desincronizados, rompiendo la conciliación de caja. La regla es
      // la misma sin importar qué método(s) se hayan elegido (incluida una línea
      // de Cuenta Corriente cargada a mano) - lo único que exime la coincidencia
      // exacta es que el cliente tenga condición de pago Cuenta Corriente en su
      // ficha, caso en el que el bloque de arriba ya la deja saldada.
      //
      // Se salta cuando ya viene un `factura` (finalizando=true, llamado desde
      // GuardarFacturar): en ese punto el comprobante YA se emitió en ARCA/AFIP
      // -acción irreversible- así que bloquear el guardado dejaría una factura
      // fiscal sin registro en el sistema, un problema mucho peor que el
      // desajuste que se busca evitar. Para el flujo de Facturar, el mismo
      // chequeo se hace antes en ConfirmarFacturacion(), antes de emitir.
      if (!factura && !this.esEntregaSinCargo && !this.clienteEsCuentaCorriente && !this.pagosCoincidenConTotal) {
        const diferencia = Number((this.totalMetodosPagoCargados - this.totales.aPagar).toFixed(2));
        this.Notificaciones.Warn(
          diferencia > 0
            ? `Los métodos de pago superan el total en $${Math.abs(diferencia).toFixed(2)}. Corregí los montos antes de guardar.`
            : `Los métodos de pago no cubren el total. Falta $${Math.abs(diferencia).toFixed(2)}.`
        );
        return;
      }
    }

    if(!this.modificando){
      this.ventasService.Agregar(this.venta)
      .subscribe({
        next: (response) => {
          if (response) {
            if (!finalizando) {
              this.Notificaciones.Success(this.venta.proceso + " agregado/a correctamente");
              this.venta.id = parseInt(response);
              this.venta.hora = new Date().toLocaleTimeString('es-AR', { 
                hour: '2-digit', 
                minute: '2-digit', 
                hour12: false 
              });
              this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado);
            } else {
              this.Notificaciones.Success("Se guardaron los cambios y se facturó correctamente");
              this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado);
            }
          }
        },
        error: (err) => {
          this.venta.estado = "";
          this.Notificaciones.Error(err?.error?.message || "No se pudo guardar la venta.");
        }
      });
    }else{
      this.ventasService.Modificar(this.venta)
      .subscribe({
        next: (response) => {
          if(response){

            if(!finalizando){
              this.Notificaciones.Success(this.venta.proceso + " actualizado/a correctamente");
              this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado)
            }else{
              this.Notificaciones.Success("Venta actualizada y facturada correctamente");
              this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado)
            } 
          }   
        },
        error: (err) => {
          this.Notificaciones.Error(err?.error?.message || "No se pudo guardar la venta.");
        }
      });
    }
  }
  
  Cerrar(){
    if (
    this.venta.id === 0 && (
        (this.ProcesoControl?.id > 0 && this.clienteSeleccionado)
        || this.productosFactura.length > 0
    )
    ) {
      this.confirmationService.confirm({
        key: 'cerrarDialog',
        message: 'Si cierras ahora la ventana vas a perder los cambios no guardados. <br> ¿Estas seguro que deseas cerrar?',
        header: 'Confirmación',
        closable: true,
        closeOnEscape: true,
        icon: 'pi pi-exclamation-triangle',
        rejectButtonProps: {
            label: 'Cancelar',
            severity: 'secondary',
            outlined: true,
        },
        acceptButtonProps: {
            label: 'Aceptar',
        },
        accept: () => {
          this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado)
        },
        reject: () => {},
      });
    } else {
      this.router.navigateByUrl("/ventas?tipo=" + this.tipoListado)
    }
  }

  ConfirmarFacturacion(){
    this.markFormTouched(this.formGenerales);
    if(this.formGenerales.invalid){
      this.Notificaciones.Warn("Falta completar datos obligatorios.")
      return;
    } 

    this.markFormTouched(this.formFacturacion);
      if(this.formFacturacion.invalid) {
        this.Notificaciones.Warn("Falta completar datos obigatorios de facturación.")
        return;
      };

    // Cliente de alta rapida (Presupuesto) sin datos fiscales: se corta ANTES de pedir el CAE.
    if (this.esFacturaFiscal && this.datosFiscalesFaltantes.length > 0) {
      this.AvisarDatosFiscalesFaltantes();
      return;
    }

    if (!this.ValidarRespuestaEntregaSinCargo()) return;

    if (this.esEntregaSinCargo && !this.ValidarEntregaSinCargo()) return;

    if (this.adelantoSinProductos && !this.AdelantoValido()) {
      this.Notificaciones.Warn("Elegí el motivo e ingresá el total del comprobante sin productos.");
      return;
    }

    if (!this.ValidarAdelantosAplicados()) return;

    // Regla de coincidencia: la suma de los métodos de pago cargados tiene que
    // ser exactamente igual al total, sin importar qué método(s) se hayan
    // elegido (incluida una línea de Cuenta Corriente cargada a mano por el
    // operador para CUALQUIER cliente). Lo único que exime esto es que el
    // cliente tenga condición de pago Cuenta Corriente en su ficha - para ese
    // caso el saldo se autocompleta en Guardar() (después de emitir acá abajo).
    //
    // Va ANTES de emitir el comprobante en ARCA/AFIP (Facturar() del modal se
    // dispara después de este método): a diferencia del mismo chequeo en
    // Guardar() post-emisión, acá todavía no se generó nada irreversible, así
    // que sí corresponde cortar el flujo.
    // Cotización de cierre con adelantos (nov-2026): no hay importe a cobrar, no se exigen métodos de pago.
    const cierreSinSaldo = this.aplicaAdelantos && this.ProcesoControl?.id === ID_PROCESO.COTIZACION && this.totales.aPagar < 0.01;
    if (!this.esEntregaSinCargo && !this.clienteEsCuentaCorriente && !cierreSinSaldo) {
      if (this.pagosFactura.length == 0) {
        this.Notificaciones.Warn("No se registraron métodos de pago.");
        return;
      }
      if (!this.pagosCoincidenConTotal) {
        const diferencia = Number((this.totalMetodosPagoCargados - this.totales.aPagar).toFixed(2));
        this.Notificaciones.Warn(
          diferencia > 0
            ? `Los métodos de pago superan el total en $${Math.abs(diferencia).toFixed(2)}. Corregí los montos antes de facturar.`
            : `Los métodos de pago no cubren el total. Falta $${Math.abs(diferencia).toFixed(2)}. Si la venta es a cuenta corriente, agregá ese método de pago por la diferencia.`
        );
        return;
      }
    }

    // Chequeo preventivo de stock real contra la base (ver ValidarStockVenta en el
    // backend), justo antes de abrir el modal de Facturar - o sea, antes de pedir el
    // CAE a AFIP, que es el punto de no retorno fiscal. No reemplaza el chequeo con
    // lock que sigue en Guardar()/ActualizarInventario (esa es la garantia real contra
    // una condicion de carrera entre esta consulta y el guardado final); esto corta el
    // caso comun ANTES de facturar en vez de despues. Caso real que motivo esto:
    // Factura A PtoVenta 12 Nro 80 (sep-2026).
    this.ventasService.ValidarStockVenta(this.productosFactura, this.nroRelacionado, this.tipoRelacionado)
    .pipe(takeUntil(this.destroy$))
    .subscribe({
      next: () => this.AbrirModalFacturar(),
      error: (err) => {
        this.Notificaciones.Error(err?.error?.message || 'No hay stock suficiente para facturar. Revisa las cantidades cargadas.');
      }
    });
  }

  private AbrirModalFacturar(){
    const empresaSeleccionada = this.empresas.find(e => e.id == this.formFacturacion.get('empresa')?.value);
    this.objFacturar.total = Number((this.totales.general + (this.totales.ajusteTransferencia ?? 0)).toFixed(2));
    this.objFacturar.neto  = Number((this.totales.subtotal + (this.totales.ajusteTransferencia ?? 0)).toFixed(2));
    this.objFacturar.iva   = Number(this.totales.iva.toFixed(2));
    this.objFacturar.tipoComprobante = this.formFacturacion.get('tComprobante')?.value;
    this.objFacturar.tipoFacturaDesc = this.comprobantes.find(c => c.id == this.formFacturacion.get('tComprobante')?.value)?.descripcion;
    this.objFacturar.docNro = this.clienteSeleccionado!.documento;
    this.objFacturar.docTipo = this.clienteSeleccionado!.idTipoDocumento;
    this.objFacturar.docTipoDesc = this.clienteSeleccionado!.tipoDocumento;
    this.objFacturar.condReceptor = this.clienteSeleccionado!.idCondicionIva;
    this.objFacturar.condicion = this.clienteSeleccionado!.condicionIva;
    this.objFacturar.cliente = this.clienteSeleccionado!.nombre;
    this.objFacturar.empresa = empresaSeleccionada?.razonSocial;
    this.objFacturar.ptoVenta = empresaSeleccionada?.puntoVta;
    this.objFacturar.idEmpresa = this.formFacturacion.get('empresa')?.value;
    this.objFacturar.pagos = this.pagosFactura;
    this.objFacturar.saldoPendiente = this.getSaldoPendiente;
    // Entrega sin cargo: el modal no muestra pagos ni avisa de saldo a cuenta corriente.
    this.objFacturar.entregaSinCargo = this.esEntregaSinCargo;
    this.objFacturar.obsequio = this.esObsequio;
    if (this.esEntregaSinCargo) {
      this.objFacturar.pagos = [];
      this.objFacturar.saldoPendiente = 0;
    }

    // F4.2 - HANDOFF blindaje facturacion y logs. Armamos `this.venta` ACA (antes se
    // armaba recien en Guardar(), despues de cerrar el modal) porque /ventas/emitir
    // necesita la venta completa para persistirla en la MISMA transaccion que pide el
    // CAE - a diferencia del viejo Facturar()+Agregar()|Modificar(), ya no hay un
    // segundo paso donde armarla. Para Cotizacion (unico caso que no pasa por
    // /emitir, ver esCotizacion en facturar-venta.component) esto no cambia nada:
    // Guardar() vuelve a llamar a ArmarObjetoVenta() como siempre antes de persistir.
    this.ArmarObjetoVenta();
    if (this.objFacturar.tipoComprobante !== TIPO_COMPROBANTE.SIN_COMPROBANTE) {
      // Anticipa el estado final (igual que hacia Guardar() al recibir un factura
      // Aprobado): si el commit de /emitir no llega a pasar - CAE rechazado, timeout,
      // etc. - esta venta nunca se persiste. Guardamos el estado previo porque, a
      // diferencia de lo que decía este comentario antes, SÍ deja un dato inconsistente
      // en pantalla: los botones Guardar/Facturar leen venta.estado directo (ver HTML) y
      // quedaban bloqueados (Guardar) o sin bloquear (Facturar, bug real reportado) para
      // siempre tras un error recuperable. GuardarFacturar() lo revierte salvo que el
      // error sea COMPROBANTE_INCIERTO/COMPROBANTE_SIN_REGISTRAR (ahí el bloqueo es
      // intencional: ya existe un CAE real, no hay que permitir reintentar).
      this.estadoVentaAntesDeFacturar = this.venta.estado;
      this.venta.estado = ESTADO_VENTA.FACTURADA;
    }

    this.modalFacturarVisible = true;
  }

  GuardarFacturar(factura?:FacturaVenta){
    if(factura && (factura.estado == ESTADO_FACTURA.APROBADO || factura.estado == ESTADO_FACTURA.COTIZACION)){
      this.Guardar(factura, true);
    }else{
      // factura llega undefined cuando se cierra el modal con "Volver" (ver
      // facturar-venta.component.html: (click)="onHide()" sin pasar por Facturar()) -
      // ahí no hubo ningún intento de facturar, así que no corresponde el mensaje de
      // error, solo revertir la mutación optimista de AbrirModalFacturar().
      if (factura?.estado === "Error") {
        this.Notificaciones.Error("No se pudo realizar la facturación electrónica, consulte los registros.")
      }
      // No se facturó: la pestaña reservada para el comprobante no se va a usar.
      this.CerrarVentanaComprobante();

      // F4.2 fix (sep-2026) - ver comentario en AbrirModalFacturar(). Solo revertimos
      // si el error es recuperable (o si directamente no hubo intento, caso "Volver"):
      // factura.bloqueaReintento viene en true desde facturar-venta.component para
      // COMPROBANTE_INCIERTO/COMPROBANTE_SIN_REGISTRAR, los únicos casos donde ya puede
      // existir un CAE real emitido y no hay que dejar reintentar facturar esta venta.
      if (!factura?.bloqueaReintento) {
        this.venta.estado = this.estadoVentaAntesDeFacturar ?? this.venta.estado;
      }
    }

    this.modalFacturarVisible = false;
  }

  // "Confirmar y ver comprobante" (nov-2026): con la venta ya guardada y facturada, trae su versión persistida
  // y la muestra en la pestaña que se abrió al hacer clic. Mismo camino que "Ver Factura" del listado
  // (Obtener y ObtenerVenta arman el objeto con el mismo CompletarObjeto + PrepararPreciosVenta). Es
  // fire-and-forget a propósito: la pantalla navega al listado enseguida y no debe cancelarlo.
  private MostrarComprobanteGuardado(idVenta: number): void {
    const pidioVerlo = this.ventanaParaComprobante !== undefined;
    const ventana = this.ventanaParaComprobante ?? null;
    this.ventanaParaComprobante = undefined;
    if (!pidioVerlo) return;
    if (!ventana) {
      this.Notificaciones.Warn("El navegador bloqueó la pestaña del comprobante. Habilitá las ventanas emergentes o abrilo desde el listado.");
      return;
    }
    firstValueFrom(this.ventasService.ObtenerVenta(idVenta))
      .then(async (venta: any) => {
        PrepararPreciosVenta(venta);
        await this.facturaService.VerFactura(venta, ventana);
      })
      .catch(() => {
        ventana.close();
        this.Notificaciones.Warn("La venta se guardó, pero no se pudo abrir el comprobante. Podés verlo desde el listado.");
      });
  }

  private CerrarVentanaComprobante(): void {
    const ventana = this.ventanaParaComprobante;
    this.ventanaParaComprobante = undefined;
    if (ventana && !ventana.closed) ventana.close();
  }

  // Arma la línea persistible del recargo por transferencia (bug 1 del
  // HANDOFF-recargo-transferencia-10.md: hasta acá el 10% solo vivía como
  // recálculo client-side en 3 lugares distintos - vista previa, factura.service
  // y acá - y nunca llegaba a ventas_productos ni al neto que se manda a
  // facturar). Se arma con tipoItem=PRESUPUESTO (mismo que cualquier ítem sin
  // catálogo: sin stock, sin talle, sin costo - ver TIPO_ITEM en
  // venta.constants.ts) y monto = this.totales.ajusteTransferencia, que ya sale
  // de la única fórmula correcta (10% de subtotal-descuento, ver
  // recalcularTotales). codProducto=COD_ITEM_RECARGO_TRANSFERENCIA es lo único
  // que la distingue de un ítem no catalogado real - la usa
  // CargarProductosDesdeVenta para excluirla de la grilla editable al reabrir.
  private ArmarItemRecargoTransferencia(): ProductosFactura {
    const monto = Number((this.totales.ajusteTransferencia ?? 0).toFixed(2));
    return new ProductosFactura({
      idProducto: null,
      tipoItem: TIPO_ITEM.PRESUPUESTO,
      // descripcion es lo que persiste y vuelve intacto al reabrir (ver comentario
      // de DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA) - nomProducto se arma igual acá
      // para que se imprima bien ANTES del primer guardado, pero al recargar desde
      // el backend nomProducto sale de COALESCE(cat.nombre, pre.nombre,
      // vp.descripcion) = esta misma descripcion, así que coinciden siempre.
      descripcion: DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA,
      nomProducto: DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA,
      cantidad: 1,
      precio: monto,
      precioMostrar: monto,
      unitario: monto,
      total: monto,
      totalMostrar: monto,
      descuentoAplicado: 0,
      importeDescuento: 0,
      tallesSeleccionados: '',
    });
  }

  // Línea negativa del adelanto aplicado (Factura final de una NE, F3). tipoItem PRESUPUESTO (sin
  // stock) y descripción fija: así se la reconoce al reabrir, imprimir y validar en el backend.
  private ArmarItemAdelantoAplicado(): ProductosFactura {
    const monto = -this.totales.adelantoAplicado;
    return new ProductosFactura({
      idProducto: null,
      tipoItem: TIPO_ITEM.PRESUPUESTO,
      descripcion: DESCRIPCION_ITEM_ADELANTO,
      nomProducto: DESCRIPCION_ITEM_ADELANTO,
      cantidad: 1,
      precio: monto,
      precioMostrar: monto,
      unitario: monto,
      total: monto,
      totalMostrar: monto,
      descuentoAplicado: 0,
      importeDescuento: 0,
      tallesSeleccionados: '',
    });
  }

  // Reemplaza a `this.productosFactura = this.venta.productos` en los 3 puntos
  // donde se recarga una venta ya guardada (editar, relacionar Nota de Empaque,
  // facturar un Presupuesto/Pedido relacionado). Filtra la línea de recargo:
  // esa línea NO es un ítem editable de la grilla, es un derivado del check +
  // recalcularTotales() - si entrara a productosFactura, CalcularTotalGeneral()
  // la sumaría en `items` Y volvería a calcular ajusteTransferencia sobre esa
  // base ya inflada (recargo sobre recargo). Al guardar de nuevo,
  // ArmarObjetoVenta() la vuelve a armar desde cero - así queda la idempotencia
  // del handoff §5.a sin necesidad de buscar-y-actualizar una línea existente.
  private CargarProductosDesdeVenta(): void {
    this.productosFactura = (this.venta.productos ?? [])
      .filter(p => p.descripcion !== DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA && p.descripcion !== DESCRIPCION_ITEM_ADELANTO);
  }

  ArmarObjetoVenta(){
    this.venta.idCaja = this.sesion.idCaja; 
    this.venta.idProceso = this.formGenerales.get('proceso')?.value.id;
    this.venta.proceso = this.formGenerales.get('proceso')?.value.descripcion;
    this.venta.idPunto = this.formGenerales.get('punto')?.value.id;
    this.venta.punto = this.formGenerales.get('punto')?.value.descripcion;
    this.venta.fecha = this.formGenerales.get('fecha')?.value;
    // Fecha de entrega/observación solo tienen UI para tipo === 'pre'; para
    // 'factura' los controles quedan en su valor por defecto (null/'') y no
    // se persiste nada.
    this.venta.fechaEntrega = this.formGenerales.get('fechaEntrega')?.value ?? undefined;
    this.venta.observacion = this.formGenerales.get('observacion')?.value || undefined;
    // Adelanto sin productos: el motivo elegido es la observación de la venta (misma
    // convención que la NC X sin productos, ver nota-credito-x.component.ts).
    if (this.adelantoSinProductos) this.venta.observacion = this.formAdelanto.get('motivo')?.value || undefined;
    this.venta.motivoEntrega = (this.esEntregaSinCargo && !this.esObsequio) ? (this.formGenerales.get('motivoEntrega')?.value ?? undefined) : undefined;
    this.venta.ajuste = this.formFacturacion.get('ajuste')?.value == true ? 1 : 0;
    
    this.venta.cliente = this.clienteSeleccionado;
    this.venta.nroRelacionado = this.nroRelacionado;
    this.venta.tipoRelacionado = this.tipoRelacionado;

    if(this.venta.idProceso == ID_PROCESO.NOTA_EMPAQUE)
      this.venta.estado = ESTADO_VENTA.PENDIENTE;
    else if(this.venta.idProceso == ID_PROCESO.PRESUPUESTO)
      this.venta.estado = ESTADO_VENTA.EMITIDO;
    else
      this.venta.estado = ESTADO_VENTA.APROBADO;


    // idListaPrecio se persiste desde clienteSeleccionado: es la misma fuente que ya usa
    // AplicarDescuentoDeLista() para precargar el % de descuento por ítem en pantalla.
    // Antes se leía de un FormControl 'lista' sin UI (siempre vacío), que forzaba
    // CONSUMIDOR_FINAL en toda venta y rompía el recálculo de IVA en NC/Resumen
    // para clientes mayoristas con lista propia.
    if(this.clienteSeleccionado?.idListaPrecio == null){
      this.venta.idListaPrecio = LISTA_PRECIO.CONSUMIDOR_FINAL;
      this.venta.listaPrecio = "CONSUMIDOR FINAL";
    }
    else
    {
      this.venta.idListaPrecio = this.clienteSeleccionado.idListaPrecio;
      this.venta.listaPrecio = this.clienteSeleccionado.listaPrecio;
    }
      
    // descuento/tDescuento se leen para los dos tipos ('factura' y 'pre'): Presupuesto/
    // Pedido/Nota de Empaque también pueden tener descuento propio (ago-2026). Antes
    // esto vivía adentro del if(tipo === 'factura') de más abajo, así que lo que se
    // tipeaba en el campo Descuento de un Presupuesto/Pedido/Nota de Empaque nunca se
    // persistía (quedaba siempre en 0, bug real visto en producción).
    this.venta.idTipoDescuento = this.formFacturacion.get('tDescuento')?.value;
    const descuento = this.formFacturacion.get('descuento')?.value;
    this.venta.descuento = descuento == '' ? 0 : descuento;
    this.venta.tipoDescuento = this.tiposDescuento.find(t => t.id == this.formFacturacion.get('tDescuento')?.value)?.descripcion;

    if(this.tipo === 'factura'){
      this.venta.idEmpresa = this.formFacturacion.get('empresa')?.value;
      this.venta.idTipoComprobante = this.formFacturacion.get('tComprobante')?.value;
      this.venta.codPromocion = 0;
      this.venta.redondeo = this.globalesService.EstandarizarDecimal(this.redondeo.value);

      this.venta.empresa = this.empresas.find(e => e.id == this.formFacturacion.get('empresa')?.value)?.razonSocial;
      this.venta.tipoComprobante = this.comprobantes.find(c => c.id == this.formFacturacion.get('tComprobante')?.value)?.descripcion;

      this.venta.estado = ESTADO_VENTA.PENDIENTE;
      // Sin importe a cobrar (Cotización de cierre con adelantos, total $0) no hay deuda: no es impaga.
      if(this.pagoCompleto == false && !this.esEntregaSinCargo && this.totales.aPagar >= 0.01){
        this.venta.impaga = 1;
      }
    }

    if (this.esNotaEmpaque) {
      // Datos con los que se va a facturar (nov-2026): se controlan e imprimen antes de aprobar la nota.
      this.venta.idEmpresa = this.formFacturacion.get('empresa')?.value;
      this.venta.idTipoComprobante = this.formFacturacion.get('tComprobante')?.value;
      this.venta.empresa = this.empresas.find(e => e.id == this.venta.idEmpresa)?.razonSocial;
      this.venta.tipoComprobante = this.comprobantes.find(c => c.id == this.venta.idTipoComprobante)?.descripcion
        ?? (this.venta.idTipoComprobante == TIPO_COMPROBANTE.SIN_COMPROBANTE ? 'COTIZACION' : undefined);
    }

    this.venta.total = this.totales.aPagar;
    // Filtramos filas de producto sin ningún talle cargado (ej. cuando un mismo producto
    // se parte en 2 líneas por tener precios distintos por talle -ver AgregarProducto- y el
    // operador solo carga cantidad en una de ellas). No tiene sentido persistir ni imprimir
    // una línea en 0: no aporta información y en el remito se ve como un renglón vacío.
    // No mutamos productosFactura: la grilla en pantalla sigue mostrando la fila para que el
    // operador pueda completarla.
    this.venta.productos = this.productosFactura.filter(p => (p.cantidad ?? 0) > 0);
    // Bug 1 del handoff: la línea de recargo se arma acá, no en productosFactura
    // (ver CargarProductosDesdeVenta) - así ArmarObjetoVenta() siempre la
    // reconstruye desde total.ajusteTransferencia actual, nunca acumula una
    // vieja (idempotencia §5.a) y desaparece sola al destildar el check (§5.c).
    if (this.venta.ajuste === 1 && (this.totales.ajusteTransferencia ?? 0) > 0) {
      this.venta.productos.push(this.ArmarItemRecargoTransferencia());
    }
    // Factura final de una NE con adelantos (F3): línea NEGATIVA derivada (misma idea que el recargo,
    // se reconstruye en cada armado). Mantiene total == suma de líneas; se muestra como fila del resumen.
    if (this.aplicaAdelantos && this.totales.adelantoAplicado > 0) {
      this.venta.productos.push(this.ArmarItemAdelantoAplicado());
    }
    this.venta.servicios = this.serviciosFactura;
    this.venta.pagos = this.esEntregaSinCargo ? [] : this.pagosFactura;
    // Adelantos facturados vinculados (solo NE): el backend reemplaza los vínculos por esta lista.
    this.venta.adelantos = this.venta.idProceso == ID_PROCESO.NOTA_EMPAQUE
      ? this.adelantosSeleccionados.map(a => ({ idFactura: a.idFactura } as AdelantoVenta))
      : undefined;
  }

  //Marca los campos del formulario como tocados para validar
  markFormTouched(control: AbstractControl) {
    if (control instanceof FormGroup || control instanceof FormArray) {
      Object.values(control.controls).forEach(c => this.markFormTouched(c));
    } else {
      control.markAsTouched();
      control.markAsDirty();
    }
  }
  //#endregion
}
