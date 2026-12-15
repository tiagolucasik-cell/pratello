import type { CategoryId, Extra, OrderItem, Product } from '../types';

/** Adicionais padrão por categoria, usados quando o prato não tem lista própria. */
const DEFAULT_EXTRAS: Record<CategoryId, Extra[]> = {
  lanches: [
    { name: 'Bacon', price: 4 },
    { name: 'Queijo extra', price: 3 },
    { name: 'Ovo', price: 2.5 },
    { name: 'Molho especial', price: 2 },
  ],
  pratos: [
    { name: 'Arroz extra', price: 5 },
    { name: 'Batata frita (meia porção)', price: 9 },
    { name: 'Farofa da casa', price: 4 },
  ],
  bebidas: [
    { name: 'Gelo e limão', price: 0 },
    { name: 'Copo maior (+200 ml)', price: 3 },
  ],
  sobremesas: [
    { name: 'Calda de chocolate', price: 3 },
    { name: 'Leite ninho', price: 3 },
    { name: 'Granola', price: 2 },
  ],
};

export const extrasFor = (p: Product): Extra[] => p.extras ?? DEFAULT_EXTRAS[p.category] ?? [];

/** Chave da linha do carrinho: mesmo prato com opções diferentes fica separado. */
export const cartKey = (productId: string, extras: string[] = [], removed: string[] = []) =>
  [productId, [...extras].sort().join(','), [...removed].sort().join(',')].join('|');

/** "+ Bacon, + Ovo · sem cebola" — resumo das escolhas do item. */
export function itemDetail(it: Pick<OrderItem, 'extras' | 'removed'>): string {
  const parts: string[] = [];
  if (it.extras?.length) parts.push(it.extras.map((e) => `+ ${e.name}`).join(', '));
  if (it.removed?.length) parts.push(`sem ${it.removed.join(', ')}`);
  return parts.join(' · ');
}

/** Converte "Bacon: 4, Ovo: 2,50" (texto do admin) em lista de adicionais. */
export function parseExtras(raw: string): Extra[] | string {
  const out: Extra[] = [];
  for (const piece of raw.split(/[;\n]|,(?=\s*[^\d\s])/)) {
    const t = piece.trim();
    if (!t) continue;
    const m = t.match(/^(.+?)\s*[:=]\s*(?:R\$\s*)?(\d+(?:[.,]\d{1,2})?)$/i);
    if (!m) return `Adicional inválido: "${t}". Use o formato Nome: preço.`;
    out.push({ name: m[1].trim(), price: Number(m[2].replace(',', '.')) });
  }
  return out;
}

export const formatExtras = (list: Extra[]) => list.map((e) => `${e.name}: ${e.price.toFixed(2).replace('.', ',')}`).join('; ');
