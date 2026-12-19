import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChefHat, CircleCheck, DollarSign, Inbox, PackageX, Receipt, ShoppingBag, Star, Store, Trophy } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { prepMinutesFor } from '../../components/OrderCard';
import { useApp } from '../../context/AppContext';
import { formatPrice, formatTime, isToday } from '../../utils/format';
import { useStoreStatus } from '../../utils/store';
import { OrderStatusBadge } from './OrdersAdmin';

const DAY = 86_400_000;

/** Variação em % (null quando não há base de comparação). */
const delta = (now: number, before: number) => (before > 0 ? ((now - before) / before) * 100 : null);

function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-zinc-500">sem dados de ontem</span>;
  const up = value >= 0;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${up ? 'text-green-700' : 'text-red-600'}`} data-delta>
      {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
      {Math.abs(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 })}% vs. ontem até agora
    </span>
  );
}

export default function Dashboard() {
  const { orders, products, categories } = useApp();
  const store = useStoreStatus();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const stats = useMemo(() => {
    const today = orders.filter((o) => isToday(o.createdAt) && !o.cancelledAt);
    const revenue = today.reduce((s, o) => s + o.total, 0);
    // ontem no mesmo horário: comparação justa durante o dia
    const midnight = new Date(now);
    midnight.setHours(0, 0, 0, 0);
    const yStart = midnight.getTime() - DAY;
    const yesterday = orders.filter((o) => !o.cancelledAt && o.createdAt >= yStart && o.createdAt < now - DAY);
    const yRevenue = yesterday.reduce((s, o) => s + o.total, 0);

    const qtyByProduct = new Map<string, { name: string; qty: number }>();
    const revenueByCategory = new Map<string, number>();
    for (const o of today) {
      for (const it of o.items) {
        const cur = qtyByProduct.get(it.productId) ?? { name: it.name, qty: 0 };
        cur.qty += it.quantity;
        qtyByProduct.set(it.productId, cur);
        const cat = products.find((p) => p.id === it.productId)?.category ?? 'outros';
        revenueByCategory.set(cat, (revenueByCategory.get(cat) ?? 0) + it.price * it.quantity);
      }
    }
    const ranking = [...qtyByProduct.values()].sort((a, b) => b.qty - a.qty);
    return {
      today,
      yRevenue,
      yCount: yesterday.length,
      yTicket: yesterday.length ? yRevenue / yesterday.length : 0,
      revenue,
      count: today.length,
      ticket: today.length ? revenue / today.length : 0,
      top: ranking[0],
      ranking: ranking.slice(0, 5),
      revenueByCategory,
    };
  }, [orders, products, now]);

  // Avaliações dos clientes (todas as datas)
  const ratings = useMemo(() => {
    const rated = orders.filter((o) => o.rating && !o.cancelledAt).sort((a, b) => (b.ratedAt ?? 0) - (a.ratedAt ?? 0));
    const dist = [5, 4, 3, 2, 1].map((n) => ({ n, count: rated.filter((o) => o.rating === n).length }));
    const avg = rated.length ? rated.reduce((s, o) => s + o.rating!, 0) / rated.length : 0;
    return { rated, dist, avg };
  }, [orders]);

  /* Ao vivo: pedidos em andamento e alertas */
  const live = useMemo(() => {
    const active = orders.filter((o) => o.status !== 'entregue' && !o.cancelledAt);
    const prep = (id: string) => products.find((p) => p.id === id)?.prepTime;
    const late = active.filter((o) => {
      if (o.status === 'pendente') return now - o.createdAt > 10 * 60_000;
      if (o.status === 'preparo') return now - o.updatedAt > prepMinutesFor(o, prep) * 60_000;
      return false;
    });
    const soldOut = products.filter((p) => !p.available);
    const lowRatings = orders.filter((o) => o.rating && o.rating <= 2 && (o.ratedAt ?? 0) > now - 7 * DAY);
    const unpaid = active.filter((o) => o.payment.status !== 'pago' && o.status === 'pronto');
    return {
      pendente: active.filter((o) => o.status === 'pendente').length,
      preparo: active.filter((o) => o.status === 'preparo').length,
      pronto: active.filter((o) => o.status === 'pronto').length,
      late,
      soldOut,
      lowRatings,
      unpaid,
    };
  }, [orders, products, now]);

  const alerts: { key: string; tone: 'red' | 'yellow'; icon: typeof AlertTriangle; text: string; to: string; cta: string }[] = [
    ...(!store.open ? [{ key: 'loja', tone: 'red' as const, icon: Store, text: `Loja fechada — ${store.label.toLowerCase()}. Clientes não conseguem finalizar pedidos.`, to: '/admin/loja', cta: 'Abrir loja' }] : []),
    ...(store.open && !store.config.deliveryEnabled ? [{ key: 'entrega', tone: 'yellow' as const, icon: Store, text: 'Entrega pausada: só pedidos na mesa.', to: '/admin/loja', cta: 'Ver loja' }] : []),
    ...(live.late.length
      ? [{ key: 'atraso', tone: 'red' as const, icon: AlertTriangle, text: `${live.late.length} ${live.late.length === 1 ? 'pedido atrasado' : 'pedidos atrasados'}: ${live.late.map((o) => `#${o.number}`).join(', ')}.`, to: '/pedidos', cta: 'Ver cozinha' }]
      : []),
    ...(live.soldOut.length
      ? [{ key: 'esgotado', tone: 'yellow' as const, icon: PackageX, text: `${live.soldOut.length} ${live.soldOut.length === 1 ? 'prato esgotado' : 'pratos esgotados'}: ${live.soldOut.slice(0, 3).map((p) => p.name).join(', ')}${live.soldOut.length > 3 ? '…' : ''}.`, to: '/admin/cardapio', cta: 'Ver cardápio' }]
      : []),
    ...(live.lowRatings.length
      ? [{ key: 'notas', tone: 'yellow' as const, icon: Star, text: `${live.lowRatings.length} ${live.lowRatings.length === 1 ? 'avaliação baixa' : 'avaliações baixas'} (1-2 estrelas) nos últimos 7 dias.`, to: '/admin/pedidos', cta: 'Ver pedidos' }]
      : []),
    ...(live.unpaid.length
      ? [{ key: 'pagamento', tone: 'yellow' as const, icon: Receipt, text: `${live.unpaid.length} ${live.unpaid.length === 1 ? 'pedido pronto' : 'pedidos prontos'} com pagamento pendente.`, to: '/admin/pedidos', cta: 'Ver pedidos' }]
      : []),
  ];

  const cards = [
    { label: 'Faturamento do dia', value: formatPrice(stats.revenue), icon: DollarSign, delta: delta(stats.revenue, stats.yRevenue) },
    { label: 'Total de pedidos', value: String(stats.count), icon: ShoppingBag, delta: delta(stats.count, stats.yCount) },
    { label: 'Ticket médio', value: formatPrice(stats.ticket), icon: Receipt, delta: stats.count ? delta(stats.ticket, stats.yTicket) : null },
    { label: 'Prato mais vendido', value: stats.top?.name ?? '—', sub: stats.top ? `${stats.top.qty} unidades` : undefined, icon: Trophy },
  ];

  const liveCols = [
    { label: 'Novos', value: live.pendente, icon: Inbox },
    { label: 'Em preparo', value: live.preparo, icon: ChefHat },
    { label: 'Prontos', value: live.pronto, icon: CircleCheck },
  ];

  const maxRank = stats.ranking[0]?.qty ?? 1;
  const maxCat = Math.max(1, ...stats.revenueByCategory.values());

  return (
    <div>
      <h1 className="text-2xl font-bold text-zinc-900">Dashboard</h1>
      <p className="text-sm text-zinc-600">Resumo das vendas de hoje, {new Date().toLocaleDateString('pt-BR', { day: '2-digit', month: 'long' })}.</p>

      {alerts.length > 0 && (
        <ul className="mt-6 space-y-2" aria-label="Alertas">
          {alerts.map(({ key, tone, icon: Icon, text, to, cta }) => (
            <li
              key={key}
              data-alert={key}
              className={`flex flex-wrap items-center gap-3 rounded-2xl border p-3 text-sm ${tone === 'red' ? 'border-red-200 bg-red-50 text-red-800' : 'border-yellow-300 bg-yellow-50 text-zinc-800'}`}
            >
              <Icon size={18} className="shrink-0" />
              <span className="min-w-0 flex-1">{text}</span>
              <Link to={to} className="shrink-0 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-zinc-800 ring-1 ring-zinc-200 hover:bg-zinc-50">
                {cta}
              </Link>
            </li>
          ))}
        </ul>
      )}

      <section className="mt-6 rounded-2xl bg-zinc-900 p-5 text-white shadow-sm" data-live>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-bold">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-green-400" />
            </span>
            Agora na cozinha
          </h2>
          <Link to="/pedidos" className="text-sm font-semibold text-yellow-400 hover:underline">
            Abrir painel da cozinha →
          </Link>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3">
          {liveCols.map(({ label, value, icon: Icon }) => (
            <div key={label} className="rounded-xl bg-white/5 p-3 ring-1 ring-white/10">
              <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                <Icon size={14} /> {label}
              </p>
              <p className="mt-1 text-3xl font-extrabold tabular-nums">{value}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, sub, icon: Icon, delta: d }) => (
          <div key={label} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-zinc-600">{label}</p>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-yellow-400 text-zinc-900">
                <Icon size={18} />
              </span>
            </div>
            <p className="mt-3 truncate text-2xl font-extrabold text-zinc-900" title={value}>
              {value}
            </p>
            {sub && <p className="text-xs text-zinc-500">{sub}</p>}
            {d !== undefined && <Delta value={d} />}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 xl:grid-cols-3">
        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-zinc-900">Mais vendidos hoje</h2>
          <ul className="mt-4 space-y-3">
            {stats.ranking.length === 0 && <li className="text-sm text-zinc-500">Sem vendas ainda.</li>}
            {stats.ranking.map((r) => (
              <li key={r.name}>
                <div className="flex justify-between text-sm">
                  <span className="truncate text-zinc-700">{r.name}</span>
                  <span className="font-semibold text-zinc-900">{r.qty}</span>
                </div>
                <div className="mt-1 h-2 rounded-full bg-zinc-100">
                  <div className="h-2 rounded-full bg-yellow-400" style={{ width: `${(r.qty / maxRank) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-zinc-900">Faturamento por categoria</h2>
          <ul className="mt-4 space-y-3">
            {categories.map((c) => {
              const v = stats.revenueByCategory.get(c.id) ?? 0;
              return (
                <li key={c.id}>
                  <div className="flex justify-between text-sm">
                    <span className="text-zinc-700">{c.name}</span>
                    <span className="font-semibold text-zinc-900">{formatPrice(v)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-zinc-100">
                    <div className="h-2 rounded-full bg-zinc-800" style={{ width: `${(v / maxCat) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <h2 className="font-bold text-zinc-900">Últimos pedidos</h2>
          <ul className="mt-4 divide-y divide-zinc-100">
            {[...stats.today]
              .sort((a, b) => b.createdAt - a.createdAt)
              .slice(0, 6)
              .map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2.5 text-sm">
                  <div className="min-w-0">
                    <p className="font-semibold text-zinc-900">
                      #{o.number} · <span className="font-normal text-zinc-600">{o.customerName}</span>
                    </p>
                    <p className="text-xs text-zinc-500">
                      {formatTime(o.createdAt)} · {formatPrice(o.total)}
                    </p>
                  </div>
                  <OrderStatusBadge o={o} />
                </li>
              ))}
          </ul>
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 font-bold text-zinc-900">
          <Star size={18} /> Avaliações dos clientes
        </h2>
        {ratings.rated.length === 0 ? (
          <p className="mt-3 text-sm text-zinc-500">Nenhuma avaliação ainda. Os clientes avaliam quando o pedido é entregue.</p>
        ) : (
          <div className="mt-4 grid gap-6 md:grid-cols-[180px_1fr_1.3fr]">
            <div className="text-center md:text-left">
              <p className="text-5xl font-extrabold text-zinc-900">{ratings.avg.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</p>
              <div className="mt-1 flex justify-center gap-0.5 md:justify-start">
                {[1, 2, 3, 4, 5].map((n) => (
                  <Star key={n} size={18} className={n <= Math.round(ratings.avg) ? 'text-yellow-400' : 'text-zinc-300'} fill="currentColor" />
                ))}
              </div>
              <p className="mt-1 text-sm text-zinc-500">
                {ratings.rated.length} {ratings.rated.length === 1 ? 'avaliação' : 'avaliações'}
              </p>
            </div>
            <ul className="space-y-1.5">
              {ratings.dist.map(({ n, count }) => (
                <li key={n} className="flex items-center gap-2 text-sm">
                  <span className="flex w-8 items-center gap-0.5 font-semibold text-zinc-700">
                    {n} <Star size={12} className="text-yellow-400" fill="currentColor" />
                  </span>
                  <span className="h-2 flex-1 rounded-full bg-zinc-100">
                    <span className="block h-2 rounded-full bg-yellow-400" style={{ width: `${(count / ratings.rated.length) * 100}%` }} />
                  </span>
                  <span className="w-6 text-right text-zinc-500">{count}</span>
                </li>
              ))}
            </ul>
            <ul className="divide-y divide-zinc-100">
              {ratings.rated.slice(0, 5).map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 truncate">
                    <b className="text-zinc-900">#{o.number}</b> · <span className="text-zinc-600">{o.customerName}</span>
                  </span>
                  <span className="flex shrink-0 gap-0.5" aria-label={`${o.rating} estrelas`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star key={n} size={13} className={n <= o.rating! ? 'text-yellow-400' : 'text-zinc-300'} fill="currentColor" />
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
