import { BarChart3, Bike, ClipboardList, LayoutDashboard, LogOut, Receipt, RotateCcw, Settings, ShieldCheck, Store, Ticket, Tv, UserRound, Users, UtensilsCrossed, type LucideIcon } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import Logo from '../components/Logo';
import ThemeToggle from '../components/ThemeToggle';
import { useApp } from '../context/AppContext';
import { StoreSwitch } from './admin/StoreSettings';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end?: boolean;
  badge?: 'ativos';
}

const GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Visão geral',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/relatorios', label: 'Relatórios', icon: BarChart3 },
    ],
  },
  {
    title: 'Operação',
    items: [
      { to: '/admin/pedidos', label: 'Pedidos', icon: Receipt, badge: 'ativos' },
      { to: '/admin/clientes', label: 'Clientes', icon: UserRound },
      { to: '/pedidos', label: 'Painel da cozinha', icon: ClipboardList },
      { to: '/entregas', label: 'Entregas', icon: Bike },
      { to: '/painel', label: 'TV de senhas', icon: Tv },
    ],
  },
  {
    title: 'Loja',
    items: [
      { to: '/admin/cardapio', label: 'Cardápio', icon: UtensilsCrossed },
      { to: '/admin/cupons', label: 'Cupons', icon: Ticket },
      { to: '/admin/loja', label: 'Loja e entrega', icon: Store },
    ],
  },
  {
    title: 'Equipe e sistema',
    items: [
      { to: '/admin/funcionarios', label: 'Funcionários', icon: Users },
      { to: '/admin/configuracoes', label: 'Configurações', icon: Settings },
    ],
  },
];

const linkCls = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
    isActive ? 'bg-yellow-400 text-zinc-900' : 'text-zinc-300 hover:bg-zinc-700/60 hover:text-white'
  }`;

export default function Admin() {
  const { session, logout, resetDemoData, orders } = useApp();
  const active = orders.filter((o) => o.status !== 'entregue' && !o.cancelledAt).length;

  const reset = () => {
    if (confirm('Restaurar cardápio, pedidos, cupons e funcionários para os dados de demonstração?')) resetDemoData();
  };

  const link = ({ to, label, icon: Icon, end, badge }: NavItem) => (
    <NavLink key={to} to={to} end={end} className={linkCls}>
      <Icon size={18} /> {label}
      {badge && active > 0 && (
        <span className="ml-auto grid h-5 min-w-5 place-items-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white" data-active-badge>
          {active}
        </span>
      )}
    </NavLink>
  );

  return (
    <div className="min-h-screen bg-zinc-100 lg:flex">
      <aside className="sticky top-0 z-30 bg-zinc-800 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col">
        <div className="flex items-center justify-between gap-2 px-4 py-3 lg:block lg:px-5 lg:pb-4 lg:pt-6">
          <Logo light />
          <div className="flex items-center gap-1 lg:hidden">
            <StoreSwitch compact />
            <ThemeToggle light />
            <button onClick={logout} className="rounded-lg p-2 text-zinc-300 hover:bg-zinc-700" aria-label="Sair">
              <LogOut size={18} />
            </button>
          </div>
        </div>
        <div className="hidden px-3 pb-2 lg:block">
          <StoreSwitch />
        </div>

        {/* mobile: uma linha com rolagem */}
        <nav className="scrollbar-none flex gap-1 overflow-x-auto px-3 pb-3 lg:hidden">{GROUPS.flatMap((g) => g.items).map(link)}</nav>

        {/* desktop: grupos */}
        <nav className="hidden min-h-0 flex-1 overflow-y-auto px-3 pb-3 lg:block">
          {GROUPS.map((g) => (
            <div key={g.title} className="mt-3 first:mt-1">
              <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-wider text-zinc-500">{g.title}</p>
              <div className="space-y-0.5">{g.items.map(link)}</div>
            </div>
          ))}
        </nav>

        <div className="hidden space-y-1 border-t border-zinc-700 p-3 lg:block">
          <div className="px-3 py-1">
            <p className="text-sm font-semibold text-white">{session?.name}</p>
            <p className="text-xs text-zinc-400">Administrador</p>
          </div>
          <ThemeToggle light label />
          <Link to="/privacidade?aba=seguranca" className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-700/60 hover:text-white">
            <ShieldCheck size={16} /> Segurança e privacidade
          </Link>
          <button onClick={reset} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-zinc-400 hover:bg-zinc-700/60 hover:text-white">
            <RotateCcw size={16} /> Restaurar dados demo
          </button>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-zinc-300 hover:bg-zinc-700/60 hover:text-white">
            <LogOut size={16} /> Sair
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 sm:py-8">
        <Outlet />
        <button onClick={reset} className="mt-10 flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-800 lg:hidden">
          <RotateCcw size={14} /> Restaurar dados demo
        </button>
      </main>
    </div>
  );
}
