/**
 * Brand logo component (SVG star mark + Playball script + Cormorant Garamond subtitle).
 */
import { el } from '../utils/dom.js';
import { LABELS } from '../utils/labels.js';

export function createLogo({ size = 'small' } = {}) {
  const img = el('img', {
    src: './brand/star-mark.svg',
    alt: LABELS.appName,
    className: 'ns-brand-mark',
  });

  if (size === 'large') {
    return el('div', { className: 'ns-brand ns-brand-large' }, [
      img,
      el('div', { className: 'ns-brand-script' }, LABELS.appName),
      el('div', { className: 'ns-brand-sub-row' }, [
        el('span', { className: 'ns-brand-line' }),
        el('span', { className: 'ns-brand-sub' }, 'Restaurant & Caterers'),
        el('span', { className: 'ns-brand-line' }),
      ]),
    ]);
  }

  return el('div', { className: 'ns-brand' }, [
    img,
    el('div', { className: 'brand-text-block' }, [
      el('div', { className: 'ns-brand-script' }, LABELS.appName),
      el('div', { className: 'ns-brand-sub' }, 'Restaurant & Caterers'),
    ]),
  ]);
}
