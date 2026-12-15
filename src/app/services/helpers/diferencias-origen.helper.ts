// Registro de diferencias de una Nota de Empaque contra su Pedido/Presupuesto (dic-2026).
// El backend (ventasDiferenciasOrigen.ts) lo calcula en cada guardado y lo guarda como JSON en
// ventas.diferenciasOrigen. Este helper solo lo LEE y lo pasa a texto para el listado (tooltip)
// y el PDF de la NE; no calcula nada.
import { Venta } from '../../models/Factura';
import { LineasTalle } from '../../models/Producto';

interface CantidadYTalles { cantidad: number; talles: number[]; }

export interface DiferenciasOrigen {
  origen: { tipo: string; nro: number };
  agregados: string[];
  quitados: string[];
  cambiados: { item: string; idLineaTalle: number | null; antes: CantidadYTalles; despues: CantidadYTalles }[];
}

const NOMBRE_ORIGEN: Record<string, string> = { PEDIDO: 'Pedido', PRESUPUESTO: 'Presupuesto' };

// null si la NE no esta modificada o el JSON no se puede leer (un JSON roto no tiene que romper
// el listado ni la impresion).
export function ParsearDiferenciasOrigen(venta: Venta): DiferenciasOrigen | null {
  if (!venta.modificadaRespectoOrigen || !venta.diferenciasOrigen) return null;
  try {
    const d = JSON.parse(venta.diferenciasOrigen) as DiferenciasOrigen;
    return d?.origen ? { ...d, agregados: d.agregados ?? [], quitados: d.quitados ?? [], cambiados: d.cambiados ?? [] } : null;
  } catch {
    return null;
  }
}

export function EncabezadoDiferenciasOrigen(d: DiferenciasOrigen): string {
  return `Modificada respecto del ${NOMBRE_ORIGEN[d.origen.tipo] ?? d.origen.tipo} Nro ${d.origen.nro}`;
}

// Una linea por diferencia. Con lineasTalle los talles salen con su nombre (S, M, L...); sin
// ellas (listado) salen como T1..T10.
export function LineasDiferenciasOrigen(d: DiferenciasOrigen, lineasTalle: LineasTalle[] = []): string[] {
  const lineas: string[] = [];
  d.agregados.forEach(n => lineas.push(`Agregado: ${n}`));
  d.quitados.forEach(n => lineas.push(`Quitado: ${n}`));
  for (const c of d.cambiados) {
    const etiquetas = lineasTalle.find(l => l.id === c.idLineaTalle)?.talles ?? [];
    const talles: string[] = [];
    for (let i = 0; i < 10; i++) {
      const antes = c.antes.talles?.[i] ?? 0;
      const despues = c.despues.talles?.[i] ?? 0;
      if (antes !== despues) talles.push(`${etiquetas[i] || 'T' + (i + 1)} ${antes} -> ${despues}`);
    }
    lineas.push(`${c.item}: cantidad ${c.antes.cantidad} -> ${c.despues.cantidad}` + (talles.length ? ` (${talles.join(', ')})` : ''));
  }
  return lineas;
}
