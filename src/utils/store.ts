/**
 * Configurações da loja editadas no admin: aberto/fechado, horário, taxas de entrega e pedido mínimo.
 */
import { useEffect, useState } from 'react';
import { syncedStore } from './synced';

export interface DayHours {
  closed: boolean;
  /** "HH:MM". Se `close` for menor que `open`, fecha depois da meia-noite. */
  open: string;
  close: string;
}

export type OpenMode = 'auto' | 'aberta' | 'fechada';

export interface StoreConfig {
  /** auto = segue o horário; aberta/fechada = forçado pelo admin. */
  mode: OpenMode;
  /** Domingo = 0 … sábado = 6. */
  hours: DayHours[];
  /** Pausa só a entrega (mesa continua funcionando). */
  deliveryEnabled: boolean;
  baseFee: number;
  perKm: number;
  expressExtra: number;
  /** Frete Padrão grátis a partir deste subtotal (0 = nunca). */
  freeFrom: number;
  /** Pedido mínimo para entrega (0 = sem mínimo). */
  minOrder: number;
  /** Recado mostrado no cardápio quando a loja está fechada. */
  closedMessage: string;
}

export const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export const DEFAULT_STORE: StoreConfig = {
  // "aberta" para a demonstração funcionar a qualquer hora; o admin escolhe "Seguir horário".
  mode: 'aberta',
  hours: [
    { closed: false, open: '11:00', close: '22:00' },
    { closed: true, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '23:00' },
    { closed: false, open: '11:00', close: '00:30' },
    { closed: false, open: '11:00', close: '00:30' },
  ],
  deliveryEnabled: true,
  baseFee: 4.9,
  perKm: 0.9,
  expressExtra: 6,
  freeFrom: 100,
  minOrder: 0,
  closedMessage: 'Estamos fechados agora. Volte no nosso horário!',
};

export const storeConfig = syncedStore<StoreConfig>('pratello:v2:store', () => DEFAULT_STORE);
export const getStore = () => ({ ...DEFAULT_STORE, ...storeConfig.get() });
export const useStoreConfig = () => ({ ...DEFAULT_STORE, ...storeConfig.use() });

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

/** Está dentro do horário? Considera o turno de ontem que passa da meia-noite. */
function inHours(hours: DayHours[], now: Date): boolean {
  const day = now.getDay();
  const t = now.getHours() * 60 + now.getMinutes();
  const today = hours[day];
  if (!today.closed) {
    const o = toMin(today.open);
    const c = toMin(today.close);
    if (c > o ? t >= o && t < c : t >= o) return true;
  }
  const y = hours[(day + 6) % 7];
  if (!y.closed) {
    const o = toMin(y.open);
    const c = toMin(y.close);
    if (c <= o && t < c) return true;
  }
  return false;
}

/** Próxima abertura em texto ("hoje às 11:00", "amanhã às 11:00", "quarta às 11:00"). */
function nextOpening(hours: DayHours[], now: Date): string | null {
  const t = now.getHours() * 60 + now.getMinutes();
  for (let i = 0; i < 7; i++) {
    const d = (now.getDay() + i) % 7;
    const h = hours[d];
    if (h.closed) continue;
    if (i === 0 && toMin(h.open) <= t) continue;
    const when = i === 0 ? 'hoje' : i === 1 ? 'amanhã' : WEEKDAYS[d].toLowerCase();
    return `${when} às ${h.open}`;
  }
  return null;
}

/** A loja estará aceitando pedidos neste horário? */
export const isOpenAt = (cfg: StoreConfig, when: Date) => cfg.mode === 'aberta' || (cfg.mode === 'auto' && inHours(cfg.hours, when));

export interface StoreStatus {
  open: boolean;
  /** Texto curto: "Aberto até 23:00", "Fechado · abre amanhã às 11:00". */
  label: string;
}

export function storeStatus(cfg: StoreConfig, now = new Date()): StoreStatus {
  if (cfg.mode === 'fechada') {
    return { open: false, label: 'Fechado agora' };
  }
  if (cfg.mode === 'aberta') return { open: true, label: 'Aberto agora' };
  if (inHours(cfg.hours, now)) {
    const today = cfg.hours[now.getDay()];
    const late = !inHoursToday(today, now);
    const close = late ? cfg.hours[(now.getDay() + 6) % 7].close : today.close;
    return { open: true, label: `Aberto até ${close}` };
  }
  const next = nextOpening(cfg.hours, now);
  return { open: false, label: next ? `Fechado · abre ${next}` : 'Fechado' };
}

function inHoursToday(h: DayHours, now: Date) {
  if (h.closed) return false;
  const t = now.getHours() * 60 + now.getMinutes();
  const o = toMin(h.open);
  const c = toMin(h.close);
  return c > o ? t >= o && t < c : t >= o;
}

/** Hook: status atual da loja, recalculado a cada minuto. */
export function useStoreStatus(): StoreStatus & { config: StoreConfig } {
  const config = useStoreConfig();
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((n) => n + 1), 60_000);
    return () => clearInterval(id);
  }, []);
  return { ...storeStatus(config), config };
}
