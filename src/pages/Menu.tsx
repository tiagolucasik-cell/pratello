import { Armchair, BellRing, Bike, CheckCircle2, ChevronDown, ChevronRight, Heart, Lock, LogOut, Receipt, Search, ShoppingBag, User, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Cart from '../components/Cart';
import CategoryCarousel from '../components/CategoryCarousel';
import FeaturedSection from '../components/FeaturedSection';
import HeroCarousel from '../components/HeroCarousel';
import MyTableModal from '../components/MyTableModal';
import LocationForm, { draftToLocation, toDraft, type LocationDraft } from '../components/LocationForm';
import Logo from '../components/Logo';
import Modal from '../components/Modal';
import ProductCard from '../components/ProductCard';
import ProductModal from '../components/ProductModal';
import ThemeToggle from '../components/ThemeToggle';
import { Button } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useStoreStatus } from '../utils/store';
import type { CategoryId, Order, Product, TagId } from '../types';
import { comboOfDay } from '../utils/combos';
import { discountPercent, formatLocation, formatPrice, STATUS_STEP, trackingLabel } from '../utils/format';

type Chip = 'todos' | 'populares' | 'favoritos' | CategoryId;

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function Menu() {
  const { products, categories, visualCategories, session, logout, addToCart, updateLocation, cartLines, cartCount, subtotal, orders, tables, favorites, toggleFavorite } = useApp();
  const [chip, setChip] = useState<Chip>('todos');
  const [tag, setTag] = useState<TagId | null>(null);
  const [query, setQuery] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<Order | null>(null);
  const [detail, setDetail] = useState<Product | null>(null);
  const [locationDraft, setLocationDraft] = useState<LocationDraft | null>(null);
  const [locationError, setLocationError] = useState('');
  const [tableOpen, setTableOpen] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const client = session?.type === 'cliente' ? session : null;

  const chips: { id: Chip; label: string }[] = [
    { id: 'todos', label: 'Todos' },
    { id: 'populares', label: 'Mais Pedidos' },
    { id: 'favoritos', label: `Favoritos${favorites.length ? ` (${favorites.length})` : ''}` },
    ...categories.map((c) => ({ id: c.id as Chip, label: c.name })),
  ];

  const available = useMemo(() => products.filter((p) => p.available), [products]);

  // esgotados continuam no cardápio (marcados), no fim da lista
  const visible = useMemo(() => {
    const q = normalize(query.trim());
    const ordered = [...available, ...products.filter((p) => !p.available)];
    return ordered.filter((p) => {
      if (chip === 'populares' && !p.popular) return false;
      if (chip === 'favoritos' && !favorites.includes(p.id)) return false;
      if (chip !== 'todos' && chip !== 'populares' && chip !== 'favoritos' && p.category !== chip) return false;
      if (tag === 'promocoes' ? discountPercent(p.price, p.originalPrice) === 0 && !p.tags.includes('promocoes') : tag && !p.tags.includes(tag))
        return false;
      if (!q) return true;
      return [p.name, p.description, ...p.ingredients].some((t) => normalize(t).includes(q));
    });
  }, [available, products, chip, tag, query, favorites]);

  const featured = useMemo(
    () =>
      available
        .filter((p) => p.popular || discountPercent(p.price, p.originalPrice) > 0)
        .sort((a, b) => Number(b.popular) - Number(a.popular)),
    [available],
  );

  const offer = comboOfDay(products);
  const promo = useMemo(
    () => available.filter((p) => discountPercent(p.price, p.originalPrice) > 0).sort((a, b) => discountPercent(b.price, b.originalPrice) - discountPercent(a.price, a.originalPrice))[0],
    [available],
  );
  // "Peça junto": bebida e sobremesa (ou porção) que ainda não estão no carrinho
  const suggestions = useMemo(() => {
    if (!detail) return [];
    const free = available.filter((p) => p.id !== detail.id && p.category !== detail.category && !cartLines.some((l) => l.product.id === p.id));
    return (['bebidas', 'sobremesas', 'lanches'] as CategoryId[])
      .flatMap((c) => free.filter((p) => p.category === c).sort((a, b) => Number(b.popular) - Number(a.popular)).slice(0, 1))
      .slice(0, 2);
    // a lista não muda enquanto o prato está aberto
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail]);

  const myOrders = useMemo(() => (client ? orders.filter((o) => o.clientId === client.clientId) : []), [orders, client]);
  const activeOrders = useMemo(() => myOrders.filter((o) => o.status !== 'entregue' && !o.cancelledAt).sort((a, b) => b.createdAt - a.createdAt), [myOrders]);
  const liveOrder = activeOrders[0];

  const qtyInCart = (id: string) => cartLines.filter((l) => l.product.id === id).reduce((s, l) => s + l.quantity, 0);

  const scrollToGrid = () => gridRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const selectTag = (id: TagId | null) => {
    setTag(id);
    if (id) scrollToGrid();
  };

  const clearFilters = () => {
    setTag(null);
    setChip('todos');
    setQuery('');
  };

  // Pedido feito na tela de pagamento: mostra a confirmação uma vez e limpa o estado da navegação.
  const routerLocation = useLocation();
  const navigate = useNavigate();
  const placedOrderId = (routerLocation.state as { placedOrderId?: string } | null)?.placedOrderId;
  useEffect(() => {
    if (!placedOrderId) return;
    const placed = orders.find((o) => o.id === placedOrderId);
    if (placed) setToast(placed);
    navigate('.', { replace: true, state: null });
  }, [placedOrderId, orders, navigate]);

  const openLocation = () => {
    setLocationError('');
    setLocationDraft(toDraft(client?.location));
  };

  const saveLocation = () => {
    if (!locationDraft) return;
    const loc = draftToLocation(locationDraft);
    if (typeof loc === 'string') return setLocationError(loc);
    if (loc.mode === 'delivery' && session?.type === 'cliente' && session.guest) return setLocationError('Para delivery, saia e crie uma conta (com senha). Convidados pedem só na mesa.');
    const err = updateLocation(loc, locationDraft.tableCode);
    if (err) return setLocationError(err);
    setLocationDraft(null);
  };

  const closeDetail = useCallback(() => setDetail(null), []);

  const hasFilter = tag !== null || chip !== 'todos' || query.trim() !== '';
  const tagName = visualCategories.find((c) => c.id === tag)?.name;
  const chipName = chips.find((c) => c.id === chip)?.label;
  const isDelivery = client?.location.mode === 'delivery';
  const store = useStoreStatus();
  const myTable =
    client?.location.mode === 'mesa' ? tables.find((t) => t.table === (client.location as { table: string }).table && t.clientIds.includes(client.clientId)) : undefined;

  const locationButton = client && (
    <button
      onClick={openLocation}
      className="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left hover:bg-zinc-100"
      title="Alterar local de atendimento"
    >
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-yellow-400 text-zinc-900">
        {isDelivery ? <Bike size={16} /> : <Armchair size={16} />}
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block text-[11px] text-zinc-500">{isDelivery ? 'Entregar em' : 'Salão'}</span>
        <span className="flex items-center gap-0.5 text-sm font-bold text-zinc-900">
          <span className="truncate">{formatLocation(client.location)}</span>
          <ChevronDown size={14} className="shrink-0 text-yellow-600" />
        </span>
      </span>
    </button>
  );

  return (
    <div className="min-h-screen bg-zinc-100">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <Logo />
          <div className="hidden max-w-xs md:block">{locationButton}</div>
          <div className="order-3 w-full md:order-none md:mx-2 md:w-auto md:flex-1">
            <div className="relative mx-auto max-w-xl">
              <Search size={18} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por prato ou ingrediente…"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-100 py-2.5 pl-10 pr-4 text-sm focus:border-yellow-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-yellow-400/40"
              />
            </div>
          </div>
          <div className="ml-auto flex items-center gap-2 md:ml-0">
            <Link
              to="/meus-pedidos"
              className="relative flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
              title="Meus pedidos"
            >
              <Receipt size={18} /> <span className="hidden sm:inline">Meus pedidos</span>
              {activeOrders.length > 0 && (
                <span className="absolute -right-1.5 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-yellow-400 px-1 text-[11px] font-bold text-zinc-900 ring-2 ring-white">
                  {activeOrders.length}
                </span>
              )}
            </Link>
            <ThemeToggle />
            <div className="hidden items-center gap-2 rounded-xl bg-zinc-100 px-3 py-2 lg:flex">
              <User size={16} className="text-zinc-500" />
              <p className="text-sm font-semibold text-zinc-900">{client?.name}</p>
            </div>
            <button onClick={logout} className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-zinc-600 hover:bg-zinc-100">
              <LogOut size={16} /> <span className="hidden sm:inline">Sair</span>
            </button>
          </div>
          {/* Local de atendimento — sempre visível também no celular */}
          <div className="order-2 w-full md:hidden">{locationButton}</div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1400px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[1fr_380px]">
        <main className="min-w-0 pb-24 lg:pb-0">
          {(!store.open || (isDelivery && !store.config.deliveryEnabled)) && (
            <div data-store-closed className="mb-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
              <Lock size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-bold">{!store.open ? store.label : 'Entrega pausada no momento'}</p>
                <p>{!store.open ? store.config.closedMessage : 'Você pode montar o pedido, mas só vai conseguir finalizar quando a entrega voltar.'}</p>
              </div>
            </div>
          )}
          <HeroCarousel
            greeting={`Olá, ${client?.name.split(' ')[0]}! ${isDelivery ? 'O que vamos levar até você hoje?' : 'Peça direto da mesa.'}`}
            offer={offer}
            promo={promo}
            freeFrom={store.config.freeFrom}
            isDelivery={isDelivery}
            onAddCombo={(o) => o.products.forEach((p) => addToCart(p.id))}
            onOpen={setDetail}
            footer={
              myTable && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm">
                  <Lock size={15} className="text-yellow-400" /> Mesa {myTable.table} · código
                  <b className="rounded-md bg-yellow-400 px-1.5 font-mono tracking-[0.2em] text-zinc-900">{myTable.code}</b>
                  <span className="text-xs text-zinc-300">Passe para quem está com você.</span>
                  <button data-my-table onClick={() => setTableOpen(true)} className="ml-auto flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-2 font-bold hover:bg-white/20">
                    <BellRing size={15} className="text-yellow-400" /> Conta e garçom
                  </button>
                </div>
              )
            }
          />

          {/* Categorias visuais */}
          <div className="mt-5">
            <CategoryCarousel items={visualCategories} active={tag} onSelect={selectTag} />
          </div>

          {/* Destaques */}
          <FeaturedSection
            products={featured}
            categories={categories}
            onOpen={setDetail}
            onSeeMore={() => {
              setTag(null);
              setChip('populares');
              scrollToGrid();
            }}
          />

          {/* Filtro por seção do cardápio */}
          <div ref={gridRef} className="scroll-mt-36 md:scroll-mt-24">
            <h2 className="mt-8 text-xl font-extrabold text-zinc-900">Cardápio</h2>
            <nav className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 py-2 sm:mx-0 sm:px-0 md:sticky md:top-[64px] md:z-20 md:bg-zinc-100/95 md:backdrop-blur" aria-label="Seções do cardápio">
              {chips.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setChip(f.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                    chip === f.id ? 'bg-yellow-400 text-zinc-900' : 'border border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:text-zinc-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </nav>

            {hasFilter && (
              <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl bg-white px-4 py-3 text-sm ring-1 ring-zinc-200">
                <span className="text-zinc-600">
                  <b className="text-zinc-900">{visible.length}</b> {visible.length === 1 ? 'prato' : 'pratos'}
                </span>
                {tag && <span className="rounded-full bg-yellow-100 px-2.5 py-0.5 font-semibold text-yellow-800">{tagName}</span>}
                {chip !== 'todos' && <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-semibold text-zinc-700">{chipName}</span>}
                {query.trim() && <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 font-semibold text-zinc-700">“{query.trim()}”</span>}
                <button onClick={clearFilters} className="ml-auto flex items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-bold text-white hover:bg-zinc-800">
                  <X size={14} /> Limpar filtro
                </button>
              </div>
            )}

            {visible.length === 0 ? (
              <div className="mt-6 rounded-2xl border border-dashed border-zinc-300 bg-white p-10 text-center text-zinc-500">
                {chip === 'favoritos' && favorites.length === 0 ? (
                  <span className="flex flex-col items-center gap-2">
                    <Heart size={28} className="text-red-400" />
                    Toque no coração de um prato para guardar seus favoritos aqui.
                  </span>
                ) : (
                  'Nenhum prato encontrado com esses filtros.'
                )}
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
                {visible.map((p, i) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    index={i}
                    inCart={qtyInCart(p.id)}
                    onAdd={() => addToCart(p.id)}
                    onOpen={() => setDetail(p)}
                    favorite={favorites.includes(p.id)}
                    onToggleFavorite={() => toggleFavorite(p.id)}
                  />
                ))}
              </div>
            )}
          </div>
          <footer className="mt-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-t border-zinc-200 pt-5 text-xs text-zinc-500">
            <Link to="/privacidade?aba=termos" className="hover:text-zinc-900 hover:underline">Termos de Uso</Link>
            <Link to="/privacidade?aba=privacidade" className="hover:text-zinc-900 hover:underline">Privacidade e seus dados</Link>
            <Link to="/privacidade?aba=seguranca" className="hover:text-zinc-900 hover:underline">Segurança</Link>
          </footer>
        </main>

        {/* Carrinho fixo (desktop) */}
        <aside className="hidden lg:block">
          <div className="sticky top-24 h-[calc(100vh-11.75rem)] overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
            <Cart onChangeLocation={openLocation} myOrders={myOrders} />
          </div>
        </aside>
      </div>

      {/* Barra do carrinho (mobile) */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-zinc-200 bg-white p-3 lg:hidden">
        <button
          onClick={() => setCartOpen(true)}
          className="flex w-full items-center justify-between rounded-xl bg-yellow-400 px-4 py-3 font-semibold text-zinc-900 hover:bg-yellow-500"
        >
          <span className="flex items-center gap-2">
            <span data-cart-target><ShoppingBag size={18} /></span> Ver pedido
            {cartCount > 0 && <span key={cartCount} className="cart-bump rounded-full bg-zinc-900 px-2 py-0.5 text-xs text-white">{cartCount}</span>}
          </span>
          <span>{formatPrice(subtotal)}</span>
        </button>
      </div>

      {/* Drawer (mobile) */}
      {cartOpen && (
        <div className="fade-in fixed inset-0 z-40 lg:hidden" onClick={() => setCartOpen(false)}>
          <div className="absolute inset-0 bg-zinc-900/60" />
          <div className="drawer-in absolute inset-y-0 right-0 w-full max-w-md bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <Cart onClose={() => setCartOpen(false)} onChangeLocation={openLocation} myOrders={myOrders} />
          </div>
        </div>
      )}

      <ProductModal
        product={detail}
        onClose={closeDetail}
        onAdd={(p, qty, options) => {
          addToCart(p.id, qty, options);
          setDetail(null);
        }}
        favorite={!!detail && favorites.includes(detail.id)}
        onToggleFavorite={detail ? () => toggleFavorite(detail.id) : undefined}
        suggestions={suggestions}
        onAddSuggestion={(p) => addToCart(p.id)}
      />

      {tableOpen && myTable && client && <MyTableModal table={myTable} name={client.name} onClose={() => setTableOpen(false)} />}

      <Modal open={!!locationDraft} title="Onde você está?" onClose={() => setLocationDraft(null)}>
        {locationDraft && (
          <div className="space-y-4">
            <LocationForm
              value={locationDraft}
              onChange={(d) => {
                setLocationDraft(d);
                setLocationError('');
              }}
            />
            {locationError && <p className="text-sm font-medium text-red-600">{locationError}</p>}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setLocationDraft(null)}>
                Cancelar
              </Button>
              <Button onClick={saveLocation}>Confirmar local</Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Pedido em andamento: atalho para o rastreio */}
      {liveOrder && !cartOpen && (
        <Link
          to={`/pedido/${liveOrder.id}`}
          className="live-order fixed inset-x-3 bottom-[76px] z-30 flex items-center gap-3 rounded-2xl bg-zinc-900 p-3 pr-4 text-white shadow-xl ring-1 ring-white/10 lg:inset-x-auto lg:bottom-6 lg:left-6 lg:w-[380px]"
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-yellow-400 text-zinc-900">
            <span className="absolute inset-0 animate-ping rounded-xl bg-yellow-400/40" />
            {liveOrder.location.mode === 'delivery' ? <Bike size={20} className="relative" /> : <Armchair size={20} className="relative" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{trackingLabel(liveOrder)}</span>
            <span className="mt-1 grid grid-cols-4 gap-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <span key={i} className={`h-1 rounded-full ${i <= STATUS_STEP[liveOrder.status] ? 'bg-yellow-400' : 'bg-white/20'}`} />
              ))}
            </span>
            <span className="mt-1 block truncate text-[11px] text-zinc-400">
              Pedido #{liveOrder.number}
              {activeOrders.length > 1 ? ` · +${activeOrders.length - 1} em andamento` : ''}
            </span>
          </span>
          <span className="flex shrink-0 items-center text-xs font-bold text-yellow-400">
            Acompanhar <ChevronRight size={16} />
          </span>
        </Link>
      )}

      {/* Toast de confirmação */}
      {toast && (
        <div className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-zinc-900 p-4 text-white shadow-xl lg:bottom-6">
          <CheckCircle2 className="shrink-0 text-yellow-400" />
          <div className="text-sm">
            <p className="font-bold">Pedido #{toast.number} enviado!</p>
            <p className="text-zinc-300">
              {formatPrice(toast.total)} · {toast.payment.status === 'pago' ? 'pagamento confirmado' : 'pagamento pendente'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
