// Alias: este archivo ya exporta su propio tipo/const `TipoComprobante` (ids de
// comprobante fiscal internos, distinto de este enum). Se importa con otro
// nombre para no chocar - ver tieneNotaFiscal/tieneNotaInterna más abajo.
import { TipoComprobante as TipoComprobanteAfip } from '../../../../models/ObjFacturar';

/**
 * Helper genérico:
 * Permite obtener un union type a partir de un objeto const.
 *
 * Ejemplo:
 * { A: 1, B: 2 } -> 1 | 2
 */
type ValueOf<T> = T[keyof T];

/**
 * IDs de métodos de pago.
 */
export const METODO_PAGO = {
  SALDO_A_FAVOR: 13,
  CUENTA_CORRIENTE: 12,
} as const;                             

export type MetodoPagoId = ValueOf<typeof METODO_PAGO>;

/**
 * IDs de tipos de comprobante AFIP.
 *
 * 99 es un ID interno para operaciones
 * sin comprobante fiscal real.
 */
export const TIPO_COMPROBANTE = {
  FACTURA_A: 1,
  FACTURA_B: 6,
  FACTURA_C: 11,
  SIN_COMPROBANTE: 99,
  // Nota de Crédito interna (no fiscal, no pasa por AFIP/ARCA). Mismo id que
  // TipoComprobante.NC_X en el backend (objFacturar.ts) - no cambiar sin migración.
  NC_X: 100,
  // Nota de Débito interna (no fiscal, no pasa por AFIP/ARCA) - análoga a NC_X
  // pero genera saldo deudor. Mismo id que TipoComprobante.ND_X en el backend
  // (objFacturar.ts) - no cambiar sin migración.
  ND_X: 101,
} as const;

export type TipoComprobante = ValueOf<typeof TIPO_COMPROBANTE>;

/**
 * IDs de condición IVA del cliente.
 */
export const CONDICION_IVA = {
  RESPONSABLE_INSCRIPTO: 1,
  CONSUMIDOR_FINAL: 5,
  MONOTRIBUTO: 6,
  MONOTRIBUTO_SOCIAL: 13,
  IVA_NO_ALCANZADO: 15,
  EXENTO: 4,
  SIN_CLIENTE: 99,
} as const;

export type CondicionIva = ValueOf<typeof CONDICION_IVA>;

/**
 * IDs de categoría de cliente.
 */
export const CATEGORIA_CLIENTE = {
  MINORISTA: 1,
  MAYORISTA: 2,
  EMBAJADOR: 3,
  ACUERDO: 4, // "ACUERDO / PREMIOS"
} as const;

export type CategoriaCliente = ValueOf<typeof CATEGORIA_CLIENTE>;

/**
 * Condición fiscal de la empresa emisora.
 */
export const CONDICION_EMPRESA = {
  RESPONSABLE_INSCRIPTO: 'RI',
  MONOTRIBUTO: 'MONO',
} as const;

export type CondicionEmpresa =
  ValueOf<typeof CONDICION_EMPRESA>;

/**
 * IDs internos de procesos de venta.
 */
export const ID_PROCESO = {
  FACTURA: 1,
  COTIZACION: 2,
  NOTA_CREDITO: 3,
  NOTA_DEBITO: 4,
  PRESUPUESTO: 5,
  PEDIDO: 6,
  NOTA_EMPAQUE: 7,
  ENTREGA_SIN_CARGO: 8,
  DEVOLUCION_ENTREGA: 9,
  OBSEQUIO: 10,
  DEVOLUCION_OBSEQUIO: 11,
} as const;

export type IdProceso = ValueOf<typeof ID_PROCESO>;

/**
 * Motivo de una Entrega sin cargo (columna `ventas.motivoEntrega`). Debe coincidir con
 * MotivoEntregaSinCargo en el back (ventaEstados.ts).
 */
export const MOTIVO_ENTREGA_SIN_CARGO = {
  EMBAJADOR: 'EMBAJADOR',
  EVENTO: 'EVENTO',
  OTRO: 'OTRO',
} as const;

export type MotivoEntregaSinCargo = ValueOf<typeof MOTIVO_ENTREGA_SIN_CARGO>;

/**
 * Categorías de cliente (ids de `categorias_cliente`, son datos: deben coincidir con la base y con
 * CATEGORIA_CLIENTE del back, ventaEstados.ts) a las que se les puede emitir una Entrega sin cargo (dic-2026,
 * ver HANDOFF-obsequio-y-restriccion-esc.md). 12 PRESENTES y 15 REGALO / SPONSOR quedan afuera a propósito.
 */
