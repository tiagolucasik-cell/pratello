import { Armchair, BellRing, Bike, Ban, CheckCheck, ChefHat, Clock3, Inbox, LayoutDashboard, LogOut, PackageCheck, Tv, Volume2, VolumeX, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { DeliveryCodeModal } from '../components/DeliveryCode';
import Logo from '../components/Logo';
import OrderCard from '../components/OrderCard';
import SoldOutModal from '../components/SoldOutModal';
import TablesModal from '../components/TablesModal';
import ThemeToggle from '../components/ThemeToggle';
import WaiterCalls from '../components/WaiterCalls';
import { useApp } from '../context/AppContext';
import type { Order, OrderStatus } from '../types';
import { formatLocation } from '../utils/format';
import { playNewOrder, setSoundOn, soundOn, unlockAudio } from '../utils/sound';
import { STATUS_FLOW, STATUS_LABEL, isToday } from '../utils/format';

const COLUMN_META: Record<OrderStatus, { icon: typeof Inbox; accent: string }> = {
  pendente: { icon: Inbox, accent: 'bg-zinc-400' },
  preparo: { icon: ChefHat, accent: 'bg-yellow-400' },
  pronto: { icon: PackageCheck, accent: 'bg-green-500' },
  entregue: { icon: CheckCheck, accent: 'bg-zinc-800' },
};

export default function Orders() {
  const { orders, advanceOrder, deliverOrder, markOrderPaid, session, logout, tables, products } = useApp();
  const [showTables, setShowTables] = useState(false);
  const [showSoldOut, setShowSoldOut] = useState(false);
  const [sound, setSound] = useState(soundOn);
  const [fresh, setFresh] = useState<Order[]>([]);
  const known = useRef<Set<string> | null>(null);

  // Pedido novo: toca o alerta, mostra o aviso e pisca o título da aba
  useEffect(() => {
    if (!known.current) {
      known.current = new Set(orders.map((o) => o.id));
      return;
    }
    const arrived = orders.filter((o) => !known.current!.has(o.id));
    arrived.forEach((o) => known.current!.add(o.id));
    if (arrived.length === 0) return;
    setFresh((prev) => [...prev, ...arrived]);
    playNewOrder();
  }, [orders]);

  useEffect(() => {
    if (fresh.length === 0) return;
    const base = 'Pratello · Cozinha';
    let on = false;
    const blink = setInterval(() => {
      on = !on;
      document.title = on ? `🔔 (${fresh.length}) Pedido novo!` : base;
    }, 900);
    const clear = setTimeout(() => setFresh([]), 20_000);
    return () => {
      clearInterval(blink);
      clearTimeout(clear);
      document.title = 'Pratello · Cardápio Digital';
    };
  }, [fresh]);

  const toggleSound = () => {
    setSoundOn(!sound);
    setSound(!sound);
  };
  const [drag, setDrag] = useState<Order | null>(null);
  const [over, setOver] = useState<OrderStatus | null>(null);
  const [codeFor, setCodeFor] = useState<Order | null>(null);
  /** Arrastar só vale para a próxima etapa; a entrega com código continua pedindo o código. */
  const nextOf = (o: Order | null) => (o ? STATUS_FLOW[STATUS_FLOW.indexOf(o.status) + 1] : undefined);
  const endDrag = () => {
    setDrag(null);
    setOver(null);
  };
  const drop = (status: OrderStatus) => {
    // o pedido pode ter mudado em outra aba durante o arraste
    const o = orders.find((x) => x.id === drag?.id);
    endDrag();
    if (!o || o.cancelledAt || nextOf(o) !== status) return;
    if (o.status === 'pronto' && o.deliveryCode) setCodeFor(o);
    else advanceOrder(o.id);
  };
  const [mobileTab, setMobileTab] = useState<OrderStatus>('pendente');
  const [, setTick] = useState(0);

  // Atualiza o tempo de espera exibido a cada 30s
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 15_000);
    return () => clearInterval(id);
  }, []);

  const columns = useMemo(() => {
    const byStatus = Object.fromEntries(STATUS_FLOW.map((s) => [s, [] as typeof orders])) as Record<OrderStatus, typeof orders>;
    for (const o of orders) if (!o.cancelledAt) byStatus[o.status].push(o);
    STATUS_FLOW.forEach((s) => byStatus[s].sort((a, b) => (a.scheduledFor ?? a.createdAt) - (b.scheduledFor ?? b.createdAt)));
    // Entregues: apenas os de hoje, mais recentes primeiro
    byStatus.entregue = byStatus.entregue.filter((o) => isToday(o.updatedAt)).sort((a, b) => b.updatedAt - a.updatedAt);
    return byStatus;
  }, [orders]);

  const isAdmin = session?.type === 'staff' && session.role === 'admin';

  return (
    <div className="min-h-screen bg-zinc-100" onPointerDown={unlockAudio}>
      <header className="sticky top-0 z-30 border-b border-zinc-800 bg-zinc-900">
        <div className="mx-auto flex max-w-[1600px] items-center gap-3 px-4 py-3 sm:px-6">
          <Logo light />
          <span className="hidden rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-semibold text-yellow-400 sm:inline">Painel da Cozinha</span>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-zinc-300 md:inline">{session?.name}</span>
            <button
              onClick={toggleSound}
              aria-pressed={sound}
              title={sound ? 'Som de pedido novo ligado' : 'Som desligado'}
              aria-label={sound ? 'Desligar som de pedido novo' : 'Ligar som de pedido novo'}
              className="rounded-xl p-2 text-zinc-300 hover:bg-zinc-800"
            >
              {sound ? <Volume2 size={18} className="text-yellow-400" /> : <VolumeX size={18} />}
            </button>
            <ThemeToggle light />
            <button
              onClick={() => setShowSoldOut(true)}
              className="flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              <Ban size={16} className="text-yellow-400" /> <span className="hidden sm:inline">Esgotados</span>
              {products.some((p) => !p.available) && (
                <span className="rounded-full bg-red-500 px-1.5 text-xs font-bold text-white">{products.filter((p) => !p.available).length}</span>
              )}
            </button>
            <button
              onClick={() => setShowTables(true)}
              className="flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-sm font-semibold text-zinc-100 hover:bg-zinc-700"
            >
              <Armchair size={16} className="text-yellow-400" /> Mesas
              <span className="rounded-full bg-yellow-400 px-1.5 text-xs font-bold text-zinc-900">{tables.length}</span>
            </button>
            <Link to="/entregas" title="Entregas" aria-label="Entregas" className="rounded-xl p-2 text-zinc-300 hover:bg-zinc-800">
              <Bike size={18} />
            </Link>
            <Link to="/painel" title="Tela de senhas para a TV" aria-label="Tela de senhas para a TV" className="hidden rounded-xl p-2 text-zinc-300 hover:bg-zinc-800 sm:block">
              <Tv size={18} />
            </Link>
            {isAdmin && (
              <Link to="/admin" className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800">
                <LayoutDashboard size={16} /> <span className="hidden sm:inline">Admin</span>
              </Link>
            )}
            <button onClick={logout} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-200 hover:bg-zinc-800">
              <LogOut size={16} /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Pedidos</h1>
            <p className="flex items-center gap-1.5 text-sm text-zinc-600">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-green-400 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-green-500" />
              </span>
              Atualização em tempo real
            </p>
          </div>
          <p className="flex items-center gap-1.5 text-sm text-zinc-600">
            <Clock3 size={16} /> {columns.pendente.length + columns.preparo.length} pedido(s) em aberto
          </p>
        </div>

        <WaiterCalls />

        {/* Abas no mobile */}
        <div className="scrollbar-none -mx-4 mb-4 flex gap-2 overflow-x-auto px-4 md:hidden">
          {STATUS_FLOW.map((s) => (
            <button
              key={s}
              onClick={() => setMobileTab(s)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                mobileTab === s ? 'bg-yellow-400 text-zinc-900' : 'border border-zinc-200 bg-white text-zinc-600'
              }`}
            >
              {STATUS_LABEL[s]} ({columns[s].length})
            </button>
          ))}
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUS_FLOW.map((status) => {
            const { icon: Icon, accent } = COLUMN_META[status];
            return (
              <section
                key={status}
                data-column={status}
                onDragOver={(e) => {
                  if (nextOf(drag) !== status) return;
                  e.preventDefault();
                  setOver(status);
                }}
                onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setOver(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  drop(status);
                }}
                className={`flex flex-col rounded-2xl bg-zinc-200/60 p-3 ring-yellow-400 transition-shadow ${over === status ? 'ring-4' : nextOf(drag) === status ? 'ring-2' : ''} ${mobileTab === status ? '' : 'hidden md:flex'}`}
              >
                <div className="mb-3 flex items-center justify-between px-1">
                  <h2 className="flex items-center gap-2 font-bold text-zinc-900">
                    <span className={`h-2.5 w-2.5 rounded-full ${accent}`} />
                    <Icon size={16} /> {STATUS_LABEL[status]}
                  </h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-zinc-700">{columns[status].length}</span>
                </div>
                <div className="space-y-3 xl:max-h-[calc(100vh-15rem)] xl:overflow-y-auto">
                  {columns[status].length === 0 ? (
                    <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500">Nenhum pedido</p>
                  ) : (
                    columns[status].map((o) => (
                      <div
                        key={o.id}
                        draggable={status !== 'entregue'}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(o.number));
                          setDrag(o);
                        }}
                        onDragEnd={endDrag}
                        className={`${status !== 'entregue' ? 'md:cursor-grab' : ''} ${drag?.id === o.id ? 'opacity-40' : ''}`}
                      >
                      <OrderCard
                        order={o}
                        isNew={fresh.some((f) => f.id === o.id) && o.status === 'pendente'}
                        onAdvance={() => advanceOrder(o.id)}
                        onMarkPaid={() => markOrderPaid(o.id)}
                        onDeliver={(code) => deliverOrder(o.id, code)}
                      />
                      </div>
                    ))
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </main>
      {codeFor && <DeliveryCodeModal orderNumber={codeFor.number} customerName={codeFor.customerName} onConfirm={(c) => deliverOrder(codeFor.id, c)} onClose={() => setCodeFor(null)} />}
      {showTables && <TablesModal onClose={() => setShowTables(false)} />}
      {showSoldOut && <SoldOutModal onClose={() => setShowSoldOut(false)} />}

      {/* Aviso de pedido novo */}
      {fresh.length > 0 && (
        <div role="alert" className="new-order-alert fixed inset-x-3 top-3 z-50 mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-yellow-400 p-4 text-zinc-900 shadow-2xl sm:top-20">
          <span className="grid h-11 w-11 shrink-0 animate-bounce place-items-center rounded-xl bg-zinc-900 text-yellow-400">
            <BellRing size={22} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-extrabold">{fresh.length === 1 ? `Pedido novo #${fresh[0].number}` : `${fresh.length} pedidos novos`}</p>
            <p className="truncate text-sm">
              {fresh.map((o) => `${o.customerName} · ${formatLocation(o.location)}`).join(' | ')}
            </p>
          </div>
          <button
            onClick={() => {
              setFresh([]);
              setMobileTab('pendente');
            }}
            className="rounded-lg p-1.5 hover:bg-yellow-500"
            aria-label="Fechar aviso"
          >
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
