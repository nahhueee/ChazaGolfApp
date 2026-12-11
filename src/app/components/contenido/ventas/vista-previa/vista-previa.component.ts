import { Component, EventEmitter, Input, OnInit, Output, SimpleChanges } from '@angular/core';
import { ProductosFactura, Venta } from '../../../../models/Factura';
import { Dialog } from 'primeng/dialog';
import { DividerModule } from 'primeng/divider';
import { DecimalFormatPipe } from '../../../../pipes/decimal-format.pipe';
import { DatePipe, TitleCasePipe } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { ComprobanteService } from '../../../../services/comprobante.service';
import { DocumentoComercialService } from '../../../../services/documento-comercial.service';
import { TipoComprobante } from '../../../../models/ObjFacturar';
import { MiscService } from '../../../../services/misc.service';
import { LineasTalle } from '../../../../models/Producto';
import { ID_PROCESO } from '../models/venta.constants';
import { MontoSegunComprobante, OcultarDescuentoListaNeta, SepararAdelantoAplicado } from '../../../../services/helpers/precios-venta.helper';

@Component({
  selector: 'app-vista-previa',
  imports: [
    Dialog,
    DividerModule,
    DecimalFormatPipe,
    DatePipe,
    TitleCasePipe,
    TableModule,
    ButtonModule,
    TooltipModule
  ],
  standalone: true,
  templateUrl: './vista-previa.component.html',
  styleUrl: './vista-previa.component.scss',
})
export class VistaPreviaComponent implements OnInit {
  @Input() visible = false;
  @Input() venta: Venta = new Venta();
  @Output() visibleChange = new EventEmitter<boolean>();

  cantProductos:number = 0;
  cantservicios:number = 0;
  totalProductos:number = 0;
  totalServicios:number = 0;

  cantItems:number = 0;
  subTotal:number = 0;
  totalItems:number = 0;
  // Base imponible (neto de descuento, sin IVA) - solo se muestra junto al IVA, cuando
  // mostrarIva es true. Ver estandarización de totales ago-2026 (mismo criterio que
  // "Neto" en addmod-ventas/factura.service.ts).
  totalNeto:number = 0;
  totalDescuento:number = 0;

  // Ítems que se muestran en la tabla: venta.productos sin la línea derivada de adelanto (Factura
  // final de una NE, F3), que se muestra como fila del resumen. Se arma en ngOnChanges.
  productosVista: ProductosFactura[] = [];
  adelantoAplicado: number = 0;
  etiquetaAdelanto: string = '';

  // Lista fija (4.0/4.5/5.0) sin descuento real: la lista es el precio, no se muestra "Desc." ni
  // "Descuento" en ningún lado (oct-2026) - ver OcultarDescuentoListaNeta.
  get ocultarDescuento(): boolean { return OcultarDescuentoListaNeta(this.venta); }

  // Factura/NC/ND A discriminan el IVA; el resto lo muestra incluido (igual que el comprobante impreso).
  get ivaDiscriminado(): boolean {
    return [TipoComprobante.FACTURA_A, TipoComprobante.NC_A, TipoComprobante.ND_A].includes(this.venta.idTipoComprobante!);
  }

  // Monto en neto para Factura/NC/ND A (igual que el impreso), sin cambios para el resto.
  Visible(monto?: number | null): number { return MontoSegunComprobante(monto, this.ivaDiscriminado); }
  totalGeneral:number = 0;
  totalAPagar:number = 0;
  totalIva:number = 0;

  mostrarIva:boolean = false;
  saldoAplicado:number = 0;
  aplicaSaldoAFavor:boolean = false;

  lineasTalles: LineasTalle[] = [];

  constructor(
    private comprobanteService:ComprobanteService,
    private documentoComercialService:DocumentoComercialService,
    private miscService:MiscService
  ){}

  ngOnInit() {
    this.miscService.ObtenerLineasTalle(true).subscribe(data => this.lineasTalles = data);
  }

