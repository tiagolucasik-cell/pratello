/** Chamados das mesas (garçom ou conta): o cliente pede no app e a cozinha/salão atende. */
import { uid } from './format';
import { syncedStore } from './synced';

export type CallKind = 'garcom' | 'conta';

export interface TableCall {
  id: string;
  table: string;
  kind: CallKind;
  name: string;
  at: number;
}

export const CALL_LABEL: Record<CallKind, string> = { garcom: 'Chamou o garçom', conta: 'Pediu a conta' };

export const callStore = syncedStore<TableCall[]>('pratello:v2:calls', () => []);
export const useCalls = () => callStore.use();

/** Registra o chamado; se a mesa já tem um igual em aberto, não repete. */
export function callStaff(table: string, kind: CallKind, name: string) {
  const list = callStore.get();
  if (list.some((c) => c.table === table && c.kind === kind)) return;
  callStore.set([...list, { id: uid('call'), table, kind, name, at: Date.now() }]);
}

export const resolveCall = (id: string) => callStore.set(callStore.get().filter((c) => c.id !== id));
export const clearTableCalls = (table: string) => {
  const list = callStore.get();
  if (list.some((c) => c.table === table)) callStore.set(list.filter((c) => c.table !== table));
};
