import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import { isDark, onDarkChange, setDark } from '../utils/theme';

/** Botão de modo claro/escuro. `light` = para cabeçalhos escuros. */
export default function ThemeToggle({ light = false, label = false }: { light?: boolean; label?: boolean }) {
  const [dark, set] = useState(isDark);
  useEffect(() => onDarkChange(set), []);
  return (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      aria-label={dark ? 'Usar modo claro' : 'Usar modo escuro'}
      title={dark ? 'Modo claro' : 'Modo escuro'}
      className={`theme-toggle flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-medium transition-colors ${
        light ? 'text-zinc-300 hover:bg-zinc-700/60 hover:text-white' : 'text-zinc-600 hover:bg-zinc-100'
      }`}
    >
      {dark ? <Sun size={18} /> : <Moon size={18} />}
      {label && <span>{dark ? 'Modo claro' : 'Modo escuro'}</span>}
    </button>
  );
}
