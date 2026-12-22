/**
 * Topbar: mobile menu button, date/search, Online/sync pill, admin menu.
 */
import { el } from '../utils/dom.js';
import { formatDateDisplay, todayIST } from '../utils/dates.js';
import { createLogo } from './logo.js';

export function createTopbar({ onMenuClick, onSearchSubmit, onLogout }) {
  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search item, supplier, customer…',
    'aria-label': 'Global search',
    onKeydown: (e) => {
      if (e.key === 'Enter' && searchInput.value.trim()) {
        onSearchSubmit(searchInput.value.trim());
      }
    },
  });

  const left = el('div', { className: 'topbar-left' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-icon btn-secondary mobile-only',
        'aria-label': 'Open menu',
        onClick: onMenuClick,
      },
      '☰'
    ),
    el('div', { className: 'mobile-only' }, createLogo({ size: 'small' })),
    el('span', { className: 'text-muted hide-mobile', style: 'font-size:0.86rem;' }, formatDateDisplay(todayIST())),
    el('div', { className: 'topbar-search hide-mobile' }, [
      el('span', {
        'aria-hidden': 'true',
        style: 'position:absolute;left:10px;top:50%;transform:translateY(-50%);opacity:0.65;',
      }, '🔍'),
      searchInput,
    ]),
  ]);

  const right = el('div', { className: 'topbar-right' }, [
    el(
      'button',
      {
        type: 'button',
        className: 'btn btn-icon btn-secondary mobile-only',
        'aria-label': 'Search',
        onClick: () => onSearchSubmit(''),
      },
      '🔍'
    ),
    el(
      'a',
      {
        href: '#/settings',
        className: 'btn btn-sm btn-secondary hide-mobile',
        title: 'Admin settings',
      },
      'Admin'
    ),
  ]);

  return el('header', { className: 'topbar' }, [left, right]);
}
