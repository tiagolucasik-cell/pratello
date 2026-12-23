import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DELIVERY_FEE, categories, createSeedOrders, seedCustomers, seedProducts, seedUsers, visualCategories } from '../data/mockData';
import type { Address, CartItem, Extra, Category, Customer, Order, TableSession, OrderChannel, Payment, Product, ServiceLocation, Session, ShippingId, StaffUser, VisualCategory } from '../types';
import { computeCheckout, couponStore, couponUses, type CheckoutSummary } from '../utils/checkout';
import { callStore, clearTableCalls } from '../utils/calls';
import { comboStatus, type ComboStatus } from '../utils/combos';
import { canSchedule } from '../utils/schedule';
import { getStore, storeStatus, useStoreConfig } from '../utils/store';
import { cartKey, extrasFor } from '../utils/extras';
import { pointsFor, type PointsInfo } from '../utils/loyalty';
import { clearAttempts, failMessage, hashPassword, isHashed, lockMessage, lockedFor, registerFailure, verifyPassword } from '../utils/security';
import { joinTable, leaveTables, seedTablesFrom } from '../utils/tables';
import { STATUS_FLOW, newDeliveryCode, sameAddress, uid } from '../utils/format';

/* ---------- Persistência ---------- */

// "v2": formato com vitrine, localização e pagamento. Mudar a versão recria os dados de exemplo.
const KEYS = {
  products: 'pratello:v2:products',
  users: 'pratello:v2:users',
  orders: 'pratello:v2:orders',
  customers: 'pratello:v2:customers',
  tables: 'pratello:v2:tables',
  favorites: 'pratello:v2:favorites',
  session: 'pratello:v2:session', // sessionStorage: cada aba tem seu próprio login (cliente numa aba, cozinha na outra)
  cart: 'pratello:v2:cart',
} as const;

function read<T>(storage: Storage, key: string): T | undefined {
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : undefined;
  } catch {
    return undefined;
  }
}

function write(storage: Storage, key: string, value: unknown) {
  try {
    if (value === null || value === undefined) storage.removeItem(key);
    else storage.setItem(key, JSON.stringify(value));
  } catch {
    /* armazenamento indisponível: segue apenas em memória */
  }
}

/**
 * Identidade do cliente que se mantém entre logins, para ele voltar e ver os pedidos:
 * pelo telefone (vale em qualquer aba) ou, sem telefone, pelo nome neste navegador.
 */
function clientIdFor(name: string, phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return `c-tel-${digits}`;
  let device = '';
  try {
    device = localStorage.getItem('pratello:v2:device') ?? '';
    if (!device) {
      device = uid('d');
      localStorage.setItem('pratello:v2:device', device);
    }
  } catch {
    return uid('c');
  }
  const slug = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-');
  return `c-${device}-${slug}`;
}

/** Estado persistido no localStorage e sincronizado entre abas (evento `storage`). */
function useSharedState<T>(key: string, initial: () => T) {
  const [state, setState] = useState<T>(() => read<T>(localStorage, key) ?? initial());

  useEffect(() => write(localStorage, key, state), [key, state]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      setState(e.newValue ? (JSON.parse(e.newValue) as T) : initial());
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return [state, setState] as const;
}

/** Estado por aba (sessionStorage). */
function useTabState<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => read<T>(sessionStorage, key) ?? initial);
  useEffect(() => write(sessionStorage, key, state), [key, state]);
  return [state, setState] as const;
}

/* ---------- Contexto ---------- */

export interface CartLine {
  key: string;
  product: Product;
  quantity: number;
  extras: Extra[];
  removed: string[];
  /** Preço do prato com os adicionais. */
  unitPrice: number;
}

export interface ItemOptions {
  extras?: string[];
  removed?: string[];
}

export type ProductInput = Omit<Product, 'id'> & { id?: string };
export type UserInput = Omit<StaffUser, 'id'> & { id?: string };
export type PaymentInput = Omit<Payment, 'status'> & { pixPaid?: boolean };

