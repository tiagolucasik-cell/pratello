import type { Order } from '../types';

/** Pratello Pontos: 1 ponto por real gasto em pedidos entregues; 100 pontos = R$ 5 de desconto. */
export const REDEEM_STEP = 100;
export const REDEEM_VALUE = 5;

export const pointsEarned = (o: Pick<Order, 'total'>) => Math.floor(o.total);

export interface PointsInfo {
  balance: number;
  /** Pontos de pedidos ainda não entregues (entram quando chegar). */
  pending: number;
  /** Valor em reais que dá para trocar agora. */
  redeemable: number;
}

export function pointsFor(orders: Order[], clientId: string): PointsInfo {
  let earned = 0;
  let used = 0;
  let pending = 0;
  for (const o of orders) {
    if (o.clientId !== clientId || o.cancelledAt) continue;
    used += o.pointsUsed ?? 0;
    if (o.status === 'entregue') earned += pointsEarned(o);
    else pending += pointsEarned(o);
  }
  const balance = Math.max(0, earned - used);
  return { balance, pending, redeemable: Math.floor(balance / REDEEM_STEP) * REDEEM_VALUE };
}

/** Quanto dos pontos dá para usar sem passar do valor a pagar. */
export function pointsRedemption(balance: number, maxDiscount: number): { points: number; discount: number } {
  const steps = Math.min(Math.floor(balance / REDEEM_STEP), Math.floor(maxDiscount / REDEEM_VALUE));
  return steps > 0 ? { points: steps * REDEEM_STEP, discount: steps * REDEEM_VALUE } : { points: 0, discount: 0 };
}
