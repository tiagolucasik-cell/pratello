import { ArrowLeft, BellRing, ChefHat, Maximize } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Logo from '../components/Logo';
import { useApp } from '../context/AppContext';
import type { Order } from '../types';
import { formatLocation } from '../utils/format';
import { playNewOrder, unlockAudio } from '../utils/sound';

const CALL_MS = 8000;

/** Tela para a TV do salão: senhas em preparo e prontas, com chamada em destaque. */
export default function ReadyBoard() {
  const { orders } = useApp();
  const [now, setNow] = useState(Date.now);
  const [calling, setCalling] = useState<Order | null>(null);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const inRoom = orders.filter((o) => o.location.mode === 'mesa' && !o.cancelledAt);
  const cooking = inRoom.filter((o) => o.status === 'preparo').sort((a, b) => a.updatedAt - b.updatedAt);
  const ready = inRoom.filter((o) => o.status === 'pronto').sort((a, b) => b.updatedAt - a.updatedAt);

  // ficou pronto com a tela aberta: chama a senha
  const readyKey = ready.map((o) => o.id).join();
  useEffect(() => {
    const fresh = known.current ? ready.find((o) => !known.current!.has(o.id)) : undefined;
    known.current = new Set(ready.map((o) => o.id));
    if (!fresh) return;
    setCalling(fresh);
    playNewOrder();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readyKey]);

  useEffect(() => {
    if (!calling) return;
    const t = setTimeout(() => setCalling(null), CALL_MS);
    return () => clearTimeout(t);
  }, [calling]);

  const column = (title: string, list: Order[], isReady: boolean) => (
    <section className="flex min-h-0 flex-col rounded-3xl bg-white/5 p-5 ring-1 ring-white/10 lg:p-7">
      <h2 className={`mb-5 flex items-center gap-3 text-2xl font-extrabold lg:text-4xl ${isReady ? 'text-yellow-400' : 'text-zinc-300'}`}>
        {isReady ? <BellRing size={34} /> : <ChefHat size={34} />} {title}
      </h2>
      {list.length === 0 ? (
        <p className="text-lg text-zinc-500">{isReady ? 'Nenhum pedido pronto agora' : 'Cozinha livre'}</p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 xl:grid-cols-3">
          {list.slice(0, 12).map((o) => (
            <li key={o.id} data-board={isReady ? 'pronto' : 'preparo'} className={`track-pop rounded-2xl p-4 text-center ${isReady ? 'bg-yellow-400 text-zinc-900' : 'bg-white/10 text-white'}`}>
              <p className="text-4xl font-black tabular-nums lg:text-6xl">{o.number}</p>
              <p className="mt-1 truncate text-base font-semibold lg:text-xl">{o.customerName.split(' ')[0]} · {formatLocation(o.location)}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );

  return (
    <div className="flex min-h-screen flex-col bg-zinc-900 p-4 text-white lg:p-8" onPointerDown={unlockAudio}>
      <header className="mb-5 flex items-center gap-3">
        <Link to="/pedidos" className="rounded-xl p-2 text-zinc-400 hover:bg-white/10" aria-label="Voltar à cozinha"><ArrowLeft size={22} /></Link>
        <Logo light />
        <time className="ml-auto text-3xl font-extrabold tabular-nums lg:text-5xl">{new Date(now).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</time>
        <button onClick={() => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen())} className="rounded-xl p-2 text-zinc-400 hover:bg-white/10" aria-label="Tela cheia"><Maximize size={22} /></button>
      </header>
      <main className="grid flex-1 gap-5 md:grid-cols-2">
        {column('Preparando', cooking, false)}
        {column('Pronto', ready, true)}
      </main>
      {calling && (
        <div role="alert" data-calling={calling.number} className="fixed inset-0 z-50 grid place-items-center bg-yellow-400 text-center text-zinc-900" onClick={() => setCalling(null)}>
          <div className="track-pop">
            <p className="text-3xl font-bold lg:text-5xl">Pedido pronto</p>
            <p className="my-4 text-[28vw] font-black leading-none tabular-nums md:text-[20vw]">{calling.number}</p>
            <p className="text-3xl font-extrabold lg:text-6xl">{calling.customerName.split(' ')[0]} · {formatLocation(calling.location)}</p>
          </div>
        </div>
      )}
    </div>
  );
}
