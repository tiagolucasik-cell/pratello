import { ArrowLeft, Download, FileText, KeyRound, Lock, ShieldCheck, Trash2, UserX } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Logo from '../components/Logo';
import Modal from '../components/Modal';
import ThemeToggle from '../components/ThemeToggle';
import { Button, Field, Input } from '../components/ui';
import { useApp } from '../context/AppContext';
import { MAX_ATTEMPTS } from '../utils/security';

type Aba = 'termos' | 'privacidade' | 'seguranca';

const ABAS: { id: Aba; label: string; icon: typeof FileText }[] = [
  { id: 'termos', label: 'Termos de Uso', icon: FileText },
  { id: 'privacidade', label: 'Privacidade', icon: Lock },
  { id: 'seguranca', label: 'Segurança', icon: ShieldCheck },
];

const UPDATED = '22 de dezembro de 2026';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="text-lg font-bold text-zinc-900">{title}</h2>
      <div className="mt-2 space-y-2 text-[15px] leading-relaxed text-zinc-700">{children}</div>
    </section>
  );
}

const List = ({ items }: { items: ReactNode[] }) => (
  <ul className="list-disc space-y-1 pl-5">
    {items.map((it, i) => (
      <li key={i}>{it}</li>
    ))}
  </ul>
);

function Termos() {
  return (
    <>
      <Section title="1. Sobre o serviço">
        <p>
          O Pratello é um cardápio digital para pedidos no salão (mesa) e por delivery. Ao usar o app, você concorda com estes Termos e com a nossa
          Política de Privacidade.
        </p>
      </Section>
      <Section title="2. Sua conta">
        <List
          items={[
            'Para delivery é preciso criar uma conta com nome, telefone e senha. Na mesa dá para pedir como convidado, só com o nome.',
            'Você é responsável pelas informações que fornece e por manter sua senha em segredo.',
            'Avise o restaurante se perceber uso indevido da sua conta.',
          ]}
        />
      </Section>
      <Section title="3. Pedidos, preços e pagamento">
        <List
          items={[
            'Preços, combos, cupons e o frete são os exibidos no momento do pedido.',
            'Pratos podem esgotar. Se isso acontecer depois do pedido, o restaurante entra em contato.',
            'Pedidos agendados dependem do horário de funcionamento da loja.',
            'Pedidos já em preparo só podem ser cancelados pelo restaurante.',
          ]}
        />
      </Section>
      <Section title="4. Entrega">
        <p>
          No delivery, você recebe um código de 4 dígitos. Informe-o ao entregador só quando receber o pedido: ele confirma que a entrega foi feita para
          você.
        </p>
      </Section>
      <Section title="5. Pratello Pontos">
        <p>
          Cada real gasto em pedidos entregues vale 1 ponto. Os pontos podem ser trocados por desconto, não valem dinheiro e não podem ser transferidos.
          Pedidos cancelados não geram pontos, e os pontos usados neles são devolvidos.
        </p>
      </Section>
      <Section title="6. Uso adequado">
        <p>Não é permitido usar o app para pedidos falsos, tentar acessar contas de outras pessoas ou interferir no funcionamento do sistema.</p>
      </Section>
      <Section title="7. Alterações">
        <p>Estes Termos podem mudar. A data da última atualização fica no topo desta página.</p>
      </Section>
    </>
  );
}

function Privacidade() {
  return (
    <>
      <Section title="Quais dados usamos">
        <List
          items={[
            <><b>Cadastro:</b> nome, telefone e senha (guardada só como código criptografado).</>,
            <><b>Entrega:</b> endereço e CEP, para calcular o frete e levar o pedido.</>,
            <><b>Pedidos:</b> itens, valores, forma de pagamento, observações e avaliações.</>,
            <><b>Preferências:</b> pratos favoritos e tema claro/escuro.</>,
          ]}
        />
        <p>Não pedimos CPF, e-mail nem dados de cartão.</p>
      </Section>
      <Section title="Para que usamos">
        <List
          items={[
            'Preparar, entregar e cobrar o seu pedido.',
            'Mostrar seu histórico, seus endereços salvos e seus Pratello Pontos.',
            'Relatórios internos de vendas do restaurante.',
          ]}
        />
        <p>Seus dados não são vendidos nem usados para publicidade.</p>
      </Section>
      <Section title="Com quem compartilhamos">
        <List
          items={[
            <><b>Equipe do restaurante:</b> cozinha e entregadores veem o necessário para o pedido (nome, endereço, telefone).</>,
            <><b>ViaCEP e OpenStreetMap:</b> recebem o CEP ou endereço para preencher a rua e mostrar o mapa.</>,
            <><b>Google Maps e WhatsApp:</b> só quando você ou o entregador tocam no botão de rota ou de mensagem.</>,
          ]}
        />
      </Section>
      <Section title="Onde ficam e por quanto tempo">
        <p>
          Nesta versão os dados ficam salvos no próprio aparelho (armazenamento do navegador). Pedidos são mantidos pelo restaurante por obrigação fiscal; se
          você excluir a conta, eles ficam sem seu nome, telefone e endereço.
        </p>
      </Section>
      <Section title="Seus direitos (LGPD)">
        <p>
          Pela Lei Geral de Proteção de Dados (Lei 13.709/2018), você pode confirmar quais dados temos, corrigi-los, baixar uma cópia e pedir a exclusão.
          Quem tem conta faz isso abaixo, sem precisar falar com ninguém.
        </p>
      </Section>
      <MyData />
    </>
  );
}