export const CATEGORIAS_CON_ENTREGA_SIN_CARGO: readonly number[] = [CATEGORIA_CLIENTE.EMBAJADOR, CATEGORIA_CLIENTE.ACUERDO];

/**
 * Título que sale en el comprobante IMPRESO para la Entrega sin cargo y su Devolución (decisión D9):
 * en pantallas y base el concepto se llama "Entrega sin cargo", pero en papel conserva el nombre
 * del cliente. Se mapea por idProceso acá y NO desde procesos_venta.descripcion, así la UI y el
 * papel no se pisan.
 */
export const TITULO_COMPROBANTE_IMPRESO: Partial<Record<IdProceso, string>> = {
  [ID_PROCESO.ENTREGA_SIN_CARGO]:  'COTIZACIÓN Z',
  [ID_PROCESO.DEVOLUCION_ENTREGA]: 'ANULACIÓN Z',
  [ID_PROCESO.OBSEQUIO]:            'OBSEQUIO',
  [ID_PROCESO.DEVOLUCION_OBSEQUIO]: 'DEVOLUCIÓN DE OBSEQUIO',
};

export function tituloComprobanteImpreso(idProceso?: number, descripcion?: string): string | undefined {
  return TITULO_COMPROBANTE_IMPRESO[idProceso as IdProceso] ?? descripcion;
}

/**
 * Sigla de documento comercial (ver documento-comercial.service.ts) para Presupuesto/
 * Pedido/Nota de Empaque - mismo criterio que las siglas de comprobante fiscal (A/B/C/
 * NC/ND), pero para estos 3 procesos que todavía no pasan por AFIP.
 */
export const SIGLA_DOCUMENTO_COMERCIAL: Partial<Record<IdProceso, string>> = {
  [ID_PROCESO.PRESUPUESTO]:  'PRE',
  [ID_PROCESO.PEDIDO]:       'PED',
  [ID_PROCESO.NOTA_EMPAQUE]: 'NDE',
} as const;

/**
 * Origen del `idProducto` de cada línea de venta (columna `ventas_productos.tipoItem`).
 * Se persiste en BD, no cambiar los valores sin migración. Espejo de TipoItemVenta
 * en el backend (ventaEstados.ts).
 *
 * `idProducto` es una FK polimórfica: puede apuntar a `productos` (catálogo real) o a
 * `productos_presupuesto` (ítems libres). Antes se adivinaba mirando el proceso de la
 * venta, heurística que se rompía justo al facturar un Presupuesto (la venta deja de
 * ser presupuesto pero las líneas siguen apuntando a la otra tabla).
 *
 * Un ítem PRESUPUESTO no mueve stock y no tiene talles ni color. SÍ entra en el
 * descuento general de la venta: como `productos_presupuesto` no tiene columna
 * topeDescuento, cae al fallback de descuento pleno (ver TopeDescuentoDe en
 * addmod-ventas). Decisión del usuario (ago-2026), que revierte una anterior del mismo
 * mes en la que estos ítems iban forzados a tope 0.
 */
export const TIPO_ITEM = {
  CATALOGO: 'CATALOGO',
  PRESUPUESTO: 'PRESUPUESTO',
} as const;

export type TipoItem = ValueOf<typeof TIPO_ITEM>;

/**
 * Recargo por transferencia (HANDOFF-recargo-transferencia-10.md). Se persiste
 * como una línea más de `ventas_productos` (tipoItem=PRESUPUESTO, idProducto
 * NULL - ver esItemNoCatalogado) con esta descripción fija.
 *
 * OJO: no uses codProducto para identificarla al recargar la venta. Con
 * idProducto NULL, ObtenerProductosVenta (ventasRepository.ts, backend) la
 * resuelve con un LEFT JOIN contra productos/productos_presupuesto que nunca
 * matchea -> codProducto vuelve NULL después de guardar y reabrir. El único
 * campo que viaja intacto ida y vuelta (INSERT ventas_productos.descripcion /
 * SELECT vp.descripcion) es `descripcion` - por eso es lo que usan
 * ArmarItemRecargoTransferencia y CargarProductosDesdeVenta en
 * addmod-ventas.component.ts, tanto para el texto impreso (§5.f: nunca
 * "ajuste"/"diferencia", ya usados por las pseudolíneas de R2) como para la
 * identidad.
 */
export const DESCRIPCION_ITEM_RECARGO_TRANSFERENCIA = 'Recargo transferencia 10%';

