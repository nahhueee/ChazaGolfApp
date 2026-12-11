import { Injectable } from '@angular/core';


import { ParametrosService } from './parametros.service';
import { NotificacionesService } from './notificaciones.service';
import { VentasService } from './ventas.service';
import { FilesService } from './files.service';
import { firstValueFrom } from 'rxjs';
import { Venta } from '../models/Factura';
import { ObjTicketFactura } from '../models/ObjTicketFactura';
import { ObjComprobante } from '../models/ObjComprobant';
import { MiscService } from './misc.service';
import { TipoComprobante } from '../models/ObjFacturar';
import { TIPO_COMPROBANTE, esMayoristaConListaPropia } from '../components/contenido/ventas/models/venta.constants';
import { MontoSegunComprobante, OcultarDescuentoListaNeta, SepararAdelantoAplicado } from './helpers/precios-venta.helper';
import { ID_PROCESO, tituloComprobanteImpreso } from '../components/contenido/ventas/models/venta.constants';

@Injectable({
  providedIn: 'root'
})
export class FacturaService {
  private pdfMake: any;

  constructor(
    private filesService:FilesService,
    private parametrosService:ParametrosService,
    private ventasService:VentasService,
    private Notificaciones:NotificacionesService,
    private miscService:MiscService
  ) { }

  // Método para inicializar pdfMake
  async init() {
    const pdfMakeModule = await import('pdfmake/build/pdfmake');
    await import('pdfmake/build/vfs_fonts'); // side-effect

    this.pdfMake = pdfMakeModule.default || pdfMakeModule;
  }

  //#region PDF
    // ventana: pestaña abierta de antemano por el llamador ("Confirmar y ver comprobante"), para que el
    // navegador no la bloquee como emergente cuando el PDF se abre después de una llamada al servidor.
    async VerFactura(venta: Venta, ventana?: Window | null) {
      await this.init();

      const documentDefinition = await this.ArmarComprobante(venta);
      this.pdfMake.createPdf(documentDefinition).open({}, ventana && !ventana.closed ? ventana : undefined);
    }

  
    async ImprimirFactura(venta:Venta){
        if (!this.pdfMake) {
            await this.init();
        }

      const documentDefinition = await this.ArmarComprobante(venta);
      const pdfDocGenerator = this.pdfMake.createPdf(documentDefinition);
  
      pdfDocGenerator.getBlob((blob) => {
        const file = new File([blob], "ticket.pdf", { type: "application/pdf" });
        this.filesService.ImprimirPDF(file, this.parametrosService.GetImpresora())
        .subscribe(response => {
          if(response=='OK')
            this.Notificaciones.Success("Impreso Correctamente.");
          });    
      });
    }
  