function Seguranca() {
  return (
    <>
      <Section title="Como protegemos sua conta">
        <List
          items={[
            <><b>Senhas criptografadas:</b> guardamos só um código (hash SHA-256 com sal e 2.000 rodadas). Nem o restaurante consegue ver sua senha.</>,
            <><b>Bloqueio de tentativas:</b> depois de {MAX_ATTEMPTS} senhas erradas, o acesso fica bloqueado por 5 minutos.</>,
            <><b>Sessão por aba:</b> o login vale só na aba aberta e termina ao fechá-la ou ao tocar em Sair.</>,
            <><b>Áreas separadas:</b> clientes não acessam a cozinha nem o painel do administrador.</>,
            <><b>Código de entrega:</b> o pedido só é dado como entregue com o código que só você tem.</>,
          ]}
        />
      </Section>
      <Section title="Dicas para você">
        <List
          items={[
            'Use uma senha com 6 ou mais caracteres, misturando letras e números, e que você não usa em outros sites.',
            'Em aparelho compartilhado, toque em Sair ao terminar.',
            'O restaurante nunca pede sua senha por telefone ou WhatsApp.',
            'Só informe o código de entrega quando estiver com o pedido em mãos.',
          ]}
        />
      </Section>
      <Section title="Encontrou um problema?">
        <p>Se notar algo estranho na sua conta ou uma falha de segurança, avise a equipe do restaurante para que possamos corrigir.</p>
      </Section>
    </>
  );
}

/** Baixar e excluir os próprios dados: só para clientes com conta. */
function MyData() {
  const { session, customers, orders, favorites, deleteMyAccount } = useApp();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  if (session?.type !== 'cliente' || session.guest) {
    return (
      <p className="mt-4 rounded-xl bg-zinc-100 p-4 text-sm text-zinc-600">
        <KeyRound size={15} className="mr-1.5 inline" />
        Entre com sua conta para baixar ou excluir seus dados.
      </p>
    );
  }
  const me = customers.find((c) => c.id === session.clientId);
  const mine = orders.filter((o) => o.clientId === session.clientId);

  const download = () => {
    const data = {
      exportadoEm: new Date().toISOString(),
      conta: me ? { nome: me.name, telefone: me.phone, criadaEm: new Date(me.createdAt).toISOString(), termosAceitosEm: me.termsAcceptedAt ? new Date(me.termsAcceptedAt).toISOString() : null, enderecos: me.addresses ?? [] } : null,
      favoritos: favorites,
      pedidos: mine.map(({ deliveryCode: _code, ...o }) => o),
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'meus-dados-pratello.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const remove = () => {
    const err = deleteMyAccount(password);
    if (err) return setError(err);
    navigate('/', { replace: true });
  };

  return (
    <div className="mt-4 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
      <p className="font-semibold text-zinc-900">Seus dados, {session.name.split(' ')[0]}</p>
      <p className="mt-1 text-sm text-zinc-600">
        Conta criada em {me ? new Date(me.createdAt).toLocaleDateString('pt-BR') : '—'} · {mine.length} pedido{mine.length === 1 ? '' : 's'} ·{' '}
        {me?.addresses?.length ?? 0} endereço(s) salvo(s)
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" onClick={download}>
          <Download size={16} /> Baixar meus dados
        </Button>
        <Button variant="danger" onClick={() => { setConfirming(true); setError(''); setPassword(''); }}>
          <UserX size={16} /> Excluir minha conta
        </Button>
      </div>

      <Modal open={confirming} title="Excluir sua conta?" onClose={() => setConfirming(false)}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            remove();
          }}
          className="space-y-4"
        >
          <p className="text-sm text-zinc-600">
            Sua conta, seus endereços, favoritos e Pratello Pontos serão apagados. Os pedidos antigos ficam no caixa do restaurante, mas sem seu nome,
            telefone e endereço. Não dá para desfazer.
          </p>
          <Field label="Confirme com sua senha">
            <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" autoFocus />
          </Field>
          {error && <p className="text-sm font-medium text-red-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="danger" disabled={!password}>
              <Trash2 size={16} /> Excluir conta
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default function Legal() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const { session } = useApp();
  const aba = (ABAS.some((a) => a.id === params.get('aba')) ? params.get('aba') : 'termos') as Aba;

  const back = () => (window.history.length > 1 ? navigate(-1) : navigate('/'));

  return (
    <div className="min-h-screen bg-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <button onClick={back} className="rounded-xl p-2 text-zinc-600 hover:bg-zinc-100" aria-label="Voltar">
              <ArrowLeft size={20} />
            </button>
            <Link to="/" aria-label="Início">
              <Logo />
            </Link>
          </div>
          <ThemeToggle />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-8">
        <h1 className="text-3xl font-bold text-zinc-900">Termos, Privacidade e Segurança</h1>
        <p className="mt-1 text-sm text-zinc-500">Última atualização: {UPDATED}</p>

        <div className="mt-6 grid grid-cols-3 gap-1 rounded-xl bg-zinc-200/70 p-1" role="tablist">
          {ABAS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={aba === id}
              onClick={() => setParams({ aba: id }, { replace: true })}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors sm:text-sm ${
                aba === id ? 'bg-yellow-400 text-zinc-900 shadow-sm' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        <article key={aba} className="fade-in mt-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          {aba === 'termos' ? <Termos /> : aba === 'privacidade' ? <Privacidade /> : <Seguranca />}
        </article>

        {!session && (
          <p className="mt-6 text-center text-sm text-zinc-500">
            <Link to="/" className="font-semibold text-zinc-900 underline">
              Voltar para o login
            </Link>
          </p>
        )}
      </main>
    </div>
  );
}