/** Tudo que a tela de pagamento coleta. Os valores (frete, descontos, total) são recalculados aqui. */
export interface CheckoutDetails {
  location: ServiceLocation;
  channel: OrderChannel;
  phone: string;
  notes: string;
  payment: PaymentInput;
  shipping: ShippingId;
  couponCodes: string[];
  /** Código da mesa, para entrar numa mesa já aberta por outra pessoa do grupo. */
  tableCode?: string;
  /** Trocar Pratello Pontos por desconto. */
  usePoints?: boolean;
  /** Entrega agendada (timestamp); sem valor = o quanto antes. */
  scheduledFor?: number;
}

interface AppContextValue {
  categories: Category[];
  visualCategories: VisualCategory[];
  products: Product[];
  users: StaffUser[];
  orders: Order[];
  /** Contas de clientes (admin). */
  customers: Customer[];
  session: Session | null;
  currentUser: StaffUser | null;

  /** Convidado (só mesa): entra só com o nome, sem senha. */
  loginClient: (name: string, phone: string, location: ServiceLocation, tableCode?: string) => string | null;
  /** Cria conta de cliente; devolve a mensagem de erro ou null. */
  registerClient: (name: string, phone: string, password: string, location: ServiceLocation, tableCode?: string) => string | null;
  /** Entra com telefone + senha; devolve a mensagem de erro ou null. `'salvo'` = usar o último endereço da conta. */
  loginClientAccount: (phone: string, password: string, location: ServiceLocation | 'salvo', tableCode?: string) => string | null;
  /** Endereços de entrega salvos na conta do cliente logado. */
  savedAddresses: Address[];
  forgetAddress: (address: Address) => void;
  updateLocation: (location: ServiceLocation, tableCode?: string) => string | null;
  /** Mesas abertas no momento. */
  tables: TableSession[];
  /** Cozinha: libera a mesa quando o grupo vai embora. */
  closeTable: (table: string) => void;
  /** Devolve o usuário ou a mensagem de erro. */
  loginStaff: (login: string, password: string) => StaffUser | string;
  /** LGPD: o cliente apaga a própria conta (os pedidos ficam anônimos). */
  deleteMyAccount: (password: string) => string | null;
  logout: () => void;

  cartLines: CartLine[];
  cartCount: number;
  subtotal: number;
  /** Combo do dia no carrinho. */
  combo: ComboStatus | null;
  deliveryFee: number;
  cartTotal: number;
  addToCart: (productId: string, quantity?: number, options?: ItemOptions) => void;
  /** `key` da linha do carrinho (CartLine.key). */
  changeQuantity: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;

  /** Pratos favoritos do cliente logado. */
  favorites: string[];
  toggleFavorite: (productId: string) => void;
  /** Pratello Pontos do cliente com conta (null para convidado e equipe). */
  points: PointsInfo | null;
  /** Devolve o pedido criado ou a mensagem de erro. */
  placeOrder: (details: CheckoutDetails) => Order | string;

  advanceOrder: (orderId: string) => void;
  /** Confirma a entrega de um delivery conferindo o código do cliente. */
  deliverOrder: (orderId: string, code: string) => boolean;
  markOrderPaid: (orderId: string) => void;
  /** Admin: cancela o pedido (sai da cozinha, não conta em vendas e devolve os pontos usados). */
  cancelOrder: (orderId: string, reason: string) => void;
  rateOrder: (orderId: string, rating: number) => void;

  saveProduct: (input: ProductInput) => void;
  deleteProduct: (id: string) => void;
  toggleProductAvailability: (id: string) => void;
  /** Liga/desliga vários pratos de uma vez (ex.: uma categoria inteira). */
  setProductsAvailability: (ids: string[], available: boolean) => void;
  /** Admin: remove a conta do cliente (os pedidos continuam no histórico). */
  deleteCustomer: (id: string) => void;

  saveUser: (input: UserInput) => string | null;
  deleteUser: (id: string) => string | null;

  resetDemoData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [products, setProducts] = useSharedState<Product[]>(KEYS.products, () => seedProducts);
  const [users, setUsers] = useSharedState<StaffUser[]>(KEYS.users, () => seedUsers);
  const [orders, setOrders] = useSharedState<Order[]>(KEYS.orders, createSeedOrders);
  const [customers, setCustomers] = useSharedState<Customer[]>(KEYS.customers, () => seedCustomers);
  const [tables, setTables] = useSharedState<TableSession[]>(KEYS.tables, () => seedTablesFrom(orders));
  const [favoritesByClient, setFavoritesByClient] = useSharedState<Record<string, string[]>>(KEYS.favorites, () => ({}));
  const [session, setSession] = useTabState<Session | null>(KEYS.session, null);
  const [cart, setCart] = useTabState<CartItem[]>(KEYS.cart, []);