/**
 * Línea NEGATIVA que la Factura final de una Nota de Empaque lleva por los adelantos aplicados
 * (oct-2026, F3). Se persiste como una línea más de `ventas_productos` (tipoItem PRESUPUESTO, sin
 * stock) para que el total siga siendo la suma de sus líneas. Es un derivado: se arma al guardar
 * (ver ArmarObjetoVenta), se saca de la grilla al reabrir y NO se imprime como ítem sino como fila
 * "Adelanto s/ Fact. ..." del resumen. Espejo de DESCRIPCION_ITEM_ADELANTO en el backend.
 */
export const DESCRIPCION_ITEM_ADELANTO = 'Adelanto aplicado';

/**
 * Porcentaje fijo del recargo por transferencia (10%, decisión del cliente -
 * ver handoff §3.d). Constante única: no se ABMea ni se parametriza por
 * empresa - si mañana cambia, se edita acá y en ningún otro lado.
 */
export const PORCENTAJE_RECARGO_TRANSFERENCIA = 0.10;

/**
 * empresas.condicion tal cual está en la base (ver seed en EasyStoreApi/src/db/
 * script.sql y CONDICION_RESPONSABLE_INSCRIPTO en aperturaIva.ts, backend) -
 * usado para gatear el check de recargo por transferencia a monotributistas
 * (handoff §3.a). No confundir con CondicionIva (condición del CLIENTE ante
 * IVA, ya importado en este archivo) - esto es la condición de la EMPRESA
 * emisora.
 */
export const CONDICION_IVA_RESPONSABLE_INSCRIPTO = 'Responsable Inscripto';

/** true si la línea NO es del catálogo real (sin stock, sin talles, sin descuento). */
export function esItemNoCatalogado(tipoItem?: string | null): boolean {
  return tipoItem === TIPO_ITEM.PRESUPUESTO;
}

/**
 * Fiscal (pide CAE a ARCA) vs Interna/NC X (no pasa por ARCA, no anula ni
 * modifica la venta original). Ver notas-venta.component.ts.
 */
export type TipoNotaCredito = 'FISCAL' | 'INTERNA';

const COMPROBANTES_NC_FISCAL = new Set<number>([
  TipoComprobanteAfip.NC_A,
  TipoComprobanteAfip.NC_B,
  TipoComprobanteAfip.NC_C,
]);

/**
 * true si entre las NC ya emitidas sobre una venta (venta.notas, ver
 * ObtenerNotasVenta en el backend) hay alguna fiscal (NC A/B/C). Se usa para
 * bloquear una segunda NC fiscal sobre la misma venta - la interna sí se
 * puede seguir emitiendo (ago-2026, pedido del cliente: puede querer las dos,
 * solo no repetir el mismo tipo).
 */
export function tieneNotaFiscal(notas?: Array<{ idTipoComprobante?: number }>): boolean {
  return !!notas?.some(n => COMPROBANTES_NC_FISCAL.has(n.idTipoComprobante!));
}

/** Análogo a tieneNotaFiscal, para la NC interna (X). */
export function tieneNotaInterna(notas?: Array<{ idTipoComprobante?: number }>): boolean {
  return !!notas?.some(n => n.idTipoComprobante === TipoComprobanteAfip.NC_X);
}

/**
 * Saldo ($) todavía disponible para emitir una NUEVA NC fiscal sobre una venta,
 * descontando lo ya acreditado por NC fiscales previas (venta.cantidadesAcreditadas.
 * totalAcreditado - ver ObtenerCantidadesAcreditadas en el backend). Reemplaza a
 * tieneNotaFiscal como gate real: antes se bloqueaba directamente la segunda NC
 * fiscal (ago-2026); ahora se permiten varias sobre la misma venta mientras quede
 * saldo, para devoluciones parciales sucesivas (sep-2026). NC internas (X) no
 * restan acá - no acreditan contra el comprobante fiscal original.
 */
export function saldoDisponibleNotaFiscal(
  venta?: { total?: number; cantidadesAcreditadas?: { totalAcreditado?: number } }
): number {
  const total = venta?.total ?? 0;
  const totalAcreditado = venta?.cantidadesAcreditadas?.totalAcreditado ?? 0;
  return Math.max(0, total - totalAcreditado);
}

