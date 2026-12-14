import { DatePipe } from '@angular/common';
import { Component, ViewChild } from '@angular/core';
import { Button } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { DecimalFormatPipe } from '../../../../pipes/decimal-format.pipe';
import { EntregaSinCargoCuenta, PagosFactura, Venta, VentasClienteCuenta } from '../../../../models/Factura';
import { FiltroVenta } from '../../../../models/filtros/FiltroVenta';
import { ActivatedRoute } from '@angular/router';
import { VentasService } from '../../../../services/ventas.service';
import { VistaPreviaComponent } from '../../ventas/vista-previa/vista-previa.component';
import { FormControl, FormGroup } from '@angular/forms';
import { FORMS_IMPORTS } from '../../../../imports/forms.import';
import { ProcesoVenta } from '../../../../models/ProcesoVenta';
import { SelectButtonModule } from 'primeng/selectbutton';
import { DatePicker } from 'primeng/datepicker';
import { MiscService } from '../../../../services/misc.service';
import { RadioButtonModule } from 'primeng/radiobutton';
import { Location } from '@angular/common';
import { EntregaDineroComponent } from '../entrega-dinero/entrega-dinero.component';
import { CuentasCorrientesService } from '../../../../services/cuentas-corriente.service';
import { FiltroVentasCliente } from '../../../../models/filtros/FiltroClientes';
import { TagModule } from 'primeng/tag';
import { CuentaCorrienteReporteService } from '../../../../services/cuenta-corriente.reporte.service';
import { ID_PROCESO, METODO_PAGO, MOTIVO_ENTREGA_SIN_CARGO } from '../../ventas/models/venta.constants';
import { Popover, PopoverModule } from 'primeng/popover';
import { ComprobanteService } from '../../../../services/comprobante.service';
import { FacturaService } from '../../../../services/factura.service';
import { ReciboReporteService } from '../../../../services/recibo.service';
import { EstadisticaClientes } from "../../clientes/estadistica-clientes/estadistica-clientes.component";
import { Dialog } from 'primeng/dialog';
import { UsuariosService } from '../../../../services/usuarios.service';
import { TextareaModule } from 'primeng/textarea';
import { TabsModule } from 'primeng/tabs';
import { NotificacionesService } from '../../../../services/notificaciones.service';
import { PrepararPreciosVenta } from '../../../../services/helpers/precios-venta.helper';

@Component({
  selector: 'app-ventas-cliente',
  standalone: true,
  imports: [
    FORMS_IMPORTS,
    TableModule,
    Button,
    TooltipModule,
    DatePipe,
    DecimalFormatPipe,
    SelectButtonModule,
    DatePicker,
    RadioButtonModule,
    EntregaDineroComponent,
    TagModule,
    PopoverModule,
    EstadisticaClientes,
    Dialog,
    TextareaModule,
    TabsModule
],
  templateUrl: './ventas-cliente.components.html',
  styleUrl: './ventas-cliente.components.scss',
})
export class VentasClienteComponent {
  totalSaldo:number = 0;
  decimal_mask:any;
  estadisticasVisible: boolean = false;
  entregaVisible: boolean = false;

  ventas: VentasClienteCuenta[] = [];
  totalRecords: number = 0;
  loading: boolean = false;
  idCliente:number = 0;
  cliente:string = "";
  ventaSeleccionada:Venta = new Venta();
  pagosRealizados: PagosFactura[] = [];
  desdeVenta: boolean = false;

  cajaActiva: number;
  sesion: any;

  filtros:FormGroup;
  primeraCarga = true;

  // Solapa "Entregas sin cargo" (informativa, no afecta el saldo de la cuenta).
  tabActiva: string | number = 'cuenta';
  filtrosEntregas: FormGroup = new FormGroup({ fechas: new FormControl() });
  entregas: EntregaSinCargoCuenta[] = [];
  totalEntregas = 0;
  loadingEntregas = false;
  filasEntregas = 10;
  primeraEntregas = 0;
  totalesEntregas = { entregado: 0, devuelto: 0, neto: 0 };

  @ViewChild('op') op!: Popover;

  mostrarObs: boolean = false;
  observacionSeleccionada: string = '';

  bajaVisible: boolean = false;
  reciboBaja: number = 0;
  motivoBaja: string = '';

  estados = [
    "A FAVOR", "PAGADA", "DEUDA"
  ]

  procesos = [
    "COTIZACION", "FACTURA", "NOTA DE CREDITO", "RECIBO",
    "ENTREGA SIN CARGO", "DEVOLUCION DE ENTREGA", "OBSEQUIO", "DEVOLUCION DE OBSEQUIO"
  ]

