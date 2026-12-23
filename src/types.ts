export type CategoryId = 'lanches' | 'pratos' | 'bebidas' | 'sobremesas';

export interface Category {
  id: CategoryId;
  name: string;
}

/** Categorias de vitrine (carrossel estilo marketplace). Um prato pode ter várias. */
export type TagId =
  | 'promocoes'
  | 'saudavel'
  | 'arabe'
  | 'acai'
  | 'doces'
  | 'chinesa'
  | 'pizza'
  | 'lanches'
  | 'salgados'
  | 'sorvetes'
  | 'italiana'
  | 'padarias'
  | 'carnes'
  | 'pastel'
  | 'vegetariana'
  | 'japonesa'
  | 'brasileira';

export interface VisualCategory {
  id: TagId;
  name: string;
  image: string;
  color: string;
}

/** Adicional pago que o cliente pode escolher no prato (ex.: bacon extra). */
export interface Extra {
  name: string;
  price: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  /** Preço "de" — quando maior que `price`, o prato aparece como promoção. */
  originalPrice?: number;
  category: CategoryId;
  tags: TagId[];
  prepTime: number;
  image: string;
  available: boolean;
  popular: boolean;
  ingredients: string[];
  /** Adicionais do prato. Sem este campo, valem os adicionais padrão da categoria. */
  extras?: Extra[];
}

export type Role = 'admin' | 'funcionario';

export interface StaffUser {
  id: string;
  name: string;
  role: Role;
  login: string;
  /** Hash da senha (`h1$sal$hash`); nunca a senha em texto. */
  password: string;
}

/** Conta de cliente: entra com telefone + senha. */
export interface Customer {
  /** Mesmo id usado nos pedidos (`c-tel-<dígitos>`). */
  id: string;
  name: string;
  /** Só os dígitos do telefone. */
  phone: string;
  /** Hash da senha (`h1$sal$hash`); nunca a senha em texto. */
  password: string;
  createdAt: number;
  /** Quando aceitou os Termos de Uso e a Política de Privacidade. */
  termsAcceptedAt?: number;
  /** Endereços de entrega já usados, o mais recente primeiro. */
  addresses?: Address[];
}

/** Mesa aberta por um grupo. Outro grupo só entra com o código. */
export interface TableSession {
  table: string;
  code: string;
  /** Nome de quem abriu a mesa. */
  openedBy: string;
  /** Clientes (aparelhos/contas) que estão na mesa. */
  clientIds: string[];
  openedAt: number;
}

export interface Address {
  cep: string;
  street: string;
  number: string;
  district: string;
  complement: string;
  /** Cidade e UF (preenchidas pelo CEP). Opcionais para pedidos antigos. */
  city?: string;
  state?: string;
}

export type ServiceLocation = { mode: 'mesa'; table: string } | { mode: 'delivery'; address: Address };

export type PaymentMethod = 'cartao' | 'pix' | 'dinheiro';

export interface Payment {
  method: PaymentMethod;
  cardType?: 'credito' | 'debito';
  needsMachine?: boolean;
  changeFor?: number;
  /** Parcelas no crédito (1 = à vista). */
  installments?: number;
  status: 'pendente' | 'pago';
}

/** Por onde o pedido chegou: pelo app (mesa/delivery) ou enviado pelo WhatsApp. */
export type OrderChannel = 'app' | 'whatsapp';

export type ShippingId = 'padrao' | 'expressa';

export type OrderStatus = 'pendente' | 'preparo' | 'pronto' | 'entregue';

export interface OrderItem {
  productId: string;
  name: string;
  /** Preço unitário já com os adicionais. */
  price: number;
  quantity: number;
  extras?: Extra[];
  /** Ingredientes que o cliente pediu para tirar. */
  removed?: string[];
}

export interface Order {
  id: string;
  number: number;
  clientId: string;
  customerName: string;
  phone: string;
  location: ServiceLocation;
  items: OrderItem[];
  notes: string;
  subtotal: number;
  /** Frete já com o desconto de cupom de frete aplicado. */
  deliveryFee: number;
  /** Desconto de cupom no valor dos produtos. */
  discount?: number;
  coupons?: string[];
  /** Desconto do combo do dia. */
  comboDiscount?: number;
  comboName?: string;
  /** Entrega agendada para este horário. */
  scheduledFor?: number;
  channel?: OrderChannel;
  shipping?: ShippingId;
  total: number;
  payment: Payment;
  status: OrderStatus;
  /** Código de 4 dígitos que o cliente informa ao entregador (só delivery). */
  deliveryCode?: string;
  /** Avaliação do cliente (1 a 5 estrelas) depois da entrega. */
  rating?: number;
  ratedAt?: number;
  /** Pratello Pontos usados como desconto neste pedido. */
  pointsUsed?: number;
  pointsDiscount?: number;
  /** Cancelado pelo admin: some da cozinha e não conta em vendas nem pontos. */
  cancelledAt?: number;
  cancelReason?: string;
  createdAt: number;
  updatedAt: number;
}

export interface CartItem {
  /** Produto + adicionais + retiradas: o mesmo prato com opções diferentes vira outra linha. */
  key?: string;
  productId: string;
  quantity: number;
  /** Nomes dos adicionais escolhidos. */
  extras?: string[];
  removed?: string[];
}

export type Session =
  | { type: 'cliente'; clientId: string; name: string; phone: string; location: ServiceLocation; guest?: boolean }
  | { type: 'staff'; userId: string; name: string; role: Role };
