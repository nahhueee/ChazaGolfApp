import { PagosFactura } from "./Factura";

export class ObjFacturar {
    total?:number;
    neto?:number;
    iva?:number;
    tipoComprobante?: TipoComprobante;
    tipoFacturaDesc?:string;
    ptoVenta?:number;
    docNro?:number;
    docTipo?:number;
    docTipoDesc?:string;
    condReceptor?:number;
    condicion?:string;
    cliente?:string;
    empresa?:string;
    idEmpresa?:number;
    pagos:PagosFactura[] = [];
    saldoPendiente:number = 0;
    // true cuando el modal confirma una Entrega sin cargo: sin pagos ni saldo a cuenta corriente.
    entregaSinCargo?: boolean;
    // Obsequio (dic-2026): también viaja con entregaSinCargo = true; solo cambia el texto del modal.
    obsequio?: boolean;

    // SOLO para Notas
    comprobanteAsociado?: {
        tipo: TipoComprobante;
        puntoVenta: number;
        numero: number;
    };
}

export enum TipoComprobante {
  FACTURA_A = 1,
  ND_A = 2,
  NC_A = 3,

  FACTURA_B = 6,
  ND_B = 7,
  NC_B = 8,

  FACTURA_C = 11,
  ND_C = 12,
  NC_C = 13,

  COTIZACION = 99,
  NC_X = 100,
  ND_X = 101
}