/**
 * Regras do checkout: frete por distância, opções de entrega, cupons e parcelamento.
 * Funções puras — usadas pela tela de pagamento e pelo contexto na hora de gravar o pedido,
 * então o valor mostrado é sempre o mesmo valor salvo.
 */
import type { PaymentMethod, ShippingId } from '../types';
import { formatPrice } from './format';
import { pointsRedemption } from './loyalty';
import { getStore } from './store';
import { syncedStore } from './synced';

/** Mesa = salão; delivery = entrega pelo app; whatsapp = entrega com pedido enviado pelo WhatsApp. */
export type CheckoutMode = 'mesa' | 'delivery' | 'whatsapp';

/* ---------- Frete ---------- */

/** Distância simulada (1,5 a 9,5 km) calculada a partir do CEP — sempre igual para o mesmo CEP. */
export function distanceFromCep(cep: string): number {
  const d = cep.replace(/\D/g, '');
  if (d.length !== 8) return 0;
  const hash = [...d].reduce((h, c) => (h * 31 + Number(c)) % 997, 7);
  return Math.round((1.5 + (hash % 81) / 10) * 10) / 10;
}

export interface ShippingOption {
  id: ShippingId;
  name: string;
  eta: string;
  fee: number;
  /** Frete grátis pela regra de valor mínimo (antes de cupom). */
  freeByMinimum: boolean;
}

export function shippingOptions(km: number, subtotal: number): ShippingOption[] {
  const st = getStore();
  const base = Math.round((st.baseFee + km * st.perKm) * 100) / 100;
  const freeStd = st.freeFrom > 0 && subtotal >= st.freeFrom;
  const extra = Math.ceil(km * 2);
  return [
    { id: 'padrao', name: 'Padrão', eta: `${35 + extra}-${50 + extra} min`, fee: freeStd ? 0 : base, freeByMinimum: freeStd },
    { id: 'expressa', name: 'Expressa', eta: `${18 + extra}-${28 + extra} min`, fee: Math.round((base + st.expressExtra) * 100) / 100, freeByMinimum: false },
  ];
}

/* ---------- Cupons ---------- */

export interface Coupon {
  code: string;
  /** "desconto" abate dos produtos; "frete" abate da taxa de entrega. Um de cada pode ser usado junto. */
  kind: 'desconto' | 'frete';
  title: string;
  description: string;
  minSubtotal: number;
  percent?: number;
  amount?: number;
  maxDiscount?: number;
  modes?: CheckoutMode[];
  payment?: PaymentMethod;
  validUntil: string;
  /** false = pausado pelo admin (não aparece nem vale no checkout). */
  active?: boolean;
  /** Limite de usos no total (vazio = sem limite). */
  maxUses?: number;
}

export const DEFAULT_COUPONS: Coupon[] = [
  { code: 'FRETEGRATIS', kind: 'frete', title: 'Frete grátis', description: 'Até R$ 12 de desconto no frete', minSubtotal: 30, amount: 12, modes: ['delivery', 'whatsapp'], validUntil: '30/11' },
  { code: 'FRETE50', kind: 'frete', title: '50% off no frete', description: 'Metade do frete, sem valor mínimo', minSubtotal: 0, percent: 50, modes: ['delivery', 'whatsapp'], validUntil: '15/12' },
  { code: 'BEMVINDO10', kind: 'desconto', title: '10% OFF', description: 'Desconto máximo de R$ 20', minSubtotal: 40, percent: 10, maxDiscount: 20, validUntil: '31/12' },
  { code: 'PRATELLO15', kind: 'desconto', title: 'R$ 15 OFF', description: 'Em pedidos acima de R$ 80', minSubtotal: 80, amount: 15, validUntil: '10/12' },
  { code: 'PIX7', kind: 'desconto', title: '7% OFF no Pix', description: 'Pagando com Pix · máx. R$ 15', minSubtotal: 25, percent: 7, maxDiscount: 15, payment: 'pix', validUntil: '31/12' },
  { code: 'MESA5', kind: 'desconto', title: 'R$ 5 OFF na mesa', description: 'Só para pedidos feitos no salão', minSubtotal: 30, amount: 5, modes: ['mesa'], validUntil: '31/12' },
  { code: 'ZAP10', kind: 'desconto', title: 'R$ 10 OFF no WhatsApp', description: 'Pedidos enviados pelo WhatsApp', minSubtotal: 50, amount: 10, modes: ['whatsapp'], validUntil: '20/12' },
];

/** Cupons editáveis no admin (localStorage, sincronizado entre abas). */
export const couponStore = syncedStore<Coupon[]>('pratello:v2:coupons', () => DEFAULT_COUPONS);
export const getCoupons = () => couponStore.get();
export const useCoupons = () => couponStore.use();
export const isCouponActive = (c: Coupon) => c.active !== false;

/** Só encontra cupons ativos — pausados não valem. */
export const findCoupon = (code: string) => getCoupons().find((c) => c.code === code.trim().toUpperCase() && isCouponActive(c));

