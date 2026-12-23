import { Armchair, ChefHat, Eye, EyeOff, KeyRound, LogIn, ShieldCheck, Star, User, UserPlus, UtensilsCrossed } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import LocationForm, { TableSelect, draftToLocation, toDraft, type LocationDraft } from '../components/LocationForm';
import Logo from '../components/Logo';
import PhoneAccessButton, { InstallButton } from '../components/PhoneAccess';
import ThemeToggle from '../components/ThemeToggle';
import { Button, Field, Input } from '../components/ui';
import { useApp } from '../context/AppContext';
import { LOGIN_HERO_IMAGE } from '../data/mockData';
import { STRENGTH_LABEL, passwordStrength } from '../utils/security';

type Tab = 'cliente' | 'equipe';
type ClientMode = 'entrar' | 'criar' | 'convidado';

const DEMO_CLIENT = { label: 'Rafael (tem um delivery)', phone: '(11) 96666-4321', password: '1234' };

const maskPhone = (v: string) => {
  const d = v.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
};

const DEMO_CREDENTIALS = [
  { label: 'Administrador', login: 'admin@pratello.com', password: '1234' },
  { label: 'Cozinha', login: 'cozinha@pratello.com', password: '1234' },
];

export default function Login() {
  const { loginClient, registerClient, loginClientAccount, loginStaff } = useApp();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>('cliente');
  const [clientMode, setClientMode] = useState<ClientMode>('entrar');
  const [clientPassword, setClientPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [acceptTerms, setAcceptTerms] = useState(false);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [location, setLocation] = useState<LocationDraft>(toDraft());
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const switchTab = (t: Tab) => {
    setTab(t);
    setError('');
  };

  const switchClientMode = (m: ClientMode) => {
    setClientMode(m);
    setError('');
    setClientPassword('');
    setConfirm('');
    if (m === 'convidado') setLocation((l) => ({ ...l, mode: 'mesa' }));
  };

  const submitClient = (e: FormEvent) => {
    e.preventDefault();
    const loc = draftToLocation(location);
    if (clientMode === 'convidado') {
      if (!name.trim()) return setError('Informe seu nome.');
      if (typeof loc === 'string') return setError(loc);
      const err = loginClient(name, '', loc, location.tableCode);
      if (err) return setError(err);
    } else {
      if (phone.replace(/\D/g, '').length < 10) return setError('Informe seu telefone com DDD.');
      if (!clientPassword) return setError('Informe sua senha.');
      if (clientMode === 'criar') {
        if (!name.trim()) return setError('Informe seu nome.');
        if (clientPassword.length < 4) return setError('A senha precisa ter pelo menos 4 caracteres.');
        if (clientPassword !== confirm) return setError('As senhas não conferem.');
        if (!acceptTerms) return setError('Para criar a conta, aceite os Termos de Uso e a Política de Privacidade.');
      }
      // Entrar + delivery com o endereço em branco → usa o último endereço salvo da conta
      const useSaved = clientMode === 'entrar' && location.mode === 'delivery' && !location.address.cep.replace(/\D/g, '') && !location.address.street.trim();
      if (useSaved) {
        const err = loginClientAccount(phone, clientPassword, 'salvo');
        if (err) return setError(err);
        return navigate('/cardapio', { state: { welcome: true } });
      }
      if (typeof loc === 'string') return setError(loc);
      const err = clientMode === 'criar' ? registerClient(name, phone, clientPassword, loc, location.tableCode) : loginClientAccount(phone, clientPassword, loc, location.tableCode);
      if (err) return setError(err);
    }
    navigate('/cardapio', { state: { welcome: true } });
  };

  const submitStaff = (e: FormEvent) => {
    e.preventDefault();
    const user = loginStaff(login, password);
    if (typeof user === 'string') return setError(user);
    navigate(user.role === 'admin' ? '/admin' : '/pedidos', { state: { welcome: true } });
  };

  return (
    <div className="grid min-h-screen bg-zinc-100 lg:grid-cols-2">
      {/* Coluna da imagem */}
      <aside className="relative hidden overflow-hidden lg:block">
        <img src={LOGIN_HERO_IMAGE} alt="Mesa com pratos variados" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-900 via-zinc-900/60 to-zinc-900/20" />
        <div className="relative flex h-full flex-col justify-between p-12">
          <Logo light />
          <div className="max-w-md">
            <div className="mb-4 flex gap-1 text-yellow-400">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} size={18} fill="currentColor" />
              ))}
            </div>
            <h1 className="text-4xl font-extrabold leading-tight text-white xl:text-5xl">
              Sabor de verdade, <span className="text-yellow-400">direto na sua mesa.</span>
            </h1>
            <p className="mt-4 text-lg text-zinc-300">
              Escolha, peça e acompanhe seu pedido sem esperar pelo garçom.
            </p>
          </div>
        </div>
      </aside>

      {/* Coluna do formulário */}
      <main className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h2 className="text-3xl font-bold text-zinc-900">Bem-vindo ao Pratello</h2>
          <p className="mt-1 text-zinc-600">Acesse o cardápio ou entre na área da equipe.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <PhoneAccessButton />
            <InstallButton />
            <ThemeToggle label />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-1 rounded-xl bg-zinc-200/70 p-1" role="tablist">
            {(
              [
                ['cliente', 'Cliente', User],
                ['equipe', 'Equipe', ChefHat],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => switchTab(id)}
                className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition-colors ${
                  tab === id ? 'bg-yellow-400 text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
                }`}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>

          <div className="mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm">
            {tab === 'cliente' ? (
              <form onSubmit={submitClient} className="space-y-4">
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-zinc-100 p-1 text-xs font-semibold sm:text-sm">
                  {(
                    [
                      ['entrar', 'Entrar', LogIn],
                      ['criar', 'Criar conta', UserPlus],
                      ['convidado', 'Na mesa', Armchair],
                    ] as const
                  ).map(([id, label, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={clientMode === id}
                      onClick={() => switchClientMode(id)}
                      className={`flex items-center justify-center gap-1.5 rounded-lg py-2 transition-colors ${
                        clientMode === id ? 'bg-white text-zinc-900 shadow-sm ring-1 ring-zinc-200' : 'text-zinc-500 hover:text-zinc-900'
                      }`}
                    >
                      <Icon size={15} /> {label}
                    </button>
                  ))}
                </div>

                {clientMode !== 'entrar' && (
                  <Field label="Nome">
                    <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Como podemos te chamar?" autoComplete="name" />
                  </Field>
                )}
                {clientMode !== 'convidado' && (
                  <>
                    <Field label="Telefone">
                      <Input type="tel" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(11) 99999-0000" autoComplete="tel" />
                    </Field>
                    <Field label="Senha" hint={clientMode === 'criar' ? 'Mínimo de 4 caracteres.' : undefined}>
                      <div className="relative">
                        <Input
                          type={showPass ? 'text' : 'password'}
                          value={clientPassword}
                          onChange={(e) => setClientPassword(e.target.value)}
                          placeholder="••••"
                          autoComplete={clientMode === 'criar' ? 'new-password' : 'current-password'}
                          className="pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass((v) => !v)}
                          className="absolute inset-y-0 right-0 grid w-11 place-items-center text-zinc-400 hover:text-zinc-700"
                          aria-label={showPass ? 'Esconder senha' : 'Mostrar senha'}
                        >
                          {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                      </div>
                    </Field>
                    {clientMode === 'criar' && clientPassword && (
                      <div aria-live="polite">
                        <div className="flex gap-1" aria-hidden="true">
                          {[1, 2, 3, 4].map((i) => (
                            <span
                              key={i}
                              className={`h-1.5 flex-1 rounded-full ${
                                i <= passwordStrength(clientPassword)
                                  ? ['bg-red-500', 'bg-orange-400', 'bg-yellow-400', 'bg-green-500'][passwordStrength(clientPassword) - 1]
                                  : 'bg-zinc-200'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">
                          Senha {STRENGTH_LABEL[passwordStrength(clientPassword)].toLowerCase()}
                          {passwordStrength(clientPassword) < 3 && ' · use 6+ caracteres com letras e números'}
                        </p>
                      </div>
                    )}
                    {clientMode === 'criar' && (
                      <Field label="Confirmar senha">
                        <Input type={showPass ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="••••" autoComplete="new-password" />
                      </Field>
                    )}
                  </>
                )}

                {clientMode === 'convidado' ? (
                  <TableSelect
                    value={location.table}
                    onChange={(table) => {
                      setLocation((l) => ({ ...l, mode: 'mesa', table, tableCode: '' }));
                      setError('');
                    }}
                    code={location.tableCode}
                    onCode={(tableCode) => {
                      setLocation((l) => ({ ...l, tableCode }));
                      setError('');
                    }}
                  />
                ) : (
                  <div>
                    <span className="mb-1.5 block text-sm font-medium text-zinc-700">Onde você está?</span>
                    {clientMode === 'entrar' && location.mode === 'delivery' && (
                      <p className="mb-2 rounded-lg bg-yellow-50 px-3 py-2 text-xs text-zinc-700 ring-1 ring-yellow-200">
                        Já pediu delivery antes? Deixe o endereço em branco que usamos o <b>último endereço salvo</b> na sua conta.
                      </p>
                    )}
                    <LocationForm
                      value={location}
                      onChange={(d) => {
                        setLocation(d);
                        setError('');
                      }}
                    />
                  </div>
                )}
                {clientMode === 'criar' && (
                  <label className="flex items-start gap-2.5 text-sm text-zinc-600">
                    <input
                      type="checkbox"
                      checked={acceptTerms}
                      onChange={(e) => {
                        setAcceptTerms(e.target.checked);
                        setError('');
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-yellow-500"
                    />
                    <span>
                      Li e aceito os{' '}
                      <Link to="/privacidade?aba=termos" target="_blank" className="font-semibold text-zinc-900 underline">
                        Termos de Uso
                      </Link>{' '}
                      e a{' '}
                      <Link to="/privacidade?aba=privacidade" target="_blank" className="font-semibold text-zinc-900 underline">
                        Política de Privacidade
                      </Link>
                      .
                    </span>
                  </label>
                )}
                {error && <p className="text-sm font-medium text-red-600">{error}</p>}
                <Button type="submit" size="lg" className="w-full">
                  {clientMode === 'criar' ? <UserPlus size={18} /> : <UtensilsCrossed size={18} />}
                  {clientMode === 'criar' ? 'Criar conta e acessar' : 'Acessar Cardápio'}
                </Button>
                {clientMode === 'convidado' ? (
                  <p className="text-center text-xs text-zinc-500">Sem cadastro: só para pedidos no salão. Para delivery, crie uma conta.</p>
                ) : clientMode === 'entrar' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPhone(DEMO_CLIENT.phone);
                      setClientPassword(DEMO_CLIENT.password);
                      setError('');
                    }}
                    className="flex w-full items-center justify-between rounded-lg border border-dashed border-zinc-300 bg-zinc-50 px-3 py-2 text-left text-xs hover:border-yellow-400"
                  >
                    <span className="flex items-center gap-1.5 font-semibold text-zinc-600">
                      <KeyRound size={13} /> Conta de teste
                    </span>
                    <code className="text-zinc-600">
                      {DEMO_CLIENT.phone} / {DEMO_CLIENT.password}
                    </code>
                  </button>
                ) : (
                  <p className="text-center text-xs text-zinc-500">Com conta, só você vê seus pedidos, de qualquer aparelho.</p>
                )}
              </form>
            ) : (
              <form onSubmit={submitStaff} className="space-y-4">
                <Field label="Usuário / E-mail">
                  <Input value={login} onChange={(e) => setLogin(e.target.value)} placeholder="seu@pratello.com" autoComplete="username" />
                </Field>
                <Field label="Senha">
                  <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••" autoComplete="current-password" />
                </Field>
                {error && <p className="text-sm font-medium text-red-600">{error}</p>}
                <Button type="submit" size="lg" className="w-full">
                  <LogIn size={18} /> Entrar
                </Button>

                <div className="rounded-xl border border-dashed border-zinc-300 bg-zinc-50 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500">
                    <KeyRound size={14} /> Credenciais de teste
                  </p>
                  <div className="space-y-2">
                    {DEMO_CREDENTIALS.map((c) => (
                      <button
                        type="button"
                        key={c.login}
                        onClick={() => {
                          setLogin(c.login);
                          setPassword(c.password);
                          setError('');
                        }}
                        className="flex w-full items-center justify-between rounded-lg bg-white px-3 py-2 text-left text-sm ring-1 ring-zinc-200 hover:ring-yellow-400"
                      >
                        <span className="font-medium text-zinc-800">{c.label}</span>
                        <code className="text-xs text-zinc-600">
                          {c.login} / {c.password}
                        </code>
                      </button>
                    ))}
                  </div>
                </div>
              </form>
            )}
          </div>
          <p className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-zinc-500">
            <Link to="/privacidade?aba=termos" className="hover:text-zinc-900 hover:underline">
              Termos de Uso
            </Link>
            <Link to="/privacidade?aba=privacidade" className="hover:text-zinc-900 hover:underline">
              Privacidade
            </Link>
            <Link to="/privacidade?aba=seguranca" className="flex items-center gap-1 hover:text-zinc-900 hover:underline">
              <ShieldCheck size={13} /> Segurança
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
