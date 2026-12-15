import { Armchair, Bike, CheckCircle2, Home, Loader2, Lock, MapPinOff, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { TABLE_COUNT } from '../data/mockData';
import type { Address, ServiceLocation } from '../types';
import { useApp } from '../context/AppContext';
import { tableState } from '../utils/tables';
import { CodeBoxes } from './DeliveryCode';
import { Field, Input, Select } from './ui';

export interface LocationDraft {
  mode: 'mesa' | 'delivery';
  table: string;
  address: Address;
  /** Código da mesa (para entrar numa mesa já aberta pelo seu grupo). */
  tableCode?: string;
}

const emptyAddress: Address = { cep: '', street: '', number: '', district: '', complement: '', city: '', state: '' };

export const toDraft = (loc?: ServiceLocation): LocationDraft => ({
  mode: loc?.mode ?? 'mesa',
  table: loc?.mode === 'mesa' ? loc.table : '',
  address: loc?.mode === 'delivery' ? loc.address : emptyAddress,
});

/** Valida o rascunho e devolve a localização final, ou uma mensagem de erro. */
export function draftToLocation(d: LocationDraft): ServiceLocation | string {
  if (d.mode === 'mesa') return d.table ? { mode: 'mesa', table: d.table } : 'Selecione o número da mesa.';
  const a = d.address;
  if (a.cep.replace(/\D/g, '').length !== 8) return 'Informe um CEP válido.';
  if (!a.street.trim() || !a.district.trim()) return 'Preencha a rua e o bairro.';
  if (!a.number.trim()) return 'Informe o número do endereço.';
  if (!a.city?.trim() || !/^[A-Za-z]{2}$/.test(a.state?.trim() ?? '')) return 'Preencha a cidade e o estado (UF).';
  return {
    mode: 'delivery',
    address: {
      cep: a.cep,
      street: a.street.trim(),
      number: a.number.trim(),
      district: a.district.trim(),
      complement: a.complement.trim(),
      city: a.city.trim(),
      state: a.state!.trim().toUpperCase(),
    },
  };
}

const maskCep = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

const tables_ = Array.from({ length: TABLE_COUNT }, (_, i) => String(i + 1).padStart(2, '0'));

type CepStatus = 'idle' | 'loading' | 'found' | 'notfound' | 'offline';

/** Busca o CEP no ViaCEP. */
async function lookupCep(cep: string, signal: AbortSignal) {
  const r = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal });
  if (!r.ok) throw new Error('viacep');
  return (await r.json()) as { erro?: boolean | string; logradouro?: string; bairro?: string; localidade?: string; uf?: string };
}

/**
 * Campos de endereço: o cliente digita o CEP, o ViaCEP preenche rua, bairro, cidade e UF,
 * e o cursor vai para o número. Quem tem conta pode escolher um endereço salvo.
 */