  const currentUser = useMemo(
    () => (session?.type === 'staff' ? users.find((u) => u.id === session.userId) ?? null : null),
    [session, users],
  );

  // Senhas antigas em texto puro (dados salvos antes) viram hash no primeiro carregamento.
  useEffect(() => {
    if (users.some((u) => !isHashed(u.password))) setUsers((prev) => prev.map((u) => (isHashed(u.password) ? u : { ...u, password: hashPassword(u.password) })));
    if (customers.some((c) => !isHashed(c.password)))
      setCustomers((prev) => prev.map((c) => (isHashed(c.password) ? c : { ...c, password: hashPassword(c.password) })));
  }, [users, customers, setUsers, setCustomers]);

  // Se o funcionário logado for excluído por um admin, encerra a sessão.
  useEffect(() => {
    if (session?.type === 'staff' && !currentUser) setSession(null);
  }, [session, currentUser, setSession]);

  /* Mesas */

  /** Ajusta as mesas para o cliente no novo local; devolve erro se a mesa for de outro grupo. */
  const claimLocation = useCallback(
    (location: ServiceLocation, who: { clientId: string; name: string }, code?: string) => {
      if (location.mode !== 'mesa') {
        setTables((prev) => leaveTables(prev, who.clientId, orders));
        return null;
      }
      const r = joinTable(tables, orders, location.table, who, code?.trim());
      if ('error' in r) return r.error;
      setTables(r.tables);
      return null;
    },
    [tables, orders, setTables],
  );

  const closeTable = useCallback(
    (table: string) => {
      clearTableCalls(table);
      setTables((prev) => prev.filter((t) => t.table !== table));
    },
    [setTables],
  );

  /* Endereços salvos (só para quem tem conta) */
  const rememberAddress = useCallback(
    (clientId: string, location: ServiceLocation) => {
      if (location.mode !== 'delivery') return;
      const a = location.address;
      setCustomers((prev) =>
        prev.map((c) => (c.id === clientId ? { ...c, addresses: [a, ...(c.addresses ?? []).filter((x) => !sameAddress(x, a))].slice(0, 3) } : c)),
      );
    },
    [setCustomers],
  );

  const savedAddresses = useMemo(
    () => (session?.type === 'cliente' ? customers.find((c) => c.id === session.clientId)?.addresses ?? [] : []),
    [session, customers],
  );

  const forgetAddress = useCallback(
    (address: Address) => {
      if (session?.type !== 'cliente') return;
      setCustomers((prev) => prev.map((c) => (c.id === session.clientId ? { ...c, addresses: (c.addresses ?? []).filter((x) => !sameAddress(x, address)) } : c)));
    },
    [session, setCustomers],
  );

  /* Autenticação */
  const loginClient = useCallback(
    (name: string, phone: string, location: ServiceLocation, tableCode?: string) => {
      const clientId = clientIdFor(name, phone);
      const err = claimLocation(location, { clientId, name: name.trim() }, tableCode);
      if (err) return err;
      setSession({ type: 'cliente', clientId, name: name.trim(), phone: phone.trim(), location, guest: true });
      setCart([]);
      return null;
    },
    [setSession, setCart, claimLocation],
  );

  const registerClient = useCallback(
    (name: string, phone: string, password: string, location: ServiceLocation, tableCode?: string) => {
      const digits = phone.replace(/\D/g, '');
      if (!name.trim()) return 'Informe seu nome.';
      if (digits.length < 10) return 'Informe um telefone válido com DDD.';
      if (password.length < 4) return 'A senha precisa ter pelo menos 4 caracteres.';
      if (customers.some((c) => c.phone === digits)) return 'Já existe uma conta com esse telefone. Use "Entrar".';
      const customer: Customer = {
        id: `c-tel-${digits}`,
        name: name.trim(),
        phone: digits,
        password: hashPassword(password),
        createdAt: Date.now(),
        termsAcceptedAt: Date.now(),
        addresses: location.mode === 'delivery' ? [location.address] : [],
      };
      const err = claimLocation(location, { clientId: customer.id, name: customer.name }, tableCode);
      if (err) return err;
      setCustomers((prev) => [...prev, customer]);
      setSession({ type: 'cliente', clientId: customer.id, name: customer.name, phone: phone.trim(), location });
      setCart([]);
      return null;
    },
    [customers, setCustomers, setSession, setCart, claimLocation],
  );

