import { Bike, Coins, Plus, Sparkles, Tag } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import type { Product } from '../types';
import type { ComboOffer } from '../utils/combos';
import { discountPercent, formatPrice } from '../utils/format';

interface Props {
  greeting: string;
  offer: ComboOffer | null;
  promo?: Product;
  freeFrom: number;
  isDelivery: boolean;
  onAddCombo: (offer: ComboOffer) => void;
  onOpen: (p: Product) => void;
  /** Faixa fixa no rodapé do banner (código da mesa). */
  footer?: ReactNode;
}

interface Slide {
  id: string;
  tag: ReactNode;
  title: ReactNode;
  text: ReactNode;
  images: string[];
  action?: ReactNode;
}

const cta = 'inline-flex items-center gap-1.5 rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-bold text-zinc-900 transition hover:bg-yellow-500 active:scale-95';

/** Banner do cardápio: combo do dia, melhor promoção e vantagens, trocando sozinho. */
export default function HeroCarousel({ greeting, offer, promo, freeFrom, isDelivery, onAddCombo, onOpen, footer }: Props) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides: Slide[] = [];
  if (offer)
    slides.push({
      id: 'combo',
      tag: <><Sparkles size={14} /> Combo do dia · só hoje</>,
      title: <>{offer.products.map((p) => p.name).join(' + ')} <span className="text-yellow-400">com {offer.combo.percent}% off</span></>,
      text: <><s className="text-zinc-400">{formatPrice(offer.full)}</s> <b className="text-lg text-white">{formatPrice(offer.price)}</b></>,
      images: offer.products.map((p) => p.image),
      action: (
        <button data-add-combo onClick={() => onAddCombo(offer)} className={cta}>
          <Plus size={16} strokeWidth={3} /> Adicionar combo
        </button>
      ),
    });
  if (promo)
    slides.push({
      id: 'promo',
      tag: <><Tag size={14} /> Promoção</>,
      title: <>{promo.name} <span className="text-yellow-400">-{discountPercent(promo.price, promo.originalPrice)}%</span></>,
      text: <><s className="text-zinc-400">{formatPrice(promo.originalPrice!)}</s> <b className="text-lg text-white">{formatPrice(promo.price)}</b></>,
      images: [promo.image],
      action: <button onClick={() => onOpen(promo)} className={cta}>Ver prato</button>,
    });
  slides.push(
    isDelivery && freeFrom > 0
      ? { id: 'frete', tag: <><Bike size={14} /> Entrega</>, title: <>Frete grátis <span className="text-yellow-400">acima de {formatPrice(freeFrom)}</span></>, text: 'Acompanhe o entregador no mapa, em tempo real.', images: [] }
      : { id: 'pontos', tag: <><Coins size={14} /> Pratello Pontos</>, title: <>Cada real <span className="text-yellow-400">vale 1 ponto</span></>, text: 'Junte pontos com a sua conta e troque por desconto no pagamento.', images: [] },
  );

  const count = slides.length;
  const current = index % count;
  useEffect(() => {
    if (paused || count < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => setIndex((current + 1) % count), 6500);
    return () => clearTimeout(t);
  }, [current, count, paused]);

  return (
    <section
      aria-label="Ofertas"
      className="relative overflow-hidden rounded-3xl bg-zinc-900 text-white"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="absolute -right-10 -top-16 h-64 w-64 rounded-full bg-yellow-400/20" />
      <div className="relative">
        {/* todos os slides ocupam a mesma célula: a altura não muda na troca */}
        <div className="grid">
          {slides.map((s, n) => (
            <div key={s.id} data-slide={s.id} className={`flex items-center gap-4 p-6 pb-10 [grid-area:1/1] sm:p-8 sm:pb-12 ${n === current ? 'hero-in' : 'invisible'}`}>
              <div className="relative z-10 min-w-0 max-w-md flex-1">
                <p className="mb-2 text-sm text-zinc-300">{greeting}</p>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-yellow-400 px-3 py-1 text-xs font-bold text-zinc-900">{s.tag}</span>
                <h2 className="mt-3 text-2xl font-extrabold leading-tight sm:text-3xl">{s.title}</h2>
                <p className="mt-2 text-sm text-zinc-300">{s.text}</p>
                {s.action && <div className="mt-4">{s.action}</div>}
              </div>
              <div className="relative hidden h-44 flex-1 sm:block" aria-hidden="true">
                {s.images.map((src, i) => (
                  <img
                    key={src}
                    src={src}
                    alt=""
                    className={`absolute rounded-full object-cover shadow-2xl ring-4 ring-white/10 ${i === 0 ? 'right-4 top-0 h-44 w-44' : 'right-40 top-16 h-28 w-28'}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        {count > 1 && (
          <div className="absolute bottom-3 left-6 z-10 flex gap-1 sm:left-8">
            {slides.map((x, i) => (
              <button key={x.id} onClick={() => setIndex(i)} aria-label={`Oferta ${i + 1} de ${count}`} aria-current={i === current} className="py-2">
                <span className={`block h-1.5 rounded-full transition-all ${i === current ? 'w-7 bg-yellow-400' : 'w-3 bg-white/30'}`} />
              </button>
            ))}
          </div>
        )}
      </div>
      {footer && <div className="relative border-t border-white/10 px-6 py-3 sm:px-8">{footer}</div>}
    </section>
  );
}
