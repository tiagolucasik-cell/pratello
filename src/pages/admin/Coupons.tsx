import { Pause, Pencil, Play, Plus, RotateCcw, Ticket, Trash2, Truck } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import Modal from '../../components/Modal';
import { Button, Field, Input, Select } from '../../components/ui';
import { useApp } from '../../context/AppContext';
import type { PaymentMethod } from '../../types';
import { couponStore, isCouponActive, useCoupons, type CheckoutMode, type Coupon } from '../../utils/checkout';
import { formatPrice, parsePrice } from '../../utils/format';

interface FormState {
  original?: string;
  code: string;
  kind: Coupon['kind'];
  title: string;
  description: string;
  valueType: 'percent' | 'amount';
  value: string;
  maxDiscount: string;
  minSubtotal: string;
  modes: CheckoutMode[];
  payment: '' | PaymentMethod;
  validUntil: string;
  maxUses: string;
  active: boolean;
}

const ALL_MODES: CheckoutMode[] = ['mesa', 'delivery', 'whatsapp'];
const MODE_LABEL: Record<CheckoutMode, string> = { mesa: 'Mesa', delivery: 'Delivery', whatsapp: 'WhatsApp' };
const money = (v?: number) => (v ? v.toFixed(2).replace('.', ',').replace(',00', '') : '');

const empty: FormState = {
  code: '',
  kind: 'desconto',
  title: '',
  description: '',
  valueType: 'percent',
  value: '',
  maxDiscount: '',
  minSubtotal: '',
  modes: [...ALL_MODES],
  payment: '',
  validUntil: '',
  maxUses: '',
  active: true,
};

const toForm = (c: Coupon): FormState => ({
  original: c.code,
  code: c.code,
  kind: c.kind,
  title: c.title,
  description: c.description,
  valueType: c.percent ? 'percent' : 'amount',
  value: c.percent ? String(c.percent) : money(c.amount),
  maxDiscount: money(c.maxDiscount),
  minSubtotal: money(c.minSubtotal),
  modes: c.modes ?? [...ALL_MODES],
  payment: c.payment ?? '',
  validUntil: c.validUntil,
  maxUses: c.maxUses ? String(c.maxUses) : '',
  active: isCouponActive(c),
});

/** Resumo do valor: "10% (máx. R$ 20)" ou "R$ 15". */
export const couponValueLabel = (c: Coupon) =>
  c.percent ? `${c.percent}%${c.maxDiscount ? ` (máx. ${formatPrice(c.maxDiscount)})` : ''}` : formatPrice(c.amount ?? 0);

