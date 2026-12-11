import { ProductoOrden } from "./ProductoOrden";

export class OrdenIngreso{
  id? : number;
  idProveedor? : number;
  fecha? : Date;
  observaciones: string = "";
  corte: number = 0;
  usuario: string = "";
  productos: ProductoOrden[] = [];
  estado: string = "";
  // Resumen que calcula el back para el listado
  articulo?: string;
  cantArticulos?: number;
  cantItems?: number;
  unidadesPedidas?: number;
  unidadesRecibidas?: number;
  unidadesPendientes?: number;
  alta: Date = new Date();
  recepcionesRevertir:any[]=[];
  
  constructor(data?: any) {
    if (data) {
      this.id = data.id;
      this.idProveedor = data.idProveedor;
      this.fecha = data.fecha;
      this.observaciones = data.observaciones;
      this.corte = data.corte;
      this.usuario = data.usuario;
      this.productos = data.productos;
      this.estado = data.estado;
    }
  }
}

