import { BellRing, Check, Receipt } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { CALL_LABEL, resolveCall, useCalls } from '../utils/calls';
import { minutesSince } from '../utils/format';
import { playNewOrder } from '../utils/sound';

/** Cozinha/salão: mesas que chamaram o garçom ou pediram a conta. */
export default function WaiterCalls() {
  const calls = useCalls();
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    const arrived = known.current && calls.some((c) => !known.current!.has(c.id));
    known.current = new Set(calls.map((c) => c.id));
    if (arrived) playNewOrder();
  }, [calls]);

  if (calls.length === 0) return null;
  return (
    <ul className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Chamados das mesas">
      {calls.map((c) => (
        <li key={c.id} data-table-call={c.table} className="track-pop flex items-center gap-3 rounded-2xl bg-yellow-400 p-3 text-zinc-900 shadow-sm">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-zinc-900 text-yellow-400">{c.kind === 'conta' ? <Receipt size={20} /> : <BellRing size={20} />}</span>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="font-extrabold">Mesa {c.table} <span className="text-sm font-semibold">· {c.name.split(' ')[0]}</span></p>
            <p className="truncate text-sm">{CALL_LABEL[c.kind]}{minutesSince(c.at) > 0 ? ` · ${minutesSince(c.at)} min` : ''}</p>
          </div>
          <button onClick={() => resolveCall(c.id)} className="flex shrink-0 items-center gap-1 rounded-xl bg-zinc-900 px-3 py-2 text-sm font-bold text-white hover:bg-zinc-800"><Check size={15} /> Atender</button>
        </li>
      ))}
    </ul>
  );
}