  constructor(
    private rutaActiva:ActivatedRoute,
    private miscService:MiscService,
    private location: Location,
    private cuentasService:CuentasCorrientesService,
    private ventasService:VentasService,
    private reporteService:CuentaCorrienteReporteService,
    private comprobanteService:ComprobanteService,
    private facturaService:FacturaService,
    private reciboService:ReciboReporteService,
    private usuariosService:UsuariosService,
    private notificaciones:NotificacionesService
  ){
    this.filtros = new FormGroup({
      estado: new FormControl(),
      proceso: new FormControl(),
      fechas: new FormControl(),
    })
  }

  ngAfterViewInit(){
    //this.ObtenerProcesosVenta();
    this.sesion = this.usuariosService.GetSesion().data;
    this.cajaActiva = this.sesion.idCaja;
    
    setTimeout(() => {
      //Configuracion para la mascara decimal Imask
      this.decimal_mask = {
        mask: Number,
        scale: 2,
        thousandsSeparator: '.',
        radix: ',',
        normalizeZeros: true,
        padFractionalZeros: true,
        lazy: false,
        signed: true
      }

      this.rutaActiva.paramMap.subscribe(params => {
        this.idCliente = Number(params.get('idCliente'));
        this.cliente = params.get('cliente')!;
      });

      this.ObtenerSaldoCliente();
      this.Buscar();
    },10);
  }

  ObtenerSaldoCliente(){
    this.cuentasService.ObtenerSaldoTotalCliente(this.idCliente)
      .subscribe(response => {
        this.totalSaldo = response;
      });
  }

  Buscar(event?: TableLazyLoadEvent) {
    if (this.primeraCarga) {
      this.primeraCarga = false;
      return; // ignora la carga automática
    }
      
    this.loading = true;

    const pageIndex = (event?.first ?? 0) / (event?.rows ?? 10); 
    const pageSize = event?.rows ?? 10;

    const filtroActual = new FiltroVentasCliente({
      pagina: pageIndex + 1,  
      tamanioPagina: pageSize,
      cliente: this.idCliente,
      proceso: this.filtros.value.proceso ?? '',
      fechas: this.filtros.value.fechas,
      estado: this.filtros.value.estado
    });

    this.cuentasService.ObtenerVentasCliente(filtroActual).subscribe(response => {
      this.ventas = response.registros;
      this.totalRecords = response.total;
      this.loading = false;
    });
  }

  // Sin event (botón Buscar) vuelve a la primera página; con event (paginador / carga inicial de
  // la tabla) respeta la página pedida.
  BuscarEntregas(event?: TableLazyLoadEvent) {
    if (event) {
      this.primeraEntregas = event.first ?? 0;
      this.filasEntregas = event.rows ?? this.filasEntregas;
    } else {
      this.primeraEntregas = 0;
    }

    this.loadingEntregas = true;

    this.cuentasService.ObtenerEntregasSinCargoCliente({
      cliente: this.idCliente,
      fechas: this.filtrosEntregas.value.fechas,
      pagina: Math.floor(this.primeraEntregas / this.filasEntregas) + 1,
      tamanioPagina: this.filasEntregas
    }).subscribe({
      next: response => {
        this.entregas = response.registros;
        this.totalEntregas = response.total;
        this.totalesEntregas = response.totales;
        this.loadingEntregas = false;
      },
      error: () => { this.loadingEntregas = false; }
    });
  }

  LimpiarFiltrosEntregas(){
    this.filtrosEntregas.reset();
    this.BuscarEntregas();
  }

  // F4: la solapa lista Entregas sin cargo y Obsequios; el obsequio no tiene motivo.
  EsObsequio(entrega: EntregaSinCargoCuenta): boolean {
    return entrega.idProceso === ID_PROCESO.OBSEQUIO;
  }

  MotivoTexto(motivo: string | null): string {
    switch (motivo) {
      case MOTIVO_ENTREGA_SIN_CARGO.EMBAJADOR: return 'Embajador';
      case MOTIVO_ENTREGA_SIN_CARGO.EVENTO: return 'Evento';
      case MOTIVO_ENTREGA_SIN_CARGO.OTRO: return 'Otro';
      default: return '-';
    }
  }

  LimpiarFiltros(){
    this.filtros.reset();
    this.Buscar();
  }

  // ObtenerVenta(idVenta:number){
  //   this.ventasService.ObtenerVenta(idVenta)
  //     .subscribe(response => {
  //       this.ventaSeleccionada = response;
  //       this.PrepararPrecios();
  //       this.detalleVisible = true;
  //     });
  // }

  ImprimirRegistro(event, id:number, tipo:string){
    if(tipo == "RECIBO")
      this.VerRecibo(id);
    else{
      this.ElegirComprobante(event, id);
    }
  }

