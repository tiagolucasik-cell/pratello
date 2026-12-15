import { Check, Copy, Download, Smartphone, Wifi } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { useEffect, useState } from 'react';
import { canInstall, install, isInstalled, onInstallChange, shareUrl } from '../utils/pwa';
import Modal from './Modal';

const KEY = 'pratello:share-url';

function savedUrl() {
  try {
    return localStorage.getItem(KEY) || shareUrl();
  } catch {
    return shareUrl();
  }
}

/** QR code para abrir o Pratello no celular + passo a passo para instalar no Android. */
export function PhoneAccessPanel() {
  const [url, setUrl] = useState(savedUrl);
  const [copied, setCopied] = useState(false);
  const local = /^https?:\/\/(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(url);
  const https = url.startsWith('https://');

  const change = (v: string) => {
    setUrl(v);
    try {
      if (v === shareUrl()) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, v);
    } catch {
      /* sem armazenamento */
    }
  };

  return (
    <div className="grid gap-5 sm:grid-cols-[auto_1fr] sm:items-start">
      <div className="mx-auto rounded-2xl p-3 shadow-sm ring-1 ring-zinc-200" style={{ background: '#fff' }} data-qr={url}>
        <QRCodeSVG value={url} size={196} fgColor="#18181b" bgColor="#ffffff" level="M" marginSize={1} title="QR code do Pratello" />
      </div>
      <div className="min-w-0 space-y-3 text-sm">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-zinc-500">Endereço do QR code</span>
          <div className="flex gap-2">
            <input
              value={url}
              onChange={(e) => change(e.target.value.trim())}
              className="min-w-0 flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-xs text-zinc-900 focus:border-yellow-400 focus:outline-none"
              aria-label="Endereço do QR code"
            />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(url).then(() => {
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                });
              }}
              className="grid w-10 shrink-0 place-items-center rounded-xl border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
              aria-label="Copiar endereço"
            >
              {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
            </button>
          </div>
        </label>
        {local && (
          <p className="flex gap-2 rounded-xl bg-yellow-50 p-3 text-xs text-yellow-900 ring-1 ring-yellow-200">
            <Wifi size={16} className="shrink-0" />
            <span>
              Endereço da rede local: o celular precisa estar <b>no mesmo Wi-Fi</b> deste computador, com o Pratello aberto aqui. Se o
              Windows perguntar, permita o Node.js no firewall.
            </span>
          </p>
        )}
        <ol className="list-decimal space-y-1 pl-5 text-zinc-700">
          <li>Aponte a câmera do Android para o QR code e toque no link.</li>
          <li>
            No Chrome, toque em <b>⋮</b> e em <b>{https ? 'Instalar app' : 'Adicionar à tela inicial'}</b>.
          </li>
          <li>O Pratello aparece na tela inicial com ícone próprio{https ? ', abre em tela cheia e funciona como app' : ''}.</li>
        </ol>
        {!https && <p className="text-xs text-zinc-500">Para instalar como app completo (tela cheia, sem barra do navegador) o site precisa estar em https, como no GitHub Pages.</p>}
      </div>
    </div>
  );
}

/** Botão "Instalar app": só aparece quando o navegador oferece a instalação. */
export function InstallButton({ className = '' }: { className?: string }) {
  const [, force] = useState(0);
  useEffect(() => onInstallChange(() => force((n) => n + 1)), []);
  if (!canInstall() || isInstalled()) return null;
  return (
    <button
      type="button"
      onClick={() => void install()}
      className={`flex items-center gap-1.5 rounded-xl bg-zinc-900 px-3 py-2 text-sm font-semibold text-white hover:bg-zinc-800 ${className}`}
    >
      <Download size={16} /> Instalar app
    </button>
  );
}

export default function PhoneAccessButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
      >
        <Smartphone size={16} /> Abrir no celular
      </button>
      <Modal open={open} title="Abrir o Pratello no celular" onClose={() => setOpen(false)}>
        <PhoneAccessPanel />
      </Modal>
    </>
  );
}
