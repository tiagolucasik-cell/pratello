import { Armchair, Bike, Ban, Download, MessageCircle, Printer, Search, Star, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Modal from '../../components/Modal';
import { Button, Input, Select, StatusBadge } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { Order } from '../../types';
import { downloadCsv } from '../../utils/csv';
import { itemDetail } from '../../utils/extras';
import { formatLocationFull, formatPayment, formatPrice, NEXT_ACTION_LABEL, STATUS_LABEL } from '../../utils/format';
import { printOrder } from '../../utils/print';

type StatusFilter = 'todos' | 'andamento' | 'entregue' | 'cancelado';
type Period = 'hoje' | '7' | '30' | 'tudo';
type Channel = 'todos' | 'mesa' | 'delivery' | 'whatsapp';

const DAY = 86_400_000;
const PAGE = 40;

const channelOf = (o: Order): Exclude<Channel, 'todos'> => (o.channel === 'whatsapp' ? 'whatsapp' : o.location.mode);
const CHANNEL_LABEL = { mesa: 'Mesa', delivery: 'Delivery', whatsapp: 'WhatsApp' } as const;

const when = (t: number) => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

export function CancelledBadge() {
  return <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700 ring-1 ring-inset ring-red-200">Cancelado</span>;
}

export const OrderStatusBadge = ({ o }: { o: Order }) => (o.cancelledAt ? <CancelledBadge /> : <StatusBadge status={o.status} />);

export default function OrdersAdmin() {
  const { orders } = useApp();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<StatusFilter>('todos');
  const [period, setPeriod] = useState<Period>('7');
  const [channel, setChannel] = useState<Channel>('todos');
  const [limit, setLimit] = useState(PAGE);
  const [openId, setOpenId] = useState<string | null>(null);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^#/, '');
    const digits = q.replace(/\D/g, '');
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const from = period === 'hoje' ? start.getTime() : period === 'tudo' ? 0 : start.getTime() - (Number(period) - 1) * DAY;
    return orders
      .filter((o) => o.createdAt >= from)
      .filter((o) => channel === 'todos' || channelOf(o) === channel)
      .filter((o) =>
        status === 'todos'
          ? true
          : status === 'cancelado'
            ? !!o.cancelledAt
            : status === 'entregue'
              ? o.status === 'entregue' && !o.cancelledAt
              : o.status !== 'entregue' && !o.cancelledAt,
      )
      .filter(
        (o) =>
          !q ||
          String(o.number) === q ||
          o.customerName.toLowerCase().includes(q) ||
          (digits.length >= 4 && o.phone.replace(/\D/g, '').includes(digits)) ||
          o.items.some((it) => it.name.toLowerCase().includes(q)),
      )
      .sort((a, b) => b.createdAt - a.createdAt);
  }, [orders, query, status, period, channel]);

  const valid = list.filter((o) => !o.cancelledAt);
  const revenue = valid.reduce((s, o) => s + o.total, 0);
  const open = orders.find((o) => o.id === openId) ?? null;

  const exportCsv = () =>
    downloadCsv(`pratello-pedidos-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Pedido', 'Data', 'Cliente', 'Telefone', 'Canal', 'Status', 'Itens', 'Subtotal', 'Entrega', 'Descontos', 'Total', 'Pagamento', 'Cupons', 'Nota'],
      ...list.map((o) => [
        o.number,
        when(o.createdAt),
        o.customerName,
        o.phone,
        CHANNEL_LABEL[channelOf(o)],
        o.cancelledAt ? 'Cancelado' : STATUS_LABEL[o.status],
        o.items.map((it) => `${it.quantity}x ${it.name}`).join(', '),
        o.subtotal,
        o.deliveryFee,
        (o.discount ?? 0) + (o.comboDiscount ?? 0) + (o.pointsDiscount ?? 0),
        o.total,
        formatPayment(o.payment),
        (o.coupons ?? []).join(' '),
        o.rating ?? '',
      ]),
    ]);

  const chip = (active: boolean) =>
    `rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${active ? 'bg-zinc-900 text-white' : 'bg-white text-zinc-600 ring-1 ring-zinc-200 hover:ring-zinc-300'}`;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Pedidos</h1>
          <p className="text-sm text-zinc-600">
            {list.length} {list.length === 1 ? 'pedido' : 'pedidos'} · {formatPrice(revenue)} em vendas
            {list.length !== valid.length && ` · ${list.length - valid.length} cancelados`}
          </p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={!list.length} data-export="pedidos-admin">
          <Download size={16} /> Exportar CSV
        </Button>
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Nº do pedido, cliente, telefone ou prato"
            className="pl-9"
            aria-label="Buscar pedidos"
          />
        </div>
        <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="lg:w-44" aria-label="Período">
          <option value="hoje">Hoje</option>
          <option value="7">Últimos 7 dias</option>
          <option value="30">Últimos 30 dias</option>
          <option value="tudo">Todo o histórico</option>
        </Select>
        <Select value={channel} onChange={(e) => setChannel(e.target.value as Channel)} className="lg:w-44" aria-label="Canal">
          <option value="todos">Todos os canais</option>
          <option value="mesa">Mesa</option>
          <option value="delivery">Delivery</option>
          <option value="whatsapp">WhatsApp</option>
        </Select>
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Status">
        {(
          [
            ['todos', 'Todos'],
            ['andamento', 'Em andamento'],
            ['entregue', 'Entregues'],
            ['cancelado', 'Cancelados'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} onClick={() => setStatus(id)} className={chip(status === id)} aria-pressed={status === id} data-status-filter={id}>
            {label}
          </button>
        ))}
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {list.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">Nenhum pedido com esses filtros.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-zinc-100 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Pedido</th>
                  <th className="px-4 py-3 font-semibold">Cliente</th>
                  <th className="px-4 py-3 font-semibold">Canal</th>
                  <th className="px-4 py-3 font-semibold">Itens</th>
                  <th className="px-4 py-3 text-right font-semibold">Total</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {list.slice(0, limit).map((o) => {
                  const ch = channelOf(o);
                  return (
                    <tr
                      key={o.id}
                      data-admin-order={o.number}
                      onClick={() => setOpenId(o.id)}
                      className={`cursor-pointer hover:bg-zinc-50 ${o.cancelledAt ? 'text-zinc-400' : ''}`}
                    >
                      <td className="px-4 py-3">
                        <button className="font-bold text-zinc-900 hover:underline" aria-label={`Abrir pedido ${o.number}`}>
                          #{o.number}
                        </button>
                        <p className="text-xs text-zinc-500">{when(o.createdAt)}</p>
                      </td>
                      <td className="max-w-[180px] px-4 py-3">
                        <p className="truncate font-medium text-zinc-800">{o.customerName}</p>
                        {o.phone && <p className="truncate text-xs text-zinc-500">{o.phone}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 text-zinc-700">
                          {ch === 'mesa' ? <Armchair size={14} /> : ch === 'whatsapp' ? <MessageCircle size={14} /> : <Bike size={14} />}
                          {ch === 'mesa' && o.location.mode === 'mesa' ? `Mesa ${o.location.table}` : CHANNEL_LABEL[ch]}
                        </span>
                      </td>
                      <td className="max-w-[260px] truncate px-4 py-3 text-zinc-600">{o.items.map((it) => `${it.quantity}x ${it.name}`).join(', ')}</td>
                      <td className={`px-4 py-3 text-right font-semibold tabular-nums ${o.cancelledAt ? 'line-through' : 'text-zinc-900'}`}>{formatPrice(o.total)}</td>
                      <td className="px-4 py-3">
                        <OrderStatusBadge o={o} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {list.length > limit && (
        <div className="mt-4 text-center">
          <Button variant="outline" onClick={() => setLimit((l) => l + PAGE)}>
            Mostrar mais ({list.length - limit} restantes)
          </Button>
        </div>
      )}

      <OrderDetail order={open} onClose={() => setOpenId(null)} />
    </div>
  );
}

/** Detalhes do pedido com ações do admin. Reaproveitado na página de clientes. */
export function OrderDetail({ order: o, onClose }: { order: Order | null; onClose: () => void }) {
  const { advanceOrder, deliverOrder, markOrderPaid, cancelOrder } = useApp();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState('');

  const close = () => {
    setCancelling(false);
    setReason('');
    onClose();
  };

  if (!o) return null;
  const next = o.cancelledAt ? null : NEXT_ACTION_LABEL[o.status];
  const advance = () => (o.status === 'pronto' && o.deliveryCode ? deliverOrder(o.id, o.deliveryCode) : advanceOrder(o.id));
  const rows: [string, string][] = [
    ['Subtotal', formatPrice(o.subtotal)],
    ...(o.deliveryFee ? ([['Entrega', formatPrice(o.deliveryFee)]] as [string, string][]) : []),
    ...(o.comboDiscount ? ([[`Combo · ${o.comboName}`, `- ${formatPrice(o.comboDiscount)}`]] as [string, string][]) : []),
    ...(o.discount ? ([[`Cupom ${(o.coupons ?? []).join(', ')}`, `- ${formatPrice(o.discount)}`]] as [string, string][]) : []),
    ...(o.pointsDiscount ? ([[`Pontos (${o.pointsUsed} pts)`, `- ${formatPrice(o.pointsDiscount)}`]] as [string, string][]) : []),
  ];

  return (
    <Modal open title={`Pedido #${o.number}`} onClose={close}>
      <div className="space-y-4 text-sm" data-order-detail={o.number}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <OrderStatusBadge o={o} />
          <span className="text-zinc-500">
            Feito {when(o.createdAt)} · atualizado {when(o.updatedAt)}
          </span>
        </div>

        {o.cancelledAt && (
          <p className="rounded-xl bg-red-50 p-3 text-red-700">
            Cancelado em {when(o.cancelledAt)}
            {o.cancelReason && (
              <>
                {' '}
                — <b>{o.cancelReason}</b>
              </>
            )}
          </p>
        )}

        <div className="rounded-xl bg-zinc-50 p-3">
          <p className="font-semibold text-zinc-900">{o.customerName}</p>
          {o.phone && (
            <p className="text-zinc-600">
              {o.phone}{' '}
              <a
                href={`https://wa.me/55${o.phone.replace(/\D/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="ml-1 inline-flex items-center gap-1 font-semibold text-green-700 hover:underline"
              >
                <MessageCircle size={13} /> WhatsApp
              </a>
            </p>
          )}
          <p className="mt-1 text-zinc-600">{formatLocationFull(o.location)}</p>
          {o.deliveryCode && <p className="mt-1 text-zinc-600">Código de entrega: <b className="font-mono text-zinc-900">{o.deliveryCode}</b></p>}
        </div>

        <ul className="divide-y divide-zinc-100">
          {o.items.map((it, i) => (
            <li key={i} className="flex justify-between gap-3 py-2">
              <span>
                <b>{it.quantity}x</b> {it.name}
                {itemDetail(it) && <span className="block text-xs text-zinc-500">{itemDetail(it)}</span>}
              </span>
              <span className="shrink-0 tabular-nums">{formatPrice(it.price * it.quantity)}</span>
            </li>
          ))}
        </ul>
        {o.notes && <p className="rounded-xl bg-yellow-50 p-3 text-zinc-800">Obs.: {o.notes}</p>}

        <div className="space-y-1 border-t border-zinc-100 pt-3">
          {rows.map(([k, v]) => (
            <p key={k} className="flex justify-between text-zinc-600">
              <span>{k}</span>
              <span className="tabular-nums">{v}</span>
            </p>
          ))}
          <p className="flex justify-between text-base font-bold text-zinc-900">
            <span>Total</span>
            <span className="tabular-nums">{formatPrice(o.total)}</span>
          </p>
          <p className="flex justify-between text-zinc-600">
            <span>{formatPayment(o.payment)}</span>
            <span className={o.payment.status === 'pago' ? 'font-semibold text-green-700' : 'font-semibold text-yellow-700'}>
              {o.payment.status === 'pago' ? 'Pago' : 'Pagamento pendente'}
            </span>
          </p>
          {o.rating && (
            <p className="flex items-center gap-1 pt-1 text-zinc-600">
              Avaliação:
              {[1, 2, 3, 4, 5].map((n) => (
                <Star key={n} size={14} className={n <= o.rating! ? 'text-yellow-400' : 'text-zinc-300'} fill="currentColor" />
              ))}
            </p>
          )}
        </div>

        {cancelling ? (
          <form
            className="space-y-2 rounded-xl border border-red-200 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              cancelOrder(o.id, reason);
              setCancelling(false);
              setReason('');
            }}
          >
            <p className="font-semibold text-red-700">Cancelar o pedido #{o.number}?</p>
            <p className="text-xs text-zinc-500">Ele sai da cozinha, não conta nas vendas e os pontos usados voltam para o cliente.</p>
            <Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Motivo (opcional): ex. cliente desistiu" autoFocus aria-label="Motivo do cancelamento" />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => setCancelling(false)}>
                <X size={14} /> Voltar
              </Button>
              <Button type="submit" variant="danger" size="sm">
                <Ban size={14} /> Confirmar cancelamento
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex flex-wrap justify-end gap-2 border-t border-zinc-100 pt-3">
            <Button variant="outline" size="sm" onClick={() => printOrder(o)}>
              <Printer size={14} /> Imprimir
            </Button>
            {!o.cancelledAt && o.payment.status !== 'pago' && (
              <Button variant="outline" size="sm" onClick={() => markOrderPaid(o.id)}>
                Marcar como pago
              </Button>
            )}
            {!o.cancelledAt && o.status !== 'entregue' && (
              <Button variant="danger" size="sm" onClick={() => setCancelling(true)} data-cancel-order>
                <Ban size={14} /> Cancelar
              </Button>
            )}
            {next && (
              <Button size="sm" onClick={advance}>
                {next}
              </Button>
            )}
          </div>
        )}
        {!o.cancelledAt && o.status !== 'entregue' && (
          <p className="text-right text-xs text-zinc-500">
            Também aparece no <Link to="/pedidos" className="font-semibold underline">painel da cozinha</Link>.
          </p>
        )}
      </div>
    </Modal>
  );
}
