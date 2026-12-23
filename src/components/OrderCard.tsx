import { Armchair, ArrowRight, Banknote, Bike, CalendarClock, Check, ChefHat, Clock, CreditCard, KeyRound, Map, MessageCircle, MessageSquareText, Phone, Printer, QrCode, Sparkles, Star, Ticket, User, Zap } from 'lucide-react';
import { useState } from 'react';
import { useApp } from '../context/AppContext';
import type { Order } from '../types';
import { printOrder } from '../utils/print';
import { NEXT_ACTION_LABEL, formatPayment, formatPrice, formatTime, minutesSince } from '../utils/format';
import { formatSlot } from '../utils/schedule';
import { DeliveryCodeModal } from './DeliveryCode';
import DeliveryMapModal from './DeliveryMapModal';
import { Button } from './ui';

const PAYMENT_ICON = { cartao: CreditCard, pix: QrCode, dinheiro: Banknote };

interface Props {
  order: Order;
  onAdvance: () => void;
  onMarkPaid: () => void;
  /** Conclui a entrega conferindo o código; devolve false se o código estiver errado. */
  onDeliver: (code: string) => boolean;
  /** Pedido que acabou de chegar: pisca para chamar atenção. */
  isNew?: boolean;
}

/** Tempo de preparo previsto: o prato mais demorado do pedido. */
export function prepMinutesFor(order: Order, prepById: (id: string) => number | undefined): number {
  return Math.max(10, ...order.items.map((it) => prepById(it.productId) ?? 15));
}

