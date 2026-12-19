import { Bike, Check, Clock, Power, RotateCcw, Store } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, Field, Input } from '../../components/ui';
import { formatPrice, parsePrice } from '../../utils/format';
import { DEFAULT_STORE, WEEKDAYS, storeConfig, useStoreStatus, type DayHours, type OpenMode, type StoreConfig } from '../../utils/store';

const money = (v: number) => v.toFixed(2).replace('.', ',');

/** Botão de abrir/fechar a loja na hora (também usado na barra lateral). */
export function StoreSwitch({ compact = false }: { compact?: boolean }) {
  const { open, label, config } = useStoreStatus();
  const toggle = () => storeConfig.set({ ...config, mode: open ? 'fechada' : 'aberta' });
  return (
    <button
      onClick={toggle}
      data-store-switch={open ? 'aberta' : 'fechada'}
      title={label}
      className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
        open ? 'bg-green-500/15 text-green-400 hover:bg-green-500/25' : 'bg-red-500/15 text-red-300 hover:bg-red-500/25'
      } ${compact ? 'w-auto' : 'w-full'}`}
      aria-label={open ? 'Loja aberta. Clique para fechar' : 'Loja fechada. Clique para abrir'}
    >
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${open ? 'bg-green-400' : 'bg-red-400'}`} />
      {compact ? (open ? 'Aberta' : 'Fechada') : open ? 'Loja aberta' : 'Loja fechada'}
    </button>
  );
}

