/**
 * Mobile navigation drawer (opens from topbar menu button on <768px screens).
 */
import { el } from '../utils/dom.js';
import { LABELS } from '../utils/labels.js';
import { createLogo } from './logo.js';
import { NAV_ITEMS } from './sidebar.js';

export function openDrawer(currentRoute, onLogout) {
  const existing = document.getElementById('mobileDrawer');
  if (existing) existing.remove();

  function close() {
    backdrop.remove();
  }

  const navLinks = NAV_ITEMS.map((item) => {
    const active = currentRoute === item.route || (item.route === '#/settings' && currentRoute.startsWith('#/settings'));
    return el(
      'a',
      {
        href: item.route,
        className: `nav-item${active ? ' active' : ''}`,
        onClick: close,
      },
      [
        el('span', { 'aria-hidden': 'true' }, item.icon),
        el('span', {}, item.label),
      ]
    );
  });

  const panel = el(
    'div',
    {
      className: 'drawer-panel',
      onClick: (e) => e.stopPropagation(),
    },
    [
      el('div', { className: 'sidebar-brand', style: 'justify-content:space-between;' }, [
        createLogo({ size: 'small' }),
        el('button', { type: 'button', className: 'btn btn-icon btn-secondary', 'aria-label': 'Close menu', onClick: close }, '✕'),
      ]),
      el('nav', { className: 'nav-list' }, navLinks),
      el('div', { className: 'sidebar-footer' }, [
        el(
          'button',
          {
            type: 'button',
            className: 'nav-item',
            style: 'width:100%',
            onClick: () => {
              close();
              onLogout();
            },
          },
          [el('span', { 'aria-hidden': 'true' }, '🚪'), el('span', {}, LABELS.nav.logout)]
        ),
      ]),
    ]
  );

  const backdrop = el(
    'div',
    {
      id: 'mobileDrawer',
      className: 'drawer-backdrop',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Navigation menu',
      onClick: close,
    },
    panel
  );

  document.body.appendChild(backdrop);
}
