import { Download, FileSpreadsheet, Receipt, ShoppingBag, Star, Table2, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import type { Order } from '../../types';
import { downloadCsv } from '../../utils/csv';
import { itemDetail } from '../../utils/extras';
import { PAYMENT_LABEL, STATUS_LABEL, formatLocationFull, formatPrice } from '../../utils/format';

const PERIODS = [7, 14, 30] as const;
type Period = (typeof PERIODS)[number];

const dayKey = (t: number) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const shortDate = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
const weekday = (t: number) => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const channelOf = (o: Order) => (o.channel === 'whatsapp' ? 'WhatsApp' : o.location.mode === 'mesa' ? 'Mesa (salão)' : 'Delivery pelo app');

interface Day {
  key: string;
  start: number;
  revenue: number;
  orders: number;
}

export default function Reports() {
  const { orders } = useApp();
  const [period, setPeriod] = useState<Period>(14);
  const [hover, setHover] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const data = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const from = today.getTime() - (period - 1) * 86_400_000;
    const inRange = orders.filter((o) => o.createdAt >= from && !o.cancelledAt);

    const days: Day[] = Array.from({ length: period }, (_, i) => {
      const start = from + i * 86_400_000;
      return { key: dayKey(start), start, revenue: 0, orders: 0 };
    });
    const byKey = new Map(days.map((d) => [d.key, d]));
    const dishes = new Map<string, { name: string; qty: number; revenue: number }>();
    const channels = new Map<string, { count: number; revenue: number }>();
    const payments = new Map<string, { count: number; revenue: number }>();
    for (const o of inRange) {
      const d = byKey.get(dayKey(o.createdAt));
      if (d) {
        d.revenue += o.total;
        d.orders += 1;
      }
      for (const it of o.items) {
        const cur = dishes.get(it.productId) ?? { name: it.name, qty: 0, revenue: 0 };
        cur.qty += it.quantity;
        cur.revenue += it.price * it.quantity;
        dishes.set(it.productId, cur);
      }
      const add = (m: Map<string, { count: number; revenue: number }>, k: string) => {
        const c = m.get(k) ?? { count: 0, revenue: 0 };
        c.count += 1;
        c.revenue += o.total;
        m.set(k, c);
      };
      add(channels, channelOf(o));
      add(payments, PAYMENT_LABEL[o.payment.method]);
    }
    const revenue = inRange.reduce((s, o) => s + o.total, 0);
    const rated = inRange.filter((o) => o.rating);
    const sortMap = (m: Map<string, { count: number; revenue: number }>) => [...m.entries()].map(([name, v]) => ({ name, ...v })).sort((a, b) => b.revenue - a.revenue);
    const best = days.reduce<Day | null>((b, d) => (!b || d.revenue > b.revenue ? d : b), null);
    return {
      inRange,
      days,
      revenue,
      count: inRange.length,
      ticket: inRange.length ? revenue / inRange.length : 0,
      rating: rated.length ? rated.reduce((s, o) => s + o.rating!, 0) / rated.length : 0,
      ratedCount: rated.length,
      dishes: [...dishes.values()].sort((a, b) => b.qty - a.qty).slice(0, 8),
      channels: sortMap(channels),
      payments: sortMap(payments),
      best,
    };
  }, [orders, period]);

  const exportOrders = () =>
    downloadCsv(`pratello-pedidos-${period}dias.csv`, [
      ['Pedido', 'Data', 'Hora', 'Cliente', 'Telefone', 'Canal', 'Local', 'Itens', 'Subtotal', 'Entrega', 'Desconto', 'Total', 'Pagamento', 'Pago', 'Status', 'Avaliação'],
      ...[...data.inRange]
        .sort((a, b) => a.createdAt - b.createdAt)
        .map((o) => [
          o.number,
          new Date(o.createdAt).toLocaleDateString('pt-BR'),
          new Date(o.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }),
          o.customerName,
          o.phone,
          channelOf(o),
          formatLocationFull(o.location),
          o.items.map((it) => `${it.quantity}x ${it.name}${itemDetail(it) ? ` (${itemDetail(it)})` : ''}`).join(' | '),
          o.subtotal,
          o.deliveryFee,
          (o.discount ?? 0) + (o.comboDiscount ?? 0) + (o.pointsDiscount ?? 0),
          o.total,
          PAYMENT_LABEL[o.payment.method],
          o.payment.status === 'pago' ? 'Sim' : 'Não',
          STATUS_LABEL[o.status],
          o.rating ?? '',
        ]),
    ]);

  const exportDays = () =>
    downloadCsv(`pratello-vendas-por-dia-${period}dias.csv`, [
      ['Data', 'Dia da semana', 'Pedidos', 'Faturamento', 'Ticket médio'],
      ...data.days.map((d) => [new Date(d.start).toLocaleDateString('pt-BR'), weekday(d.start), d.orders, d.revenue, d.orders ? d.revenue / d.orders : 0]),
      [],
      ['Prato', 'Quantidade', 'Faturamento'],
      ...data.dishes.map((d) => [d.name, d.qty, d.revenue]),
    ]);

  // eixo: teto "redondo" acima do maior dia
  const max = Math.max(...data.days.map((d) => d.revenue), 1);
  const step = max > 1500 ? 500 : max > 600 ? 200 : 100;
  const top = Math.ceil(max / step) * step;
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step).filter((_, i, a) => a.length <= 6 || i % 2 === 0);
  const labelEvery = period > 14 ? 5 : period > 7 ? 2 : 1;
  const hovered = hover !== null ? data.days[hover] : null;
  const noHistory = data.days.filter((d) => d.orders > 0).length <= 1;

  const tiles = [
    { label: `Faturamento · ${period} dias`, value: formatPrice(data.revenue), icon: TrendingUp },
    { label: 'Pedidos', value: String(data.count), icon: ShoppingBag },
    { label: 'Ticket médio', value: formatPrice(data.ticket), icon: Receipt },
    { label: 'Avaliação média', value: data.ratedCount ? data.rating.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : '—', sub: `${data.ratedCount} avaliações`, icon: Star },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Relatórios</h1>
          <p className="text-sm text-zinc-600">Vendas, pratos e canais no período escolhido.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl bg-white p-1 ring-1 ring-zinc-200" role="radiogroup" aria-label="Período">
            {PERIODS.map((p) => (
              <button
                key={p}
                role="radio"
                aria-checked={period === p}
                onClick={() => {
                  setPeriod(p);
                  setHover(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${period === p ? 'bg-zinc-900 text-white' : 'text-zinc-600 hover:bg-zinc-100'}`}
              >
                {p} dias
              </button>
            ))}
          </div>
          <button onClick={exportOrders} data-export="pedidos" className="flex items-center gap-1.5 rounded-xl bg-green-700 px-3 py-2 text-sm font-semibold text-white hover:bg-green-800">
            <FileSpreadsheet size={16} /> Exportar pedidos
          </button>
          <button onClick={exportDays} data-export="dias" className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50">
            <Download size={16} /> Resumo por dia
          </button>
        </div>
      </div>

      {noHistory && (
        <p className="mt-4 rounded-xl bg-yellow-50 p-3 text-sm text-yellow-900 ring-1 ring-yellow-200">
          Ainda há poucos dias com vendas. Para ver o histórico de exemplo de 30 dias, use <b>Restaurar dados demo</b> no menu.
        </p>
      )}

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-zinc-600">{label}</p>
              <Icon size={18} className="text-zinc-400" />
            </div>
            <p className="mt-2 text-2xl font-extrabold text-zinc-900">{value}</p>
            {sub && <p className="text-xs text-zinc-500">{sub}</p>}
          </div>
        ))}
      </div>

      {/* Vendas por dia */}
      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-bold text-zinc-900">Faturamento por dia</h2>
            <p className="text-xs text-zinc-500">
              {data.best && data.best.revenue > 0 ? `Melhor dia: ${weekday(data.best.start)}, ${shortDate(data.best.start)} · ${formatPrice(data.best.revenue)}` : 'Sem vendas no período'}
            </p>
          </div>
          <button onClick={() => setShowTable((v) => !v)} className="flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-zinc-600 hover:bg-zinc-100">
            <Table2 size={14} /> {showTable ? 'Ver gráfico' : 'Ver tabela'}
          </button>
        </div>

        {showTable ? (
          <div className="mt-4 max-h-80 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white text-left text-xs text-zinc-500">
                <tr>
                  <th className="py-2 font-semibold">Dia</th>
                  <th className="py-2 text-right font-semibold">Pedidos</th>
                  <th className="py-2 text-right font-semibold">Faturamento</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {data.days.map((d) => (
                  <tr key={d.key}>
                    <td className="py-1.5 text-zinc-700">
                      {weekday(d.start)}, {shortDate(d.start)}
                    </td>
                    <td className="py-1.5 text-right tabular-nums text-zinc-700">{d.orders}</td>
                    <td className="py-1.5 text-right font-semibold tabular-nums text-zinc-900">{formatPrice(d.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="relative mt-4 flex gap-2" onMouseLeave={() => setHover(null)}>
            {/* eixo Y */}
            <div className="relative h-56 w-12 shrink-0 text-right text-[11px] tabular-nums text-zinc-400">
              {ticks.map((t) => (
                <span key={t} className="absolute right-0 leading-none" style={{ bottom: `${(t / top) * 100}%`, transform: 'translateY(50%)' }}>
                  {t >= 1000 ? `${(t / 1000).toLocaleString('pt-BR')} mil` : t}
                </span>
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <div className="relative h-56">
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-x-0 border-t border-zinc-100" style={{ bottom: `${(t / top) * 100}%` }} />
                ))}
                <div className="absolute inset-0 flex items-end gap-[2px]">
                  {data.days.map((d, i) => (
                    <button
                      key={d.key}
                      type="button"
                      onMouseEnter={() => setHover(i)}
                      onFocus={() => setHover(i)}
                      onClick={() => setHover(i)}
                      aria-label={`${weekday(d.start)} ${shortDate(d.start)}: ${formatPrice(d.revenue)} em ${d.orders} pedidos`}
                      className="group relative flex h-full min-w-0 flex-1 items-end justify-center focus:outline-none"
                    >
                      <span
                        data-bar
                        className={`w-full max-w-10 rounded-t-[4px] transition-colors ${hover === i ? 'bg-yellow-600' : 'bg-yellow-500'}`}
                        style={{ height: `${(d.revenue / top) * 100}%`, minHeight: d.revenue > 0 ? 2 : 0 }}
                      />
                    </button>
                  ))}
                </div>
                {hovered && hover !== null && (
                  <div
                    className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg bg-zinc-900 px-3 py-2 text-xs text-white shadow-lg"
                    style={{ left: `${((hover + 0.5) / data.days.length) * 100}%`, bottom: `calc(${(hovered.revenue / top) * 100}% + 8px)` }}
                  >
                    <p className="font-semibold capitalize">
                      {weekday(hovered.start)}, {shortDate(hovered.start)}
                    </p>
                    <p className="whitespace-nowrap">
                      <b className="text-sm">{formatPrice(hovered.revenue)}</b> · {hovered.orders} pedidos
                    </p>
                  </div>
                )}
              </div>
              <div className="mt-1.5 flex gap-[2px] text-[11px] text-zinc-400">
                {data.days.map((d, i) => (
                  <span key={d.key} className="min-w-0 flex-1 text-center tabular-nums">
                    {(data.days.length - 1 - i) % labelEvery === 0 ? shortDate(d.start) : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm xl:col-span-1">
          <h2 className="font-bold text-zinc-900">Pratos mais vendidos</h2>
          <ol className="mt-4 space-y-3">
            {data.dishes.length === 0 && <li className="text-sm text-zinc-500">Sem vendas no período.</li>}
            {data.dishes.map((d, i) => (
              <li key={d.name}>
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate text-zinc-700">
                    <b className="mr-1 text-zinc-400">{i + 1}.</b> {d.name}
                  </span>
                  <span className="shrink-0 tabular-nums text-zinc-900">
                    <b>{d.qty}</b> <span className="text-xs text-zinc-500">· {formatPrice(d.revenue)}</span>
                  </span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-zinc-100">
                  <div className="h-2 rounded-full bg-yellow-500" style={{ width: `${(d.qty / data.dishes[0].qty) * 100}%` }} />
                </div>
              </li>
            ))}
          </ol>
        </section>
        <Share title="Por canal" rows={data.channels} total={data.revenue} />
        <Share title="Por forma de pagamento" rows={data.payments} total={data.revenue} />
      </div>
    </div>
  );
}

function Share({ title, rows, total }: { title: string; rows: { name: string; count: number; revenue: number }[]; total: number }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <h2 className="font-bold text-zinc-900">{title}</h2>
      <ul className="mt-4 space-y-3">
        {rows.length === 0 && <li className="text-sm text-zinc-500">Sem vendas no período.</li>}
        {rows.map((r) => {
          const pct = total ? (r.revenue / total) * 100 : 0;
          return (
            <li key={r.name}>
              <div className="flex justify-between gap-2 text-sm">
                <span className="text-zinc-700">{r.name}</span>
                <span className="tabular-nums text-zinc-900">
                  <b>{Math.round(pct)}%</b> <span className="text-xs text-zinc-500">· {r.count} pedidos · {formatPrice(r.revenue)}</span>
                </span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-zinc-100">
                <div className="h-2 rounded-full bg-zinc-700" style={{ width: `${pct}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