  const loginClientAccount = useCallback(
    (phone: string, password: string, chosen: ServiceLocation | 'salvo', tableCode?: string) => {
      const digits = phone.replace(/\D/g, '');
      const customer = customers.find((c) => c.phone === digits);
      if (!customer) return 'Não encontramos conta com esse telefone. Crie uma conta.';
      const key = `cli:${digits}`;
      const locked = lockedFor(key);
      if (locked) return lockMessage(locked);
      if (!verifyPassword(password, customer.password)) return failMessage('Senha incorreta.', registerFailure(key));
      clearAttempts(key);
      const saved = customer.addresses?.[0];
      if (chosen === 'salvo' && !saved) return 'Sua conta ainda não tem endereço salvo. Preencha o endereço de entrega.';
      const location: ServiceLocation = chosen === 'salvo' ? { mode: 'delivery', address: saved! } : chosen;
      const err = claimLocation(location, { clientId: customer.id, name: customer.name }, tableCode);
      if (err) return err;
      rememberAddress(customer.id, location);
      setSession({ type: 'cliente', clientId: customer.id, name: customer.name, phone: phone.trim(), location });
      setCart([]);
      return null;
    },
    [customers, setSession, setCart, claimLocation, rememberAddress],
  );

  const updateLocation = useCallback(
    (location: ServiceLocation, tableCode?: string) => {
      if (session?.type !== 'cliente') return null;
      const err = claimLocation(location, { clientId: session.clientId, name: session.name }, tableCode);
      if (err) return err;
      if (!session.guest) rememberAddress(session.clientId, location);
      setSession({ ...session, location });
      return null;
    },
    [session, setSession, claimLocation, rememberAddress],
  );

  const loginStaff = useCallback(
    (login: string, password: string) => {
      const key = `staff:${login.trim().toLowerCase()}`;
      const locked = lockedFor(key);
      if (locked) return lockMessage(locked);
      const user = users.find((u) => u.login.toLowerCase() === login.trim().toLowerCase());
      if (!user || !verifyPassword(password, user.password)) return failMessage('Usuário ou senha inválidos.', registerFailure(key));
      clearAttempts(key);
      setSession({ type: 'staff', userId: user.id, name: user.name, role: user.role });
      return user;
    },
    [users, setSession],
  );

  const logout = useCallback(() => {
    if (session?.type === 'cliente') setTables((prev) => leaveTables(prev, session.clientId, orders));
    setSession(null);
    setCart([]);
  }, [session, orders, setTables, setSession, setCart]);

  /* Carrinho — reflete preço/disponibilidade atuais do cardápio */
  const cartLines = useMemo<CartLine[]>(
    () =>
      cart.flatMap((ci) => {
        const product = products.find((p) => p.id === ci.productId);
        if (!product || !product.available) return [];
        const offered = extrasFor(product);
        const extras = (ci.extras ?? []).flatMap((n) => offered.filter((e) => e.name === n));
        const removed = (ci.removed ?? []).filter((r) => product.ingredients.includes(r));
        const unitPrice = Math.round((product.price + extras.reduce((s, e) => s + e.price, 0)) * 100) / 100;
        return [{ key: ci.key ?? ci.productId, product, quantity: ci.quantity, extras, removed, unitPrice }];
      }),
    [cart, products],
  );
  const cartCount = cartLines.reduce((s, l) => s + l.quantity, 0);
  const subtotal = Math.round(cartLines.reduce((s, l) => s + l.quantity * l.unitPrice, 0) * 100) / 100;
  const combo = comboStatus(cartLines, products);
  const isDelivery = session?.type === 'cliente' && session.location.mode === 'delivery';
  const store = useStoreConfig();
  const deliveryFee = isDelivery && subtotal > 0 && !(store.freeFrom > 0 && subtotal >= store.freeFrom) ? DELIVERY_FEE : 0;
  const cartTotal = subtotal + deliveryFee;

