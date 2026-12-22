/**
 * Client-side QR Card Generator (#/qr and /qr).
 * Generates print-ready PNG & PDF cards for Table 1..N plus a static Menu-Only QR.
 */
import { el, clearEl } from '../utils/dom.js';
import { showToast, handleError } from '../components/toast.js';

const DEFAULT_BASE_URL = 'https://new-sitara-menu.web.app';

function renderQrCardCanvas(url, labelText, sizeMode) {
  const qr = window.qrcode(0, 'M');
  qr.addData(url);
  qr.make();

  const isA5 = sizeMode === 'a5';
  const w = isA5 ? 740 : 480;
  const h = isA5 ? 1050 : 480;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Background
  ctx.fillStyle = '#16181D';
  ctx.fillRect(0, 0, w, h);

  // Gold border
  ctx.strokeStyle = '#D4A94B';
  ctx.lineWidth = isA5 ? 8 : 6;
  ctx.strokeRect(16, 16, w - 32, h - 32);

  // Top maroon header band
  const bandH = isA5 ? 140 : 86;
  ctx.fillStyle = '#8E1B3A';
  ctx.fillRect(20, 20, w - 40, bandH);

  // Title
  ctx.fillStyle = '#F5F1E8';
  ctx.textAlign = 'center';
  ctx.font = isA5 ? 'bold 34px Poppins, sans-serif' : 'bold 22px Poppins, sans-serif';
  ctx.fillText('NEW SITARA', w / 2, isA5 ? 76 : 56);

  ctx.fillStyle = '#F6E2A0';
  ctx.font = isA5 ? '600 20px Inter, sans-serif' : '600 13px Inter, sans-serif';
  ctx.fillText('RESTAURANT & CATERERS', w / 2, isA5 ? 114 : 82);

  // QR white box
  const qrBoxSize = isA5 ? 460 : 240;
  const qrX = (w - qrBoxSize) / 2;
  const qrY = isA5 ? 210 : 122;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(qrX, qrY, qrBoxSize, qrBoxSize);

  const count = qr.getModuleCount();
  const pad = isA5 ? 24 : 14;
  const cell = (qrBoxSize - pad * 2) / count;
  ctx.fillStyle = '#111111';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(
          Math.floor(qrX + pad + c * cell),
          Math.floor(qrY + pad + r * cell),
          Math.ceil(cell),
          Math.ceil(cell)
        );
      }
    }
  }

  // "Scan for Menu"
  ctx.fillStyle = '#D4A94B';
  ctx.font = isA5 ? 'bold 38px Poppins, sans-serif' : 'bold 22px Poppins, sans-serif';
  ctx.fillText('SCAN FOR MENU', w / 2, qrY + qrBoxSize + (isA5 ? 76 : 40));

  // Table / Label pill
  const pillW = isA5 ? 340 : 220;
  const pillH = isA5 ? 74 : 44;
  const pillX = (w - pillW) / 2;
  const pillY = qrY + qrBoxSize + (isA5 ? 115 : 54);

  ctx.fillStyle = '#8E1B3A';
  ctx.fillRect(pillX, pillY, pillW, pillH);
  ctx.strokeStyle = '#D4A94B';
  ctx.lineWidth = 3;
  ctx.strokeRect(pillX, pillY, pillW, pillH);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = isA5 ? 'bold 34px Poppins, sans-serif' : 'bold 20px Poppins, sans-serif';
  ctx.fillText(labelText, w / 2, pillY + (isA5 ? 49 : 29));

  if (isA5) {
    ctx.fillStyle = '#B6B1A6';
    ctx.font = '18px Inter, sans-serif';
    ctx.fillText('Veg & Non-Veg • Nallasopara, Mumbai', w / 2, h - 48);
  }

  return canvas;
}