/**
 * Análogo a saldoDisponibleNotaFiscal, pero para NC INTERNAS (X) - bucket
 * independiente (venta.cantidadesAcreditadasInterna, ver
 * ObtenerCantidadesAcreditadasInterna en el backend). Reemplaza a tieneNotaInterna
 * como gate real: antes se bloqueaba directamente la segunda NC interna (ago-2026);
 * ahora se permiten varias mientras quede saldo, mismo mecanismo ya aprobado para
 * la fiscal (sep-2026) - necesario para ventas que solo pueden emitir NC interna
 * (Cotización, Ticket X, etc. - ver puedeElegirFiscal). NC fiscales no restan acá.
 */
export function saldoDisponibleNotaInterna(
  venta?: { total?: number; cantidadesAcreditadasInterna?: { totalAcreditado?: number } }
): number {
  const total = venta?.total ?? 0;
  const totalAcreditado = venta?.cantidadesAcreditadasInterna?.totalAcreditado ?? 0;
  return Math.max(0, total - totalAcreditado);
}

/**
 * IDs internos de condiciones de pago.
 */
export const ID_CONDICION_PAGO = {
  CONTADO: 1,
  CUENTA_CORRIENTE: 2,
  PAGO_DIGITAL: 3,
  OTRO: 4,
} as const;
export type idCondicionPago = ValueOf<typeof ID_CONDICION_PAGO>;

/**
 * Strings que identifican el tipo de proceso relacionado a una venta.
 * Se persisten en BD, no cambiar los valores sin migración.
 */
export const TIPO_RELACIONADO = {
  PRESUPUESTO:  'PRESUPUESTO',
  PEDIDO:       'PEDIDO',
  NOTA_EMPAQUE: 'NOTA DE EMPAQUE',
} as const;

export type TipoRelacionado = ValueOf<typeof TIPO_RELACIONADO>;

/**
 * Strings que identifican el estado relacionado a una factura enviada.
 * COTIZACION es un estado interno para saber si el boton facturar debe pasar la venta a facturar o solo cerrar
 */
export const ESTADO_FACTURA = {
  APROBADO:  'Aprobado',
  COTIZACION:'Cotizacion'
} as const;

export type EstadoFactura = ValueOf<typeof ESTADO_FACTURA>;

//Maximo de talles disponibles
export const MAX_TALLES = 10;

//Escala fija de talles t1..t10 mostrada como header en las grillas de venta/recepción/stock por talla
export const TALLES_ESTANDAR: string[] = ['XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', '4XL', '5XL', '6XL'];

/**
 * Comprobante por defecto según
 * condición IVA del cliente.
 *
 * Ejemplo:
 * Consumidor Final -> Factura B
 */
export const COMPROBANTE_POR_CONDICION_IVA:
  Record<CondicionIva, TipoComprobante> = {

  [CONDICION_IVA.RESPONSABLE_INSCRIPTO]:
    TIPO_COMPROBANTE.FACTURA_A,

  [CONDICION_IVA.CONSUMIDOR_FINAL]:
    TIPO_COMPROBANTE.FACTURA_B,

  [CONDICION_IVA.MONOTRIBUTO]:
    TIPO_COMPROBANTE.FACTURA_A,

  [CONDICION_IVA.MONOTRIBUTO_SOCIAL]:
    TIPO_COMPROBANTE.FACTURA_A,

  // RI→Exento = Factura B (regla AFIP estándar: A solo aplica si el receptor
  // también es RI/Mono/MonoSocial). Corregido jul-2026 - se había asumido por
  // error que Exento se facturaba igual que Responsable Inscripto (Factura A).
  // Cuando la empresa emisora es Mono, PrepararFacturacionCliente fuerza
  // Factura C sin importar la condición del cliente.
  [CONDICION_IVA.EXENTO]:
    TIPO_COMPROBANTE.FACTURA_B,

  [CONDICION_IVA.IVA_NO_ALCANZADO]:
    TIPO_COMPROBANTE.FACTURA_B,

  [CONDICION_IVA.SIN_CLIENTE]:
    TIPO_COMPROBANTE.FACTURA_B,
} as const;

/**
 * IDs de listas de precio.
 *
 * LISTA_3 (35%, "Lista 3.5" en el nombre de negocio) se eliminó ago-2026 -
 * confirmado sin clientes ni ventas/presupuestos/facturas históricas antes de
 * sacarla (ver Diagnostico impacto Lista 3.5 - ago-2026.sql). El id 3 queda
 * hueco a propósito: no se renumeran LISTA_4/5/6 para no tener que migrar los
 * clientes/ventas ya persistidos con esos ids.
 */
