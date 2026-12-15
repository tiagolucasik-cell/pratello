import { Armchair, Clock, KeyRound, Users } from 'lucide-react';
import { useState } from 'react';
import { TABLE_COUNT } from '../data/mockData';
import { useApp } from '../context/AppContext';
import { formatPrice, formatTime, minutesSince } from '../utils/format';
import { tableOrders } from '../utils/tables';
import Modal from './Modal';

const ALL = Array.from({ length: TABLE_COUNT }, (_, i) => String(i + 1).padStart(2, '0'));

/** Cozinha/salão: mapa das mesas, quem está em cada uma e botão para liberar. */
export default function TablesModal({ onClose }: { onClose: () => void }) {
  const { tables, orders, closeTable } = useApp();
  const [selected, setSelected] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const current = tables.find((t) => t.table === selected);
  const consumed = current ? tableOrders(current, orders) : [];
  const total = consumed.reduce((s, o) => s + o.total, 0);
  const openOrders = consumed.filter((o) => o.status !== 'entregue').length;
  const unpaid = consumed.filter((o) => o.payment.status !== 'pago').length;

  const pick = (t: string) => {
    setSelected(t === selected ? null : t);
    setConfirming(false);
  };

  return (
    <Modal open title="Mesas do salão" onClose={onClose}>
      <div className="mb-4 flex flex-wrap gap-3 text-xs font-semibold text-zinc-600">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-white ring-1 ring-zinc-300" /> Livre ({TABLE_COUNT - tables.length})
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-yellow-400" /> Ocupada ({tables.length})
        </span>
      </div>

      <div className="grid grid-cols-5 gap-2">
        {ALL.map((t) => {
          const busy = tables.find((x) => x.table === t);
          return (
            <button
              key={t}
              onClick={() => pick(t)}
              aria-pressed={selected === t}
              aria-label={`Mesa ${t}${busy ? ', ocupada' : ', livre'}`}
              className={`flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-extrabold transition ${
                busy ? 'bg-yellow-400 text-zinc-900' : 'bg-white text-zinc-500 ring-1 ring-zinc-200'
              } ${selected === t ? 'ring-4 ring-zinc-900' : 'hover:scale-105'}`}
            >
              <Armchair size={16} className={busy ? '' : 'opacity-50'} />
              {t}
            </button>
          );
        })}
      </div>

      {selected && (
        <div className="mt-4 rounded-xl bg-zinc-50 p-4 ring-1 ring-zinc-200">
          {!current ? (
            <p className="text-sm text-zinc-600">
              <b className="text-zinc-900">Mesa {selected} livre.</b> Ela é aberta quando um cliente a escolhe no app.
            </p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-zinc-900">Mesa {current.table}</p>
                  <p className="text-sm text-zinc-600">Aberta por {current.openedBy}</p>
                </div>
                <span className="flex items-center gap-1 rounded-lg bg-zinc-900 px-2 py-1 font-mono text-sm font-bold tracking-widest text-yellow-400" title="Código da mesa">
                  <KeyRound size={14} /> {current.code}
                </span>
              </div>
              <ul className="mt-3 grid grid-cols-2 gap-2 text-sm text-zinc-700">
                <li className="flex items-center gap-1.5">
                  <Clock size={14} className="text-zinc-400" /> Desde {formatTime(current.openedAt)} ({minutesSince(current.openedAt)} min)
                </li>
                <li className="flex items-center gap-1.5">
                  <Users size={14} className="text-zinc-400" /> {current.clientIds.length} aparelho(s)
                </li>
                <li>
                  {consumed.length} pedido(s) · <b>{formatPrice(total)}</b>
                </li>
                <li className={unpaid ? 'font-semibold text-red-600' : 'text-green-700'}>{unpaid ? `${unpaid} a receber` : 'Tudo pago'}</li>
              </ul>
              {confirming ? (
                <div className="mt-4 space-y-2">
                  {(openOrders > 0 || unpaid > 0) && (
                    <p className="rounded-lg bg-red-50 p-2 text-xs font-semibold text-red-700">
                      Atenção: {openOrders > 0 && `${openOrders} pedido(s) em andamento`}
                      {openOrders > 0 && unpaid > 0 && ' e '}
                      {unpaid > 0 && `${unpaid} pedido(s) sem pagamento`}.
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2">
                    <button onClick={() => setConfirming(false)} className="rounded-xl bg-white py-2.5 text-sm font-bold text-zinc-700 ring-1 ring-zinc-200 hover:bg-zinc-100">
                      Cancelar
                    </button>
                    <button
                      onClick={() => {
                        closeTable(current.table);
                        setConfirming(false);
                      }}
                      className="rounded-xl bg-red-600 py-2.5 text-sm font-bold text-white hover:bg-red-700"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              ) : (
                <button onClick={() => setConfirming(true)} className="mt-4 w-full rounded-xl bg-zinc-900 py-2.5 text-sm font-bold text-white hover:bg-zinc-800">
                  Liberar mesa (grupo foi embora)
                </button>
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