  ElegirComprobante(event, idVenta:number){
    this.ventasService.ObtenerVenta(idVenta)
      .subscribe(response => {
        this.ventaSeleccionada = response;
        this.op.toggle(event);
    });
  }
  VerComprobante(){
    this.comprobanteService.VerComprobante(this.ventaSeleccionada)
  }
  VerFactura(){
    this.PrepararPrecios();
    this.facturaService.VerFactura(this.ventaSeleccionada)
  }
  VerRecibo(idRecibo:number){
    this.cuentasService.ObtenerRecibo(idRecibo)
      .subscribe(response => {
        this.reciboService.VerReporte(response)
    });
  }
  VerObservaciones(obs:string) {
    this.observacionSeleccionada = obs;
    this.mostrarObs = true;
  }

  AbrirDarBaja(idRecibo:number) {
    this.reciboBaja = idRecibo;
    this.motivoBaja = '';
    this.bajaVisible = true;
  }

  ConfirmarDarBaja() {
    if (!this.motivoBaja?.trim()) return;

    this.cuentasService.DarBajaRecibo(this.reciboBaja, this.motivoBaja.trim(), this.cajaActiva)
      .subscribe({
        next: () => {
          this.notificaciones.Success(`Recibo #${this.reciboBaja} dado de baja correctamente`);
          this.bajaVisible = false;
          this.Buscar();
          this.ObtenerSaldoCliente();
        },
        // Igual patrón que main-fondos.component.ts (Acreditar/RechazarValor): el
        // interceptor global ya muestra un toast genérico para el 400, este muestra
        // además el motivo específico del bloqueo (cheque acreditado, saldo a favor
        // consumido, etc.) que devuelve DarBajaRecibo.
        error: (e) => this.notificaciones.Error(e?.error ?? 'No se pudo dar de baja el recibo.')
      });
  }

  Cerrar(){
    this.location.back();
  }

  onRecargar(recargar: boolean) {
    if (recargar) {
      this.Buscar();
      this.ObtenerSaldoCliente();
    }
  }

  EntregaVenta(idVenta){
    this.ventasService.ObtenerVentaCuenta(idVenta)
      .subscribe(response => {
        this.ventaSeleccionada = response;
        this.desdeVenta = true;
        this.entregaVisible = true;
        // Ocultamos el pago de CUENTA CORRIENTE en $0: es la asignación interna al cargar una venta fiada y no aporta info al usuario
        this.pagosRealizados = this.ventaSeleccionada.pagos.filter(x => !(x.idMetodo == METODO_PAGO.CUENTA_CORRIENTE && x.monto == 0));
    });
  }
  Entrega(){
    this.desdeVenta = false;
    this.entregaVisible = true;
  }

  ImprimirReporte(){
    const fechas = this.filtros.value.fechas;
    const proceso = this.filtros.value.proceso;

    const formatDate = (d: Date) => {
      if (!d) return null;

      const day = String(d.getDate()).padStart(2, '0');
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const year = d.getFullYear();

      return `${day}-${month}-${year}`;
    };

    const filtroActual = new FiltroVentasCliente({
      pagina: 1,  
      tamanioPagina: 1,
      cliente: this.idCliente,
      proceso: proceso,
      fechas: fechas,
      estado: this.filtros.value.estado
    });

    this.cuentasService.ObtenerVentasClienteReporte(filtroActual).subscribe(response => {
      this.reporteService.VerReporte({
          codCliente: this.idCliente.toString(),
          cliente: this.cliente,
          saldo: this.totalSaldo,
          fechaDesde: fechas?.[0] ? formatDate(fechas[0]) : null,
          fechaHasta: fechas?.[1] ? formatDate(fechas[1]) : null,
          proceso: proceso || null,
          movimientos: response 
      });
    });
  }

  GetSeverity(estado: string): 'info' | 'warn' | 'success' | 'secondary' {
    const value = estado.toLowerCase();

    if (value === 'pagada') {return 'info';}
    if (value === 'con deuda') {return 'warn';}
    if (value === 'a favor') {return 'success';}
    if (value === 'sin cargo') {return 'secondary';}

    return 'info';
  }

  // Delegado al helper compartido (ago-2026): antes había acá una copia vieja de esta
  // lógica que reconstruía el descuento desde venta.descuento (cabecera) en vez de leer
  // item.importeDescuento persistido - con el rediseño de listas de precio la cabecera
  // quedó en 0 y una venta de cliente Lista 5 se imprimía al doble desde esta pantalla.
  // Ver precios-venta.helper.ts.
  PrepararPrecios(){
    PrepararPreciosVenta(this.ventaSeleccionada);
  }
}