const MODE_LABEL: Record<CheckoutMode, string> = { mesa: 'na mesa', delivery: 'no delivery', whatsapp: 'no WhatsApp' };
const PAY_LABEL: Record<PaymentMethod, string> = { pix: 'Pix', cartao: 'cartão', dinheiro: 'dinheiro' };

interface CouponContext {
  subtotal: number;
  mode: CheckoutMode;
  payment: PaymentMethod | null;
  /** Quantas vezes cada cupom já foi usado (para o limite de usos). */
  uses?: Record<string, number>;
}

/** Usos de cada cupom em pedidos não cancelados. */
export function couponUses(orders: { coupons?: string[]; cancelledAt?: number }[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const o of orders) if (!o.cancelledAt) for (const c of o.coupons ?? []) out[c] = (out[c] ?? 0) + 1;
  return out;
}

/** Motivo pelo qual o cupom não vale agora, ou `null` se pode ser usado. */
export function couponProblem(c: Coupon, ctx: CouponContext): string | null {
  if (c.maxUses && (ctx.uses?.[c.code] ?? 0) >= c.maxUses) return 'Cupom esgotado';
  if (c.modes && !c.modes.includes(ctx.mode)) return `Válido apenas ${c.modes.map((m) => MODE_LABEL[m]).join(' ou ')}`;
  if (c.payment && ctx.payment !== c.payment) return `Pague com ${PAY_LABEL[c.payment]} para usar`;
  if (ctx.subtotal < c.minSubtotal) return `Faltam ${formatPrice(c.minSubtotal - ctx.subtotal)} para usar`;
  return null;
}

function couponValue(c: Coupon, base: number) {
  let v = c.percent ? (base * c.percent) / 100 : c.amount ?? 0;
  if (c.maxDiscount) v = Math.min(v, c.maxDiscount);
  return Math.round(Math.min(v, base) * 100) / 100;
}

/* ---------- Resumo ---------- */

export interface CheckoutInput extends CouponContext {
  cep: string;
  shipping: ShippingId;
  couponCodes: string[];
  /** Saldo de Pratello Pontos a usar (0 = não usar). */
  pointsBalance?: number;
  /** Desconto do combo do dia, abatido antes dos cupons. */
  comboDiscount?: number;
}

export interface CheckoutSummary {
  subtotal: number;
  km: number;
  options: ShippingOption[];
  shippingFee: number;
  shippingDiscount: number;
  discount: number;
  comboDiscount: number;
  pointsUsed: number;
  pointsDiscount: number;
  total: number;
  /** Total economizado (cupons + frete grátis por valor mínimo). */
  savings: number;
  applied: Coupon[];
  /** Cupons escolhidos que deixaram de valer (ex.: mudou de delivery para mesa). */
  invalid: { coupon: Coupon; reason: string }[];
}

export function computeCheckout(i: CheckoutInput): CheckoutSummary {
  const isShipped = i.mode !== 'mesa';
  const km = isShipped ? distanceFromCep(i.cep) : 0;
  const options = isShipped && km > 0 ? shippingOptions(km, i.subtotal) : [];
  const option = options.find((o) => o.id === i.shipping) ?? options[0];
  const shippingFee = option?.fee ?? 0;

  const applied: Coupon[] = [];
  const invalid: CheckoutSummary['invalid'] = [];
  for (const code of i.couponCodes) {
    const c = findCoupon(code);
    if (!c) continue;
    const problem = couponProblem(c, i);
    if (problem) invalid.push({ coupon: c, reason: problem });
    else applied.push(c);
  }

  const productCoupon = applied.find((c) => c.kind === 'desconto');
  const shippingCoupon = applied.find((c) => c.kind === 'frete');
  const comboDiscount = Math.min(i.comboDiscount ?? 0, i.subtotal);
  const afterCombo = Math.round((i.subtotal - comboDiscount) * 100) / 100;
  const discount = productCoupon ? couponValue(productCoupon, afterCombo) : 0;
  const shippingDiscount = shippingCoupon ? couponValue(shippingCoupon, shippingFee) : 0;
  const points = pointsRedemption(i.pointsBalance ?? 0, afterCombo - discount);
  const total = Math.max(0, Math.round((afterCombo - discount - points.discount + shippingFee - shippingDiscount) * 100) / 100);
  const freeByMin = option?.freeByMinimum ? shippingOptions(km, 0)[0].fee : 0;

  return {
    subtotal: i.subtotal,
    km,
    options,
    shippingFee,
    shippingDiscount,
    discount,
    comboDiscount,
    pointsUsed: points.points,
    pointsDiscount: points.discount,
    total,
    savings: comboDiscount + discount + points.discount + shippingDiscount + freeByMin,
    applied,
    invalid,
  };
}

/* ---------- Parcelamento ---------- */

/** Até 3x sem juros, parcela mínima de R$ 15. */
export const maxInstallments = (total: number) => Math.max(1, Math.min(3, Math.floor(total / 15)));