export const LISTA_PRECIO = {
  CONSUMIDOR_FINAL: 1,
  LISTA_2: 2,
  LISTA_4: 4,
  LISTA_5: 5,
  LISTA_6: 6,
} as const;

export type IdListaPrecio = ValueOf<typeof LISTA_PRECIO>;

/**
 * Multiplicadores de precio según lista asignada.
 *
 * Ejemplo: 0.70 = 30% descuento.
 *
 * OJO: esto queda vigente SOLO para nota-credito-x.component.ts (calcularPrecioCliente),
 * que todavía no tiene columna "Desc. %" por ítem y sigue horneando el descuento
 * directo en el precio. Para Presupuesto/Pedido/Factura (addmod-ventas) el descuento
 * de lista dejó de calcularse así (ago-2026, ver LISTA_PRECIO_CONFIG más abajo) -
 * no reintroducir este multiplicador ahí.
 */
export const MULTIPLICADOR_LISTA_PRECIO: Record<IdListaPrecio, number> = {
  [LISTA_PRECIO.CONSUMIDOR_FINAL]: 1.00,
  [LISTA_PRECIO.LISTA_2]: 0.70,
  [LISTA_PRECIO.LISTA_4]: 0.60,
  [LISTA_PRECIO.LISTA_5]: 0.55,
  [LISTA_PRECIO.LISTA_6]: 0.50,
} as const;

/**
 * Descuento (%) por lista de precio, para Presupuesto/Pedido/Factura
 * (addmod-ventas.component.ts) - ago-2026.
 *
 * Reemplaza, para estos 3 procesos, al esquema de multiplicador-sobre-precio:
 * en vez de hornear el % directo en `unitario` (invisible en el resumen), se
 * precarga en el mismo campo `descuentoManual` que ya usa la columna "Desc. %"
 * por ítem - así el descuento de lista queda visible igual que cualquier otro
 * (Precio bruto - Descuento + IVA). `unitario` deja de depender de la lista:
 * siempre es el precio de catálogo bruto (ver AplicarDescuentoDeLista).
 *
 * `editable: false` (Lista 4.0/4.5/5.0): el % se fuerza siempre en cada ítem,
 * no se puede desactivar ni cambiar, y el descuento general de cabecera queda
 * bloqueado en cuanto hay ítems cargados (mecanismo ya existente, hayDescuentoPorItem).
 *
 * `editable: true` (Lista 3.0, hoy la única): el % se precarga como sugerido
 * pero el usuario lo puede cambiar libremente por producto, dentro del rango
 * [DESCUENTO_LISTA_EDITABLE_MIN_DEFAULT, DESCUENTO_LISTA_EDITABLE_MAX_DEFAULT]
 * (parametrizable vía tabla `parametros`, claves CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN/MAX
 * - ver parametros.service.ts). Estos clientes además NUNCA pueden usar el
 * descuento general de cabecera, ni siquiera antes de cargar ítems (decisión
 * del usuario, ago-2026) - ver listaPrecioBloqueaDescuentoGeneral.
 *
 * Consumidor Final no tiene entrada acá: sin descuento de lista, comportamiento
 * sin cambios.
 */
export const LISTA_PRECIO_CONFIG: Partial<Record<IdListaPrecio, { descuento: number; editable: boolean }>> = {
  [LISTA_PRECIO.LISTA_2]: { descuento: 30, editable: true },
  [LISTA_PRECIO.LISTA_4]: { descuento: 40, editable: false },
  [LISTA_PRECIO.LISTA_5]: { descuento: 45, editable: false },
  [LISTA_PRECIO.LISTA_6]: { descuento: 50, editable: false },
} as const;

/** true si la lista del cliente permite editar el % por ítem (hoy solo Lista 3.0). */
export function listaPrecioEditablePorItem(idListaPrecio?: number | null): boolean {
  if (idListaPrecio == null) return false;
  return LISTA_PRECIO_CONFIG[idListaPrecio as IdListaPrecio]?.editable === true;
}

/**
 * true si la lista del cliente es "fija" (LISTA_PRECIO_CONFIG con editable:false - hoy Lista
 * 4.0/4.5/5.0). Para estas listas el % NO es un descuento visible (oct-2026, pedido del
 * cliente): la lista ES el precio, así que se hornea en el precio unitario del ítem (ver
 * PrecioItemSegunComprobante en addmod-ventas) y no aparece "Desc." en ninguna pantalla ni
 * comprobante. Lista 3.0 (editable) queda afuera: conserva su % por ítem visible.
 * Espejo backend: esListaPrecioNeto en ventaEstados.ts (EasyStoreApi) - mantener ambos
 * sincronizados si se agrega/quita una lista fija.
 */
