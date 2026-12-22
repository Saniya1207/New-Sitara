/**
 * Desktop/Tablet left sidebar navigation.
 * Shared NAV_ITEMS are reused by drawer.js on mobile.
 */
import { el } from '../utils/dom.js';
import { LABELS } from '../utils/labels.js';
import { createLogo } from './logo.js';

export const NAV_ITEMS = [
  { route: '#/dashboard', label: LABELS.nav.dashboard, icon: '🏠' },
  { route: '#/add-expenses', label: LABELS.nav.addExpenses, icon: '🧾' },
  { route: '#/add-sales', label: LABELS.nav.addSales, icon: '💰' },
  { route: '#/day-detail', label: LABELS.nav.dayDetail, icon: '📅' },
  { route: '#/month-report', label: LABELS.nav.monthReport, icon: '📊' },
  { route: '#/year-view', label: LABELS.nav.yearView, icon: '📈' },
  { route: '#/suppliers', label: LABELS.nav.suppliers, icon: '🚚' },
  { route: '#/customers', label: LABELS.nav.customers, icon: '👥' },
  { route: '#/staff', label: LABELS.nav.staff, icon: '👨‍🍳' },
  { route: '#/fixed-costs', label: LABELS.nav.fixedCosts, icon: '🏢' },
  { route: '#/items', label: LABELS.nav.items, icon: '📦' },
  { route: '#/menu', label: LABELS.nav.menu, icon: '🍽️' },
  { route: '#/qr', label: LABELS.nav.qr, icon: '📱' },
  { route: '#/settings', label: LABELS.nav.settings, icon: '⚙️' },
];

export function createSidebar(currentRoute, onLogout) {
  const navLinks = NAV_ITEMS.map((item) => {
    const active = currentRoute === item.route || (item.route === '#/settings' && currentRoute.startsWith('#/settings'));
    return el(
      'a',
      {
        href: item.route,
        className: `nav-item${active ? ' active' : ''}`,
        title: item.label,
      },
      [
        el('span', { 'aria-hidden': 'true' }, item.icon),
        el('span', { className: 'nav-label' }, item.label),
      ]
    );
  });

  return el('aside', { className: 'sidebar', 'aria-label': 'Main navigation' }, [
    el('div', { className: 'sidebar-brand' }, createLogo({ size: 'small' })),
    el('nav', { className: 'nav-list' }, navLinks),
    el('div', { className: 'sidebar-footer' }, [
      el(
        'button',
        {
          type: 'button',
          className: 'nav-item',
          style: 'width:100%',
          onClick: onLogout,
          title: LABELS.nav.logout,
        },
        [
          el('span', { 'aria-hidden': 'true' }, '🚪'),
          el('span', { className: 'nav-label' }, LABELS.nav.logout),
        ]
      ),
    ]),
  ]);
}
