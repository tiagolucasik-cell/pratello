import { networkInterfaces } from 'node:os';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/** IP do computador na rede local (Wi-Fi/cabo), para abrir o app no celular pelo QR code. */
function lanIp(): string {
  const all = Object.entries(networkInterfaces()).flatMap(([name, list]) =>
    (list ?? []).filter((i) => i.family === 'IPv4' && !i.internal).map((i) => ({ name, ip: i.address })),
  );
  const virtual = /vethernet|wsl|virtualbox|vmware|hyper-v|docker|loopback/i;
  const real = all.filter((i) => !virtual.test(i.name));
  const pick = (list: typeof all) =>
    list.find((i) => i.ip.startsWith('192.168.')) ?? list.find((i) => i.ip.startsWith('10.')) ?? list[0];
  return (pick(real) ?? pick(all))?.ip ?? '';
}

// PAGES=1 → build para o GitHub Pages (site em /pratello/)
export default defineConfig({
  base: process.env.PAGES ? '/pratello/' : '/',
  plugins: [react(), tailwindcss()],
  define: { __LAN_IP__: JSON.stringify(lanIp()) },
  server: { host: true },
  preview: { host: true },
});
