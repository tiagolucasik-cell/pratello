import { useSyncExternalStore } from 'react';

/**
 * Valor guardado no localStorage, igual em todos os componentes e sincronizado entre abas.
 * Usado pelas configurações da loja e pelos cupons, que valem fora do contexto do React também.
 */
export function syncedStore<T>(key: string, fallback: () => T) {
  let cache: T | undefined;
  const listeners = new Set<() => void>();

  const load = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as T) : fallback();
    } catch {
      return fallback();
    }
  };

  const get = (): T => (cache ??= load());
  const notify = () => listeners.forEach((f) => f());

  const set = (value: T) => {
    cache = value;
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* só em memória */
    }
    notify();
  };

  const reset = () => {
    cache = fallback();
    try {
      localStorage.removeItem(key);
    } catch {
      /* ignore */
    }
    notify();
  };

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (e) => {
      if (e.key !== key) return;
      cache = undefined;
      notify();
    });
  }

  const subscribe = (f: () => void) => {
    listeners.add(f);
    return () => listeners.delete(f);
  };

  const use = () => useSyncExternalStore(subscribe, get);

  return { get, set, reset, subscribe, use };
}
