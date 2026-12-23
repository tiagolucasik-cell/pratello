import { BellRing, Check, Minus, Plus, Receipt, Users } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { TableSession } from '../types';
import { callStaff, useCalls, type CallKind } from '../utils/calls';
import { formatPrice, formatTime } from '../utils/format';
import { tableOrders } from '../utils/tables';
import Modal from './Modal';

/** Cliente: conta da mesa (de todos do grupo), divisão por pessoa e chamado do garçom. */
export default function MyTableModal({ table, name, onClose }: { table: TableSession; name: string; onClose: () => void }) {
  const { orders } = useApp();
  const calls = useCalls().filter((c) => c.table === table.table);
  const [people, setPeople] = useState(Math.max(2, table.clientIds.length));

  const list = tableOrders(table, orders);
  const sum = (l: typeof list) => Math.round(l.reduce((s, o) => s + o.total, 0) * 100) / 100;
  const total = sum(list);
  const due = sum(list.filter((o) => o.payment.status !== 'pago'));
  // arredonda para cima, para a soma das partes cobrir a conta
  const each = Math.ceil(Math.round((due / people) * 10_000) / 100) / 100;

  const call = (kind: CallKind, label: string, Icon: typeof BellRing) => {
    const waiting = calls.some((c) => c.kind === kind);
    return (
      <button
        data-call={kind}
        disabled={waiting}
        onClick={() => callStaff(table.table, kind, name)}
        className={`flex flex-col items-center gap-1.5 rounded-2xl p-4 text-sm font-bold transition active:scale-95 ${
          waiting ? 'bg-green-50 text-green-800 ring-1 ring-green-200' : 'bg-yellow-400 text-zinc-900 hover:bg-yellow-500'
        }`}
      >
        {waiting ? <Check size={22} /> : <Icon size={22} />}
        {waiting ? 'Já avisamos a equipe' : label}
      </button>
    );
  };

  return (
    <Modal open title={`Mesa ${table.table}`} onClose={onClose}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-3">
          {call('garcom', 'Chamar garçom', BellRing)}
          {call('conta', 'Pedir a conta', Receipt)}
        </div>

        <section>
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Pedidos da mesa</h3>
          {list.length === 0 ? (
            <p className="rounded-xl bg-zinc-50 p-4 text-sm text-zinc-600 ring-1 ring-zinc-200">Ninguém pediu ainda. Os pedidos de todos da mesa aparecem aqui.</p>
          ) : (
            <ul className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-200">
              {list.map((o) => (
                <li key={o.id} className="flex items-start justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900">{o.customerName} <span className="font-normal text-zinc-500">· #{o.number} · {formatTime(o.createdAt)}</span></p>
                    <p className="text-xs text-zinc-500">{o.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-bold text-zinc-900">{formatPrice(o.total)}</p>
                    <p className={`text-xs font-semibold ${o.payment.status === 'pago' ? 'text-green-700' : 'text-zinc-500'}`}>{o.payment.status === 'pago' ? 'Pago' : 'A pagar'}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {list.length > 0 && (
          <section className="rounded-2xl bg-zinc-900 p-5 text-white" data-split>
            <div className="flex justify-between text-sm text-zinc-300"><span>Total da mesa</span><span>{formatPrice(total)}</span></div>
            <div className="mt-1 flex justify-between text-sm text-zinc-300"><span>Falta pagar</span><b className="text-white">{formatPrice(due)}</b></div>
            {due > 0 ? (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
                <div>
                  <p className="mb-1.5 flex items-center gap-1.5 text-xs text-zinc-400"><Users size={13} /> Dividir por</p>
                  <div className="flex items-center rounded-xl bg-white/10">
                    <button onClick={() => setPeople((n) => Math.max(1, n - 1))} className="p-2.5 hover:bg-white/10" aria-label="Menos pessoas"><Minus size={16} /></button>
                    <span className="w-8 text-center font-bold" data-people>{people}</span>
                    <button onClick={() => setPeople((n) => Math.min(30, n + 1))} className="p-2.5 hover:bg-white/10" aria-label="Mais pessoas"><Plus size={16} /></button>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-xs text-zinc-400">Cada um paga</p>
                  <p className="text-2xl font-extrabold text-yellow-400" data-each>{formatPrice(each)}</p>
                </div>
              </div>
            ) : (
              <p className="mt-3 flex items-center gap-1.5 text-sm font-semibold text-yellow-400"><Check size={16} /> Conta paga. Obrigado!</p>
            )}
          </section>
        )}
      </div>
    </Modal>
  );
}