export function listaConPrecioNeto(idListaPrecio?: number | null): boolean {
  if (idListaPrecio == null) return false;
  const config = LISTA_PRECIO_CONFIG[idListaPrecio as IdListaPrecio];
  return !!config && !config.editable;
}

/** % de la lista fija (ver listaConPrecioNeto); 0 si la lista no es fija. */
export function descuentoListaPrecioNeto(idListaPrecio?: number | null): number {
  if (!listaConPrecioNeto(idListaPrecio)) return 0;
  return LISTA_PRECIO_CONFIG[idListaPrecio as IdListaPrecio]!.descuento;
}

/**
 * true si la lista del cliente prohíbe el descuento general de cabecera, incondicionalmente
 * (no solo cuando ya hay % cargado por ítem, a diferencia de hayDescuentoPorItem). Aplica a
 * TODA lista con entrada en LISTA_PRECIO_CONFIG (fija o editable), no solo a Lista 3.0.
 *
 * CORRECCIÓN (ago-2026, bug reportado): antes esto devolvía lo mismo que
 * listaPrecioEditablePorItem, con la premisa de que las listas fijas no lo necesitaban
 * porque "en cuanto se carga el primer ítem ya quedan con descuentoManual > 0, y el
 * mecanismo existente (hayDescuentoPorItem) bloquea la cabecera solo". Esa premisa no
 * cubre la ventana entre seleccionar el cliente y cargar el primer ítem: con lista fija
 * (ej. Lista 5.0) y carrito vacío, hayDescuentoPorItem daba false y el campo "Descuento"
 * general quedaba habilitado. Con lista editable (Lista 3.0) el bug no se notaba porque
 * ya estaba cubierto acá desde el vamos.
 */
export function listaPrecioBloqueaDescuentoGeneral(idListaPrecio?: number | null): boolean {
  if (idListaPrecio == null) return false;
  return LISTA_PRECIO_CONFIG[idListaPrecio as IdListaPrecio] != null;
}

/**
 * Tope mínimo/máximo (%) por defecto para el descuento editable de Lista 3.0, usados
 * si todavía no se sembró el valor real en la tabla `parametros` (o falla la lectura).
 * Valores reales parametrizables vía CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN/MAX - "puede
 * cambiar" (decisión del usuario, ago-2026), por eso no son un valor fijo en código.
 */
export const DESCUENTO_LISTA_EDITABLE_MIN_DEFAULT = 10;
export const DESCUENTO_LISTA_EDITABLE_MAX_DEFAULT = 50;

/** Claves en la tabla `parametros` (clave/valor) para el tope de Lista 3.0. */
export const CLAVE_PARAMETRO_DESCUENTO_LISTA_MIN = 'descuentoLista3Min';
export const CLAVE_PARAMETRO_DESCUENTO_LISTA_MAX = 'descuentoLista3Max';

/**
 * true si el cliente es Mayorista con lista de precio propia (≠ Consumidor Final), o
 * tiene Lista 3.0 (LISTA_PRECIO.LISTA_2) sin importar su Categoría.
 *
 * REINTRODUCIDA (ago-2026) con un propósito distinto al que tenía antes. Hasta ahora
 * decidía, en los TOTALES de la venta, si el IVA se sumaba arriba de un precio neto
 * (mayorista) o se discriminaba de un precio que ya lo incluía (resto) - esa distinción
 * se eliminó, los totales discriminan IVA de la misma forma para todos (ver historial de
 * git de esta función).
 *
 * Lo que SÍ sigue haciendo falta distinguir es el precio de catálogo EN SÍ, antes de
 * aplicar cualquier descuento: el catálogo tiene un único precio por producto/servicio,
 * que es el precio final de Consumidor Final (ya con IVA, sin ningún ajuste). Para estos
 * clientes (mayorista con lista propia, o Lista 3.0) hay que sumarle el 21% de IVA a ese
 * precio de catálogo ANTES de aplicar el descuento de lista - "precio lista minorista +
 * IVA", a diferencia de Consumidor Final que usa el precio de catálogo tal cual. Se usa
 * en addmod-ventas.component.ts, en el momento de agregar un producto/servicio/ítem
 * libre al carrito (ver PrecioConIvaSegunLista) - NO en el descuento de lista en sí, que
 * sigue siendo igual para todos vía LISTA_PRECIO_CONFIG.
 */
