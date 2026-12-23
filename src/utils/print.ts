import type { Order } from '../types';
import { itemDetail } from './extras';
import { formatSlot } from './schedule';
import { formatLocationFull, formatPayment, formatPrice } from './format';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** HTML da comanda para impressora térmica de 80 mm. */
export function ticketHtml(o: Order): string {
  const when = new Date(o.createdAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const where = o.location.mode === 'mesa' ? `MESA ${o.location.table}` : o.channel === 'whatsapp' ? 'DELIVERY · WHATSAPP' : 'DELIVERY';
  const items = o.items
    .map(
      (it) => `<tr><td class="q">${it.quantity}x</td><td>${esc(it.name)}${itemDetail(it) ? `<div class="d">${esc(itemDetail(it))}</div>` : ''}</td><td class="r">${formatPrice(it.price * it.quantity)}</td></tr>`,
    )
    .join('');
  const money = [
    ['Subtotal', formatPrice(o.subtotal)],
    ...(o.deliveryFee ? [['Entrega', formatPrice(o.deliveryFee)]] : []),
    ...(o.comboDiscount ? [['Combo', `- ${formatPrice(o.comboDiscount)}`]] : []),
    ...(o.discount ? [['Desconto', `- ${formatPrice(o.discount)}`]] : []),
    ...(o.pointsDiscount ? [['Pontos', `- ${formatPrice(o.pointsDiscount)}`]] : []),
  ]
    .map(([k, v]) => `<div class="row"><span>${k}</span><span>${v}</span></div>`)
    .join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Comanda #${o.number}</title><style>
@page { size: 80mm auto; margin: 4mm; }
* { box-sizing: border-box; }
body { font: 13px/1.35 ui-monospace, 'Courier New', monospace; color: #000; width: 72mm; margin: 0 auto; }
h1 { font-size: 22px; margin: 0; text-align: center; }
.c { text-align: center; } .big { font-size: 18px; font-weight: 700; text-align: center; margin: 6px 0; }
hr { border: 0; border-top: 1px dashed #000; margin: 8px 0; }
table { width: 100%; border-collapse: collapse; } td { vertical-align: top; padding: 2px 0; }
.q { width: 28px; font-weight: 700; } .r { text-align: right; white-space: nowrap; } .d { font-size: 11px; }
.row { display: flex; justify-content: space-between; } .tot { font-size: 16px; font-weight: 700; }
.note { border: 1px solid #000; padding: 4px; margin-top: 6px; }
</style></head><body>
<h1>PRATELLO</h1><div class="c">Comanda da cozinha</div><hr>
<div class="big">PEDIDO #${o.number}</div><div class="big">${where}</div>
${o.scheduledFor ? `<div class="big">AGENDADO: ${formatSlot(o.scheduledFor)}</div>` : ''}
<div class="c">${when} · ${esc(o.customerName)}${o.phone ? ` · ${esc(o.phone)}` : ''}</div>
${o.location.mode === 'delivery' ? `<hr><div>${esc(formatLocationFull(o.location))}</div>` : ''}
<hr><table>${items}</table>
${o.notes ? `<div class="note"><b>OBS:</b> ${esc(o.notes)}</div>` : ''}
<hr>${money}<div class="row tot"><span>TOTAL</span><span>${formatPrice(o.total)}</span></div>
<div>${esc(formatPayment(o.payment))} · ${o.payment.status === 'pago' ? 'PAGO' : 'A RECEBER'}</div>
${o.deliveryCode ? '<hr><div class="c">Entrega com código: peça ao cliente</div>' : ''}
<hr><div class="c">Obrigado pela preferência!</div>
</body></html>`;
}

/** Abre a impressão da comanda (iframe escondido: não é bloqueado como pop-up). */
export function printOrder(o: Order) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.dataset.ticket = String(o.number);
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' });
  document.body.appendChild(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(ticketHtml(o));
  doc.close();
  setTimeout(() => {
    frame.contentWindow?.focus();
    frame.contentWindow?.print();
    setTimeout(() => frame.remove(), 60_000);
  }, 150);
}
