import { Clock, Flame, Heart, Plus } from 'lucide-react';
import type { Product } from '../types';
import { flyToCart } from '../utils/fly';
import { discountPercent, formatPrice, prepRange } from '../utils/format';
import ProductImage from './ProductImage';

interface Props {
  product: Product;
  inCart: number;
  onAdd: () => void;
  onOpen: () => void;
  favorite?: boolean;
  onToggleFavorite?: () => void;
  /** Posição na lista, para a entrada em sequência. */
  index?: number;
}

export default function ProductCard({ product, onAdd, onOpen, inCart, favorite, onToggleFavorite, index = 0 }: Props) {
  const off = discountPercent(product.price, product.originalPrice);
  const soldOut = !product.available;

  return (
    <article
      data-product={product.name}
      style={{ animationDelay: `${Math.min(index, 8) * 45}ms` }}
      className={`card-in group relative flex flex-row-reverse overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg sm:flex-col ${soldOut ? 'opacity-70' : ''}`}
    >
      {onToggleFavorite && (
        <button
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={favorite ? `Remover ${product.name} dos favoritos` : `Favoritar ${product.name}`}
          className={`absolute right-2 top-2 z-10 grid sm:right-3 sm:top-3 h-9 w-9 place-items-center rounded-full bg-white/90 shadow transition-transform active:scale-90 ${
            favorite ? 'text-red-500' : 'text-zinc-500 hover:text-red-500'
          }`}
        >
          <Heart size={18} fill={favorite ? 'currentColor' : 'none'} />
        </button>
      )}
      <button onClick={onOpen} disabled={soldOut} className="relative block w-32 shrink-0 overflow-hidden text-left sm:w-full" aria-label={`Ver detalhes de ${product.name}`}>
        <ProductImage
          src={product.image}
          alt={product.name}
          className={`h-full min-h-36 w-full transition sm:aspect-[4/3] sm:h-auto sm:min-h-0-transform duration-300 group-hover:scale-105 ${soldOut ? 'grayscale' : ''}`}
        />
        {soldOut && (
          <span className="absolute inset-0 grid place-items-center bg-zinc-900/40">
            <span className="rotate-[-6deg] rounded-lg bg-zinc-900 px-2.5 py-1.5 text-xs font-extrabold uppercase tracking-wide sm:px-4 sm:text-sm sm:tracking-widest text-white shadow-lg">Esgotado</span>
          </span>
        )}
        <div className="absolute left-3 top-3 hidden gap-1.5 sm:flex">
          {product.popular && (
            <span className="inline-flex items-center gap-1 rounded-full bg-yellow-400 px-2.5 py-1 text-xs font-bold text-zinc-900 shadow">
              <Flame size={12} /> Mais pedido
            </span>
          )}
          {off > 0 && <span className="rounded-full bg-zinc-900 px-2.5 py-1 text-xs font-bold text-yellow-400 shadow">-{off}%</span>}
        </div>
        {inCart > 0 && (
          <span key={inCart} className="cart-bump absolute bottom-3 right-3 grid h-7 min-w-7 place-items-center rounded-full bg-zinc-900 px-2 text-xs font-bold text-white">
            {inCart}
          </span>
        )}
      </button>
      <div className="flex min-w-0 flex-1 flex-col p-4">
        {(product.popular || off > 0) && (
          <p className="mb-1 flex gap-1.5 text-[11px] font-bold sm:hidden">
            {product.popular && <span className="flex items-center gap-0.5 text-yellow-700"><Flame size={11} /> Mais pedido</span>}
            {off > 0 && <span className="rounded bg-yellow-400 px-1 text-zinc-900">-{off}%</span>}
          </p>
        )}
        <button onClick={onOpen} className="text-left">
          <h3 className="font-bold text-zinc-900 hover:underline">{product.name}</h3>
        </button>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-zinc-600">{product.description}</p>
        <p className="mt-2 flex items-center gap-1 text-xs text-zinc-500">
          <Clock size={12} /> {prepRange(product.prepTime)}
        </p>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-extrabold text-zinc-900">{formatPrice(product.price)}</span>
            {off > 0 && <span className="text-xs text-zinc-400 line-through">{formatPrice(product.originalPrice!)}</span>}
          </div>
          {soldOut ? (
            <span className="rounded-lg bg-zinc-100 px-2.5 py-1.5 text-xs font-bold text-zinc-500">Volta logo</span>
          ) : (
            <button
              onClick={(e) => {
                flyToCart(e.currentTarget.closest('article')?.querySelector('img'));
                onAdd();
              }}
              aria-label={`Adicionar ${product.name}`}
              className="grid h-10 w-10 place-items-center rounded-xl bg-yellow-400 text-zinc-900 transition-colors hover:bg-yellow-500 active:scale-95"
            >
              <Plus size={20} strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