export function esMayoristaConListaPropia(
  idCategoria?: number | null,
  idListaPrecio?: number | null
): boolean {
  if (idListaPrecio === LISTA_PRECIO.LISTA_2) return true;

  return idCategoria === CATEGORIA_CLIENTE.MAYORISTA &&
         idListaPrecio != null &&
         idListaPrecio !== LISTA_PRECIO.CONSUMIDOR_FINAL;
}

/**
 * Estados posibles de una venta.
 *
 * Todavía se mantienen las variantes
 * masculinas/femeninas para no romper
 * compatibilidad con el sistema actual.
 */
export const ESTADO_VENTA = {
  // Estado inicial del Presupuesto (nov-2026). Pedido/Factura/Cotización siguen naciendo Aprobado.
  EMITIDO: 'Emitido',
  APROBADO: 'Aprobado',
  APROBADA: 'Aprobada',

  FACTURADO: 'Facturado',
  FACTURADA: 'Facturada',

  ASOCIADO: 'Asociado',
  ASOCIADA: 'Asociada',

  // Estado "en uso" del Presupuesto cuando se usó para armar un Pedido/Nota de
  // Empaque (circuito abierto en otro documento, todavía no hay comprobante ni
  // cobro). Si se factura directo, pasa a FACTURADO/A en vez de quedar acá (ver
  // RELACION_CIERRE en el backend, ventaEstados.ts) - ago-2026. En los dos casos
  // no vuelve a aparecer para elegir (ver ESTADOS_ASOCIADO más abajo).
  RELACIONADO: 'Relacionado',

  PENDIENTE: 'Pendiente',
  FINALIZADA: 'Finalizada',
} as const;

export type EstadoVenta =
  ValueOf<typeof ESTADO_VENTA>;

/**
 * Sets reutilizables para validaciones.
 */
const ESTADOS_FACTURADO = new Set<EstadoVenta>([
  ESTADO_VENTA.FACTURADO,
  ESTADO_VENTA.FACTURADA,
]);

const ESTADOS_ASOCIADO = new Set<EstadoVenta>([
  ESTADO_VENTA.ASOCIADO,
  ESTADO_VENTA.ASOCIADA,
  // RELACIONADO es el equivalente de "ya usado/no disponible" para Presupuesto.
  ESTADO_VENTA.RELACIONADO,
]);

/**
 * Helpers expresivos de estado.
 *
 * Ejemplo:
 * estadoVenta.esFacturado(venta.estado)
 */
export const estadoVenta = {

  esFacturado: (estado: EstadoVenta): boolean =>
    ESTADOS_FACTURADO.has(estado),

  esAsociado: (estado: EstadoVenta): boolean =>
    ESTADOS_ASOCIADO.has(estado),

  esPendiente: (estado: EstadoVenta): boolean =>
    estado === ESTADO_VENTA.PENDIENTE,

} as const;

/**
 * Estados "abiertos" en los que se permite dar de baja un Presupuesto/Pedido/
 * Nota de Empaque (decisión 19/07/2026). Espejo del mismo mapa en el backend
 * (ventaEstados.ts) - se usa acá solo para habilitar/deshabilitar el botón en
 * el front; la validación real (la que importa) la hace el backend.
 */
const ESTADOS_ABIERTOS_BAJA: Partial<Record<IdProceso, EstadoVenta[]>> = {
  [ID_PROCESO.PRESUPUESTO]:  [ESTADO_VENTA.EMITIDO],
  [ID_PROCESO.PEDIDO]:       [ESTADO_VENTA.APROBADO],
  [ID_PROCESO.NOTA_EMPAQUE]: [ESTADO_VENTA.PENDIENTE, ESTADO_VENTA.APROBADA],
};

export function puedeDarseDeBaja(idProceso?: number, estado?: string): boolean {
  const estadosAbiertos = ESTADOS_ABIERTOS_BAJA[idProceso as IdProceso];
  if (!estadosAbiertos) return false;
  return estadosAbiertos.includes(estado as EstadoVenta);
}

/**
 * Una Nota de Empaque solo se puede modificar en Pendiente/Aprobada (oct-2026, es el paso de
 * control previo a facturar). Asociada/Facturada ya fue usada por una factura: reabrirla y
 * guardarla la devolvería a Pendiente y permitiría facturarla de nuevo. Espejo de
 * puedeEditarseNotaEmpaque (backend, ventaEstados.ts) - acá es solo para la UI, la
 * validación real la hace el backend en ModificarBody. El resto de los procesos no cambia.
 */
