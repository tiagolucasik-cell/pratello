import { Download, MessageCircle, Repeat, Search, Star, Trash2, UserCheck, Users, Wallet } from 'lucide-react';
import { useMemo, useState } from 'react';
import Modal from '../../components/Modal';
import { Button, Input, Select } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { Address, Order } from '../../types';
import { downloadCsv } from '../../utils/csv';
import { formatPrice } from '../../utils/format';
import { pointsFor } from '../../utils/loyalty';
import { OrderDetail, OrderStatusBadge } from './OrdersAdmin';

interface Row {
  id: string;
  name: string;
  phone: string;
  account: boolean;
  createdAt?: number;
  addresses: Address[];
  orders: Order[];
  count: number;
  spent: number;
  last: number;
  rating: number | null;
  points: number | null;
  favorite: string | null;
}

type Kind = 'todos' | 'conta' | 'convidado';
type Sort = 'gasto' | 'pedidos' | 'recente' | 'nome';

const phoneFmt = (p: string) => {
  const d = p.replace(/\D/g, '');
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : p;
};

const day = (t: number) => new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

function since(t: number) {
  const d = Math.floor((Date.now() - t) / 86_400_000);
  return d <= 0 ? 'hoje' : d === 1 ? 'ontem' : `há ${d} dias`;
}