  ngOnChanges(changes: SimpleChanges) {
    if (changes['visible']?.currentValue === true) {
      // const pagoEnSaldo = this.venta.pagos.find(x => x.idMetodo == 8);
      // if(pagoEnSaldo){
      //   this.saldoAplicado = pagoEnSaldo.monto!;
      //   this.aplicaSaldoAFavor = true;
      // }else{
      //   this.saldoAplicado = 0;
      //   this.aplicaSaldoAFavor = false;
      // }
      // Copia ordenada por idLineaTalle: rowGroupMode/groupRowsBy de PrimeNG necesita filas
      // contiguas por grupo. No mutamos el array original del padre (venta.productos es @Input).
      if (this.venta.productos) {
        this.venta.productos = [...this.venta.productos].sort((a, b) => (a.idLineaTalle ?? 0) - (b.idLineaTalle ?? 0));
      }
      const separado = SepararAdelantoAplicado(this.venta);
      this.productosVista = separado.productos;
      this.adelantoAplicado = separado.adelanto;
      this.etiquetaAdelanto = separado.etiqueta;
      this.CalcularTotalGeneral();
  }
  }

  // Talles reales (en el mismo orden posicional que t1..t10) de la línea de talle del producto.
  // Se usa en el groupheader de la tabla de Productos para mostrar el talle real de cada columna.
  ObtenerTallesDeLinea(idLineaTalle?: number): string[] {
    return this.lineasTalles.find(l => l.id === idLineaTalle)?.talles ?? [];
  }

  // Mismo criterio que addmod-ventas.component.ts: detecta si la fila en rowIndex es
  // "continuación" del mismo producto (idProducto+idColor) que la fila anterior, cuando un
  // producto queda partido en 2+ líneas por tener precio distinto entre talles.
  EsContinuacionMismoProducto(rowIndex: number): boolean {
    if (rowIndex <= 0) return false;
    const anterior = this.productosVista?.[rowIndex - 1];
    const actual = this.productosVista?.[rowIndex];
    return !!anterior && !!actual
      && anterior.idProducto === actual.idProducto
      && anterior.idColor === actual.idColor;
  }

  // Complemento: true si la fila siguiente es continuación de esta (para sacarle el
  // border-bottom y que no se vea la línea divisoria entre ambas).
  PrecedeContinuacion(rowIndex: number): boolean {
    const actual = this.productosVista?.[rowIndex];
    const siguiente = this.productosVista?.[rowIndex + 1];
    return !!actual && !!siguiente
      && actual.idProducto === siguiente.idProducto
      && actual.idColor === siguiente.idColor;
  }

  get hayFilasContinuacion(): boolean {
    return (this.productosVista ?? []).some((_, i) => this.EsContinuacionMismoProducto(i));
  }

  // Presupuesto/Pedido/Nota de Empaque no tienen Empresa/Tipo Comprobante/Tipo
  // Descuento (esos datos recién se cargan al facturar) - en ese recuadro se
  // muestra Fecha de Entrega/Observaciones en su lugar.
  get esProcesoPre(): boolean {
    return [ID_PROCESO.PRESUPUESTO, ID_PROCESO.PEDIDO, ID_PROCESO.NOTA_EMPAQUE]
      .includes(this.venta.idProceso as any);
  }

  // La Nota de Empaque sí lleva Empresa/Tipo Comprobante (nov-2026): se cargan al armarla para controlarlos
  // antes de aprobar. Presupuesto y Pedido siguen sin ellos.
  get esNotaEmpaque(): boolean {
    return this.venta.idProceso === ID_PROCESO.NOTA_EMPAQUE;
  }

