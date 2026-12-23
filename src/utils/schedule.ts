/** Pedido agendado: horários de 30 em 30 minutos, a partir de 1 hora, só com a loja aberta. */
import { formatTime, isToday } from './format';
import { isOpenAt, type StoreConfig } from './store';

const STEP = 30 * 60_000;
const LEAD = 60 * 60_000;
const MAX_SLOTS = 12;

export function scheduleSlots(cfg: StoreConfig, now = Date.now()): number[] {
  const first = Math.ceil((now + LEAD) / STEP) * STEP;
  const out: number[] = [];
  for (let t = first; t < now + 24 * 60 * 60_000 && out.length < MAX_SLOTS; t += STEP) if (isOpenAt(cfg, new Date(t))) out.push(t);
  return out;
}

/** Ainda dá tempo de preparar? (a tela pode ter ficado aberta por muito tempo) */
export const canSchedule = (cfg: StoreConfig, at: number, now = Date.now()) => at >= now + STEP && isOpenAt(cfg, new Date(at));

export function formatSlot(t: number): string {
  if (isToday(t)) return `hoje às ${formatTime(t)}`;
  if (isToday(t - 86_400_000)) return `amanhã às ${formatTime(t)}`;
  return `${new Date(t).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} às ${formatTime(t)}`;
}