export function puedeEditarseVenta(idProceso?: number, estado?: string): boolean {
  if (idProceso !== ID_PROCESO.NOTA_EMPAQUE) return true;
  return estado === ESTADO_VENTA.PENDIENTE || estado === ESTADO_VENTA.APROBADA;
}

/**
 * Estados que ofrece el filtro "Estado" del listado según el proceso elegido (nov-2026). Salen de los
 * estados reales que hay en la base (key = idProceso). Asociado/Asociada: la Nota de Empaque tiene filas con
 * los dos géneros; el backend los trae juntos.
 */
export const ESTADOS_POR_PROCESO: Record<number, string[]> = {
  1: [ESTADO_VENTA.FACTURADA],
  2: [ESTADO_VENTA.FINALIZADA, ESTADO_VENTA.FACTURADA],
  3: [ESTADO_VENTA.FACTURADA, ESTADO_VENTA.FINALIZADA],
  4: [ESTADO_VENTA.FINALIZADA],
  5: [ESTADO_VENTA.EMITIDO, ESTADO_VENTA.RELACIONADO, ESTADO_VENTA.FACTURADO],
  6: [ESTADO_VENTA.APROBADO, ESTADO_VENTA.ASOCIADO, ESTADO_VENTA.RELACIONADO, ESTADO_VENTA.FACTURADO],
  7: [ESTADO_VENTA.PENDIENTE, ESTADO_VENTA.APROBADA, ESTADO_VENTA.ASOCIADA, ESTADO_VENTA.FACTURADA],
  8: [ESTADO_VENTA.FINALIZADA],
  9: [ESTADO_VENTA.FINALIZADA],
};

/** Estados "abiertos": solo ahí tiene sentido avisar que la entrega está vencida / por vencer. */
export const ESTADOS_ENTREGA_ABIERTA = new Set<string>([
  ESTADO_VENTA.EMITIDO, ESTADO_VENTA.APROBADO, ESTADO_VENTA.APROBADA, ESTADO_VENTA.PENDIENTE,
  ESTADO_VENTA.ASOCIADO, ESTADO_VENTA.ASOCIADA,
]);

/**
 * Tipos de método de pago (string, tal como viene del backend).
 * Usado para detectar comportamientos especiales (ej: abrir diálogo cheque).
 */
export const TIPO_METODO_PAGO = {
  CHEQUE:          'CHEQUE',
  CREDITO:         'CREDITO',
  DEBITO:          'DEBITO',
  TRANSFERENCIA:   'TRANSFERENCIA',
  EFECTIVO:        'EFECTIVO',
  DIGITAL:         'DIGITAL',
  CUENTA_CORRIENTE:'CUENTA_CORRIENTE',
  SALDO_FAVOR:     'SALDO_FAVOR',
} as const;

export type TipoMetodoPago = keyof typeof TIPO_METODO_PAGO;

/**
 * Un método sirve para cobrarle a un cliente solo si su tipo está en TIPO_METODO_PAGO.
 * El endpoint misc/metodos-pago también devuelve métodos de Compras (TARJETA_PROVEEDOR,
 * CHEQUE_PROPIO): si se ofrecen en un cobro, la plata cae directo al fondo del método en
 * vez de ir a Valores a Acreditar. Lista blanca: un tipo nuevo no aparece hasta sumarlo acá.
 */
export const esMetodoDeCobro = (tipo?: string): boolean =>
  !!tipo && (Object.values(TIPO_METODO_PAGO) as string[]).includes(tipo);

/**
 * Tipos de retención sufrida al cobrar (Ganancias/IIBB/SUSS).
 * Hoy solo se habilita en la UI cuando el método es CHEQUE (ver DatosRetencion en
 * Factura.ts), pero el valor persiste igual sin importar el método, para no tener
 * que tocar este catálogo el día que se habilite para otros métodos.
 */
export const TIPO_RETENCION = {
  GANANCIAS: 'GANANCIAS',
  IIBB:      'IIBB',
  SUSS:      'SUSS',
} as const;

export type TipoRetencion = ValueOf<typeof TIPO_RETENCION>;

export const TIPO_RETENCION_OPCIONES: { value: TipoRetencion; label: string }[] = [
  { value: TIPO_RETENCION.GANANCIAS, label: 'Ganancias' },
  { value: TIPO_RETENCION.IIBB,      label: 'Ing. Brutos' },
  { value: TIPO_RETENCION.SUSS,      label: 'SUSS' },
];
