/** Animação do prato "voando" até o carrinho visível na tela. */
export function flyToCart(img: HTMLImageElement | null | undefined) {
  if (!img || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const target = [...document.querySelectorAll('[data-cart-target]')].map((e) => e.getBoundingClientRect()).find((r) => r.width > 0);
  if (!target) return;
  const from = img.getBoundingClientRect();
  const size = 72;
  const x = from.left + from.width / 2 - size / 2;
  const y = from.top + from.height / 2 - size / 2;
  const dx = target.left + target.width / 2 - size / 2 - x;
  const dy = target.top + target.height / 2 - size / 2 - y;
  const ghost = document.createElement('img');
  ghost.src = img.currentSrc || img.src;
  ghost.alt = '';
  ghost.setAttribute('aria-hidden', 'true');
  Object.assign(ghost.style, {
    position: 'fixed', left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px`, objectFit: 'cover',
    borderRadius: '9999px', zIndex: '60', pointerEvents: 'none', boxShadow: '0 8px 24px rgb(0 0 0 / 0.3)',
  });
  document.body.appendChild(ghost);
  const anim = ghost.animate(
    [
      { transform: 'translate(0, 0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.5}px, ${Math.min(0, dy) - 60}px) scale(0.8)`, opacity: 1, offset: 0.5 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.2)`, opacity: 0.4 },
    ],
    { duration: 620, easing: 'cubic-bezier(0.4, 0, 0.3, 1)' },
  );
  anim.onfinish = anim.oncancel = () => ghost.remove();
}
