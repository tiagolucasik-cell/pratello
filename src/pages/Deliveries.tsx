import { ArrowLeft, Banknote, Bike, CalendarClock, Check, KeyRound, Navigation, PackageCheck, Phone, Zap } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { DeliveryCodeModal } from '../components/DeliveryCode';
import ThemeToggle from '../components/ThemeToggle';
import { Button } from '../components/ui';
import { useApp } from '../context/AppContext';
import type { Order } from '../types';
import { formatLocation, formatLocationFull, formatPayment, formatPrice, isToday } from '../utils/format';
import { formatSlot } from '../utils/schedule';

const mapsUrl = (o: Order) => `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(formatLocationFull(o.location).replace(/ · /g, ', '))}`;

/** Área do entregador (celular): o que buscar, para onde levar e quanto receber. */
export default function Deliveries() {
  const { orders, advanceOrder, deliverOrder, markOrderPaid } = useApp();
  const [codeFor, setCodeFor] = useState<Order | null>(null);

  const mine = orders.filter((o) => o.location.mode === 'delivery' && !o.cancelledAt);
  const due = (o: Order) => o.scheduledFor ?? o.createdAt;
  const riding = mine.filter((o) => o.status === 'pronto').sort((a, b) => due(a) - due(b));
  const waiting = mine.filter((o) => o.status === 'preparo').sort((a, b) => due(a) - due(b));
  const done = mine.filter((o) => o.status === 'entregue' && isToday(o.updatedAt));
  const toCollect = riding.filter((o) => o.payment.status !== 'pago').reduce((s, o) => s + o.total, 0);

  const card = (o: Order) => {
    const isRiding = o.status === 'pronto';
    const paid = o.payment.status === 'pago';
    return (
      <li key={o.id} data-delivery={o.number} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-200">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-extrabold text-zinc-900">#{o.number} · {o.customerName}</p>
            <p className="text-sm font-semibold text-zinc-800">{formatLocation(o.location)}</p>
            {o.location.mode === 'delivery' && <p className="text-xs text-zinc-500">{o.location.address.district} · CEP {o.location.address.cep}</p>}
          </div>
          {o.shipping === 'expressa' && <span className="flex shrink-0 items-center gap-1 rounded-lg bg-zinc-900 px-2 py-1 text-xs font-bold text-yellow-400"><Zap size={12} /> Expressa</span>}
        </div>
        {o.scheduledFor && <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-yellow-700"><CalendarClock size={15} /> Agendado para {formatSlot(o.scheduledFor)}</p>}
        <p className="mt-2 text-sm text-zinc-600">{o.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}</p>
        {o.notes && <p className="mt-2 rounded-lg bg-yellow-50 p-2 text-sm text-yellow-900 ring-1 ring-yellow-200">{o.notes}</p>}

        <div className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-sm ring-1 ${paid ? 'bg-green-50 text-green-800 ring-green-200' : 'bg-zinc-100 text-zinc-800 ring-zinc-200'}`}>
          {paid ? <Check size={16} /> : <Banknote size={16} className="shrink-0" />}
          <span className="min-w-0 flex-1">{paid ? <b>Já está pago</b> : <><b>Receber {formatPrice(o.total)}</b><span className="block text-xs">{formatPayment(o.payment)}</span></>}</span>
          {!paid && isRiding && <button onClick={() => markOrderPaid(o.id)} className="rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-zinc-900 ring-1 ring-zinc-300 hover:bg-yellow-100">Recebi</button>}
        </div>

        <div className="mt-3 flex gap-2">
          <a href={mapsUrl(o)} target="_blank" rel="noreferrer" className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-100 py-2.5 text-sm font-bold text-zinc-800 hover:bg-zinc-200"><Navigation size={16} /> Rota</a>
          {o.phone && <a href={`tel:${o.phone.replace(/\D/g, '')}`} className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-zinc-100 py-2.5 text-sm font-bold text-zinc-800 hover:bg-zinc-200"><Phone size={16} /> Ligar</a>}
        </div>
        {isRiding ? (
          <Button size="lg" className="mt-2 w-full" onClick={() => (o.deliveryCode ? setCodeFor(o) : deliverOrder(o.id, ''))}><KeyRound size={18} /> Entregar</Button>
        ) : (
          <Button size="lg" variant="dark" className="mt-2 w-full" onClick={() => advanceOrder(o.id)}><PackageCheck size={18} /> Peguei, saindo para entrega</Button>
        )}
      </li>
    );
  };

  const group = (title: string, list: Order[], empty: string) => (
    <section>
      <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-500">{title} ({list.length})</h2>
      {list.length ? <ul className="space-y-3">{list.map(card)}</ul> : <p className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">{empty}</p>}
    </section>
  );

  return (
    <div className="min-h-screen bg-zinc-100">
      <header className="sticky top-0 z-30 bg-zinc-900 text-white">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <Link to="/pedidos" className="rounded-xl p-2 text-zinc-300 hover:bg-zinc-800" aria-label="Voltar à cozinha"><ArrowLeft size={20} /></Link>
          <h1 className="flex items-center gap-2 text-lg font-extrabold"><Bike size={20} className="text-yellow-400" /> Entregas</h1>
          <span className="ml-auto"><ThemeToggle light /></span>
        </div>
        <dl className="mx-auto grid max-w-2xl grid-cols-3 gap-2 px-4 pb-4 text-center">
          {[['Na rua', riding.length], ['Entregues hoje', done.length], ['A receber', formatPrice(toCollect)]].map(([k, v]) => (
            <div key={k} className="flex flex-col-reverse rounded-xl bg-white/10 py-2"><dt className="text-[11px] text-zinc-400">{k}</dt><dd className="text-lg font-extrabold">{v}</dd></div>
          ))}
        </dl>
      </header>
      <main className="mx-auto max-w-2xl space-y-8 px-4 py-6">
        {group('Na rua', riding, 'Nenhuma entrega em andamento.')}
        {group('Em preparo na cozinha', waiting, 'Nada para buscar agora.')}
      </main>
      {codeFor && <DeliveryCodeModal orderNumber={codeFor.number} customerName={codeFor.customerName} onConfirm={(c) => deliverOrder(codeFor.id, c)} onClose={() => setCodeFor(null)} />}
    </div>
  );
}
