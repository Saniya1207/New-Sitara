/**
 * Ornate gold corner filigree for Login, Splash, and Empty States.
 */
import { el } from '../utils/dom.js';

function createCornerSvg(posClass) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 32 32');
  svg.setAttribute('class', `filigree-corner ${posClass}`);
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(svgNS, 'path');
  path.setAttribute('d', 'M2 28 L2 6 Q2 2 6 2 L28 2 M2 16 Q10 16 16 2 M7 7 L12 12');
  path.setAttribute('stroke', '#D9AE4F');
  path.setAttribute('stroke-width', '1.6');
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke-linecap', 'round');
  svg.appendChild(path);
  return svg;
}

export function attachFiligreeCorners(cardEl) {
  cardEl.classList.add('filigree-card');
  for (const pos of ['tl', 'tr', 'bl', 'br']) {
    cardEl.appendChild(createCornerSvg(pos));
  }
  return cardEl;
}

export function createEmptyState(title, subtitle = '') {
  const box = el('div', { className: 'card empty-state' }, [
    el('div', { className: 'empty-state-title' }, title || 'No entries yet'),
    subtitle ? el('div', { className: 'text-muted' }, subtitle) : null,
  ]);
  return attachFiligreeCorners(box);
}