  const addToCart = useCallback(
    (productId: string, quantity = 1, options: ItemOptions = {}) => {
      const extras = options.extras ?? [];
      const removed = options.removed ?? [];
      const key = extras.length || removed.length ? cartKey(productId, extras, removed) : productId;
      setCart((prev) =>
        prev.some((c) => (c.key ?? c.productId) === key)
          ? prev.map((c) => ((c.key ?? c.productId) === key ? { ...c, quantity: c.quantity + quantity } : c))
          : [...prev, { key, productId, quantity, extras, removed }],
      );
    },
    [setCart],
  );

  const changeQuantity = useCallback(
    (key: string, delta: number) =>
      setCart((prev) =>
        prev
          .map((c) => ((c.key ?? c.productId) === key ? { ...c, quantity: c.quantity + delta } : c))
          .filter((c) => c.quantity > 0),
      ),
    [setCart],
  );

  const removeFromCart = useCallback(
    (key: string) => setCart((prev) => prev.filter((c) => (c.key ?? c.productId) !== key)),
    [setCart],
  );

  /* Favoritos e pontos (por cliente) */
  const clientId = session?.type === 'cliente' ? session.clientId : '';
  const favorites = useMemo(() => (clientId ? favoritesByClient[clientId] ?? [] : []), [clientId, favoritesByClient]);
  const toggleFavorite = useCallback(
    (productId: string) => {
      if (!clientId) return;
      setFavoritesByClient((prev) => {
        const cur = prev[clientId] ?? [];
        return { ...prev, [clientId]: cur.includes(productId) ? cur.filter((x) => x !== productId) : [...cur, productId] };
      });
    },
    [clientId, setFavoritesByClient],
  );
  const hasAccount = session?.type === 'cliente' && !session.guest;
  const points = useMemo(() => (hasAccount ? pointsFor(orders, clientId) : null), [hasAccount, orders, clientId]);

  const placeOrder = useCallback(
    ({ location, channel, phone, notes, payment: { pixPaid, ...payment }, shipping, couponCodes, tableCode, usePoints, scheduledFor }: CheckoutDetails) => {
      if (session?.type !== 'cliente' || cartLines.length === 0) return 'Seu carrinho está vazio.';
      const st = getStore();
      const shipped = channel === 'whatsapp' || location.mode === 'delivery';
      if (!storeStatus(st).open) return st.closedMessage || 'O restaurante está fechado agora.';
      if (shipped && !st.deliveryEnabled) return 'A entrega está pausada no momento.';
      if (shipped && st.minOrder > 0 && subtotal < st.minOrder) return 'Pedido abaixo do mínimo para entrega.';
      if (shipped && scheduledFor && !canSchedule(st, scheduledFor)) return 'Esse horário não está mais disponível. Escolha outro.';
      const tableErr = claimLocation(location, { clientId: session.clientId, name: session.name }, tableCode);
      if (tableErr) return tableErr;
      const comboNow = comboStatus(cartLines, products);
      const summary: CheckoutSummary = computeCheckout({
        subtotal,
        mode: channel === 'whatsapp' ? 'whatsapp' : location.mode,
        payment: payment.method,
        cep: location.mode === 'delivery' ? location.address.cep : '',
        shipping,
        couponCodes,
        uses: couponUses(orders),
        comboDiscount: comboNow?.discount,
        pointsBalance: usePoints && !session.guest ? pointsFor(orders, session.clientId).balance : 0,
      });
      const now = Date.now();
      const order: Order = {
        id: uid('o'),
        number: orders.reduce((max, o) => Math.max(max, o.number), 100) + 1,
        clientId: session.clientId,
        customerName: session.name,
        phone: phone.trim(),
        location,
        items: cartLines.map(({ product, quantity, extras, removed, unitPrice }) => ({
          productId: product.id,
          name: product.name,
          price: unitPrice,
          quantity,
          ...(extras.length ? { extras } : {}),
          ...(removed.length ? { removed } : {}),
        })),
        notes: notes.trim(),
        subtotal,
        deliveryFee: Math.round((summary.shippingFee - summary.shippingDiscount) * 100) / 100,
        discount: summary.discount,
        coupons: summary.applied.map((c) => c.code),
        ...(summary.comboDiscount ? { comboDiscount: summary.comboDiscount, comboName: comboNow!.name } : {}),
        ...(shipped && scheduledFor ? { scheduledFor } : {}),
        ...(summary.pointsUsed ? { pointsUsed: summary.pointsUsed, pointsDiscount: summary.pointsDiscount } : {}),
        channel,
        shipping: location.mode === 'delivery' ? shipping : undefined,
        total: summary.total,
        payment: { ...payment, status: payment.method === 'pix' && pixPaid ? 'pago' : 'pendente' },
        status: 'pendente',
        deliveryCode: location.mode === 'delivery' ? newDeliveryCode() : undefined,
        createdAt: now,
        updatedAt: now,
      };
      setOrders((prev) => [...prev, order]);
      if (!session.guest) rememberAddress(session.clientId, location);
      setSession({ ...session, location, phone: phone.trim() || session.phone });
      setCart([]);
      return order;
    },
    [session, cartLines, products, subtotal, orders, setOrders, setCart, setSession, claimLocation, rememberAddress],
  );

