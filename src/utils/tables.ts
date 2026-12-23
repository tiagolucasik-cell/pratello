/**
 * Controle de mesas: quem abre uma mesa livre recebe um código de 4 dígitos.
 * Outro grupo só consegue usar a mesa (entrar ou pedir) se souber esse código.
 * A cozinha libera a mesa quando o grupo vai embora.
 */
import type { Order, TableSession } from '../types';
import { newDeliveryCode } from './format';

export type TableState = 'livre' | 'sua' | 'ocupada';

export function tableState(tables: TableSession[], table: string, clientId?: string): TableState {
  const t = tables.find((x) => x.table === table);
  if (!t) return 'livre';
  return clientId && t.clientIds.includes(clientId) ? 'sua' : 'ocupada';
}

/** Mesas em que o cliente está (normalmente uma só). */
export const tablesOf = (tables: TableSession[], clientId: string) => tables.filter((t) => t.clientIds.includes(clientId));

/** Pedidos feitos na mesa desde que ela foi aberta. */
export const tableOrders = (t: TableSession, orders: Order[]) =>
  orders.filter((o) => o.location.mode === 'mesa' && o.location.table === t.table && o.createdAt >= t.openedAt && !o.cancelledAt);

/**
 * Tira o cliente das mesas em que ele está (exceto `keep`).
 * Mesa que fica vazia e sem nenhum pedido é liberada; com pedido, só a cozinha libera.
 */
export function leaveTables(tables: TableSession[], clientId: string, orders: Order[], keep?: string): TableSession[] {
  return tables.flatMap((t) => {
    if (t.table === keep || !t.clientIds.includes(clientId)) return [t];
    const clientIds = t.clientIds.filter((id) => id !== clientId);
    if (clientIds.length === 0 && tableOrders(t, orders).length === 0) return [];
    return [{ ...t, clientIds }];
  });
}

/**
 * Coloca o cliente na mesa: abre se estiver livre, entra se já for dele
 * ou se o código conferir. Devolve as mesas novas ou a mensagem de erro.
 */
export function joinTable(
  tables: TableSession[],
  orders: Order[],
  table: string,
  who: { clientId: string; name: string },
  code = '',
): { tables: TableSession[] } | { error: string } {
  const current = tables.find((t) => t.table === table);
  if (current && !current.clientIds.includes(who.clientId)) {
    if (!code) return { error: `A mesa ${table} já está ocupada por outro grupo. Se você está com eles, digite o código da mesa.` };
    if (code !== current.code) return { error: 'Código da mesa incorreto. Peça o código a quem abriu a mesa.' };
  }
  const others = leaveTables(tables, who.clientId, orders, table);
  if (!current)
    return { tables: [...others, { table, code: newDeliveryCode(), openedBy: who.name, clientIds: [who.clientId], openedAt: Date.now() }] };
  return {
    tables: others.map((t) => (t.table === table && !t.clientIds.includes(who.clientId) ? { ...t, clientIds: [...t.clientIds, who.clientId] } : t)),
  };
}

/** Mesas ocupadas dos dados de exemplo: as que têm pedido em andamento. */
export function seedTablesFrom(orders: Order[]): TableSession[] {
  const out: TableSession[] = [];
  orders.forEach((o, i) => {
    if (o.location.mode !== 'mesa' || o.status === 'entregue' || out.some((t) => t.table === (o.location as { table: string }).table)) return;
    out.push({ table: o.location.table, code: String(3907 + i * 1111).slice(-4), openedBy: o.customerName, clientIds: [o.clientId], openedAt: o.createdAt - 5 * 60_000 });
  });
  return out;
}
