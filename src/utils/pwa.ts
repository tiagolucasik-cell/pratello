/** App instalável (PWA): service worker e o convite "Instalar app" do Android/Chrome. */

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let deferred: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((fn) => fn());

export function initPwa() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferred = e as InstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    notify();
  });
  // só no build: no modo dev o cache atrapalharia ver as mudanças
  if (import.meta.env.PROD && 'serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      void navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
    });
  }
}

export const canInstall = () => deferred !== null;
export const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches;

export function onInstallChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export async function install(): Promise<boolean> {
  if (!deferred) return false;
  await deferred.prompt();
  const { outcome } = await deferred.userChoice;
  deferred = null;
  notify();
  return outcome === 'accepted';
}

/** Endereço para abrir o app em outro aparelho (no PC em localhost, troca pelo IP da rede). */
export function shareUrl(): string {
  const { protocol, hostname, port } = window.location;
  const base = import.meta.env.BASE_URL;
  const local = hostname === 'localhost' || hostname === '127.0.0.1';
  const host = local && __LAN_IP__ ? __LAN_IP__ : hostname;
  return `${protocol}//${host}${port ? `:${port}` : ''}${base}`;
}