  CalcularTotalGeneral() {
    const procesarItems = (items: any[]) => {
      return items?.reduce((acc, item) => {

        const totalItem = item.total || 0;
        const descuentoItem = item.importeDescuento || 0;

        acc.total += totalItem;
        acc.descuento += descuentoItem;

        return acc;

      }, { total: 0, descuento: 0 }) || { total: 0, descuento: 0 };
    };

    const productos = procesarItems(this.productosVista);
    const servicios = procesarItems(this.venta.servicios);

    // El recargo por transferencia (si corresponde) ya es una línea más de
    // venta.productos (HANDOFF-recargo-transferencia-10.md, bug 1/2/3) - entra
    // solo en `productos.total`, no hay que recalcularlo ni sumarlo aparte.
    this.totalProductos = productos.total;
    this.totalServicios = servicios.total;

    //Importes base (bruto, sin descuento aplicado por ítem — ver fix de ítems en bruto)
    const subtotalBruto = this.totalProductos + servicios.total;
    const totalDescuento = productos.descuento + servicios.descuento;

    //Neto sin IVA (solo se usa como fallback si todavía no hay venta.factura)
    // El adelanto aplicado (Factura final de una NE) también resta: ya es parte del total, no del bruto.
    const subtotalNeto = subtotalBruto - totalDescuento - this.adelantoAplicado;

    const esComprobanteConIva = [
         TipoComprobante.FACTURA_A,
         TipoComprobante.NC_A,
         TipoComprobante.ND_A,
         TipoComprobante.FACTURA_B
    ].includes(this.venta.idTipoComprobante!);

    // Si la venta ya está facturada (CAE/neto/iva confirmados por AFIP en venta.factura),
    // se usan esos valores como fuente de verdad en vez de recalcular desde los ítems —
    // mismo criterio ya aplicado en factura.service.ts (ver memoria "fix ítems en bruto y
    // Subtotal factura"). Evita que este resumen termine mostrando un total distinto al que
    // realmente pagó el cliente. Mientras la venta se arma en addmod-ventas todavía no hay
    // venta.factura (no se facturó contra AFIP) → se sigue calculando local como antes.
    if (this.venta.factura) {
      // venta.factura.neto/iva son los importes confirmados por AFIP (base imponible y
      // IVA). El "Subtotal" mostrado debe ser el bruto real (suma de ítems sin descontar) -
      // se reconstruye sumando neto + iva + descuento, mismo criterio que
      // factura.service.ts (GenerarDatosComunes) - ago-2026, evita el bug de mostrar
      // Neto+Descuento como si fuera el bruto (quedaba $42.190,08 en vez de $50.000).
      const netoAfip = this.venta.factura.neto ?? subtotalNeto;
      const ivaAfip = esComprobanteConIva ? (this.venta.factura.iva ?? 0) : 0;
      this.totalNeto = netoAfip;
      this.subTotal = netoAfip + ivaAfip + totalDescuento + this.adelantoAplicado;
      this.totalDescuento = totalDescuento;
      this.totalIva = ivaAfip;
      this.mostrarIva = esComprobanteConIva;
      this.totalGeneral = (this.venta.total ?? subtotalNeto) - (this.venta.redondeo ?? 0);
      this.totalAPagar = this.totalGeneral + (this.venta.redondeo ?? 0);

    } else {
      let totalIva = 0;
      let totalGeneral = 0;
      let totalNeto = 0;

      // IVA incluido (ago-2026): el precio de los ítems ya viene con IVA incluido para
      // cualquier lista/categoría de cliente - se discrimina, no se suma arriba. Aplica
      // igual para A y B (antes mayorista con lista propia sumaba el IVA arriba de un
      // precio neto, ver EsMayoristaConListaPropia en el historial de git).
      if (esComprobanteConIva) {

        totalIva = subtotalNeto * 21 / 121;
        totalGeneral = subtotalNeto; // ya incluye IVA
        totalNeto = subtotalNeto - totalIva;
        this.mostrarIva = true;

      // Otros comprobantes → sin IVA
      } else {

        totalIva = 0;
        totalGeneral = subtotalNeto;
        totalNeto = 0;
        this.mostrarIva = false;
      }

      this.subTotal = subtotalBruto;
      this.totalNeto = totalNeto;
      this.totalDescuento = totalDescuento;
      this.totalIva = totalIva;
      this.totalGeneral = totalGeneral;
      this.totalAPagar = totalGeneral + this.venta.redondeo;
    }

    // cantidades
    this.cantProductos = this.productosVista?.reduce((acc, i) => acc + (i.cantidad || 0), 0) || 0;
    this.cantservicios = this.venta.servicios?.reduce((acc, i) => acc + (i.cantidad || 0), 0) || 0;

    this.cantItems = this.cantProductos + this.cantservicios;
  }

  Cerrar() {
    this.visibleChange.emit(false);
  }

  VerComprobante(){
    this.comprobanteService.VerComprobante(this.venta)
  }

  // Documento comercial (Presupuesto/Pedido/Nota de Empaque) con formato tipo factura +
  // condiciones de venta - alternativa al remito operativo, solo disponible para estos
  // 3 procesos (ver esProcesoPre).
  VerDocumentoComercial(){
    this.documentoComercialService.VerDocumento(this.venta)
  }
}