export default function Coupons() {
  const coupons = useCoupons();
  const { orders } = useApp();
  const [form, setForm] = useState<FormState | null>(null);
  const [error, setError] = useState('');

  const usage = useMemo(() => {
    const m = new Map<string, { uses: number; revenue: number; discount: number }>();
    for (const o of orders) {
      if (o.cancelledAt) continue;
      for (const code of o.coupons ?? []) {
        const cur = m.get(code) ?? { uses: 0, revenue: 0, discount: 0 };
        cur.uses += 1;
        cur.revenue += o.total;
        if (coupons.find((c) => c.code === code)?.kind === 'desconto') cur.discount += o.discount ?? 0;
        m.set(code, cur);
      }
    }
    return m;
  }, [orders, coupons]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm((f) => (f ? { ...f, [k]: v } : f));
  const save = (list: Coupon[]) => couponStore.set(list);

  const open = (c?: Coupon) => {
    setError('');
    setForm(c ? toForm(c) : { ...empty });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const code = form.code.trim().toUpperCase().replace(/\s+/g, '');
    if (!/^[A-Z0-9]{3,20}$/.test(code)) return setError('Código com 3 a 20 letras ou números, sem espaços.');
    if (coupons.some((c) => c.code === code && c.code !== form.original)) return setError('Já existe um cupom com esse código.');
    const value = form.valueType === 'percent' ? Number(form.value.replace(',', '.')) : parsePrice(form.value);
    if (!Number.isFinite(value) || value <= 0) return setError('Informe o valor do desconto.');
    if (form.valueType === 'percent' && value > 100) return setError('A porcentagem vai até 100%.');
    const min = form.minSubtotal.trim() ? parsePrice(form.minSubtotal) : 0;
    const max = form.maxDiscount.trim() ? parsePrice(form.maxDiscount) : undefined;
    if (!Number.isFinite(min) || min < 0) return setError('Pedido mínimo inválido.');
    if (max !== undefined && (!Number.isFinite(max) || max <= 0)) return setError('Desconto máximo inválido.');
    if (form.modes.length === 0) return setError('Escolha pelo menos um canal.');
    const maxUses = form.maxUses.trim() ? Number(form.maxUses) : undefined;
    if (maxUses !== undefined && (!Number.isInteger(maxUses) || maxUses <= 0)) return setError('Limite de usos inválido.');

    const valueText = form.valueType === 'percent' ? `${value}% OFF` : `${formatPrice(value)} OFF`;
    const coupon: Coupon = {
      code,
      kind: form.kind,
      title: form.title.trim() || (form.kind === 'frete' ? `${valueText} no frete` : valueText),
      description:
        form.description.trim() ||
        [min ? `Pedidos acima de ${formatPrice(min)}` : 'Sem valor mínimo', max ? `máx. ${formatPrice(max)}` : ''].filter(Boolean).join(' · '),
      minSubtotal: min,
      ...(form.valueType === 'percent' ? { percent: value } : { amount: Math.round(value * 100) / 100 }),
      ...(max !== undefined && form.valueType === 'percent' ? { maxDiscount: max } : {}),
      ...(form.modes.length < ALL_MODES.length ? { modes: form.modes } : {}),
      ...(form.payment ? { payment: form.payment } : {}),
      validUntil: form.validUntil.trim() || '—',
      ...(maxUses ? { maxUses } : {}),
      active: form.active,
    };
    save(form.original ? coupons.map((c) => (c.code === form.original ? coupon : c)) : [...coupons, coupon]);
    setForm(null);
  };

  const toggle = (c: Coupon) => save(coupons.map((x) => (x.code === c.code ? { ...x, active: !isCouponActive(x) } : x)));
  const remove = (c: Coupon) => confirm(`Excluir o cupom ${c.code}?`) && save(coupons.filter((x) => x.code !== c.code));

  const activeCount = coupons.filter(isCouponActive).length;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Cupons</h1>
          <p className="text-sm text-zinc-600">
            {coupons.length} cupons · {activeCount} ativos. Mudanças valem na hora no checkout dos clientes.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => confirm('Voltar para os cupons originais da demonstração?') && couponStore.reset()}>
            <RotateCcw size={16} /> Padrão
          </Button>
          <Button onClick={() => open()}>
            <Plus size={18} /> Novo cupom
          </Button>
        </div>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {coupons.map((c) => {
          const u = usage.get(c.code);
          const active = isCouponActive(c);
          const soldOut = !!c.maxUses && (u?.uses ?? 0) >= c.maxUses;
          return (
            <article
              key={c.code}
              data-coupon={c.code}
              className={`flex flex-col rounded-2xl border bg-white p-5 shadow-sm ${active ? 'border-zinc-200' : 'border-dashed border-zinc-300 opacity-70'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${c.kind === 'frete' ? 'bg-zinc-800 text-yellow-400' : 'bg-yellow-400 text-zinc-900'}`}>
                    {c.kind === 'frete' ? <Truck size={20} /> : <Ticket size={20} />}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate font-mono font-bold text-zinc-900">{c.code}</p>
                    <p className="truncate text-sm text-zinc-600">{c.title}</p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    !active ? 'bg-zinc-100 text-zinc-600' : soldOut ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'
                  }`}
                >
                  {!active ? 'Pausado' : soldOut ? 'Esgotado' : 'Ativo'}
                </span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1 text-sm">
                <dt className="text-zinc-500">Desconto</dt>
                <dd className="text-right font-semibold text-zinc-900">{couponValueLabel(c)}</dd>
                <dt className="text-zinc-500">Pedido mínimo</dt>
                <dd className="text-right text-zinc-800">{c.minSubtotal ? formatPrice(c.minSubtotal) : 'Nenhum'}</dd>
                <dt className="text-zinc-500">Vale em</dt>
                <dd className="text-right text-zinc-800">
                  {(c.modes ?? ALL_MODES).map((m) => MODE_LABEL[m]).join(', ')}
                  {c.payment && ` · só ${c.payment === 'pix' ? 'Pix' : c.payment}`}
                </dd>
                <dt className="text-zinc-500">Validade</dt>
                <dd className="text-right text-zinc-800">{c.validUntil}</dd>
              </dl>
              <div className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm">
                <p className="flex justify-between">
                  <span className="text-zinc-500">Usos</span>
                  <b className="tabular-nums text-zinc-900" data-coupon-uses>
                    {u?.uses ?? 0}
                    {c.maxUses ? ` / ${c.maxUses}` : ''}
                  </b>
                </p>
                <p className="flex justify-between">
                  <span className="text-zinc-500">Vendas com o cupom</span>
                  <b className="tabular-nums text-zinc-900">{formatPrice(u?.revenue ?? 0)}</b>
                </p>
                {c.maxUses && (
                  <div className="mt-2 h-1.5 rounded-full bg-zinc-200">
                    <div className="h-1.5 rounded-full bg-yellow-400" style={{ width: `${Math.min(100, ((u?.uses ?? 0) / c.maxUses) * 100)}%` }} />
                  </div>
                )}
              </div>
              <div className="mt-4 flex justify-end gap-1">
                <Button variant="ghost" size="sm" onClick={() => toggle(c)} aria-label={`${active ? 'Pausar' : 'Ativar'} ${c.code}`}>
                  {active ? <Pause size={16} /> : <Play size={16} />} {active ? 'Pausar' : 'Ativar'}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => open(c)} aria-label={`Editar ${c.code}`}>
                  <Pencil size={16} />
                </Button>
                <Button variant="danger" size="sm" onClick={() => remove(c)} aria-label={`Excluir ${c.code}`}>
                  <Trash2 size={16} />
                </Button>
              </div>
            </article>
          );
        })}
      </div>

      <Modal open={!!form} title={form?.original ? `Editar ${form.original}` : 'Novo cupom'} onClose={() => setForm(null)}>
        {form && (
          <form onSubmit={submit} className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label="Código">
                <Input value={form.code} onChange={(e) => set('code', e.target.value.toUpperCase())} placeholder="NATAL20" autoFocus className="font-mono" />
              </Field>
              <Field label="Tipo">
                <Select value={form.kind} onChange={(e) => set('kind', e.target.value as Coupon['kind'])}>
                  <option value="desconto">Desconto nos produtos</option>
                  <option value="frete">Desconto no frete</option>
                </Select>
              </Field>
            </div>
            <div className="grid grid-cols-[1fr_1fr] gap-3">
              <Field label="Desconto em">
                <Select value={form.valueType} onChange={(e) => set('valueType', e.target.value as FormState['valueType'])}>
                  <option value="percent">Porcentagem (%)</option>
                  <option value="amount">Valor fixo (R$)</option>
                </Select>
              </Field>
              <Field label={form.valueType === 'percent' ? 'Porcentagem' : 'Valor (R$)'}>
                <Input inputMode="decimal" value={form.value} onChange={(e) => set('value', e.target.value)} placeholder={form.valueType === 'percent' ? '10' : '15,00'} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Pedido mínimo (R$)">
                <Input inputMode="decimal" value={form.minSubtotal} onChange={(e) => set('minSubtotal', e.target.value)} placeholder="0" />
              </Field>
              {form.valueType === 'percent' ? (
                <Field label="Desconto máximo (R$)">
                  <Input inputMode="decimal" value={form.maxDiscount} onChange={(e) => set('maxDiscount', e.target.value)} placeholder="sem limite" />
                </Field>
              ) : (
                <div />
              )}
            </div>
            <div>
              <span className="mb-1.5 block text-sm font-medium text-zinc-700">Vale em</span>
              <div className="flex flex-wrap gap-1.5">
                {ALL_MODES.map((m) => {
                  const on = form.modes.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      onClick={() => set('modes', on ? form.modes.filter((x) => x !== m) : [...form.modes, m])}
                      className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${on ? 'bg-yellow-400 text-zinc-900 ring-yellow-400' : 'bg-white text-zinc-600 ring-zinc-200'}`}
                    >
                      {MODE_LABEL[m]}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Pagamento">
                <Select value={form.payment} onChange={(e) => set('payment', e.target.value as FormState['payment'])}>
                  <option value="">Qualquer</option>
                  <option value="pix">Só Pix</option>
                  <option value="cartao">Só cartão</option>
                  <option value="dinheiro">Só dinheiro</option>
                </Select>
              </Field>
              <Field label="Validade">
                <Input value={form.validUntil} onChange={(e) => set('validUntil', e.target.value)} placeholder="31/12" />
              </Field>
              <Field label="Limite de usos">
                <Input inputMode="numeric" value={form.maxUses} onChange={(e) => set('maxUses', e.target.value.replace(/\D/g, ''))} placeholder="sem limite" />
              </Field>
            </div>
            <Field label="Título (opcional)" hint="Em branco, é gerado a partir do desconto.">
              <Input value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="20% OFF de Natal" />
            </Field>
            <Field label="Descrição (opcional)">
              <Input value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="Em pedidos acima de R$ 60" />
            </Field>
            <label className="flex items-center gap-2 text-sm text-zinc-700">
              <input type="checkbox" checked={form.active} onChange={(e) => set('active', e.target.checked)} className="h-4 w-4 accent-yellow-400" />
              Cupom ativo
            </label>
            {error && <p className="text-sm font-medium text-red-600">{error}</p>}
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setForm(null)}>
                Cancelar
              </Button>
              <Button type="submit">Salvar</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
