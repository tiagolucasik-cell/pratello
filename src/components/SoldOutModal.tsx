import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext';
import Modal from './Modal';
import ProductImage from './ProductImage';

const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Cozinha: marca pratos como esgotados durante o serviço (some do carrinho dos clientes na hora). */
export default function SoldOutModal({ onClose }: { onClose: () => void }) {
  const { products, toggleProductAvailability } = useApp();
  const [q, setQ] = useState('');
  const list = useMemo(() => {
    const n = normalize(q.trim());
    return [...products].sort((a, b) => Number(a.available) - Number(b.available)).filter((p) => !n || normalize(p.name).includes(n));
  }, [products, q]);
  const out = products.filter((p) => !p.available).length;

  return (
    <Modal open title="Esgotar pratos" onClose={onClose}>
      <p className="-mt-1 mb-3 text-sm text-zinc-600">
        Prato esgotado aparece marcado no cardápio e não pode ser pedido. <b className="text-zinc-900">{out}</b> esgotado(s) agora.
      </p>
      <div className="relative mb-3">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Buscar prato…"
          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm focus:border-yellow-400 focus:outline-none"
        />
      </div>
      <ul className="max-h-[55vh] divide-y divide-zinc-100 overflow-y-auto rounded-xl ring-1 ring-zinc-200">
        {list.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-3 py-2">
            <ProductImage src={p.image} alt="" className={`h-10 w-10 shrink-0 rounded-lg ${p.available ? '' : 'grayscale'}`} />
            <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${p.available ? 'text-zinc-900' : 'text-zinc-400 line-through'}`}>{p.name}</span>
            <button
              onClick={() => toggleProductAvailability(p.id)}
              data-soldout={p.name}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-bold ${
                p.available ? 'bg-zinc-100 text-zinc-700 hover:bg-red-50 hover:text-red-600' : 'bg-red-600 text-white hover:bg-red-700'
              }`}
            >
              {p.available ? 'Esgotar' : 'Esgotado · voltar'}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