export default function StoreSettings() {
  const status = useStoreStatus();
  const saved = status.config;
  const [draft, setDraft] = useState<StoreConfig>(saved);
  const [fees, setFees] = useState({ baseFee: money(saved.baseFee), perKm: money(saved.perKm), expressExtra: money(saved.expressExtra), freeFrom: money(saved.freeFrom), minOrder: money(saved.minOrder) });
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  // modo aberto/fechado muda na hora (inclusive pela barra lateral); mantém o rascunho em dia
  useEffect(() => setDraft((d) => ({ ...d, mode: saved.mode, deliveryEnabled: saved.deliveryEnabled })), [saved.mode, saved.deliveryEnabled]);

  const setMode = (mode: OpenMode) => storeConfig.set({ ...saved, mode });
  const setDay = (i: number, patch: Partial<DayHours>) => {
    setDone(false);
    setDraft((d) => ({ ...d, hours: d.hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) }));
  };

  const save = () => {
    setError('');
    const parsed = Object.fromEntries(Object.entries(fees).map(([k, v]) => [k, v.trim() ? parsePrice(v) : 0])) as Record<keyof typeof fees, number>;
    if (Object.values(parsed).some((v) => !Number.isFinite(v) || v < 0)) return setError('Confira os valores: use números como 4,90.');
    storeConfig.set({ ...saved, hours: draft.hours, closedMessage: draft.closedMessage, ...parsed });
    setDone(true);
  };

  const restore = () => {
    if (!confirm('Voltar horários e taxas para o padrão?')) return;
    storeConfig.set({ ...DEFAULT_STORE, mode: saved.mode });
    setDraft({ ...DEFAULT_STORE, mode: saved.mode });
    setFees({ baseFee: money(DEFAULT_STORE.baseFee), perKm: money(DEFAULT_STORE.perKm), expressExtra: money(DEFAULT_STORE.expressExtra), freeFrom: money(DEFAULT_STORE.freeFrom), minOrder: money(DEFAULT_STORE.minOrder) });
  };

  const fee = (k: keyof typeof fees, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <Input
        inputMode="decimal"
        value={fees[k]}
        onChange={(e) => {
          setDone(false);
          setFees((f) => ({ ...f, [k]: e.target.value }));
        }}
      />
    </Field>
  );

  const example = (() => {
    const b = parsePrice(fees.baseFee) || 0;
    const k = parsePrice(fees.perKm) || 0;
    return formatPrice(b + 5 * k);
  })();

  const modeBtn = (m: OpenMode, label: string, sub: string) => (
    <button
      role="radio"
      aria-checked={saved.mode === m}
      onClick={() => setMode(m)}
      data-mode={m}
      className={`rounded-xl border-2 p-3 text-left transition-colors ${saved.mode === m ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 hover:border-zinc-300'}`}
    >
      <span className="block text-sm font-semibold text-zinc-900">{label}</span>
      <span className="block text-xs text-zinc-500">{sub}</span>
    </button>
  );

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Loja e entrega</h1>
          <p className="text-sm text-zinc-600">Abrir e fechar, horário de funcionamento, taxas e pedido mínimo.</p>
        </div>
        <Button variant="outline" onClick={restore}>
          <RotateCcw size={16} /> Restaurar padrão
        </Button>
      </div>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold text-zinc-900">
            <Power size={18} /> Funcionamento agora
          </h2>
          <span
            data-store-status={status.open ? 'aberta' : 'fechada'}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-sm font-semibold ${status.open ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}
          >
            <span className={`h-2 w-2 rounded-full ${status.open ? 'bg-green-500' : 'bg-red-500'}`} /> {status.label}
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="Modo de funcionamento">
          {modeBtn('auto', 'Seguir horário', 'Abre e fecha sozinho pelo horário abaixo')}
          {modeBtn('aberta', 'Aberta agora', 'Aceita pedidos a qualquer hora')}
          {modeBtn('fechada', 'Fechada agora', 'Ninguém consegue finalizar pedido')}
        </div>
        <label className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-zinc-50 p-3">
          <span className="flex items-center gap-2 text-sm">
            <Bike size={18} className="text-zinc-600" />
            <span>
              <b className="text-zinc-900">Entrega ativa</b>
              <span className="block text-xs text-zinc-500">Desligue para pausar delivery e WhatsApp em dia de chuva ou cozinha cheia. A mesa continua.</span>
            </span>
          </span>
          <button
            role="switch"
            aria-checked={saved.deliveryEnabled}
            aria-label="Entrega ativa"
            onClick={() => storeConfig.set({ ...saved, deliveryEnabled: !saved.deliveryEnabled })}
            className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${saved.deliveryEnabled ? 'bg-yellow-400' : 'bg-zinc-300'}`}
          >
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${saved.deliveryEnabled ? 'left-5.5' : 'left-0.5'}`} />
          </button>
        </label>
        <div className="mt-4">
          <Field label="Recado quando estiver fechado">
            <Input value={draft.closedMessage} onChange={(e) => setDraft((d) => ({ ...d, closedMessage: e.target.value }))} />
          </Field>
        </div>
      </section>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 font-bold text-zinc-900">
          <Clock size={18} /> Horário de funcionamento
        </h2>
        <p className="mt-1 text-sm text-zinc-600">Vale quando o modo é "Seguir horário". Fechamento antes da abertura = passa da meia-noite.</p>
        <ul className="mt-4 divide-y divide-zinc-100">
          {draft.hours.map((h, i) => (
            <li key={i} className="flex flex-wrap items-center gap-3 py-2.5" data-day={i}>
              <span className={`w-24 text-sm font-semibold ${i === new Date().getDay() ? 'text-zinc-900' : 'text-zinc-700'}`}>
                {WEEKDAYS[i]}
                {i === new Date().getDay() && <span className="block text-[11px] font-normal text-zinc-500">hoje</span>}
              </span>
              <label className="flex items-center gap-2 text-sm text-zinc-600">
                <input type="checkbox" checked={!h.closed} onChange={(e) => setDay(i, { closed: !e.target.checked })} className="h-4 w-4 accent-yellow-400" />
                Abre
              </label>
              {h.closed ? (
                <span className="text-sm text-zinc-400">Fechado o dia todo</span>
              ) : (
                <span className="flex items-center gap-2 text-sm text-zinc-600">
                  <input
                    type="time"
                    value={h.open}
                    onChange={(e) => setDay(i, { open: e.target.value })}
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-zinc-900"
                    aria-label={`${WEEKDAYS[i]} abre às`}
                  />
                  até
                  <input
                    type="time"
                    value={h.close}
                    onChange={(e) => setDay(i, { close: e.target.value })}
                    className="rounded-lg border border-zinc-200 bg-white px-2 py-1.5 text-zinc-900"
                    aria-label={`${WEEKDAYS[i]} fecha às`}
                  />
                  {h.close <= h.open && <span className="text-xs text-zinc-500">(dia seguinte)</span>}
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="flex items-center gap-2 font-bold text-zinc-900">
          <Store size={18} /> Taxas de entrega
        </h2>
        <p className="mt-1 text-sm text-zinc-600">
          Frete Padrão = taxa base + valor por km. Exemplo a 5 km: <b className="text-zinc-900">{example}</b>.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {fee('baseFee', 'Taxa base (R$)')}
          {fee('perKm', 'Por km (R$)')}
          {fee('expressExtra', 'Adicional Expressa (R$)')}
          {fee('freeFrom', 'Frete grátis a partir de', '0 = nunca grátis')}
          {fee('minOrder', 'Pedido mínimo (R$)', '0 = sem mínimo')}
        </div>
      </section>

      <div className="sticky bottom-0 mt-6 flex items-center justify-end gap-3 bg-zinc-100/90 py-3 backdrop-blur">
        {error && <p className="mr-auto text-sm font-medium text-red-600">{error}</p>}
        {done && (
          <span className="flex items-center gap-1 text-sm font-semibold text-green-700">
            <Check size={16} /> Salvo
          </span>
        )}
        <Button onClick={save} data-save-store>
          Salvar horário e taxas
        </Button>
      </div>
    </div>
  );
}
