/**
 * Combo do dia: um por dia da semana. O desconto entra sozinho quando todos os pratos
 * do combo estão no carrinho (uma vez para cada conjunto completo).
 */
import type { Product } from '../types';

export interface Combo {
  name: string;
  /** Ids dos pratos que formam o combo. */
  items: string[];
  percent: number;
}

/** Domingo = 0 … sábado = 6. */
const BY_WEEKDAY: Combo[] = [
  { name: 'Domingo em família', items: ['p14', 'p30'], percent: 12 },
  { name: 'Segunda do Burger', items: ['p1', 'p4'], percent: 15 },
  { name: 'Terça Italiana', items: ['p17', 'p32'], percent: 15 },
  { name: 'Quarta Oriental', items: ['p21', 'p6'], percent: 12 },
  { name: 'Quinta da Pizza', items: ['p19', 'p30'], percent: 15 },
  { name: 'Sexta do Smash', items: ['p2', 'p33'], percent: 15 },
  { name: 'Sábado do Burger', items: ['p1', 'p4'], percent: 15 },
];

const round = (v: number) => Math.round(v * 100) / 100;

export interface ComboOffer {
  combo: Combo;
  products: Product[];
  full: number;
  price: number;
}

/** Combo de hoje com os preços atuais, ou null se algum prato acabou ou saiu do cardápio. */
export function comboOfDay(products: Product[], now = new Date()): ComboOffer | null {
  const combo = BY_WEEKDAY[now.getDay()];
  const found = combo.items.flatMap((id) => products.filter((p) => p.id === id && p.available));
  if (found.length !== combo.items.length) return null;
  const full = round(found.reduce((s, p) => s + p.price, 0));
  return { combo, products: found, full, price: round(full - round((full * combo.percent) / 100)) };
}

export interface ComboStatus {
  name: string;
  /** Quantos combos completos há no carrinho. */
  times: number;
  discount: number;
  /** Quanto se economiza em cada combo. */
  saving: number;
  /** Pratos que faltam quando o combo foi começado e ainda não fechou. */
  missing: Product[];
}

/** Situação do combo de hoje no carrinho (null se nenhum prato dele foi escolhido). */
export function comboStatus(lines: { product: Product; quantity: number }[], products: Product[], now = new Date()): ComboStatus | null {
  const offer = comboOfDay(products, now);
  if (!offer) return null;
  const qty = offer.products.map((p) => lines.filter((l) => l.product.id === p.id).reduce((s, l) => s + l.quantity, 0));
  if (qty.every((q) => q === 0)) return null;
  const times = Math.min(...qty);
  const saving = round(offer.full - offer.price);
  return {
    name: offer.combo.name,
    times,
    saving,
    discount: round(saving * times),
    missing: times === 0 ? offer.products.filter((_, i) => qty[i] === 0) : [],
  };
}