  /* Pedidos */
  const advanceOrder = useCallback(
    (orderId: string) =>
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          // delivery com código só é entregue por deliverOrder
          if (o.status === 'pronto' && o.deliveryCode) return o;
          const next = STATUS_FLOW[STATUS_FLOW.indexOf(o.status) + 1];
          return next ? { ...o, status: next, updatedAt: Date.now() } : o;
        }),
      ),
    [setOrders],
  );

  const deliverOrder = useCallback(
    (orderId: string, code: string) => {
      const order = orders.find((o) => o.id === orderId);
      if (!order || order.status !== 'pronto' || (order.deliveryCode && order.deliveryCode !== code.trim())) return false;
      setOrders((prev) => prev.map((o) => (o.id === orderId && o.status === 'pronto' ? { ...o, status: 'entregue', updatedAt: Date.now() } : o)));
      return true;
    },
    [orders, setOrders],
  );

  const rateOrder = useCallback(
    (orderId: string, rating: number) =>
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, rating: Math.min(5, Math.max(1, Math.round(rating))), ratedAt: Date.now() } : o))),
    [setOrders],
  );

  const markOrderPaid = useCallback(
    (orderId: string) =>
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, payment: { ...o.payment, status: 'pago' } } : o))),
    [setOrders],
  );

  const cancelOrder = useCallback(
    (orderId: string, reason: string) =>
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId && !o.cancelledAt ? { ...o, cancelledAt: Date.now(), cancelReason: reason.trim() || undefined, updatedAt: Date.now() } : o)),
      ),
    [setOrders],
  );

  const deleteCustomer = useCallback((id: string) => setCustomers((prev) => prev.filter((c) => c.id !== id)), [setCustomers]);

  const deleteMyAccount = useCallback(
    (password: string) => {
      if (session?.type !== 'cliente' || session.guest) return 'Só quem tem conta pode excluí-la.';
      const me = customers.find((c) => c.id === session.clientId);
      if (!me) return 'Conta não encontrada.';
      if (!verifyPassword(password, me.password)) return 'Senha incorreta.';
      const id = me.id;
      if (orders.some((o) => o.clientId === id && !o.cancelledAt && o.status !== 'entregue'))
        return 'Você tem um pedido em andamento. Aguarde a entrega para excluir a conta.';
      // Os pedidos ficam no caixa do restaurante (obrigação fiscal), mas sem dados pessoais.
      setOrders((prev) =>
        prev.map((o) =>
          o.clientId === id
            ? {
                ...o,
                customerName: 'Cliente removido',
                phone: '',
                notes: '',
                location: o.location.mode === 'delivery' ? { ...o.location, address: { ...o.location.address, street: 'Endereço removido', number: '', complement: '', cep: '' } } : o.location,
              }
            : o,
        ),
      );
      setFavoritesByClient((prev) => {
        const { [id]: _removed, ...rest } = prev;
        return rest;
      });
      setTables((prev) => leaveTables(prev, id, orders));
      setCustomers((prev) => prev.filter((c) => c.id !== id));
      setSession(null);
      setCart([]);
      return null;
    },
    [session, customers, orders, setOrders, setFavoritesByClient, setTables, setCustomers, setSession, setCart],
  );

  /* Cardápio */
  const saveProduct = useCallback(
    (input: ProductInput) =>
      setProducts((prev) =>
        input.id
          ? prev.map((p) => (p.id === input.id ? ({ ...input, id: p.id } as Product) : p))
          : [...prev, { ...input, id: uid('p') }],
      ),
    [setProducts],
  );

  const deleteProduct = useCallback(
    (id: string) => setProducts((prev) => prev.filter((p) => p.id !== id)),
    [setProducts],
  );

  const toggleProductAvailability = useCallback(
    (id: string) => setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, available: !p.available } : p))),
    [setProducts],
  );

  const setProductsAvailability = useCallback(
    (ids: string[], available: boolean) => setProducts((prev) => prev.map((p) => (ids.includes(p.id) ? { ...p, available } : p))),
    [setProducts],
  );

  /* Funcionários */
  const saveUser = useCallback(
    (input: UserInput) => {
      const login = input.login.trim().toLowerCase();
      if (users.some((u) => u.login.toLowerCase() === login && u.id !== input.id)) {
        return 'Já existe um funcionário com esse login.';
      }
      if (input.id) {
        const target = users.find((u) => u.id === input.id);
        const admins = users.filter((u) => u.role === 'admin');
        if (target?.role === 'admin' && input.role !== 'admin' && admins.length === 1) {
          return 'É necessário manter pelo menos um administrador.';
        }
        // senha em branco na edição = manter a atual
        setUsers((prev) =>
          prev.map((u) => (u.id === input.id ? ({ ...input, login, id: u.id, password: input.password ? hashPassword(input.password) : u.password } as StaffUser) : u)),
        );
        if (session?.type === 'staff' && session.userId === input.id) {
          setSession({ ...session, name: input.name, role: input.role });
        }
      } else {
        setUsers((prev) => [...prev, { ...input, login, password: hashPassword(input.password), id: uid('u') }]);
      }
      return null;
    },
    [users, setUsers, session, setSession],
  );

  const deleteUser = useCallback(
    (id: string) => {
      if (session?.type === 'staff' && session.userId === id) return 'Você não pode excluir o próprio usuário.';
      const target = users.find((u) => u.id === id);
      if (target?.role === 'admin' && users.filter((u) => u.role === 'admin').length === 1) {
        return 'É necessário manter pelo menos um administrador.';
      }
      setUsers((prev) => prev.filter((u) => u.id !== id));
      return null;
    },
    [session, users, setUsers],
  );

  const resetDemoData = useCallback(() => {
    setProducts(seedProducts);
    couponStore.reset();
    callStore.reset();
    const seedOrders = createSeedOrders();
    setOrders(seedOrders);
    setTables(seedTablesFrom(seedOrders));
    setCustomers((prev) => [...seedCustomers, ...prev.filter((c) => !seedCustomers.some((s) => s.phone === c.phone))]);
    setUsers((prev) => {
      // mantém o usuário atual para não derrubar a sessão
      const me = session?.type === 'staff' ? prev.find((u) => u.id === session.userId) : undefined;
      return me && !seedUsers.some((u) => u.id === me.id) ? [...seedUsers, me] : seedUsers;
    });
  }, [setProducts, setOrders, setUsers, setCustomers, setTables, session]);

  const value: AppContextValue = {
    categories,
    visualCategories,
    products,
    users,
    orders,
    customers,
    session,
    currentUser,
    loginClient,
    registerClient,
    loginClientAccount,
    updateLocation,
    tables,
    closeTable,
    savedAddresses,
    forgetAddress,
    loginStaff,
    logout,
    cartLines,
    cartCount,
    subtotal,
    combo,
    deliveryFee,
    cartTotal,
    addToCart,
    changeQuantity,
    removeFromCart,
    favorites,
    toggleFavorite,
    points,
    placeOrder,
    advanceOrder,
    deliverOrder,
    markOrderPaid,
    cancelOrder,
    rateOrder,
    saveProduct,
    deleteProduct,
    toggleProductAvailability,
    setProductsAvailability,
    deleteCustomer,
    deleteMyAccount,
    saveUser,
    deleteUser,
    resetDemoData,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp deve ser usado dentro de <AppProvider>');
  return ctx;
}