export default function OrderCard({ order, onAdvance, onMarkPaid, onDeliver, isNew }: Props) {
  const { products } = useApp();
  const prep = prepMinutesFor(order, (id) => products.find((p) => p.id === id)?.prepTime);
  // em preparo, updatedAt = quando o preparo começou
  const cooking = order.status === 'preparo' ? minutesSince(order.updatedAt) : 0;
  const overdue = order.status === 'preparo' && cooking > prep;
  const [showMap, setShowMap] = useState(false);
  const [askCode, setAskCode] = useState(false);
  const needsCode = order.status === 'pronto' && !!order.deliveryCode;
  const isDelivery = order.location.mode === 'delivery';
  // na entrega, "pronto" significa que o entregador saiu com o pedido
  const action = isDelivery && order.status === 'preparo' ? 'Saiu para entrega' : NEXT_ACTION_LABEL[order.status];
  const waiting = minutesSince(order.createdAt);
  // agendado só atrasa depois do horário marcado
  const late = order.status !== 'entregue' && (order.scheduledFor ? Date.now() > order.scheduledFor : waiting >= 20);
  const loc = order.location;
  const PayIcon = PAYMENT_ICON[order.payment.method];
  const paid = order.payment.status === 'pago';

  return (
    <article data-order={order.number} className={`rounded-xl border border-zinc-200 bg-white p-4 shadow-sm ${isNew ? 'new-order ring-2 ring-yellow-400' : ''}`}>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-lg font-extrabold text-zinc-900">
            #{order.number}
            {isNew && <span className="rounded bg-yellow-400 px-1.5 py-0.5 text-[10px] font-bold uppercase text-zinc-900">Novo</span>}
            <button
              onClick={() => printOrder(order)}
              className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              title="Imprimir comanda"
              aria-label={`Imprimir comanda do pedido ${order.number}`}
            >
              <Printer size={15} />
            </button>
          </p>
          <p className="flex items-center gap-1 truncate text-sm text-zinc-600">
            <User size={14} className="shrink-0" /> {order.customerName}
          </p>
        </div>
        <span
          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold ${
            late ? 'bg-red-50 text-red-600' : 'bg-zinc-100 text-zinc-600'
          }`}
          title={`Pedido feito às ${formatTime(order.createdAt)}`}
        >
          <Clock size={12} /> {formatTime(order.createdAt)}
          {order.status !== 'entregue' && !order.scheduledFor && <span>· {waiting} min</span>}
        </span>
      </header>

      {order.scheduledFor && order.status !== 'entregue' && (
        <p data-scheduled className="mt-3 flex items-center gap-1.5 rounded-lg bg-yellow-400 px-3 py-2 text-sm font-bold text-zinc-900">
          <CalendarClock size={16} /> Para {formatSlot(order.scheduledFor)}
        </p>
      )}

      {/* Localização */}
      {loc.mode === 'mesa' ? (
        <div className="mt-3 flex items-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 text-white">
          <Armchair size={16} className="text-yellow-400" />
          <span className="text-sm font-bold">Mesa {loc.table}</span>
          <span className="ml-auto text-xs text-zinc-400">Salão</span>
        </div>
      ) : (
        <div className="mt-3 rounded-lg bg-yellow-50 px-3 py-2 text-sm ring-1 ring-yellow-200">
          <p className="flex items-center gap-1.5 font-bold text-zinc-900">
            <Bike size={16} /> Delivery
            {order.shipping === 'expressa' && (
              <span className="inline-flex items-center gap-0.5 rounded bg-zinc-900 px-1.5 py-0.5 text-[10px] text-yellow-400">
                <Zap size={10} /> Expressa
              </span>
            )}
            {order.channel === 'whatsapp' && (
              <span className="ml-auto inline-flex items-center gap-1 rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-bold text-white">
                <MessageCircle size={11} /> WhatsApp
              </span>
            )}
          </p>
          <p className="mt-0.5 text-zinc-800">
            {loc.address.street}, {loc.address.number}
            {loc.address.complement && ` - ${loc.address.complement}`}
          </p>
          <p className="text-xs text-zinc-600">
            {loc.address.district}
            {loc.address.city && ` · ${loc.address.city}/${loc.address.state}`} · CEP {loc.address.cep}
          </p>
          {order.phone && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-600">
              <Phone size={12} /> {order.phone}
            </p>
          )}
          <button
            onClick={() => setShowMap(true)}
            className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-lg bg-white py-1.5 text-xs font-bold text-zinc-800 ring-1 ring-yellow-300 hover:bg-yellow-100"
          >
            <Map size={14} /> {order.status === 'pronto' ? 'Acompanhar entregador' : 'Ver no mapa'}
          </button>
        </div>
      )}

      <ul className="mt-3 space-y-1 border-t border-zinc-100 pt-3 text-sm">
        {order.items.map((it, i) => (
          <li key={i} className="text-zinc-700">
            <b className="text-zinc-900">{it.quantity}x</b> {it.name}
            {it.extras?.length ? <span className="block pl-5 text-xs font-semibold text-green-700">+ {it.extras.map((e) => e.name).join(', ')}</span> : null}
            {it.removed?.length ? <span className="block pl-5 text-xs font-semibold text-red-600">SEM {it.removed.join(', ').toUpperCase()}</span> : null}
          </li>
        ))}
      </ul>

      {order.status === 'pendente' && (
        <p className="mt-2 flex items-center gap-1.5 text-xs text-zinc-500">
          <ChefHat size={13} /> Preparo previsto: <b className="text-zinc-700">{prep} min</b>
        </p>
      )}
      {order.status === 'preparo' && (
        <div className="mt-3" data-prep>
          <p className={`flex items-center justify-between text-xs font-semibold ${overdue ? 'text-red-600' : 'text-zinc-600'}`}>
            <span className="flex items-center gap-1.5">
              <ChefHat size={13} /> {overdue ? `Atrasado ${cooking - prep} min` : `Preparo: ${cooking} de ${prep} min`}
            </span>
            <span>pronto às {formatTime(order.updatedAt + prep * 60_000)}</span>
          </p>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100">
            <div className={`h-full rounded-full ${overdue ? 'bg-red-500' : 'bg-yellow-400'}`} style={{ width: `${Math.min(100, (cooking / prep) * 100)}%` }} />
          </div>
        </div>
      )}

      {order.rating && (
        <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-zinc-600" aria-label={`Cliente avaliou com ${order.rating} estrelas`}>
          Avaliação:
          {[1, 2, 3, 4, 5].map((n) => (
            <Star key={n} size={12} className={n <= order.rating! ? 'text-yellow-400' : 'text-zinc-300'} fill="currentColor" />
          ))}
        </p>
      )}

      {order.notes && (
        <p className="mt-3 flex gap-1.5 rounded-lg bg-yellow-50 p-2 text-sm text-yellow-900 ring-1 ring-yellow-200">
          <MessageSquareText size={16} className="mt-0.5 shrink-0" /> {order.notes}
        </p>
      )}

      {/* Pagamento */}
      <div className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-3 text-sm">
        <PayIcon size={16} className="shrink-0 text-zinc-500" />
        <span className="min-w-0 flex-1 text-zinc-700">{formatPayment(order.payment)}</span>
        {paid ? (
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-800">
            <Check size={12} /> Pago
          </span>
        ) : (
          <button
            onClick={onMarkPaid}
            title="Confirmar recebimento do pagamento"
            className="shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold text-zinc-700 ring-1 ring-zinc-300 hover:bg-yellow-100 hover:ring-yellow-400"
          >
            A receber · confirmar
          </button>
        )}
      </div>

      <footer className="mt-3 flex items-center justify-between gap-2">
        <div className="leading-tight">
          <span className="text-sm font-bold text-zinc-900">{formatPrice(order.total)}</span>
          {order.deliveryFee > 0 && <p className="text-[11px] text-zinc-500">inclui entrega {formatPrice(order.deliveryFee)}</p>}
          {!!order.comboDiscount && (
            <p className="flex items-center gap-1 text-[11px] font-semibold text-green-700">
              <Sparkles size={11} /> {order.comboName} · -{formatPrice(order.comboDiscount)}
            </p>
          )}
          {order.coupons && order.coupons.length > 0 && (
            <p className="flex items-center gap-1 text-[11px] font-semibold text-green-700" title={order.coupons.join(', ')}>
              <Ticket size={11} /> {order.coupons.join(' + ')}
              {order.discount ? ` · -${formatPrice(order.discount)}` : ''}
            </p>
          )}
        </div>
        {action && (
          <Button size="sm" onClick={needsCode ? () => setAskCode(true) : onAdvance}>
            {needsCode && <KeyRound size={14} />}
            {action} {!needsCode && <ArrowRight size={14} />}
          </Button>
        )}
      </footer>
      {askCode && <DeliveryCodeModal orderNumber={order.number} customerName={order.customerName} onConfirm={onDeliver} onClose={() => setAskCode(false)} />}
      {showMap && <DeliveryMapModal order={order} onClose={() => setShowMap(false)} />}
    </article>
  );
}
