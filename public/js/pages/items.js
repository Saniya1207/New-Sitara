/**
 * Screen 13: Items & Categories (FR-5, PRD §8, Merge-items tool).
 */
import { el, clearEl } from '../utils/dom.js';
import { listItems, matchItems, saveItem, softDeleteItem, mergeItems } from '../db/items.js';
import { listCategories, saveCategory, softDeleteCategory } from '../db/categories.js';
import { loadStartingItems } from '../seed-data.js';
import { createDataTable } from '../components/dataTable.js';
import { createStatusChip } from '../components/chip.js';
import { showToast, handleError } from '../components/toast.js';

export async function renderItemsPage(root) {
  clearEl(root);
  let activeTab = 'items';
  let items = [];
  let categories = [];
  let searchTerm = '';

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search item or alias (e.g. Bhaji, Kanda, Panir)…',
    onInput: () => {
      searchTerm = searchInput.value;
      renderBody();
    },
  });

  const tabItemsBtn = el('button', { type: 'button', className: 'tab-btn active' }, 'Items');
  const tabCatsBtn = el('button', { type: 'button', className: 'tab-btn' }, 'Categories');
  const addBtn = el('button', { type: 'button', className: 'btn btn-primary btn-sm' }, '+ Add Item');
  const mergeBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm' }, 'Merge Items');
  const seedBtn = el('button', { type: 'button', className: 'btn btn-secondary btn-sm' }, 'Load Starting Items');
  const bodyHost = el('div', {});

  function openItemModal(existing = null) {
    const nameInput = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const catSelect = el(
      'select',
      { className: 'select' },
      categories.map((c) => el('option', { value: c.id, selected: c.id === existing?.categoryId }, c.name))
    );
    const unitInput = el('input', { type: 'text', className: 'input', value: existing?.defaultUnit || '', placeholder: 'Kg, Ltr, Nos, Pkt' });
    const aliasInput = el('input', { type: 'text', className: 'input', value: (existing?.aliases || []).join(', '), placeholder: 'Notebook spellings, comma-separated' });
    const activeCheck = el('input', { type: 'checkbox', checked: existing ? existing.isActive !== false : true });

    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          if (!nameInput.value.trim()) return;
          saveBtn.disabled = true;
          try {
            await saveItem(
              {
                name: nameInput.value,
                categoryId: catSelect.value,
                defaultUnit: unitInput.value,
                aliases: aliasInput.value,
                isActive: activeCheck.checked,
              },
              existing
            );
            showToast(existing ? 'Item updated' : 'Item added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save item');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Item' : 'Add Item'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Category *'), catSelect]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Default Unit'), unitInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Aliases'), aliasInput]),
        el('label', { style: 'display:inline-flex;align-items:center;gap:8px;' }, [activeCheck, el('span', {}, 'Active')]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );
    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  function openCategoryModal(existing = null) {
    const nameInput = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const kindSelect = el('select', { className: 'select' }, [
      el('option', { value: 'EXPENSE', selected: (existing?.kind || 'EXPENSE') === 'EXPENSE' }, 'EXPENSE'),
      el('option', { value: 'FIXED', selected: existing?.kind === 'FIXED' }, 'FIXED'),
      el('option', { value: 'SALARY', selected: existing?.kind === 'SALARY' }, 'SALARY'),
    ]);
    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          if (!nameInput.value.trim()) return;
          saveBtn.disabled = true;
          try {
            await saveCategory({ name: nameInput.value, kind: kindSelect.value, sortOrder: existing?.sortOrder ?? categories.length + 1 }, existing);
            showToast(existing ? 'Category updated' : 'Category added', 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Could not save category');
          } finally {
            saveBtn.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Category' : 'Add Category'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Category Name *'), nameInput]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Kind'), kindSelect]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );
    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  function openMergeModal() {
    if (items.length < 2) {
      showToast('Need at least 2 items to merge.', 'info');
      return;
    }
    const sourceSel = el('select', { className: 'select' }, items.map((i) => el('option', { value: i.id }, i.name)));
    const targetSel = el('select', { className: 'select' }, items.map((i, idx) => el('option', { value: i.id, selected: idx === 1 }, i.name)));
    const backdrop = el('div', { className: 'modal-backdrop' });
    const mergeSubmit = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Merge Duplicate');
    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:12px;',
        onSubmit: async (e) => {
          e.preventDefault();
          if (sourceSel.value === targetSel.value) {
            showToast('Pick two different items.', 'error');
            return;
          }
          const src = items.find((i) => i.id === sourceSel.value);
          const tgt = items.find((i) => i.id === targetSel.value);
          mergeSubmit.disabled = true;
          try {
            await mergeItems(src, tgt);
            showToast(`Merged "${src.name}" into "${tgt.name}"`, 'success');
            backdrop.remove();
            await load();
          } catch (err) {
            handleError(err, 'Merge failed');
          } finally {
            mergeSubmit.disabled = false;
          }
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, 'Merge Duplicate Items'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('p', { className: 'text-muted', style: 'font-size:0.85rem;margin:0;' }, 'Moves the duplicate name into aliases and updates open-month expenses.'),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Duplicate Item (to remove)'), sourceSel]),
        el('label', { className: 'field' }, [el('span', { className: 'field-label' }, 'Keep Item'), targetSel]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          mergeSubmit,
        ]),
      ]
    );
    backdrop.appendChild(el('div', { className: 'modal-box', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  function renderBody() {
    clearEl(bodyHost);
    const catMap = Object.fromEntries(categories.map((c) => [c.id, c.name]));

    if (activeTab === 'items') {
      const filtered = matchItems(items, searchTerm);
      bodyHost.appendChild(
        createDataTable(
          [
            {
              key: 'name',
              label: 'Item',
              render: (r) =>
                el('div', {}, [
                  el('strong', {}, r.name),
                  r.aliases?.length ? el('div', { className: 'text-muted', style: 'font-size:0.78rem;' }, `Aliases: ${r.aliases.join(', ')}`) : null,
                ]),
            },
            { key: 'categoryId', label: 'Category', render: (r) => catMap[r.categoryId] || '—' },
            { key: 'defaultUnit', label: 'Unit', render: (r) => r.defaultUnit || '—' },
            { key: 'isActive', label: 'Status', render: (r) => createStatusChip(r.isActive !== false ? 'ACTIVE' : 'INACTIVE') },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                el('div', { style: 'display:inline-flex;gap:6px;' }, [
                  el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openItemModal(r) }, 'Edit'),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-danger',
                      onClick: async () => {
                        if (!confirm(`Move "${r.name}" to Trash?`)) return;
                        try {
                          await softDeleteItem(r);
                          showToast('Item moved to Trash', 'success');
                          await load();
                        } catch (err) {
                          handleError(err, 'Could not delete item');
                        }
                      },
                    },
                    '🗑'
                  ),
                ]),
            },
          ],
          filtered,
          { emptyTitle: 'No items yet', emptySubtitle: 'Load starting items from Settings > Maintenance & PWA, or add one here.' }
        )
      );
    } else {
      bodyHost.appendChild(
        createDataTable(
          [
            { key: 'name', label: 'Category' },
            { key: 'kind', label: 'Kind' },
            { key: 'isActive', label: 'Status', render: (r) => createStatusChip(r.isActive !== false ? 'ACTIVE' : 'INACTIVE') },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                el('div', { style: 'display:inline-flex;gap:6px;' }, [
                  el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openCategoryModal(r) }, 'Edit'),
                  el(
                    'button',
                    {
                      type: 'button',
                      className: 'btn btn-sm btn-danger',
                      onClick: async () => {
                        if (!confirm(`Move category "${r.name}" to Trash?`)) return;
                        try {
                          await softDeleteCategory(r);
                          showToast('Category moved to Trash', 'success');
                          await load();
                        } catch (err) {
                          handleError(err, 'Could not delete category');
                        }
                      },
                    },
                    '🗑'
                  ),
                ]),
            },
          ],
          categories,
          { emptyTitle: 'No categories yet' }
        )
      );
    }
  }

  tabItemsBtn.addEventListener('click', () => {
    activeTab = 'items';
    tabItemsBtn.classList.add('active');
    tabCatsBtn.classList.remove('active');
    addBtn.textContent = '+ Add Item';
    renderBody();
  });
  tabCatsBtn.addEventListener('click', () => {
    activeTab = 'categories';
    tabCatsBtn.classList.add('active');
    tabItemsBtn.classList.remove('active');
    addBtn.textContent = '+ Add Category';
    renderBody();
  });
  addBtn.addEventListener('click', () => (activeTab === 'items' ? openItemModal() : openCategoryModal()));
  mergeBtn.addEventListener('click', openMergeModal);
  seedBtn.addEventListener('click', async () => {
    seedBtn.disabled = true;
    seedBtn.textContent = 'Loading…';
    try {
      const res = await loadStartingItems();
      showToast(`Added ${res.itemsAdded} items and ${res.categoriesAdded} categories.`, 'success');
      await load();
    } catch (err) {
      handleError(err, 'Could not load items');
    } finally {
      seedBtn.disabled = false;
      seedBtn.textContent = 'Load Starting Items';
    }
  });

  root.appendChild(
    el('div', { className: 'page-header' }, [
      el('h1', { className: 'page-title' }, 'Items & Categories'),
      el('div', { style: 'display:flex;gap:8px;flex-wrap:wrap;' }, [seedBtn, mergeBtn, addBtn]),
    ])
  );
  root.appendChild(
    el('div', { className: 'card' }, [
      el('div', { className: 'tabs' }, [tabItemsBtn, tabCatsBtn]),
      el('div', { style: 'margin-bottom:14px;' }, searchInput),
      bodyHost,
    ])
  );

  async function load() {
    try {
      [items, categories] = await Promise.all([
        listItems({ includeInactive: true }),
        listCategories({ includeInactive: true }),
      ]);
      renderBody();
    } catch (err) {
      handleError(err, 'Could not load items');
    }
  }

  await load();
}