export default function Customers() {
  const { orders, customers, deleteCustomer } = useApp();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<Kind>('todos');
  const [sort, setSort] = useState<Sort>('gasto');
  const [openId, setOpenId] = useState<string | null>(null);
  const [orderId, setOrderId] = useState<string | null>(null);

  const rows = useMemo<Row[]>(() => {
    const byClient = new Map<string, Order[]>();
    for (const o of orders) {
      const list = byClient.get(o.clientId) ?? [];
      list.push(o);
      byClient.set(o.clientId, list);
    }
    const ids = new Set([...customers.map((c) => c.id), ...byClient.keys()]);
    return [...ids].map((id) => {
      const acc = customers.find((c) => c.id === id);
      const all = (byClient.get(id) ?? []).sort((a, b) => b.createdAt - a.createdAt);
      const valid = all.filter((o) => !o.cancelledAt);
      const rated = valid.filter((o) => o.rating);
      const dishes = new Map<string, number>();
      for (const o of valid) for (const it of o.items) dishes.set(it.name, (dishes.get(it.name) ?? 0) + it.quantity);
      const fav = [...dishes].sort((a, b) => b[1] - a[1])[0];
      return {
        id,
        name: acc?.name ?? all[0]?.customerName ?? '—',
        phone: acc?.phone ?? all.find((o) => o.phone)?.phone ?? '',
        account: !!acc,
        createdAt: acc?.createdAt,
        addresses: acc?.addresses ?? [],
        orders: all,
        count: valid.length,
        spent: valid.reduce((s, o) => s + o.total, 0),
        last: all[0]?.createdAt ?? acc?.createdAt ?? 0,
        rating: rated.length ? rated.reduce((s, o) => s + o.rating!, 0) / rated.length : null,
        points: acc ? pointsFor(orders, id).balance : null,
        favorite: fav ? fav[0] : null,
      };
    });
  }, [orders, customers]);

  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const out = rows
      .filter((r) => kind === 'todos' || (kind === 'conta') === r.account)
      .filter((r) => !q || r.name.toLowerCase().includes(q) || (digits.length >= 3 && r.phone.replace(/\D/g, '').includes(digits)));
    const cmp: Record<Sort, (a: Row, b: Row) => number> = {
      gasto: (a, b) => b.spent - a.spent,
      pedidos: (a, b) => b.count - a.count,
      recente: (a, b) => b.last - a.last,
      nome: (a, b) => a.name.localeCompare(b.name, 'pt-BR'),
    };
    return out.sort(cmp[sort]);
  }, [rows, query, kind, sort]);

  const stats = useMemo(() => {
    const buyers = rows.filter((r) => r.count > 0);
    const spent = buyers.reduce((s, r) => s + r.spent, 0);
    const count = buyers.reduce((s, r) => s + r.count, 0);
    return {
      total: rows.length,
      accounts: rows.filter((r) => r.account).length,
      returning: buyers.filter((r) => r.count >= 2).length,
      perClient: buyers.length ? spent / buyers.length : 0,
      ticket: count ? spent / count : 0,
    };
  }, [rows]);

  const open = rows.find((r) => r.id === openId) ?? null;

  const exportCsv = () =>
    downloadCsv(`pratello-clientes-${new Date().toISOString().slice(0, 10)}.csv`, [
      ['Cliente', 'Telefone', 'Tipo', 'Pedidos', 'Total gasto', 'Ticket médio', 'Último pedido', 'Pontos', 'Nota média', 'Prato favorito'],
      ...list.map((r) => [
        r.name,
        r.phone,
        r.account ? 'Conta' : 'Convidado',
        r.count,
        r.spent,
        r.count ? r.spent / r.count : 0,
        r.last ? day(r.last) : '',
        r.points ?? '',
        r.rating ?? '',
        r.favorite ?? '',
      ]),
    ]);

  const tiles = [
    { label: 'Clientes', value: String(stats.total), sub: `${stats.accounts} com conta`, icon: Users },
    { label: 'Voltaram a pedir', value: String(stats.returning), sub: '2 pedidos ou mais', icon: Repeat },
    { label: 'Gasto por cliente', value: formatPrice(stats.perClient), sub: 'média de quem comprou', icon: Wallet },
    { label: 'Ticket médio', value: formatPrice(stats.ticket), sub: 'por pedido', icon: UserCheck },
  ];

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Clientes</h1>
          <p className="text-sm text-zinc-600">Quem pede no Pratello, quanto gasta e o que mais pede.</p>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={!list.length}>
          <Download size={16} /> Exportar CSV
        </Button>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map(({ label, value, sub, icon: Icon }) => (
          <div key={label} className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-zinc-600">{label}</p>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-yellow-400 text-zinc-900">
                <Icon size={18} />
              </span>
            </div>
            <p className="mt-3 text-2xl font-extrabold text-zinc-900">{value}</p>
            <p className="text-xs text-zinc-500">{sub}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 flex flex-col gap-3 lg:flex-row">
        <div className="relative flex-1">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nome ou telefone" className="pl-9" aria-label="Buscar clientes" />
        </div>
        <Select value={kind} onChange={(e) => setKind(e.target.value as Kind)} className="lg:w-48" aria-label="Tipo de cliente">
          <option value="todos">Todos os clientes</option>
          <option value="conta">Com conta</option>
          <option value="convidado">Convidados</option>
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="lg:w-48" aria-label="Ordenar por">
          <option value="gasto">Mais gastaram</option>
          <option value="pedidos">Mais pedidos</option>
          <option value="recente">Pedido mais recente</option>
          <option value="nome">Nome (A-Z)</option>
        </Select>
      </div>

      <div className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
        {list.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-500">Nenhum cliente encontrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="border-b border-zinc-100 bg-zinc-50 text-left text-xs uppercase tracking-wide text-zinc-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Cliente</th>
                  <th className="px-4 py-3 text-right font-semibold">Pedidos</th>
                  <th className="px-4 py-3 text-right font-semibold">Total gasto</th>
                  <th className="px-4 py-3 font-semibold">Último pedido</th>
                  <th className="px-4 py-3 text-right font-semibold">Pontos</th>
                  <th className="px-4 py-3 font-semibold">Nota</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {list.slice(0, 100).map((r) => (
                  <tr key={r.id} data-customer={r.name} onClick={() => setOpenId(r.id)} className="cursor-pointer hover:bg-zinc-50">
                    <td className="max-w-[240px] px-4 py-3">
                      <p className="flex items-center gap-2 font-semibold text-zinc-900">
                        <span className="truncate">{r.name}</span>
                        {r.account && <span className="shrink-0 rounded-full bg-yellow-400 px-2 py-0.5 text-[10px] font-bold uppercase text-zinc-900">Conta</span>}
                      </p>
                      <p className="truncate text-xs text-zinc-500">{r.phone ? phoneFmt(r.phone) : 'sem telefone'}</p>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-700">{r.count}</td>
                    <td className="px-4 py-3 text-right font-semibold tabular-nums text-zinc-900">{formatPrice(r.spent)}</td>
                    <td className="px-4 py-3 text-zinc-600">{r.last ? since(r.last) : '—'}</td>
                    <td className="px-4 py-3 text-right tabular-nums text-zinc-700">{r.points ?? '—'}</td>
                    <td className="px-4 py-3">
                      {r.rating ? (
                        <span className="inline-flex items-center gap-1 text-zinc-700">
                          <Star size={13} className="text-yellow-400" fill="currentColor" />
                          {r.rating.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}
                        </span>
                      ) : (
                        <span className="text-zinc-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {list.length > 100 && <p className="mt-2 text-center text-xs text-zinc-500">Mostrando 100 de {list.length}. Use a busca para achar os demais.</p>}

      <Modal open={!!open && !orderId} title={open?.name ?? ''} onClose={() => setOpenId(null)}>
        {open && (
          <div className="space-y-4 text-sm" data-customer-detail>
            <div className="flex flex-wrap items-center gap-2 text-zinc-600">
              {open.account ? (
                <span className="rounded-full bg-yellow-400 px-2.5 py-0.5 text-xs font-bold text-zinc-900">
                  {open.createdAt ? `Conta desde ${day(open.createdAt)}` : 'Cliente com conta'}
                </span>
              ) : (
                <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-600">Convidado (sem conta)</span>
              )}
              {open.phone && (
                <a
                  href={`https://wa.me/55${open.phone.replace(/\D/g, '')}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-semibold text-green-700 hover:underline"
                >
                  <MessageCircle size={14} /> {phoneFmt(open.phone)}
                </a>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              {[
                ['Pedidos', String(open.count)],
                ['Total gasto', formatPrice(open.spent)],
                ['Pontos', open.points === null ? '—' : String(open.points)],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-zinc-50 p-3">
                  <p className="text-xs text-zinc-500">{k}</p>
                  <p className="font-bold text-zinc-900">{v}</p>
                </div>
              ))}
            </div>
            {open.favorite && (
              <p className="text-zinc-600">
                Prato favorito: <b className="text-zinc-900">{open.favorite}</b>
              </p>
            )}
            {open.addresses.length > 0 && (
              <div>
                <p className="mb-1 font-semibold text-zinc-900">Endereços salvos</p>
                <ul className="space-y-1 text-zinc-600">
                  {open.addresses.map((a, i) => (
                    <li key={i}>
                      {a.street}, {a.number} — {a.district}
                      {a.city ? `, ${a.city}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div>
              <p className="mb-1 font-semibold text-zinc-900">Pedidos ({open.orders.length})</p>
              <ul className="max-h-64 divide-y divide-zinc-100 overflow-y-auto rounded-xl border border-zinc-100">
                {open.orders.length === 0 && <li className="p-3 text-zinc-500">Ainda não fez pedidos.</li>}
                {open.orders.map((o) => (
                  <li key={o.id}>
                    <button onClick={() => setOrderId(o.id)} className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left hover:bg-zinc-50">
                      <span>
                        <b className="text-zinc-900">#{o.number}</b> <span className="text-zinc-500">· {day(o.createdAt)}</span>
                      </span>
                      <span className="flex items-center gap-2">
                        <span className="tabular-nums text-zinc-700">{formatPrice(o.total)}</span>
                        <OrderStatusBadge o={o} />
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {open.account && (
              <div className="flex justify-end border-t border-zinc-100 pt-3">
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    if (!confirm(`Excluir a conta de ${open.name}? Os pedidos continuam no histórico, mas ele perde o login e os pontos.`)) return;
                    deleteCustomer(open.id);
                    setOpenId(null);
                  }}
                >
                  <Trash2 size={14} /> Excluir conta
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
      <OrderDetail order={orders.find((o) => o.id === orderId) ?? null} onClose={() => setOrderId(null)} />
    </div>
  );
}
