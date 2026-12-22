/**
 * Searchable item picker with alias matching and inline "+ Add New Item" (FR-5).
 */
import { el, clearEl } from '../utils/dom.js';
import { matchItems, saveItem } from '../db/items.js';
import { showToast, handleError } from './toast.js';

export function createItemPicker({
  items = [],
  categories = [],
  selectedItem = null,
  onSelect,
  onItemCreated,
}) {
  const wrap = el('div', { className: 'item-picker-wrap' });
  const input = el('input', {
    type: 'text',
    className: 'input',
    placeholder: 'Search item (e.g. Gas, Bhaji, Kanda)…',
    value: selectedItem ? selectedItem.name : '',
    'aria-label': 'Item name',
  });
  const dropdown = el('div', { className: 'item-picker-dropdown hidden' });

  function openQuickAddModal(prefillName) {
    dropdown.classList.add('hidden');
    const nameInput = el('input', { type: 'text', className: 'input', value: prefillName || '', required: true });
    const catSelect = el(
      'select',
      { className: 'select' },
      categories.map((c) => el('option', { value: c.id }, c.name))
    );
    const unitInput = el('input', { type: 'text', className: 'input', placeholder: 'Kg, Ltr, Nos, Pkt' });
    const aliasInput = el('input', { type: 'text', className: 'input', placeholder: 'Optional aliases (comma-separated)' });

    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Item');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          if (!nameInput.value.trim()) return;
          saveBtn.disabled = true;
          try {
            const created = await saveItem({
              name: nameInput.value.trim(),
              categoryId: catSelect.value,
              defaultUnit: unitInput.value.trim(),
              aliases: aliasInput.value,
            });
            showToast(`Added "${created.name}"`, 'success');
            input.value = created.name;
            onItemCreated && onItemCreated(created);
            onSelect && onSelect(created);
            backdrop.remove();
          } catch (err) {
            handleError(err, 'Could not add item');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, 'Add New Item'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Item Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Category *'), catSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Default Unit'), unitInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Aliases (notebook spellings)'), aliasInput]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:6px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );

    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
    nameInput.focus();
  }

  function renderDropdown(term) {
    clearEl(dropdown);
    const matches = matchItems(items, term).slice(0, 20);
    for (const it of matches) {
      const aliasHint = it.aliases?.length ? ` (${it.aliases.join(', ')})` : '';
      dropdown.appendChild(
        el(
          'button',
          {
            type: 'button',
            className: 'item-picker-option',
            onMouseDown: (e) => {
              e.preventDefault();
              input.value = it.name;
              dropdown.classList.add('hidden');
              onSelect && onSelect(it);
            },
          },
          [
            el('span', {}, `${it.name}${aliasHint}`),
            el('span', { className: 'text-muted', style: 'font-size:0.78rem;' }, it.defaultUnit || ''),
          ]
        )
      );
    }

    dropdown.appendChild(
      el(
        'button',
        {
          type: 'button',
          className: 'item-picker-option text-gold',
          style: 'font-weight:600;',
          onMouseDown: (e) => {
            e.preventDefault();
            openQuickAddModal(term.trim());
          },
        },
        term.trim() ? `+ Add new item "${term.trim()}"` : '+ Add new item'
      )
    );
    dropdown.classList.remove('hidden');
  }

  input.addEventListener('focus', () => renderDropdown(input.value));
  input.addEventListener('input', () => renderDropdown(input.value));
  input.addEventListener('blur', () => {
    setTimeout(() => dropdown.classList.add('hidden'), 150);
  });

  wrap.appendChild(input);
  wrap.appendChild(dropdown);
  return {
    el: wrap,
    setValue(name) {
      input.value = name || '';
    },
  };
}