export async function renderQrGeneratorPage(root) {
  clearEl(root);

  let tableCount = 10;
  let sizeMode = 'a5';
  let baseUrl = DEFAULT_BASE_URL;

  const countInput = el('input', {
    type: 'number',
    className: 'input',
    min: '1',
    max: '100',
    value: String(tableCount),
  });

  const sizeSelect = el('select', { className: 'select' }, [
    el('option', { value: 'a5', selected: true }, 'A5 Table Stand (148 × 210 mm)'),
    el('option', { value: 'sticker6x6' }, '6 × 6 cm Sticker (A4 Sheet)'),
  ]);

  const urlInput = el('input', {
    type: 'url',
    className: 'input',
    value: baseUrl,
  });

  const gridHost = el('div', {
    style: 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:14px;',
  });

  function getCardsList() {
    const cleanBase = (urlInput.value.trim() || DEFAULT_BASE_URL).replace(/\/+$/, '');
    const count = Math.max(1, Math.min(100, Number(countInput.value) || 10));
    const list = [
      { key: 'menu-only', label: 'DIGITAL MENU', url: `${cleanBase}/`, filename: 'new-sitara-menu-only.png' },
    ];
    for (let i = 1; i <= count; i++) {
      list.push({
        key: `table-${i}`,
        label: `TABLE ${i}`,
        url: `${cleanBase}/?table=${i}`,
        filename: `new-sitara-table-${i}.png`,
      });
    }
    return list;
  }

  function renderCards() {
    clearEl(gridHost);
    if (typeof window.qrcode !== 'function') {
      gridHost.appendChild(el('div', { className: 'card text-bad' }, 'QR library not loaded yet. Please refresh.'));
      return;
    }

    sizeMode = sizeSelect.value;
    const cards = getCardsList();

    for (const item of cards) {
      const canvas = renderQrCardCanvas(item.url, item.label, sizeMode);
      canvas.style.width = '100%';
      canvas.style.height = 'auto';
      canvas.style.borderRadius = '10px';

      const dlBtn = el(
        'button',
        {
          type: 'button',
          className: 'btn btn-sm btn-secondary',
          style: 'width:100%;margin-top:8px;',
          onClick: () => {
            const a = document.createElement('a');
            a.href = canvas.toDataURL('image/png');
            a.download = item.filename;
            a.click();
          },
        },
        `Download PNG`
      );

      gridHost.appendChild(
        el('div', { className: 'card', style: 'padding:12px;' }, [
          canvas,
          el('div', { className: 'text-muted', style: 'font-size:0.74rem;margin-top:6px;word-break:break-all;' }, item.url),
          dlBtn,
        ])
      );
    }
  }

  const downloadPdfBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-primary',
      onClick: () => {
        try {
          if (!window.jspdf?.jsPDF) {
            throw new Error('PDF library not loaded');
          }
          const { jsPDF } = window.jspdf;
          const cards = getCardsList();
          sizeMode = sizeSelect.value;

          if (sizeMode === 'a5') {
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
            cards.forEach((item, idx) => {
              if (idx > 0) doc.addPage('a5', 'portrait');
              const canvas = renderQrCardCanvas(item.url, item.label, 'a5');
              const imgData = canvas.toDataURL('image/png');
              doc.addImage(imgData, 'PNG', 0, 0, 148, 210);
            });
            doc.save(`new-sitara-qr-a5-${cards.length - 1}-tables.pdf`);
          } else {
            // 6x6 cm stickers on A4 (3 columns x 4 rows = 12 per page)
            const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
            const stickerSize = 60;
            const marginX = 12;
            const marginY = 14;
            const gap = 6;
            cards.forEach((item, idx) => {
              const slot = idx % 12;
              if (idx > 0 && slot === 0) doc.addPage('a4', 'portrait');
              const col = slot % 3;
              const row = Math.floor(slot / 3);
              const x = marginX + col * (stickerSize + gap);
              const y = marginY + row * (stickerSize + gap);
              const canvas = renderQrCardCanvas(item.url, item.label, 'sticker6x6');
              doc.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, stickerSize, stickerSize);
            });
            doc.save(`new-sitara-qr-stickers-6x6cm.pdf`);
          }
          showToast('Print-ready PDF downloaded!', 'success');
        } catch (err) {
          handleError(err, 'Could not generate PDF');
        }
      },
    },
    'Download Print-Ready PDF'
  );

  const generateBtn = el(
    'button',
    {
      type: 'button',
      className: 'btn btn-secondary',
      onClick: renderCards,
    },
    'Update Preview'
  );

  root.appendChild(
    el('div', { style: 'display:flex;flex-direction:column;gap:14px;' }, [
      el('div', { className: 'card' }, [
        el('div', { className: 'card-header' }, [
          el('h2', { className: 'card-title', style: 'font-size:1.2rem;' }, 'Table QR Code Generator'),
          el('a', { href: '#/menu', className: 'btn btn-sm btn-secondary' }, '← Menu Manager'),
        ]),
        el('div', { style: 'display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;align-items:end;' }, [
          el('label', { className: 'field-label' }, ['Number of Tables', countInput]),
          el('label', { className: 'field-label' }, ['Card / Sticker Size', sizeSelect]),
          el('label', { className: 'field-label' }, ['Menu Site URL', urlInput]),
        ]),
        el('div', { style: 'display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;' }, [
          generateBtn,
          downloadPdfBtn,
        ]),
      ]),
      gridHost,
    ])
  );

  renderCards();
}
