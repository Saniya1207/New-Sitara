/**
 * Admin Menu Manager — manages the public customer QR menu (menu/main).
 * Reuses existing admin auth, layout, and UI components.
 */
import { el, clearEl } from '../utils/dom.js';
import { formatDateTimeDisplay } from '../utils/dates.js';
import { getMenuDoc, saveMenuDoc, seedMenuIfMissing, loadBundledMenuSeed } from '../db/menu.js';
import { showToast, handleError } from '../components/toast.js';

const CUSTOMER_MENU_URL = 'https://new-sitara-menu.web.app';

function slugify(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `id-${Date.now()}`;
}

/**
 * Resize and compress an uploaded image file into a compact data URL
 * so it fits comfortably inside the Firestore menu/main document.
 */
function compressImageFile(file, maxDim = 280, quality = 0.72) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        let dataUrl = canvas.toDataURL('image/webp', quality);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export async function renderMenuManagerPage(root) {
  clearEl(root);
  let menuData = null;
  let searchTerm = '';
  let dragState = null;

  const statusLine = el('div', { className: 'text-muted', style: 'font-size:0.84rem;' }, 'Loading menu…');
  const bodyHost = el('div', { style: 'display:flex;flex-direction:column;gap:14px;' });

  const searchInput = el('input', {
    type: 'search',
    className: 'input',
    placeholder: 'Search menu items…',
    onInput: () => {
      searchTerm = searchInput.value.trim().toLowerCase();
      renderBody();
    },
  });

  const seedBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary btn-sm',
    style: 'display:none;',
    onClick: async () => {
      seedBtn.disabled = true;
      try {
        const res = await seedMenuIfMissing();
        menuData = res.data;
        showToast(res.seeded ? 'Menu seeded from menu.json!' : 'Menu already exists', 'success');
        renderBody();
      } catch (err) {
        handleError(err, 'Failed to seed menu');
      } finally {
        seedBtn.disabled = false;
      }
    },
  }, 'Seed menu from menu.json');

  const addItemBtn = el('button', {
    type: 'button',
    className: 'btn btn-primary btn-sm',
    onClick: () => openItemModal(),
  }, '+ Add Item');

  const addCatBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    onClick: () => openCategoryModal(),
  }, '+ Category');

  const bulkPriceBtn = el('button', {
    type: 'button',
    className: 'btn btn-secondary btn-sm',
    onClick: () => openBulkPriceModal(),
  }, 'Bulk Price Change');

  const previewBtn = el('a', {
    href: CUSTOMER_MENU_URL,
    target: '_blank',
    rel: 'noopener noreferrer',
    className: 'btn btn-secondary btn-sm',
  }, 'Preview Customer Menu ↗');

  const qrBtn = el('a', {
    href: '#/qr',
    className: 'btn btn-secondary btn-sm',
  }, 'Table QR Cards');

  async function persistMenu(nextData, toastMsg = 'Menu saved') {
    try {
      menuData = await saveMenuDoc(nextData);
      statusLine.textContent = `Last updated: ${formatDateTimeDisplay(menuData.updatedAt)}`;
      showToast(toastMsg, 'success');
      renderBody();
    } catch (err) {
      handleError(err, 'Could not save menu');
    }
  }

  function openItemModal(existing = null, defaultCatId = null) {
    if (!menuData || !menuData.categories?.length) {
      showToast('Add or seed a category first', 'error');
      return;
    }
    const cats = [...menuData.categories].sort((a, b) => (a.order || 0) - (b.order || 0));
    const currentCatId = defaultCatId || cats[0].id;

    const nameIn = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const catSel = el(
      'select',
      { className: 'select' },
      cats.map((c) => el('option', { value: c.id, selected: c.id === currentCatId }, c.name))
    );
    const typeSel = el(
      'select',
      { className: 'select' },
      [
        el('option', { value: 'veg', selected: (existing?.type || 'veg') === 'veg' }, 'Veg'),
        el('option', { value: 'nonveg', selected: existing?.type === 'nonveg' }, 'Non-Veg'),
        el('option', { value: 'egg', selected: existing?.type === 'egg' }, 'Egg'),
      ]
    );
    const halfIn = el('input', {
      type: 'number',
      className: 'input',
      min: '0',
      step: '1',
      value: existing?.half !== null && existing?.half !== undefined ? String(existing.half) : '',
      placeholder: 'Leave blank if no Half size',
    });
    const fullIn = el('input', {
      type: 'number',
      className: 'input',
      min: '0',
      step: '1',
      value: existing?.full !== null && existing?.full !== undefined ? String(existing.full) : '',
      placeholder: 'Leave blank if price not set',
    });
    const descIn = el('input', { type: 'text', className: 'input', value: existing?.description || '', placeholder: 'Optional short description' });
    const photoIn = el('input', { type: 'text', className: 'input', value: existing?.photoUrl || '', placeholder: 'Upload below or paste image URL' });
    const photoPreview = el('img', {
      src: existing?.photoUrl || '',
      alt: 'Dish preview',
      style: `width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line-soft);${existing?.photoUrl ? '' : 'display:none;'}`,
    });
    const photoFileIn = el('input', {
      type: 'file',
      accept: 'image/*',
      style: 'display:none;',
      onChange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageFile(file);
          photoIn.value = dataUrl;
          photoPreview.src = dataUrl;
          photoPreview.style.display = 'block';
          showToast('Image ready — click Save Item', 'success');
        } catch (err) {
          handleError(err, 'Could not process image');
        } finally {
          photoFileIn.value = '';
        }
      },
    });
    const uploadPhotoBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm btn-secondary',
      onClick: () => photoFileIn.click(),
    }, 'Upload Image');
    const clearPhotoBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm btn-secondary',
      onClick: () => {
        photoIn.value = '';
        photoPreview.src = '';
        photoPreview.style.display = 'none';
      },
    }, 'Remove Photo');
    const noteIn = el('input', { type: 'text', className: 'input', value: existing?.note || '', placeholder: 'e.g. price handwritten, confirm' });
    const specialSel = el(
      'select',
      { className: 'select' },
      [
        el('option', { value: '', selected: !existing?.special_day }, 'None'),
        ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].map((d) =>
          el('option', { value: d, selected: existing?.special_day === d }, d.charAt(0).toUpperCase() + d.slice(1))
        ),
      ].flat()
    );
    const availCheck = el('input', { type: 'checkbox', checked: existing ? existing.available !== false : true });
    const popCheck = el('input', { type: 'checkbox', checked: Boolean(existing?.popular) });

    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Item');

    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:10px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const name = nameIn.value.trim();
          if (!name) return;
          const fullVal = fullIn.value.trim() === '' ? null : Number(fullIn.value);
          if (fullVal !== null && (!Number.isFinite(fullVal) || fullVal < 0)) return;
          const halfVal = halfIn.value.trim() === '' ? null : Number(halfIn.value);

          const updatedItem = {
            id: existing?.id || `${catSel.value}-${slugify(name)}-${Date.now().toString(36).slice(-4)}`,
            name,
            half: halfVal,
            full: fullVal,
            type: typeSel.value,
            available: availCheck.checked,
            popular: popCheck.checked,
            description: descIn.value.trim(),
            photoUrl: photoIn.value.trim(),
          };
          if (noteIn.value.trim()) updatedItem.note = noteIn.value.trim();
          if (specialSel.value) updatedItem.special_day = specialSel.value;

          const next = structuredClone(menuData);
          if (existing) {
            for (const c of next.categories) {
              c.items = (c.items || []).filter((it) => it.id !== existing.id);
            }
          }
          const targetCat = next.categories.find((c) => c.id === catSel.value);
          if (targetCat) {
            targetCat.items = targetCat.items || [];
            targetCat.items.push(updatedItem);
          }
          saveBtn.disabled = true;
          await persistMenu(next, existing ? 'Item updated' : 'Item added');
          backdrop.remove();
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Menu Item' : 'Add Menu Item'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field-label' }, ['Dish Name', nameIn]),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;' }, [
          el('label', { className: 'field-label' }, ['Category', catSel]),
          el('label', { className: 'field-label' }, ['Type', typeSel]),
        ]),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;' }, [
          el('label', { className: 'field-label' }, ['Half Price (₹)', halfIn]),
          el('label', { className: 'field-label' }, ['Full / Single Price (₹)', fullIn]),
        ]),
        el('label', { className: 'field-label' }, ['Description (optional)', descIn]),
        el('div', { className: 'field-label' }, [
          'Dish Image (optional)',
          el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;' }, [
            photoPreview,
            uploadPhotoBtn,
            clearPhotoBtn,
            photoFileIn,
          ]),
          el('div', { style: 'margin-top:6px;' }, photoIn),
        ]),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;' }, [
          el('label', { className: 'field-label' }, ['Special Day', specialSel]),
          el('label', { className: 'field-label' }, ['Note', noteIn]),
        ]),
        el('div', { style: 'display:flex;gap:16px;align-items:center;padding:4px 0;' }, [
          el('label', { style: 'display:flex;align-items:center;gap:6px;cursor:pointer;' }, [availCheck, 'Available']),
          el('label', { style: 'display:flex;align-items:center;gap:6px;cursor:pointer;' }, [popCheck, 'Popular']),
        ]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:6px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );

    backdrop.appendChild(el('div', { className: 'modal-box', style: 'max-width:520px;', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
    nameIn.focus();
  }

  function openBulkItemModal(existing = null, idx = -1) {
    const nameIn = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const typeSel = el(
      'select',
      { className: 'select' },
      [
        el('option', { value: 'nonveg', selected: (existing?.type || 'nonveg') === 'nonveg' }, 'Non-Veg'),
        el('option', { value: 'veg', selected: existing?.type === 'veg' }, 'Veg'),
        el('option', { value: 'egg', selected: existing?.type === 'egg' }, 'Egg'),
      ]
    );
    const priceIn = el('input', {
      type: 'number',
      className: 'input',
      min: '0',
      step: '1',
      value: existing?.pricePerKg !== null && existing?.pricePerKg !== undefined ? String(existing.pricePerKg) : '',
      placeholder: 'e.g. 700',
    });
    const photoIn = el('input', { type: 'text', className: 'input', value: existing?.photoUrl || '', placeholder: 'Upload below or paste image URL' });
    const photoPreview = el('img', {
      src: existing?.photoUrl || '',
      alt: 'Bulk dish preview',
      style: `width:64px;height:64px;object-fit:cover;border-radius:8px;border:1px solid var(--line-soft);${existing?.photoUrl ? '' : 'display:none;'}`,
    });
    const photoFileIn = el('input', {
      type: 'file',
      accept: 'image/*',
      style: 'display:none;',
      onChange: async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageFile(file);
          photoIn.value = dataUrl;
          photoPreview.src = dataUrl;
          photoPreview.style.display = 'block';
          showToast('Image ready — click Save', 'success');
        } catch (err) {
          handleError(err, 'Could not process image');
        } finally {
          photoFileIn.value = '';
        }
      },
    });
    const uploadPhotoBtn = el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => photoFileIn.click() }, 'Upload Image');
    const clearPhotoBtn = el('button', {
      type: 'button',
      className: 'btn btn-sm btn-secondary',
      onClick: () => {
        photoIn.value = '';
        photoPreview.src = '';
        photoPreview.style.display = 'none';
      },
    }, 'Remove Photo');
    const availCheck = el('input', { type: 'checkbox', checked: existing ? existing.available !== false : true });
    const backdrop = el('div', { className: 'modal-backdrop' });
    const saveBtn = el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save Bulk Item');

    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:10px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const name = nameIn.value.trim();
          if (!name) return;
          const priceVal = priceIn.value.trim() === '' ? null : Number(priceIn.value);
          const next = structuredClone(menuData);
          next.bulkOrders = next.bulkOrders || [];
          const payload = {
            id: existing?.id || `bulk-${slugify(name)}-${Date.now().toString(36).slice(-4)}`,
            name,
            pricePerKg: priceVal,
            type: typeSel.value,
            available: availCheck.checked,
            photoUrl: photoIn.value.trim(),
          };
          if (idx >= 0 && next.bulkOrders[idx]) {
            next.bulkOrders[idx] = payload;
          } else {
            next.bulkOrders.push(payload);
          }
          saveBtn.disabled = true;
          await persistMenu(next, existing ? 'Bulk item updated' : 'Bulk item added');
          backdrop.remove();
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Edit Bulk Order Item' : 'Add Bulk Order Item'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field-label' }, ['Dish Name', nameIn]),
        el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;' }, [
          el('label', { className: 'field-label' }, ['Type', typeSel]),
          el('label', { className: 'field-label' }, ['Price Per Kg (₹)', priceIn]),
        ]),
        el('div', { className: 'field-label' }, [
          'Dish Image (optional)',
          el('div', { style: 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:4px;' }, [
            photoPreview,
            uploadPhotoBtn,
            clearPhotoBtn,
            photoFileIn,
          ]),
          el('div', { style: 'margin-top:6px;' }, photoIn),
        ]),
        el('label', { style: 'display:flex;align-items:center;gap:6px;cursor:pointer;' }, [availCheck, 'Available']),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:6px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          saveBtn,
        ]),
      ]
    );

    backdrop.appendChild(el('div', { className: 'modal-box', style: 'max-width:500px;', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
    nameIn.focus();
  }

  function openCategoryModal(existing = null) {
    const nameIn = el('input', { type: 'text', className: 'input', value: existing?.name || '', required: true });
    const nameHiIn = el('input', { type: 'text', className: 'input', value: existing?.name_hi || '', placeholder: 'Optional Hindi name' });
    const backdrop = el('div', { className: 'modal-backdrop' });

    const form = el(
      'form',
      {
        style: 'display:flex;flex-direction:column;gap:10px;',
        onSubmit: async (e) => {
          e.preventDefault();
          const name = nameIn.value.trim();
          if (!name) return;
          const next = structuredClone(menuData || { restaurant: {}, specials: {}, categories: [] });
          if (existing) {
            const cat = next.categories.find((c) => c.id === existing.id);
            if (cat) {
              cat.name = name;
              cat.name_hi = nameHiIn.value.trim();
            }
          } else {
            next.categories.push({
              id: slugify(name),
              name,
              name_hi: nameHiIn.value.trim(),
              order: (next.categories.length || 0) + 1,
              items: [],
            });
          }
          await persistMenu(next, existing ? 'Category renamed' : 'Category added');
          backdrop.remove();
        },
      },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, existing ? 'Rename Category' : 'Add Category'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('label', { className: 'field-label' }, ['Category Name (EN)', nameIn]),
        el('label', { className: 'field-label' }, ['Category Name (Hindi)', nameHiIn]),
        el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;' }, [
          el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
          el('button', { type: 'submit', className: 'btn btn-primary' }, 'Save'),
        ]),
      ]
    );

    backdrop.appendChild(el('div', { className: 'modal-box', style: 'max-width:420px;', onClick: (e) => e.stopPropagation() }, form));
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
    nameIn.focus();
  }

  function openBulkPriceModal() {
    if (!menuData?.categories?.length) return;
    const modeSel = el('select', { className: 'select' }, [
      el('option', { value: 'percent' }, 'Percentage (+X% / -X%)'),
      el('option', { value: 'flat' }, 'Flat Amount (+₹Y / -₹Y)'),
    ]);
    const valIn = el('input', { type: 'number', className: 'input', value: '10', step: '1', required: true });
    const roundSel = el('select', { className: 'select' }, [
      el('option', { value: '1' }, 'Exact integer (₹1)'),
      el('option', { value: '5' }, 'Round to nearest ₹5'),
      el('option', { value: '10' }, 'Round to nearest ₹10'),
    ]);
    const previewHost = el('div', { style: 'max-height:220px;overflow:auto;border:1px solid var(--line-soft);border-radius:8px;padding:8px;font-size:0.84rem;' });
    const backdrop = el('div', { className: 'modal-backdrop' });

    function computeNewPrice(oldPrice) {
      if (oldPrice === null || oldPrice === undefined) return null;
      const v = Number(valIn.value) || 0;
      let next = modeSel.value === 'percent' ? oldPrice * (1 + v / 100) : oldPrice + v;
      const step = Number(roundSel.value) || 1;
      next = Math.round(next / step) * step;
      return Math.max(0, Math.round(next));
    }

    function renderPreview() {
      clearEl(previewHost);
      const rows = [];
      for (const cat of menuData.categories) {
        for (const it of cat.items || []) {
          if (rows.length >= 12) break;
          const nh = computeNewPrice(it.half);
          const nf = computeNewPrice(it.full);
          rows.push(
            el('div', { style: 'display:flex;justify-content:space-between;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);' }, [
              el('span', {}, it.name),
              el('span', { className: 'text-gold' }, `${it.full} → ₹${nf}${it.half != null ? ` (Half ${it.half}→₹${nh})` : ''}`),
            ])
          );
        }
      }
      previewHost.append(...rows);
      previewHost.appendChild(el('div', { className: 'text-muted', style: 'margin-top:6px;font-size:0.78rem;' }, 'Previewing first 12 items. All items will update on Apply.'));
    }

    modeSel.addEventListener('change', renderPreview);
    valIn.addEventListener('input', renderPreview);
    roundSel.addEventListener('change', renderPreview);
    renderPreview();

    const box = el(
      'div',
      { className: 'modal-box', style: 'max-width:480px;', onClick: (e) => e.stopPropagation() },
      [
        el('div', { className: 'card-header' }, [
          el('h3', { className: 'card-title' }, 'Bulk Price Change'),
          el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => backdrop.remove() }, '✕'),
        ]),
        el('div', { style: 'display:flex;flex-direction:column;gap:10px;' }, [
          el('label', { className: 'field-label' }, ['Change Type', modeSel]),
          el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:8px;' }, [
            el('label', { className: 'field-label' }, ['Value', valIn]),
            el('label', { className: 'field-label' }, ['Rounding', roundSel]),
          ]),
          previewHost,
          el('div', { style: 'display:flex;justify-content:flex-end;gap:8px;margin-top:4px;' }, [
            el('button', { type: 'button', className: 'btn btn-secondary', onClick: () => backdrop.remove() }, 'Cancel'),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-primary',
                onClick: async () => {
                  const next = structuredClone(menuData);
                  for (const cat of next.categories) {
                    for (const it of cat.items || []) {
                      if (it.half !== null && it.half !== undefined) it.half = computeNewPrice(it.half);
                      if (it.full !== null && it.full !== undefined) it.full = computeNewPrice(it.full);
                    }
                  }
                  await persistMenu(next, 'Bulk prices updated!');
                  backdrop.remove();
                },
              },
              'Apply to All Items'
            ),
          ]),
        ]),
      ]
    );

    backdrop.appendChild(box);
    backdrop.addEventListener('click', () => backdrop.remove());
    document.body.appendChild(backdrop);
  }

  function moveCategory(index, delta) {
    const cats = [...menuData.categories].sort((a, b) => (a.order || 0) - (b.order || 0));
    const target = index + delta;
    if (target < 0 || target >= cats.length) return;
    [cats[index], cats[target]] = [cats[target], cats[index]];
    cats.forEach((c, idx) => { c.order = idx + 1; });
    const next = { ...menuData, categories: cats };
    persistMenu(next, 'Category order updated');
  }

  function moveItem(catId, itemIdx, delta) {
    const next = structuredClone(menuData);
    const cat = next.categories.find((c) => c.id === catId);
    if (!cat || !cat.items) return;
    const target = itemIdx + delta;
    if (target < 0 || target >= cat.items.length) return;
    [cat.items[itemIdx], cat.items[target]] = [cat.items[target], cat.items[itemIdx]];
    persistMenu(next, 'Item order updated');
  }

  function renderBody() {
    clearEl(bodyHost);

    if (!menuData || !menuData.categories || menuData.categories.length === 0) {
      seedBtn.style.display = 'inline-flex';
      bodyHost.appendChild(
        el('div', { className: 'card text-center', style: 'padding:28px;' }, [
          el('h3', { className: 'card-title' }, 'No Menu Published Yet'),
          el('p', { className: 'text-muted', style: 'margin:8px 0 16px;' }, 'Click "Seed menu from menu.json" to load all 84 New Sitara menu items into Firestore.'),
          seedBtn,
        ])
      );
      return;
    }

    seedBtn.style.display = 'none';

    // Bulk Orders (Per Kilo) management section
    const bulkRows = (menuData.bulkOrders || []).map((bItem, bIdx) => {
      const avail = bItem.available !== false;
      const bPrice = bItem.pricePerKg != null ? `₹${bItem.pricePerKg} / kg` : 'Price not set';
      return el(
        'div',
        {
          style: `display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(216,180,94,0.06);border:1px solid rgba(216,180,94,0.35);${avail ? '' : 'opacity:0.6;'}`,
        },
        [
          el('div', { style: 'display:flex;align-items:center;gap:10px;min-width:180px;flex:1;' }, [
            bItem.photoUrl
              ? el('img', { src: bItem.photoUrl, alt: bItem.name, style: 'width:40px;height:40px;object-fit:cover;border-radius:8px;border:1px solid var(--line-soft);flex-shrink:0;' })
              : null,
            el('div', {}, [
              el('div', { style: 'font-weight:600;display:flex;align-items:center;gap:6px;' }, [
                el('span', {
                  style: `width:10px;height:10px;border-radius:50%;display:inline-block;background:${bItem.type === 'veg' ? '#2ECC71' : bItem.type === 'egg' ? '#F39C12' : '#E74C3C'};`,
                }),
                bItem.name,
              ]),
              el('div', { className: 'text-gold', style: 'font-size:0.84rem;margin-top:2px;' }, bPrice),
            ]),
          ]),
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;' }, [
            el(
              'button',
              {
                type: 'button',
                className: `btn btn-sm ${avail ? 'btn-primary' : 'btn-danger'}`,
                onClick: () => {
                  const next = structuredClone(menuData);
                  next.bulkOrders[bIdx].available = !avail;
                  persistMenu(next, avail ? `${bItem.name} marked Unavailable` : `${bItem.name} marked Available`);
                },
              },
              avail ? 'Available' : 'Unavailable'
            ),
            el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openBulkItemModal(bItem, bIdx) }, 'Edit'),
            el(
              'button',
              {
                type: 'button',
                className: 'btn btn-sm btn-danger',
                onClick: () => {
                  if (!confirm(`Delete "${bItem.name}" from Bulk Orders?`)) return;
                  const next = structuredClone(menuData);
                  next.bulkOrders.splice(bIdx, 1);
                  persistMenu(next, 'Bulk item deleted');
                },
              },
              'Delete'
            ),
          ]),
        ]
      );
    });

    bodyHost.appendChild(
      el('div', { className: 'card', style: 'border-color:rgba(216,180,94,0.5);' }, [
        el('div', { className: 'card-header', style: 'flex-wrap:wrap;' }, [
          el('div', {}, [
            el('h3', { className: 'card-title' }, `🍲 Bulk Orders / Catering — Per Kilo (${(menuData.bulkOrders || []).length})`),
            el('div', { className: 'text-muted', style: 'font-size:0.78rem;' }, 'Shown on bulk-orders.html poster page'),
          ]),
          el('button', { type: 'button', className: 'btn btn-sm btn-primary', onClick: () => openBulkItemModal(null, -1) }, '+ Bulk Item'),
        ]),
        el('div', { style: 'display:flex;flex-direction:column;gap:8px;' }, bulkRows),
      ])
    );

    const cats = [...menuData.categories].sort((a, b) => (a.order || 0) - (b.order || 0));

    cats.forEach((cat, catIdx) => {
      const filteredItems = (cat.items || []).filter((it) => {
        if (!searchTerm) return true;
        return (it.name || '').toLowerCase().includes(searchTerm);
      });
      if (searchTerm && filteredItems.length === 0) return;

      const itemRows = filteredItems.map((item) => {
        const realIdx = (cat.items || []).findIndex((x) => x.id === item.id);
        const avail = item.available !== false;
        const priceText =
          item.half !== null && item.half !== undefined && item.full !== null && item.full !== undefined
            ? `Half ₹${item.half} • Full ₹${item.full}`
            : item.full !== null && item.full !== undefined
              ? `₹${item.full}`
              : item.half !== null && item.half !== undefined
                ? `Half ₹${item.half}`
                : 'Price not set';

        const row = el(
          'div',
          {
            draggable: !searchTerm ? 'true' : 'false',
            style: `display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.03);border:1px solid var(--line-soft);${avail ? '' : 'opacity:0.6;'}`,
            onDragStart: () => { dragState = { catId: cat.id, fromIdx: realIdx }; },
            onDragOver: (e) => { e.preventDefault(); },
            onDrop: () => {
              if (!dragState || dragState.catId !== cat.id || dragState.fromIdx === realIdx) return;
              const next = structuredClone(menuData);
              const c = next.categories.find((x) => x.id === cat.id);
              const [moved] = c.items.splice(dragState.fromIdx, 1);
              c.items.splice(realIdx, 0, moved);
              dragState = null;
              persistMenu(next, 'Item reordered');
            },
          },
          [
            el('div', { style: 'min-width:180px;flex:1;' }, [
              el('div', { style: 'font-weight:600;display:flex;align-items:center;gap:6px;flex-wrap:wrap;' }, [
                el('span', {
                  style: `width:10px;height:10px;border-radius:50%;display:inline-block;background:${item.type === 'veg' ? '#2ECC71' : item.type === 'egg' ? '#F39C12' : '#E74C3C'};`,
                }),
                item.name,
                item.special_day ? el('span', { className: 'badge', style: 'font-size:0.7rem;' }, `★ ${item.special_day}`) : null,
                item.note ? el('span', { className: 'text-muted', style: 'font-size:0.74rem;' }, `(${item.note})`) : null,
              ]),
              el('div', { className: 'text-gold', style: 'font-size:0.84rem;margin-top:2px;' }, priceText),
            ]),
            el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;align-items:center;' }, [
              el(
                'button',
                {
                  type: 'button',
                  className: `btn btn-sm ${avail ? 'btn-primary' : 'btn-danger'}`,
                  onClick: () => {
                    const next = structuredClone(menuData);
                    const c = next.categories.find((x) => x.id === cat.id);
                    const target = c.items.find((x) => x.id === item.id);
                    if (target) target.available = !avail;
                    persistMenu(next, avail ? `${item.name} marked Sold Out` : `${item.name} marked Available`);
                  },
                },
                avail ? 'Available' : 'Sold Out'
              ),
              el(
                'button',
                {
                  type: 'button',
                  className: `btn btn-sm ${item.popular ? 'btn-primary' : 'btn-secondary'}`,
                  onClick: () => {
                    const next = structuredClone(menuData);
                    const c = next.categories.find((x) => x.id === cat.id);
                    const target = c.items.find((x) => x.id === item.id);
                    if (target) target.popular = !item.popular;
                    persistMenu(next, 'Popular status updated');
                  },
                },
                item.popular ? '★ Popular' : '☆ Popular'
              ),
              el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openItemModal(item, cat.id) }, 'Edit'),
              !searchTerm
                ? el('button', { type: 'button', className: 'btn btn-sm btn-secondary', title: 'Move up', onClick: () => moveItem(cat.id, realIdx, -1) }, '↑')
                : null,
              !searchTerm
                ? el('button', { type: 'button', className: 'btn btn-sm btn-secondary', title: 'Move down', onClick: () => moveItem(cat.id, realIdx, 1) }, '↓')
                : null,
              el(
                'button',
                {
                  type: 'button',
                  className: 'btn btn-sm btn-danger',
                  onClick: () => {
                    if (!confirm(`Delete "${item.name}" from menu?`)) return;
                    const next = structuredClone(menuData);
                    const c = next.categories.find((x) => x.id === cat.id);
                    c.items = c.items.filter((x) => x.id !== item.id);
                    persistMenu(next, 'Item deleted');
                  },
                },
                'Delete'
              ),
            ]),
          ]
        );
        return row;
      });

      bodyHost.appendChild(
        el('div', { className: 'card' }, [
          el('div', { className: 'card-header', style: 'flex-wrap:wrap;' }, [
            el('div', {}, [
              el('h3', { className: 'card-title' }, `${cat.name} (${filteredItems.length})`),
              cat.name_hi ? el('div', { className: 'text-muted', style: 'font-size:0.78rem;' }, cat.name_hi) : null,
            ]),
            el('div', { style: 'display:flex;flex-wrap:wrap;gap:6px;' }, [
              el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openItemModal(null, cat.id) }, '+ Item'),
              el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => openCategoryModal(cat) }, 'Rename'),
              el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => moveCategory(catIdx, -1) }, '↑'),
              el('button', { type: 'button', className: 'btn btn-sm btn-secondary', onClick: () => moveCategory(catIdx, 1) }, '↓'),
            ]),
          ]),
          el('div', { style: 'display:flex;flex-direction:column;gap:8px;' }, itemRows),
        ])
      );
    });
  }

  root.appendChild(
    el('div', { style: 'display:flex;flex-direction:column;gap:14px;' }, [
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header', style: 'flex-wrap:wrap;' }, [
          el('div', {}, [
            el('h2', { className: 'card-title', style: 'font-size:1.2rem;' }, 'Digital Menu Manager'),
            statusLine,
          ]),
          el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;' }, [
            previewBtn,
            qrBtn,
          ]),
        ]),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:8px;align-items:center;' }, [
          el('div', { style: 'flex:1;min-width:200px;' }, searchInput),
          addItemBtn,
          addCatBtn,
          bulkPriceBtn,
        ]),
      ]),
      bodyHost,
    ])
  );

  try {
    menuData = await getMenuDoc();
    if (!menuData) {
      statusLine.textContent = 'Menu not seeded in Firestore yet.';
      await loadBundledMenuSeed().catch(() => {});
    } else {
      // Automatically sync missing categories (e.g. Grills, Momos, Desserts) & descriptions
      try {
        const seed = await loadBundledMenuSeed();
        const existingCatMap = new Map((menuData.categories || []).map((c) => [c.id, c]));
        const seedById = new Map();
        for (const sc of seed?.categories || []) {
          for (const si of sc.items || []) seedById.set(si.id, si);
        }
        let changed = false;
        if ((!Array.isArray(menuData.bulkOrders) || menuData.bulkOrders.length === 0) && Array.isArray(seed?.bulkOrders)) {
          menuData.bulkOrders = seed.bulkOrders;
          changed = true;
        }
        for (const sc of seed?.categories || []) {
          const existingCat = existingCatMap.get(sc.id);
          if (!existingCat) {
            menuData.categories.push(sc);
            changed = true;
          } else {
            if (existingCat.order !== sc.order) {
              existingCat.order = sc.order;
              changed = true;
            }
            const existingItemIds = new Set((existingCat.items || []).map((i) => i.id));
            for (const si of sc.items || []) {
              if (!existingItemIds.has(si.id)) {
                existingCat.items.push(si);
                changed = true;
              }
            }
          }
        }
        for (const c of menuData.categories || []) {
          for (const it of c.items || []) {
            const ref = seedById.get(it.id);
            if (ref && !it.description && ref.description) {
              it.description = ref.description;
              changed = true;
            }
          }
        }
        if (changed) {
          menuData = await saveMenuDoc(menuData);
          showToast('Synced new categories & descriptions to menu', 'success');
        }
      } catch {
        // Ignore seed sync errors
      }
      statusLine.textContent = `Last updated: ${formatDateTimeDisplay(menuData.updatedAt)}`;
    }
    renderBody();
  } catch (err) {
    handleError(err, 'Failed to load menu');
  }
}
