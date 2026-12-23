import { Check, Clock, Heart, Minus, Plus, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { ItemOptions } from '../context/AppContext';
import type { Product } from '../types';
import { extrasFor } from '../utils/extras';
import { flyToCart } from '../utils/fly';
import { discountPercent, formatPrice, prepRange } from '../utils/format';
import ProductImage from './ProductImage';

interface Props {
  product: Product | null;
  onClose: () => void;
  onAdd: (product: Product, quantity: number, options: ItemOptions) => void;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  /** Acompanhamentos sugeridos ("Peça junto"). */
  suggestions?: Product[];
  onAddSuggestion?: (p: Product) => void;
}

/** Detalhes do prato com seletor de quantidade (estilo marketplace). */
export default function ProductModal({ product, onClose, onAdd, favorite, onToggleFavorite, suggestions = [], onAddSuggestion }: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [extras, setExtras] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);

  useEffect(() => {
    setQty(1);
    setExtras([]);
    setRemoved([]);
    setPicked([]);
    if (!product) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [product, onClose]);

  if (!product) return null;
  const off = discountPercent(product.price, product.originalPrice);
  const offered = extrasFor(product);
  const unit = product.price + offered.filter((e) => extras.includes(e.name)).reduce((s, e) => s + e.price, 0);
  const toggle = (list: string[], set: (v: string[]) => void, v: string) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="fade-in fixed inset-0 z-50 flex items-end justify-center bg-zinc-900/60 sm:items-center sm:p-4" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={product.name}
        className="sheet-in flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl bg-white shadow-xl sm:max-w-3xl sm:flex-row sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative shrink-0 sm:w-1/2">
          <ProductImage src={product.image} alt={product.name} className="h-56 w-full sm:h-full" />
          <button
            onClick={onClose}
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-white/90 text-zinc-700 shadow hover:bg-white sm:hidden"
            aria-label="Fechar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <h2 className="text-xl font-extrabold text-zinc-900">{product.name}</h2>
              {onToggleFavorite && (
                <button
                  onClick={onToggleFavorite}
                  aria-pressed={favorite}
                  aria-label={favorite ? 'Remover dos favoritos' : 'Salvar nos favoritos'}
                  className={`ml-auto rounded-lg p-1.5 hover:bg-zinc-100 ${favorite ? 'text-red-500' : 'text-zinc-400'}`}
                >
                  <Heart size={20} fill={favorite ? 'currentColor' : 'none'} />
                </button>
              )}
              <button onClick={onClose} className="hidden rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 sm:block" aria-label="Fechar">
                <X size={20} />
              </button>
            </div>
            <p className="mt-2 text-sm text-zinc-600">{product.description}</p>

            <div className="mt-4 flex items-baseline gap-2">
              <span className="text-2xl font-extrabold text-zinc-900">{formatPrice(product.price)}</span>
              {off > 0 && (
                <>
                  <span className="text-sm text-zinc-400 line-through">{formatPrice(product.originalPrice!)}</span>
                  <span className="rounded-md bg-yellow-400 px-1.5 py-0.5 text-xs font-bold text-zinc-900">-{off}%</span>
                </>
              )}
            </div>

            <p className="mt-3 flex items-center gap-1.5 text-sm text-zinc-500">
              <Clock size={14} /> Preparo estimado: {prepRange(product.prepTime)}
            </p>

            {offered.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Adicionais</p>
                <ul className="divide-y divide-zinc-100 rounded-xl ring-1 ring-zinc-200">
                  {offered.map((e) => {
                    const on = extras.includes(e.name);
                    return (
                      <li key={e.name}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={on}
                          data-extra={e.name}
                          onClick={() => toggle(extras, setExtras, e.name)}
                          className="flex w-full items-center gap-3 px-3 py-2.5 text-left text-sm hover:bg-zinc-50"
                        >
                          <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border-2 ${on ? 'border-yellow-500 bg-yellow-400 text-zinc-900' : 'border-zinc-300'}`}>
                            {on && <Check size={12} strokeWidth={3} />}
                          </span>
                          <span className="flex-1 text-zinc-800">{e.name}</span>
                          <span className="font-semibold text-zinc-600">{e.price > 0 ? `+ ${formatPrice(e.price)}` : 'grátis'}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {product.ingredients.length > 0 && (
              <div className="mt-5">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-zinc-500">Ingredientes</p>
                <p className="mb-2 text-[11px] text-zinc-400">Toque para tirar do prato</p>
                <div className="flex flex-wrap gap-1.5">
                  {product.ingredients.map((i) => {
                    const off = removed.includes(i);
                    return (
                      <button
                        key={i}
                        type="button"
                        aria-pressed={off}
                        data-ingredient={i}
                        onClick={() => toggle(removed, setRemoved, i)}
                        className={`rounded-full px-2.5 py-1 text-xs transition-colors ${
                          off ? 'bg-red-50 text-red-600 line-through ring-1 ring-red-200' : 'bg-zinc-100 text-zinc-700 hover:bg-zinc-200'
                        }`}
                      >
                        {off ? `sem ${i}` : i}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {suggestions.length > 0 && onAddSuggestion && (
              <div className="mt-5" data-suggestions>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">Peça junto</p>
                <ul className="space-y-2">
                  {suggestions.map((s) => {
                    const done = picked.includes(s.id);
                    return (
                      <li key={s.id} className="flex items-center gap-3 rounded-xl p-2 ring-1 ring-zinc-200">
                        <ProductImage src={s.image} alt="" className="h-12 w-12 shrink-0 rounded-lg" />
                        <div className="min-w-0 flex-1 text-sm">
                          <p className="truncate font-semibold text-zinc-900">{s.name}</p>
                          <p className="text-zinc-600">{formatPrice(s.price)}</p>
                        </div>
                        <button
                          type="button"
                          disabled={done}
                          aria-label={done ? `${s.name} já está no carrinho` : `Adicionar ${s.name}`}
                          onClick={(e) => {
                            flyToCart(e.currentTarget.closest('li')?.querySelector('img'));
                            setPicked((l) => [...l, s.id]);
                            onAddSuggestion(s);
                          }}
                          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${done ? 'bg-green-100 text-green-800' : 'bg-yellow-400 text-zinc-900 hover:bg-yellow-500'}`}
                        >
                          {done ? <Check size={18} /> : <Plus size={18} />}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <div className="flex items-center gap-3 border-t border-zinc-200 p-4">
            <div className="flex items-center rounded-xl border border-zinc-200">
              <button onClick={() => setQty((q) => Math.max(1, q - 1))} className="p-3 text-zinc-600 hover:bg-zinc-100" aria-label="Diminuir">
                <Minus size={16} />
              </button>
              <span className="w-8 text-center font-bold">{qty}</span>
              <button onClick={() => setQty((q) => q + 1)} className="p-3 text-zinc-600 hover:bg-zinc-100" aria-label="Aumentar">
                <Plus size={16} />
              </button>
            </div>
            <button
              onClick={() => {
                flyToCart(dialogRef.current?.querySelector('img'));
                onAdd(product, qty, { extras, removed });
              }}
              className="flex flex-1 items-center justify-between rounded-xl bg-yellow-400 px-4 py-3 text-sm font-bold text-zinc-900 hover:bg-yellow-500"
            >
              <span>Adicionar</span>
              <span>{formatPrice(unit * qty)}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