export function AddressFields({
  value,
  onChange,
  saved = [],
  onForget,
}: {
  value: Address;
  onChange: (a: Address) => void;
  saved?: Address[];
  onForget?: (a: Address) => void;
}) {
  const [cepStatus, setCepStatus] = useState<CepStatus>('idle');
  const numberRef = useRef<HTMLInputElement>(null);
  const setAddr = (patch: Partial<Address>) => onChange({ ...value, ...patch });

  const cepDigits = value.cep.replace(/\D/g, '');
  const lastLookup = useRef(cepDigits); // não sobrescreve um endereço já salvo ao abrir o formulário
  useEffect(() => {
    if (cepDigits.length !== 8) {
      lastLookup.current = '';
      return setCepStatus('idle');
    }
    if (cepDigits === lastLookup.current) return;
    lastLookup.current = cepDigits;
    const ctrl = new AbortController();
    setCepStatus('loading');
    lookupCep(cepDigits, ctrl.signal)
      .then((data) => {
        if (data.erro) return setCepStatus('notfound');
        setCepStatus('found');
        onChange({
          ...value,
          street: data.logradouro || '',
          district: data.bairro || '',
          city: data.localidade || '',
          state: data.uf || '',
        });
        // rua já preenchida → falta só o número
        setTimeout(() => (data.logradouro && !value.number ? numberRef.current?.focus() : undefined), 50);
      })
      .catch((e: unknown) => {
        if ((e as Error).name !== 'AbortError') setCepStatus('offline'); // sem internet: o cliente digita
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cepDigits]);

  const pickSaved = (a: Address) => {
    lastLookup.current = a.cep.replace(/\D/g, '');
    setCepStatus('idle');
    onChange({ ...a });
  };
  const isSaved = (a: Address) =>
    a.cep.replace(/\D/g, '') === cepDigits && a.number.trim() === value.number.trim() && a.complement.trim() === value.complement.trim();

  const hint: Record<CepStatus, ReactNode> = {
    idle: null,
    loading: null,
    found: (
      <span className="flex items-center gap-1 font-semibold text-green-700">
        <CheckCircle2 size={13} /> Endereço encontrado
      </span>
    ),
    notfound: <span className="font-semibold text-red-600">CEP não encontrado. Confira os números.</span>,
    offline: (
      <span className="flex items-center gap-1 text-amber-700">
        <MapPinOff size={13} /> Sem conexão com o ViaCEP: preencha manualmente.
      </span>
    ),
  };

  return (
    <div className="space-y-3">
      {saved.length > 0 && (
        <div>
          <p className="mb-1.5 text-sm font-medium text-zinc-700">Endereços salvos</p>
          <div className="space-y-1.5">
            {saved.map((a) => {
              const active = isSaved(a);
              return (
                <div
                  key={`${a.cep}-${a.number}-${a.complement}`}
                  className={`flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm transition-colors ${active ? 'border-yellow-400 bg-yellow-50' : 'border-zinc-200 hover:border-zinc-300'}`}
                >
                  <button type="button" onClick={() => pickSaved(a)} className="flex min-w-0 flex-1 items-center gap-2 text-left" aria-pressed={active}>
                    <Home size={16} className={active ? 'shrink-0 text-yellow-600' : 'shrink-0 text-zinc-400'} />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-zinc-900">
                        {a.street}, {a.number}
                        {a.complement && ` - ${a.complement}`}
                      </span>
                      <span className="block truncate text-xs text-zinc-500">
                        {a.district}
                        {a.city && ` · ${a.city}/${a.state}`} · CEP {a.cep}
                      </span>
                    </span>
                  </button>
                  {onForget && (
                    <button type="button" onClick={() => onForget(a)} className="rounded-lg p-1 text-zinc-400 hover:bg-zinc-100 hover:text-red-600" aria-label="Remover endereço salvo">
                      <X size={15} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-zinc-500">Ou digite outro CEP abaixo:</p>
        </div>
      )}

      <div className="grid grid-cols-6 gap-3">
        <div className="col-span-6 sm:col-span-3">
          <Field label="CEP">
            <div className="relative">
              <Input
                inputMode="numeric"
                autoComplete="postal-code"
                value={value.cep}
                onChange={(e) => setAddr({ cep: maskCep(e.target.value) })}
                placeholder="00000-000"
                aria-describedby="cep-status"
                className={cepStatus === 'notfound' ? 'border-red-300' : cepStatus === 'found' ? 'border-green-400' : ''}
              />
              {cepStatus === 'loading' && <Loader2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 animate-spin text-zinc-400" />}
              {cepStatus === 'found' && <CheckCircle2 size={16} className="absolute right-3 top-1/2 -translate-y-1/2 text-green-600" />}
            </div>
          </Field>
          <p id="cep-status" className="mt-1 min-h-4 text-xs" aria-live="polite">
            {cepStatus === 'loading' ? <span className="text-zinc-500">Buscando endereço…</span> : hint[cepStatus]}
            {cepStatus === 'idle' && cepDigits.length < 8 && (
              <a href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noreferrer" className="text-zinc-500 underline hover:text-zinc-800">
                Não sei meu CEP
              </a>
            )}
          </p>
        </div>
        <div className="col-span-6 sm:col-span-3">
          <Field label="Número">
            <Input ref={numberRef} inputMode="numeric" value={value.number} onChange={(e) => setAddr({ number: e.target.value })} placeholder="123" />
          </Field>
        </div>
        <div className="col-span-6">
          <Field label="Rua">
            <Input value={value.street} onChange={(e) => setAddr({ street: e.target.value })} placeholder="Rua das Flores" autoComplete="address-line1" />
          </Field>
        </div>
        <div className="col-span-6 sm:col-span-3">
          <Field label="Complemento">
            <Input value={value.complement} onChange={(e) => setAddr({ complement: e.target.value })} placeholder="Apto, bloco… (opcional)" />
          </Field>
        </div>
        <div className="col-span-6 sm:col-span-3">
          <Field label="Bairro">
            <Input value={value.district} onChange={(e) => setAddr({ district: e.target.value })} />
          </Field>
        </div>
        <div className="col-span-4">
          <Field label="Cidade">
            <Input value={value.city ?? ''} onChange={(e) => setAddr({ city: e.target.value })} autoComplete="address-level2" />
          </Field>
        </div>
        <div className="col-span-2">
          <Field label="UF">
            <Input value={value.state ?? ''} onChange={(e) => setAddr({ state: e.target.value.replace(/[^a-z]/gi, '').slice(0, 2).toUpperCase() })} placeholder="SP" autoComplete="address-level1" />
          </Field>
        </div>
      </div>
    </div>
  );
}

export function TableSelect({
  value,
  onChange,
  code = '',
  onCode,
}: {
  value: string;
  onChange: (table: string) => void;
  code?: string;
  onCode?: (code: string) => void;
}) {
  const { tables, session } = useApp();
  const me = session?.type === 'cliente' ? session.clientId : undefined;
  const state = value ? tableState(tables, value, me) : 'livre';
  const free = tables.length < TABLE_COUNT ? TABLE_COUNT - tables.length : 0;

  return (
    <div className="space-y-3">
      <Field label="Número da mesa" hint={`${free} de ${TABLE_COUNT} mesas livres agora.`}>
        <Select
          value={value}
          onChange={(e) => onChange(e.target.value)}
        >
          <option value="">Selecione a mesa…</option>
          {tables_.map((t) => {
            const st = tableState(tables, t, me);
            return (
              <option key={t} value={t}>
                Mesa {t}
                {st === 'sua' ? ' · sua mesa' : st === 'ocupada' ? ' · ocupada' : ''}
              </option>
            );
          })}
        </Select>
      </Field>
      {state === 'ocupada' && (
        <div className="rounded-xl bg-amber-50 p-3 ring-1 ring-amber-200">
          <p className="flex items-start gap-2 text-sm text-amber-900">
            <Lock size={16} className="mt-0.5 shrink-0" />
            <span>
              <b>A mesa {value} já está ocupada.</b> Se você está com esse grupo, digite o <b>código da mesa</b>. Ele aparece no celular de quem abriu a mesa.
            </span>
          </p>
          {onCode && (
            <div className="mt-3">
              <CodeBoxes value={code} onChange={onCode} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function LocationForm({ value, onChange }: { value: LocationDraft; onChange: (d: LocationDraft) => void }) {
  const { savedAddresses, forgetAddress } = useApp();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {(
          [
            ['mesa', 'Salão / Mesa', Armchair],
            ['delivery', 'Delivery', Bike],
          ] as const
        ).map(([mode, label, Icon]) => (
          <button
            key={mode}
            type="button"
            onClick={() => onChange({ ...value, mode })}
            aria-pressed={value.mode === mode}
            className={`flex items-center justify-center gap-2 rounded-xl border-2 py-3 text-sm font-semibold transition-colors ${
              value.mode === mode ? 'border-yellow-400 bg-yellow-50 text-zinc-900' : 'border-zinc-200 text-zinc-600 hover:border-zinc-300'
            }`}
          >
            <Icon size={18} /> {label}
          </button>
        ))}
      </div>

      {value.mode === 'mesa' ? (
        <TableSelect
          value={value.table}
          onChange={(table) => onChange({ ...value, table, tableCode: '' })}
          code={value.tableCode}
          onCode={(tableCode) => onChange({ ...value, tableCode })}
        />
      ) : (
        <AddressFields value={value.address} onChange={(address) => onChange({ ...value, address })} saved={savedAddresses} onForget={forgetAddress} />
      )}
    </div>
  );
}