    private async ArmarComprobante(ventaOriginal: Venta) {
      // Factura final de una NE con adelantos (oct-2026, F3): la línea negativa "Adelanto aplicado"
      // no es un ítem - no va en la tabla ni en los conteos, se muestra como fila del resumen
      // ("Adelanto s/ Fact. ..."). Todo lo de abajo trabaja con la venta sin esa línea.
      const separado = SepararAdelantoAplicado(ventaOriginal);
      const venta: Venta = separado.adelanto > 0 ? { ...ventaOriginal, productos: separado.productos } : ventaOriginal;

      const procesarItems = (items: any[]) => {
        return items?.reduce((acc, item) => {

          const totalItem = item.total || 0;
          const descuentoItem = item.importeDescuento || 0;

          acc.total += totalItem;
          acc.descuento += descuentoItem;

          return acc;

        }, { total: 0, descuento: 0 }) || { total: 0, descuento: 0 };
      };

      // El recargo por transferencia (si corresponde) ya es una línea más de
      // venta.productos (HANDOFF-recargo-transferencia-10.md, bug 1/2/3) - entra
      // solo en `productos.total`, no hay que recalcularlo ni sumarlo aparte.
      const productos = procesarItems(venta.productos);

      const servicios = procesarItems(venta.servicios);

      // NC X "sin productos" (ver nota-credito-x.component.ts): la venta no tiene
      // productos ni servicios, el importe es el total que cargó el usuario a mano
      // (venta.total). Sin este chequeo, subtotalBruto/subtotalSinComprobante dan 0
      // y el comprobante imprime todos los totales en $0 aunque venta.total sea > 0.
      const sinItems = (!venta.productos || venta.productos.length === 0)
        && (!venta.servicios || venta.servicios.length === 0);

      const comprobante:ObjComprobante = this.GenerarDatosComunes(venta);
      comprobante.sinItems = sinItems;
      // Motivo elegido en NC X / ND X "sin productos" (ver ventas.observacion) -
      // se imprime en el bloque sinItems del comprobante en vez del genérico
      // "Sin productos" (pedido del cliente, jul-2026: quería ver acá qué motivo
      // se eligió, ej. "Adelanto de producción" o "CARGO POR DEPÓSITO").
      comprobante.observacion = venta.observacion;
      
      //Obtenemos los datos de la venta facturada
      let datosFactura:ObjTicketFactura = new ObjTicketFactura();
      datosFactura.razonReceptor = venta.cliente?.razonSocial;
      datosFactura.DNI = venta.cliente?.documento;
      datosFactura.tipoDNI = venta.cliente?.idTipoDocumento;
      datosFactura.condReceptor = venta.cliente?.idCondicionIva;
      datosFactura.desFactura = venta.tipoComprobante!;
      // Entrega sin cargo / Devolución de entrega: el título impreso conserva el nombre del cliente
      // (COTIZACIÓN Z / ANULACIÓN Z), aunque el comprobante interno sea el 99.
      datosFactura.desFactura = tituloComprobanteImpreso(venta.idProceso, venta.tipoComprobante!)!;
      datosFactura.tipoPago = venta.pagos.map(p => p.metodo).join(' | ');

      let esNota:boolean = false;

      if(venta.idTipoComprobante != 99 && venta.idTipoComprobante != 100 && venta.idTipoComprobante != 101){
        datosFactura.puntoVta = venta.factura?.ptoVenta?.toString().padStart(5, '0');
        datosFactura.ticket = venta.factura?.ticket?.toString().padStart(8, '0');
        datosFactura.neto = venta.factura?.neto;
        datosFactura.iva = venta.factura?.iva;
        datosFactura.cae = venta.factura?.cae;
        datosFactura.tipoComprobante = venta.factura?.tipoComprobante;
        datosFactura.desComprobante = venta.factura?.desComprobante;

        if(venta.factura?.comprobanteAsociado && venta.factura?.comprobanteAsociado.numero){
          datosFactura.comprobanteRelacionado =  venta.factura?.comprobanteAsociado.puntoVenta?.toString().padStart(5, '0');
          datosFactura.comprobanteRelacionado += ' - ';
          datosFactura.comprobanteRelacionado += venta.factura?.comprobanteAsociado.numero?.toString().padStart(8, '0');
        }

        const esNotaCreditoDebito = [
            TipoComprobante.NC_A,
            TipoComprobante.ND_A,
            TipoComprobante.NC_B,
            TipoComprobante.ND_B,
            TipoComprobante.NC_C,
            TipoComprobante.ND_C
        ].includes(venta.idTipoComprobante!);

        esNota = esNotaCreditoDebito;

        //Formateamos la fecha
        const fecha = new Date(venta.factura?.caeVto!);
        datosFactura.caeVto = fecha.toLocaleDateString('es-ES', {
          day: '2-digit', month: '2-digit', year: '2-digit'
        });
      }else{
        datosFactura.tipoComprobante = venta.idTipoComprobante;
        datosFactura.desComprobante = venta.idTipoComprobante == 99
          ? 'X'
          : (venta.idTipoComprobante == 101 ? 'ND X' : 'NC X');
        // Entrega sin cargo / Devolución de entrega: letra Z (comprobante interno 99 igual).
        if (venta.idProceso == ID_PROCESO.ENTREGA_SIN_CARGO || venta.idProceso == ID_PROCESO.DEVOLUCION_ENTREGA) datosFactura.desComprobante = 'Z';
        // Devolución de entrega: muestra "Asociado" con la entrega sin cargo que anula.
        if (venta.idProceso == ID_PROCESO.DEVOLUCION_ENTREGA) {
          esNota = true;
          datosFactura.comprobanteRelacionado = `Entrega sin cargo Nro ${venta.nroRelacionado}`;
        }
        // Devolución de obsequio: sin letra Z (es del Obsequio, comprobante 99 = X); asocia el obsequio que revierte.
        if (venta.idProceso == ID_PROCESO.DEVOLUCION_OBSEQUIO) {
          esNota = true;
          datosFactura.comprobanteRelacionado = `Obsequio Nro ${venta.nroRelacionado}`;
        }
      }
      
      //Obtenemos datos grabados para la facturacion
      const parametrosFacturacion = await firstValueFrom(this.miscService.ObtenerEmpresa(venta.idEmpresa));
      datosFactura.condicion = parametrosFacturacion.condicion.toUpperCase();
      datosFactura.CUIL = parametrosFacturacion.cuil;
      datosFactura.direccion = parametrosFacturacion.direccion;
      datosFactura.razon = parametrosFacturacion.razonSocial;
      datosFactura.telefono = parametrosFacturacion.telefono;
      datosFactura.email = parametrosFacturacion.email;
      datosFactura.inicioActividad = parametrosFacturacion.inicioAct;
      datosFactura.IIBB = parametrosFacturacion.IIBB;
      
      //Definimos datos del receptor
      switch (datosFactura.condReceptor) {
        case 5:
          datosFactura.condCliente = 'Consumidor Final';
          break;
        case 1:
          datosFactura.condCliente = 'IVA Responsable Inscripto';
          break;
        case 6:
          datosFactura.condCliente = 'Responsable Monotributo';
          break;
        case 13:
          datosFactura.condCliente = 'Monotributista Social';
          break;
        case 15:
          datosFactura.condCliente = 'IVA No Alcanzado';
          break;
        case 4:
          datosFactura.condCliente = 'IVA Sujeto Exento';
          break;
      }

      //Importes base locales (suma de ítems, incluye ajuste de transferencia si aplica).
      //Solo se usan como fallback para comprobantes sin facturación fiscal (cotización, etc.)
      //o si por algún motivo no llegó venta.factura.
      const subtotalBruto = productos.total + servicios.total;
      const totalDescuento = productos.descuento + servicios.descuento;
      const subtotalSinComprobante = subtotalBruto - totalDescuento;

      // Factura A: el Descuento impreso también va neto, para que la resta cierre contra
      // el Neto de abajo (Subtotal - Descuento == Neto + IVA). B y el resto: sin cambios.
      comprobante.descuento = comprobante.imprimirEnNeto
        ? totalDescuento / 1.21
        : totalDescuento;
      comprobante.redondeo = venta.redondeo;
      // IVA incluido (ago-2026, decisión comercial): el precio de catálogo ya trae el IVA
      // incluido para CUALQUIER lista/categoría de cliente, sin excepciones - antes acá se
      // distinguía mayorista con lista propia (precio neto, IVA sumado aparte, label
      // "Discriminado") del resto (precio con IVA incluido, label "Incluido") vía
      // esMayoristaConListaPropia en venta.constants.ts (eliminada, ver su historial de
      // git). Solo afecta el label del "Detalle de Totales" impreso - los montos reales
      // siguen viniendo de venta.factura.neto/iva más abajo, sin cambios.
      comprobante.ivaDiscriminado = comprobante.imprimirEnNeto;

      // Importe del adelanto en la misma base que el resto del resumen (neto en Factura A).
      const adelantoMostrar = MontoSegunComprobante(separado.adelanto, !!comprobante.imprimirEnNeto);
      comprobante.adelanto = adelantoMostrar;
      comprobante.etiquetaAdelanto = separado.etiqueta;

      // Usamos neto/iva/total ya confirmados por AFIP (venta.factura, venta.total) en vez de
      // recalcular desde los ítems con una regla fija (A siempre neto, B siempre con IVA
      // incluido) que no aplica a todos los clientes (ver esMayoristaConListaPropia en
      // addmod-ventas) y podía mostrar, en este Detalle de Totales, un número distinto al
      // Neto/IVA Total que antes se imprimía en el pie del mismo comprobante (bloque sacado,
      // ago-2026, por redundante con este resumen).
      if (venta.idTipoComprobante != 99 && venta.idTipoComprobante != 100 && venta.idTipoComprobante != 101 && venta.factura) {
        // venta.factura.neto es el importe YA NETO DE DESCUENTO (y de IVA) que confirmó AFIP.
        // Para que el "Subtotal" impreso sea el bruto real (suma de ítems sin descontar,
        // como ahora se muestran) y la cuenta Subtotal - Descuento - IVA = Total General
        // cierre en la página, se reconstruye sumándole el descuento y el IVA de vuelta —
        // sin volver a recalcular el neto desde los ítems (eso es justamente lo que se evitó
        // con el fix de IVA mayorista, para no desalinear este bloque de lo que confirmó AFIP).
        comprobante.neto = venta.factura.neto ?? subtotalSinComprobante;
        comprobante.totalIva = venta.factura.iva ?? 0;
        // ocultarDescuento (Factura A/B + mayorista/Lista3, ver GenerarDatosComunes): no se
        // reconstruye el bruto ni se imprime "Descuento" - el Subtotal ya es neto de
        // descuento (Neto + IVA), igual que el precio unitario que se muestra por línea.
        // Con adelanto aplicado el Subtotal lo incluye (Subtotal - Descuento - Adelanto == Neto + IVA).
        comprobante.subTotal = comprobante.imprimirEnNeto
          // A: bruto SIN IVA = neto + descuento neto (no se suma el IVA)
          ? comprobante.neto + (totalDescuento / 1.21) + adelantoMostrar
          // B y resto: comportamiento actual, sin cambios
          : (comprobante.ocultarDescuento
              ? comprobante.neto + comprobante.totalIva + adelantoMostrar
              : comprobante.neto + comprobante.totalIva + totalDescuento + adelantoMostrar);
        comprobante.totalAPagar = venta.total ?? subtotalSinComprobante; // venta.total ya incluye ajuste/redondeo
        comprobante.totalFinal = comprobante.totalAPagar - comprobante.redondeo;
      } else if (sinItems) {
        // NC X / ND X sin productos: no hay ítems de los que partir, el total es
        // el que cargó el usuario en nota-credito-x.component.ts / nota-debito-x.component.ts
        // (venta.total).
        comprobante.subTotal = venta.total ?? 0;
        comprobante.neto = venta.total ?? 0;
        comprobante.totalIva = 0;
        comprobante.totalFinal = venta.total ?? 0;
        comprobante.totalAPagar = (venta.total ?? 0) + comprobante.redondeo;
      } else {
        // Sin comprobante fiscal (cotización) → sin IVA.
        // ocultarDescuento (Cotización + mayorista/Lista3, HANDOFF-2): la línea
        // "Descuento" no se imprime, así que el Subtotal tiene que ser el ya neto de
        // descuento o la cuenta no cierra visualmente (mismo criterio que la rama de
        // factura de arriba).
        comprobante.subTotal = comprobante.ocultarDescuento ? subtotalSinComprobante : subtotalBruto;
        comprobante.neto = subtotalSinComprobante;
        comprobante.totalIva = 0;
        // Cotización de cierre de una NE con adelantos (oct-2026, F3): la línea negativa ya se separó de
        // los ítems, así que el adelanto se resta acá - si no, Total General / Total A Pagar mostraban el
        // valor de la entrega aunque ya estuviera cubierto (adelanto por el total => $0 a pagar).
        const totalSinAdelanto = Math.max(0, subtotalSinComprobante - adelantoMostrar);
        comprobante.totalFinal = totalSinAdelanto;
        comprobante.totalAPagar = totalSinAdelanto + comprobante.redondeo;
      }

      
      comprobante.cantProductos = venta.productos?.reduce((acc, i) => acc + (i.cantidad || 0), 0) || 0;
      comprobante.cantServicios = venta.servicios?.reduce((acc, i) => acc + (i.cantidad || 0), 0) || 0;
  
      if(venta.idTipoComprobante != 99 && venta.idTipoComprobante != 100 && venta.idTipoComprobante != 101){
        //Obtenemos el codigo QR
        datosFactura.qr = await firstValueFrom(this.ventasService.ObtenerQR(venta.id!));
      }
      
      return this.ArmarFacturaA4(comprobante, datosFactura, esNota);
    }
  
  
    //Genera los datos comunes del documento y la estructura de la tabla
    private GenerarDatosComunes(venta:Venta): ObjComprobante {
      let comprobante = new ObjComprobante();
      
      comprobante.nroProceso = venta.nroProceso;
      comprobante.papel = this.parametrosService.GetPapel();
      comprobante.nombreLocal = "CHAZA GOLF"
      comprobante.horaVenta = venta.hora;
      comprobante.cliente = venta.cliente?.id + " - " + venta.cliente?.nombre;
      comprobante.proceso = tituloComprobanteImpreso(venta.idProceso, venta.proceso);
  
      const fecha = new Date(venta.fecha!);
      comprobante.fechaVenta = fecha.toLocaleDateString('es-ES', {
        day: '2-digit', month: '2-digit', year: '2-digit'
      });
  
      const FormatearCantidad = (cantidad) => {
        const cantNumero = parseFloat(cantidad);
        return cantNumero % 1 === 0 ? cantNumero.toFixed(0) : cantNumero.toFixed(1);
      };
  
      // Total de la fila NETO de descuento (unitario × cantidad × (1 - descuentoAplicado%)).
      // Antes mostraba el bruto (el descuento solo se veía aparte, en la columna "Desc" y
      // en el resumen) - cambiado a pedido del cliente (ago-2026), mismo criterio ya
      // aplicado en comprobante.service.ts/documento-comercial.service.ts (ver
      // FormatearPrecioTotalNeto en tabla-productos-talles.helper.ts - acá va duplicada,
      // no ese helper, porque este archivo arma la Factura fiscal con su propia estructura
      // de filas, sin desglose por talle).
      const FormatearPrecioTotalNeto = (unitario, cantidad, descuentoAplicado) => {
        const nCantidad = Number(cantidad) || 0;
        const nDescuento = Number(descuentoAplicado) || 0;

        const totalNeto = unitario * nCantidad * (1 - nDescuento / 100);

        return totalNeto.toLocaleString('es-AR', {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1
        });
      };
  
      const CortarNombreProducto = (nombreProd) => {
        return nombreProd.length > 25
          ? nombreProd.substring(0, 25) + '...'
          : nombreProd;
      };

      // Comprobantes que el cliente final recibe y en los que NO se le muestra el % de
      // descuento de su lista: Factura A/B y Cotización (ago-2026, pedido del cliente,
      // HANDOFF-2). TIPO_COMPROBANTE.SIN_COMPROBANTE dentro de este servicio es siempre
      // la Cotización - Presupuesto, Pedido y Nota de Empaque se arman en
      // documento-comercial.service.ts, no acá. Factura C queda afuera a propósito.
      // Donde aplica, el precio unitario impreso pasa a ser el YA NETO de ese descuento
      // (ver precioUnitarioImpreso más abajo), para que Cantidad × Precio cierre con el
      // Total de la fila sin necesidad de la columna Desc.
      const ocultaDescuentoPorTipo = [
        TIPO_COMPROBANTE.FACTURA_A,
        TIPO_COMPROBANTE.FACTURA_B,
        TIPO_COMPROBANTE.SIN_COMPROBANTE,
      ].includes(venta.idTipoComprobante as any);
      // Lista fija sin descuento real (oct-2026): se oculta en CUALQUIER tipo de comprobante (incluida
      // Factura C) - la lista es el precio, no hay descuento que mostrar. Ver OcultarDescuentoListaNeta.
      const ocultarDescuento = OcultarDescuentoListaNeta(venta)
        || (ocultaDescuentoPorTipo && esMayoristaConListaPropia(venta.cliente?.idCategoria, venta.idListaPrecio));
      comprobante.ocultarDescuento = ocultarDescuento;

      // Factura A discrimina IVA: los unitarios, el Subtotal y el Descuento del comprobante
      // IMPRESO se muestran netos (el cliente RI computa crédito fiscal sobre esos valores).
      // Solo afecta el impreso - la grilla de carga y la vista previa siguen en bruto
      // (decisión del cliente, ago-2026: el operador trabaja en bruto).
      // Incluye NC_A/ND_A por consistencia: una nota que ajusta una Factura A debe verse
      // con el mismo criterio que la factura que ajusta. La Cotización NO entra acá - nunca
      // discrimina IVA (se maneja aparte en ocultarSubtotal, más abajo).
      const imprimirEnNeto = [
        TIPO_COMPROBANTE.FACTURA_A,
        TipoComprobante.NC_A,
        TipoComprobante.ND_A,
      ].includes(venta.idTipoComprobante as any);
      comprobante.imprimirEnNeto = imprimirEnNeto;
      // Se omite la línea "Subtotal" cuando quedaría duplicando el número de abajo:
      //  - Factura A + mayorista: Subtotal == Neto
      //  - Cotización + mayorista: Subtotal == Total General (ver fix del Subtotal en la
      //    rama "sin comprobante fiscal" de ArmarComprobante, HANDOFF-2 Parte A.2)
      const ocultarSubtotal = ocultarDescuento && (imprimirEnNeto || venta.idTipoComprobante === TIPO_COMPROBANTE.SIN_COMPROBANTE);
      comprobante.ocultarSubtotal = ocultarSubtotal;

      //Productos
      comprobante.filasProducto = [
        ocultarDescuento ? [
          { text: 'Producto', style: 'tableHeader', alignment: 'left' },
          { text: 'Cant', style: 'tableHeader', alignment: 'center' },
          { text: 'Precio', style: 'tableHeader', alignment: 'right' },
          { text: 'Total', style: 'tableHeader', alignment: 'right' },
        ] : [
          { text: 'Producto', style: 'tableHeader', alignment: 'left' },
          { text: 'Cant', style: 'tableHeader', alignment: 'center' },
          { text: 'Precio', style: 'tableHeader', alignment: 'right' },
          { text: 'Desc', style: 'tableHeader', alignment: 'right' },
          { text: 'Total', style: 'tableHeader', alignment: 'right' },
        ]
      ];

      venta.productos.forEach(item => {
        // Factura/NC/ND A (imprimirEnNeto): el unitario y el total de línea impresos van
        // netos de IVA. QuitarIva(50.000) = 41.322,31 (Consumidor Final, precio con IVA
        // incluido) y QuitarIva(60.500) = 50.000 (mayorista, catálogo neto + 21%) - funciona
        // igual para las dos listas sin ramas extra.
        const unitarioImpreso = imprimirEnNeto
          ? this.QuitarIva(item.precioMostrar!, 21)
          : item.precioMostrar!;
        const totalBrutoImpreso = imprimirEnNeto
          ? this.QuitarIva(item.total!, 21)
          : item.total!;
        // ocultarDescuento: el Precio impreso pasa a ser el YA NETO del descuento (en vez
        // del bruto + columna Desc aparte) - mismo % que se le aplica a totalBrutoImpreso en
        // totalNetoDescuento más abajo, para que Cantidad × Precio == Total de la fila.
        const precioImpreso = ocultarDescuento
          ? unitarioImpreso * (1 - (item.descuentoAplicado ?? 0) / 100)
          : unitarioImpreso;
        const filaBase = [
          CortarNombreProducto(item.nomProducto),
          FormatearCantidad(item.cantidad),
          { text: precioImpreso.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), alignment: 'right' },
        ];
        // Neto de descuento, partiendo del mismo valor ya convertido que el precio impreso
        // (totalBrutoImpreso) - si se partiera de item.total directo, Cantidad × Precio
        // dejaría de cerrar con el Total cuando imprimirEnNeto está activo.
        const totalNetoDescuento = { text: (totalBrutoImpreso * (1 - (item.descuentoAplicado ?? 0) / 100)).toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), alignment: 'right' };

        comprobante.filasProducto?.push(
          ocultarDescuento
            ? [...filaBase, totalNetoDescuento]
            : [...filaBase, { text: item.descuentoAplicado + "%", alignment: 'right' }, totalNetoDescuento]
        );
      });

      //Servicios
      comprobante.filasServicio = [
        ocultarDescuento ? [
          { text: 'Servicio', style: 'tableHeader', alignment: 'left' },
          { text: 'Cant', style: 'tableHeader', alignment: 'center' },
          { text: 'Precio', style: 'tableHeader', alignment: 'right' },
          { text: 'Total', style: 'tableHeader', alignment: 'right' },
        ] : [
          { text: 'Servicio', style: 'tableHeader', alignment: 'left' },
          { text: 'Cant', style: 'tableHeader', alignment: 'center' },
          { text: 'Precio', style: 'tableHeader', alignment: 'right' },
          { text: 'Desc', style: 'tableHeader', alignment: 'right' },
          { text: 'Total', style: 'tableHeader', alignment: 'right' },
        ]
      ];

      venta.servicios.forEach(item => {
        let unitario = Number(item.unitario) || 0;

        // Factura/NC/ND A (imprimirEnNeto): antes solo cubría idTipoComprobante == 1
        // (Factura A), lo que dejaba el servicio impreso en neto y el producto de arriba
        // con IVA incluido en un mismo comprobante NC_A/ND_A. Unificado con la misma
        // variable que productos para que no puedan volver a divergir.
        if (imprimirEnNeto) {
          unitario = this.QuitarIva(unitario, 21);
        }

        // ocultarDescuento: mismo criterio que en productos - Precio impreso ya neto del
        // descuento, para que Cantidad × Precio == Total de la fila sin columna Desc.
        const precioImpreso = ocultarDescuento
          ? unitario * (1 - (item.descuentoAplicado ?? 0) / 100)
          : unitario;
        const filaBase = [
          CortarNombreProducto(item.nomServicio),
          FormatearCantidad(item.cantidad),
          { text: precioImpreso.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }), alignment: 'right' },
        ];
        const totalNetoDescuento = { text: FormatearPrecioTotalNeto(unitario, item.cantidad, item.descuentoAplicado), alignment: 'right' };

        comprobante.filasServicio?.push(
          ocultarDescuento
            ? [...filaBase, totalNetoDescuento]
            : [...filaBase, { text: item.descuentoAplicado + "%", alignment: 'right' }, totalNetoDescuento]
        );
      });
  
      return comprobante;
    }

    QuitarIva = (precio: number, tasa: number = 21) => {
      const factor = 1 + (tasa / 100);
      return precio / factor;
    };
      
    private ArmarFacturaA4(comprobante:ObjComprobante, datosFactura:ObjTicketFactura, notas:boolean = false){
      return {
        pageSize: 'A4',
        pageOrientation: 'portrait',
        pageMargins: [10, 10, 10, 10],
        content: [

          //Datos de Factura y titular
          {
            table: {
              widths: ['45%', '10%', '45%'],
              body: [
                [
                  {
                    stack: [
                      { text: datosFactura.razon?.toUpperCase(), style: 'titulo', alignment: 'center' },
                      {
                        text: [
                          { text: 'Dirección: ', bold: true },
                          { text: datosFactura.direccion }
                        ],
                        style: 'simple'
                      },
                       {
                        text: [
                          { text: 'Telefono: ', bold: true },
                          { text: datosFactura.telefono }
                        ],
                        style: 'simple'
                      },
                       {
                        text: [
                          { text: 'Email: ', bold: true },
                          { text: datosFactura.email }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Cond. IVA: ', bold: true },
                          { text: datosFactura.condicion?.toUpperCase() }
                        ],
                        style: 'simple'
                      },
                    ]
                  },
                  {
                    stack: [
                      { text: datosFactura.desComprobante, style: 'tipoComprobante' },
                      { text: "Cod." + datosFactura.tipoComprobante, fontSize: 7 }
                    ],
                    alignment: 'center'
                  },
                  {
                    stack: [
                      { text: datosFactura.desFactura, style: 'titulo', alignment: 'center' },

                      (datosFactura.desComprobante != "X" && datosFactura.desComprobante != "Z" && datosFactura.desComprobante != "NC X" && datosFactura.desComprobante != "ND X") ? [
                        {
                          text: [
                            { text: 'Nro Comp: ', bold: true },
                            { text: datosFactura.puntoVta + "-" + datosFactura.ticket,  bold: true  }
                          ],
                          style: 'simple'
                        },
                      ] : [
                        {
                          text: [
                            { text: 'Nro Comp: ', bold: true },
                            { text: comprobante.nroProceso,  bold: true  }
                          ],
                          style: 'simple'
                        },
                      ],
                      (notas) ? [
                        {
                          text: [
                            { text: 'Asociado: ', bold: true },
                            { text: datosFactura.comprobanteRelacionado }
                          ],
                          style: 'simple'
                        },
                      ] : [],
                      {
                        text: [
                          { text: 'Fecha Emisión: ', bold: true },
                          { text: comprobante.fechaVenta + ' - ' + comprobante.horaVenta }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'CUIT: ', bold: true },
                          { text: datosFactura.CUIL }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Inicio De Actividades: ', bold: true },
                          { text: datosFactura.inicioActividad }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Razón Social: ', bold: true },
                          { text: datosFactura.razon }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'IIBB: ', bold: true },
                          { text: datosFactura.IIBB }
                        ],
                        style: 'simple'
                      },
                    ]
                  }
                ]
              ]
            },
            layout: {
              hLineWidth: function () { return 0.5; },
              vLineWidth: function () { return 0.5; },
              hLineColor: function () { return '#aaa'; },
              vLineColor: function () { return '#aaa'; }
            },
            style: 'tableStyle'
          },

          //Datos Receptor
          {
            table: {
              widths: ['*'],
              body: [
                [
                  {
                    stack: [
                      {
                        text: [
                          { text: 'Condición de Venta: ', bold: true },
                          { text: datosFactura.desComprobante === 'Z' ? datosFactura.desFactura : datosFactura.tipoPago }
                        ],
                        style: 'simple', margin: [8, 5, 0, 4]
                      },                      {
                        text: [
                          { text: 'Condición del Receptor: ', bold: true },
                          { text: datosFactura.condCliente }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Documento y Tipo: ', bold: true },
                          { text: datosFactura.DNI + " / " + datosFactura.tipoDNI }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Razón Social: ', bold: true },
                          { text: datosFactura.razonReceptor }
                        ],
                        style: 'simple'
                      }
                    ]
                  },
                ]
              ]
            },
            layout: {
              fillColor: function (rowIndex) {
                return rowIndex === 0 ? '#eeeeee' : null;
              },
              hLineWidth: function () { return 0.5; },
              vLineWidth: function () { return 0.5; },
              hLineColor: function () { return '#aaa'; },
              vLineColor: function () { return '#aaa'; }
            },
            margin: [0, 10, 0, 10]
          },
          
          //Tabla de productos (o el motivo cargado para NC X/ND X sin ítems - ver sinItems/observacion)
          { text: `Detalle Productos`, style: 'recargaDescuento', alignment: 'left', bold:true },
          comprobante.sinItems ? [
            {
              text: comprobante.observacion ? `Motivo: ${comprobante.observacion}` : 'Sin productos',
              style: 'totalProducto', alignment: 'left', italics: true, margin: [3, 2, 3, 6]
            },
          ] : [
          {
            table: {
              widths: comprobante.ocultarDescuento ? ['*', 'auto', 'auto', 'auto'] : ['*', 'auto', 'auto', 'auto', 'auto'],
              body: comprobante.filasProducto
            },
            layout: {
              fillColor: function (rowIndex, node, columnIndex) {
                return rowIndex === 0 ? '#eeeeee' : null;
              },
              hLineWidth: function (i, node) {
                // Línea después del header (i == 1) y después de la última fila (i == node.table.body.length)
                return (i === 1 || i === node.table.body.length) ? 1 : 0;
              },
              vLineWidth: function (i, node) {
                return 0;
              },
              hLineColor: function (i, node) {
                return i === 1 ? '#636363' : '#CCCCCC';
              },
              paddingTop: function (i, node) { return 2; },
              paddingBottom: function (i, node) { return 2; },
            },
            style: 'tableStyle' // Aplicar el estilo a la tabla
          },
          { text: `Cantidad: ${comprobante.cantProductos}`, style: 'totalProducto', alignment: 'right' },
          // { text: `Total: $${comprobante.totalProductos?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'totalProducto', alignment: 'right' },
          ],


          (comprobante.cantServicios! > 0) ? [ //Ocultamos si no hay servicios
            { text: `Detalle Servicios`, style: 'recargaDescuento', alignment: 'left', bold:true },
            {
              table: {
                widths: comprobante.ocultarDescuento ? ['*', 'auto', 'auto', 'auto'] : ['*', 'auto', 'auto', 'auto', 'auto'],
                body: comprobante.filasServicio
              },
              layout: {
                fillColor: function (rowIndex, node, columnIndex) {
                  return rowIndex === 0 ? '#CCCCCC' : null;
                },
                hLineWidth: function (i, node) {
                  // Línea después del header (i == 1) y después de la última fila (i == node.table.body.length)
                  return (i === 1 || i === node.table.body.length) ? 1 : 0;
                },
                vLineWidth: function (i, node) {
                  return 0;
                },
                hLineColor: function (i, node) {
                  return i === 1 ? 'black' : '#CCCCCC';
                },
                paddingTop: function (i, node) { return 2; },
                paddingBottom: function (i, node) { return 2; },
              },
              style: 'tableStyle' // Aplicar el estilo a la tabla
            },

            { text: `Cantidad: ${comprobante.cantServicios}`, style: 'totalProducto', alignment: 'right' },
            // { text: `Total: $${comprobante.totalServicios?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'totalProducto', alignment: 'right' },

          ] : [],
          
          //Detalle totales tabla productos
          {
            table: {
              widths: ['50%','50%'],
              body: [
                [
                  {
                    stack: [
                      (datosFactura.condReceptor == 6 || datosFactura.condReceptor == 13) ? [
                        {text: 'El crédito fiscal discriminado en el presente comprobante, sólo podrá ser computado a efectos del Régimen de Sostenimiento e Inclusión Fiscal para Pequeños Contribuyentes de la Ley Nº 27.618', style: 'leyenda'}
                      ] : []
                    ]
                  },
                  {
                    stack: [
                      // Factura A + mayorista/Lista3 (comprobante.ocultarSubtotal): con el
                      // descuento oculto, el Subtotal quedaría idéntico al Neto (dos líneas
                      // con el mismo número) - se omite (decisión del cliente, ago-2026).
                      (comprobante.ocultarSubtotal && !comprobante.adelanto) ? [] : [
                        { text: `Subtotal: $${comprobante.subTotal?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'subtotal', alignment: 'right' },
                      ],
                      // Factura A/B + mayorista/Lista3 (comprobante.ocultarDescuento): no se
                      // muestra esta línea - el % de descuento ya no se expone en ningún lado
                      // del comprobante (ver columna "Desc" en GenerarDatosComunes), así que
                      // comprobante.subTotal para este caso ya viene calculado NETO de
                      // descuento (ver más abajo, ArmarComprobante) para que la cuenta cierre
                      // sin esta línea (Subtotal ya == Neto + IVA, no bruto).
                      comprobante.ocultarDescuento ? [] : [
                        { text: `Descuento: $${comprobante.descuento?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'descuento', alignment: 'right' },
                      ],
                      // Adelantos de la NE aplicados al saldo (F3): fila separada, como un descuento.
                      comprobante.adelanto ? [
                        { text: `${comprobante.etiquetaAdelanto}: -$${comprobante.adelanto.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'descuento', alignment: 'right' },
                      ] : [],
                      // Antes solo se mostraba para tipoComprobante === 1 (Factura A) - bug
                      // real (ago-2026): con el precio de catálogo ahora IVA incluido para
                      // cualquier lista, Factura B también discrimina Neto/IVA en pantalla
                      // (ver EsComprobanteConIvaExplicito en addmod-ventas y esComprobanteConIva
                      // en vista-previa.component.ts) pero acá seguía oculto. Mismo set de
                      // tipos que esas dos referencias, para no desalinear los 3 lugares.
                      [TipoComprobante.FACTURA_A, TipoComprobante.NC_A, TipoComprobante.ND_A, TipoComprobante.FACTURA_B].includes(datosFactura.tipoComprobante!) ? [
                         { text: `Neto: $${comprobante.neto?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'descuento', alignment: 'right' },
                         { text: `IVA 21% (${comprobante.ivaDiscriminado ? 'Discriminado' : 'Incluido'}): $${comprobante.totalIva?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'descuento', alignment: 'right' },
                      ] : [],

                      { text: `Total General: $${comprobante.totalFinal?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'subtotal', alignment: 'right' },
                      { text: `Redondeo: $${comprobante.redondeo?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'recargaDescuento', alignment: 'right' },
                      // Fix redondeo (ago-2026): antes usaba totalFinal, el mismo valor que
                      // "Total General" (totalFinal = totalAPagar - redondeo), así que con
                      // redondeo != 0 el impreso mostraba un Total A Pagar distinto al cobrado.
                      { text: `${datosFactura.desComprobante === 'Z' ? 'Valor de Entrega' : 'Total A Pagar'}: $${comprobante.totalAPagar?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, style: 'total', alignment: 'right' }
                    ]
                  }
                ]
              ]
            },
            layout: {
              hLineWidth: function () { return 0.5; },
              vLineWidth: function () { return 0.5; },
              hLineColor: function () { return '#aaa'; },
              vLineColor: function () { return '#aaa'; }
            },
            style: 'totales'
          },

          //Pie de página con QR/ARCA: solo para comprobantes fiscales reales. "X" (Sin
          //Comprobante), "NC X" y "ND X" son internos, nunca tienen datosFactura.qr (ver
          //ArmarComprobante) - sin esta exclusión, pdfMake arma la columna de imagen con
          //qr=undefined y tira "Unrecognized document structure" (bug real jul-2026, visto
          //al ver el comprobante de una ND X, que quedó afuera de este chequeo).
          (datosFactura.desComprobante != "X" && datosFactura.desComprobante != "Z" && datosFactura.desComprobante != "NC X" && datosFactura.desComprobante != "ND X") ? [
            {
              columns: [

                  //Columna QR
                  {
                    image: datosFactura.qr,
                    width: 100,
                    alignment: 'left',
                    margin: [0, 0, 30, 0] 
                  },

                  // Columna central título ARCA y comprobante valido - CAE y CAEVTO
                  {
                    stack: [
                      { text: 'ARCA', style:"arca", alignment: 'left' },
                      { text: 'Comprobante Autorizado', fontSize: 10, italic:true, bold:true, margin: [8, 0, 0, 15], alignment: 'left' },
                      {
                        text: [
                          { text: 'CAE: ', bold: true },
                          { text: datosFactura.cae }
                        ],
                        style: 'simple'
                      },
                      {
                        text: [
                          { text: 'Vencimiento CAE: ', bold: true },
                          { text: datosFactura.caeVto }
                        ],
                        style: 'simple'
                      },
                    ],
                    width: 'auto' 
                  },

                  // Columna derecha descripcion del IVA - sacada (ago-2026, a pedido del
                  // cliente): quedaba redundante y "se veía mal" (dos bloques con Neto/IVA
                  // distintos, uno acá y otro en el "Detalle de Totales" de arriba, que ahora
                  // ya muestra Neto + IVA (Incluido/Discriminado) - ver comprobante.neto/
                  // comprobante.ivaDiscriminado en GenerarDatosComunes). Se deja comentado
                  // por si el cliente lo reclama.
                  // (datosFactura.tipoComprobante != 11) ? [ //Ocultamos para facturas C
                  //   {
                  //     stack: [
                  //       (datosFactura.tipoComprobante == 6) ? [
                  //         { text: 'IVA 21% Incluido', fontSize: 10, margin: [0, 12, 0, 5] },
                  //       ] : [
                  //         { text: 'IVA 21% Discriminado', fontSize: 10, margin: [0, 12, 0, 5] },
                  //       ],
                  //
                  //       {
                  //         text: [
                  //           { text: 'Neto Total: ', bold: true },
                  //           { text: '$' + datosFactura.neto?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
                  //         ],
                  //         style: 'simple'
                  //       },
                  //       {
                  //         text: [
                  //           { text: 'IVA Total: ', bold: true },
                  //           { text: '$' + datosFactura.iva?.toLocaleString('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }
                  //         ],
                  //         style: 'simple'
                  //       },
                  //       {
                  //         text: [
                  //           { text: 'Moneda: ', bold: true },
                  //           { text: 'PES' }
                  //         ],
                  //         style: 'simple'
                  //       }
                  //     ],
                  //     alignment: 'right',
                  //     width: '*'
                  //   }
                  // ] : [],
                  [],


              ],
              margin: [0, 15, 0, 0] 
            }
          ] : [],
          
        ],
        styles: {
          simple: {
            fontSize: 10,
            margin: [8, 0, 0, 4]
          },
          tipoComprobante: {
            fontSize: 25,
            bold: true,
            decoration: 'underline',
            margin: [0, 10, 0, 3]
          },
          totalProducto: {
            fontSize: 11,
            bold: false,
            margin: [3, 1, 3, 1]
          },
          titulo: {
            fontFamily: "LEMONMILK",
            fontSize: 14,
            bold: true,
            margin: [0, 15, 0, 8]
          },
          arca: {
            fontFamily: "LEMONMILK",
            fontSize: 20,
            bold: true,
            margin: [8, 7, 0, 0]
          },
          fecha: {
            fontSize: 11, 
            margin: [0, 0, 0, 5]
          },
          total: {
            fontSize: 12,
            bold: true,
            margin: [3, 10, 3, 5]
          },
         
          recargaDescuento: {
            fontSize: 11,
            bold: false,
            margin: [3, 1, 3, 1]
          },
          subtotal: {
            fontSize: 11,
            bold: false,
            margin: [3, 12, 3, 1]
          },
          descuento: {
            fontSize: 11,
            bold: false,
            margin: [3, 1, 3, 1]
          },
          iva: {
            fontSize: 11,
            bold: false,
            margin: [3, 1, 3, 12]
          },
          tableStyle: {
            fontSize: 11, // Cambiar el tamaño de letra de la tabla
            margin: [0, 0, 0, 5]
          },
          totales: {
            margin: [0, 10, 0, 0]
          },
          leyenda:{
            margin: [5, 5, 5, 5],
            italics: true,
            fontSize: 11
          }
        }
      };
    }
}
