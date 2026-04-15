'use strict';

/* ═══════════════════════════════════════════════════════════
   CertGen — app.js
═══════════════════════════════════════════════════════════ */

// ── State ───────────────────────────────────────────────────
let events       = [];
let selectedId   = null;
let csvNames     = [];        // parsed from modal CSV upload
let logoDataURL  = null;      // base64 from modal logo upload
let isGenerating = false;
let pendingDelete = false;

// ── Storage ─────────────────────────────────────────────────
const STORAGE_KEY = 'certgen_v1';

function loadEvents() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    events = raw ? JSON.parse(raw) : [];
  } catch { events = []; }
}

function persistEvents() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
}

// ── Seed dummy data (only on first load) ────────────────────
const SEED = [
  {
    id: 'seed-1',
    name: 'React Summit 2026',
    description: 'The world\'s largest React conference, featuring keynotes, workshops, and networking with the global React community.',
    startDate: '2026-03-15',
    endDate:   '2026-03-17',
    certTitle: 'Participation',
    organizerName: 'TechOrg Foundation',
    logo: null,
    participants: [
      'Alice Johnson', 'Bob Martinez', 'Carol White', 'David Kim',
      'Emma Thompson', 'Frank Lee', 'Grace Chen', 'Henry Wilson',
      'Isabella Davis', 'James Brown', 'Karen Taylor', 'Liam Anderson',
      'Mia Jackson', 'Noah Harris', 'Olivia Martin', 'Paul Garcia',
      'Quinn Robinson', 'Rachel Lewis', 'Samuel Walker', 'Tara Hall',
    ],
    createdAt: Date.now() - 86400000 * 5,
  },
  {
    id: 'seed-2',
    name: 'PyCon India 2026',
    description: 'Annual Python conference for the Indian developer community — talks, sprints, and open-source collaboration.',
    startDate: '2026-01-20',
    endDate:   '2026-01-22',
    certTitle: 'Achievement',
    organizerName: 'Python India Society',
    logo: null,
    participants: [
      'Aarav Patel', 'Bhavna Sharma', 'Chirag Mehta', 'Divya Nair',
      'Eshan Gupta', 'Fatima Sheikh', 'Girish Kumar', 'Harpreet Singh',
      'Isha Verma', 'Jai Agarwal',
    ],
    createdAt: Date.now() - 86400000 * 30,
  },
  {
    id: 'seed-3',
    name: 'UX Design Bootcamp',
    description: 'An intensive 3-day bootcamp covering user research, prototyping, and Figma mastery.',
    startDate: '2025-11-10',
    endDate:   '2025-11-12',
    certTitle: 'Completion',
    organizerName: 'Design Lab Co.',
    logo: null,
    participants: [
      'Amber Cole', 'Blake Foster', 'Casey Morgan', 'Dana Price',
      'Evan Scott', 'Fiona Green',
    ],
    createdAt: Date.now() - 86400000 * 90,
  },
];

function seedIfEmpty() {
  if (events.length === 0) {
    events = SEED;
    persistEvents();
  }
}

// ── Date helpers ─────────────────────────────────────────────
function fmt(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric'
  });
}

function fmtRange(s, e) {
  if (!s) return '';
  if (s === e) return fmt(s);
  // If same year, omit year from start
  const [sy] = s.split('-');
  const [ey] = e.split('-');
  if (sy === ey) {
    const [, sm, sd] = s.split('-').map(Number);
    const start = new Date(+sy, sm - 1, sd).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${start} – ${fmt(e)}`;
  }
  return `${fmt(s)} – ${fmt(e)}`;
}

// ── HTML escape ──────────────────────────────────────────────
function esc(str) {
  const d = document.createElement('div');
  d.textContent = String(str);
  return d.innerHTML;
}

/* ═══════════════════════════════════════════════════════════
   RENDER — SIDEBAR
═══════════════════════════════════════════════════════════ */
function renderSidebar() {
  const list = document.getElementById('events-list');

  if (events.length === 0) {
    list.innerHTML = `<div class="no-events-msg">No events yet.<br>Click <b>+ New</b> to create one.</div>`;
    return;
  }

  const sorted = [...events].sort((a, b) => b.createdAt - a.createdAt);
  list.innerHTML = sorted.map(e => `
    <div class="event-card ${e.id === selectedId ? 'active' : ''}"
         onclick="selectEvent('${e.id}')">
      <div class="ec-name">${esc(e.name)}</div>
      <div class="ec-meta">
        <span class="ec-date">${fmtRange(e.startDate, e.endDate)}</span>
        <span class="ec-count">${e.participants.length} ppl</span>
      </div>
    </div>
  `).join('');
}

/* ═══════════════════════════════════════════════════════════
   RENDER — MAIN PANEL
═══════════════════════════════════════════════════════════ */
function renderMain() {
  const empty  = document.getElementById('empty-state');
  const detail = document.getElementById('event-detail');

  if (!selectedId) {
    empty.classList.remove('hidden');
    detail.classList.add('hidden');
    return;
  }
  const ev = events.find(e => e.id === selectedId);
  if (!ev) {
    selectedId = null;
    empty.classList.remove('hidden');
    detail.classList.add('hidden');
    return;
  }
  empty.classList.add('hidden');
  detail.classList.remove('hidden');
  renderDetail(ev);
}

function renderDetail(ev) {
  const detail = document.getElementById('event-detail');

  const logoHTML = ev.logo
    ? `<img class="org-logo" src="${ev.logo}" alt="Logo">`
    : `<div class="org-logo-placeholder">🏢</div>`;

  const descHTML = ev.description
    ? `<p class="detail-desc">${esc(ev.description)}</p>`
    : '';

  const delBar = pendingDelete ? `
    <div class="del-confirm-bar">
      <span class="del-confirm-text">Delete "${esc(ev.name)}" and all its certificates?</span>
      <button class="btn-del-cancel"  onclick="cancelDelete()">Cancel</button>
      <button class="btn-del-confirm" onclick="confirmDelete()">Yes, Delete</button>
    </div>` : '';

  detail.innerHTML = `
    ${delBar}

    <div class="detail-header">
      <h1 class="detail-name">${esc(ev.name)}</h1>
      <button class="btn-trash" onclick="startDelete()" title="Delete event">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none"
             stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="3 6 5 6 21 6"/>
          <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
          <path d="M10 11v6M14 11v6"/>
          <path d="M9 6V4h6v2"/>
        </svg>
      </button>
    </div>

    <div class="detail-badges">
      <span class="badge badge-date">📅 ${esc(fmtRange(ev.startDate, ev.endDate))}</span>
      <span class="badge badge-cert">🏅 Certificate of ${esc(ev.certTitle)}</span>
    </div>

    ${descHTML}

    <div class="organizer-card">
      ${logoHTML}
      <div>
        <div class="org-label">Organized by</div>
        <div class="org-name">${esc(ev.organizerName)}</div>
      </div>
    </div>

    <div class="participants-section">
      <div class="section-label">
        Participants
        <span class="section-count">${ev.participants.length}</span>
      </div>
      <div class="participants-grid">
        ${ev.participants.map(n => `<div class="p-chip">${esc(n)}</div>`).join('')}
      </div>
    </div>

    <div class="generate-bar">
      <button class="btn-generate" id="btn-generate" onclick="startGeneration()">
        ⬇&nbsp; Generate &amp; Download All (${ev.participants.length})
      </button>
      <span class="gen-progress" id="gen-progress"></span>
    </div>
  `;
}

/* ═══════════════════════════════════════════════════════════
   SELECT / DELETE
═══════════════════════════════════════════════════════════ */
function selectEvent(id) {
  selectedId   = id;
  pendingDelete = false;
  renderSidebar();
  renderMain();
  // Close mobile sidebar
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('mobile-overlay').classList.remove('open');
}

function startDelete() {
  pendingDelete = true;
  renderDetail(events.find(e => e.id === selectedId));
}
function cancelDelete() {
  pendingDelete = false;
  renderDetail(events.find(e => e.id === selectedId));
}
function confirmDelete() {
  events       = events.filter(e => e.id !== selectedId);
  selectedId   = null;
  pendingDelete = false;
  persistEvents();
  renderSidebar();
  renderMain();
}

/* ═══════════════════════════════════════════════════════════
   MODAL — OPEN / CLOSE
═══════════════════════════════════════════════════════════ */
function openModal() {
  resetForm();
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.body.style.overflow = 'hidden';
  setTimeout(() => document.getElementById('inp-name').focus(), 60);
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  document.body.style.overflow = '';
  resetForm();
}

function resetForm() {
  document.getElementById('event-form').reset();
  document.getElementById('inp-cert-title').value = 'Participation';
  csvNames    = [];
  logoDataURL = null;
  document.getElementById('csv-preview').classList.add('hidden');
  document.getElementById('csv-preview').innerHTML = '';
  document.getElementById('logo-preview-wrap').classList.add('hidden');
  document.getElementById('logo-preview').src = '';
  document.querySelectorAll('.form-error').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.form-input, .form-textarea').forEach(el => el.classList.remove('err'));
}

/* ── Form submit ─────────────────────────────────────────── */
document.getElementById('event-form').addEventListener('submit', function (e) {
  e.preventDefault();
  if (!validateForm()) return;

  const newEv = {
    id:            crypto.randomUUID(),
    name:          document.getElementById('inp-name').value.trim(),
    description:   document.getElementById('inp-desc').value.trim(),
    startDate:     document.getElementById('inp-start').value,
    endDate:       document.getElementById('inp-end').value,
    certTitle:     document.getElementById('inp-cert-title').value.trim() || 'Participation',
    organizerName: document.getElementById('inp-organizer').value.trim(),
    logo:          logoDataURL,
    participants:  csvNames,
    createdAt:     Date.now(),
  };

  events.unshift(newEv);
  persistEvents();
  selectedId = newEv.id;
  closeModal();
  renderSidebar();
  renderMain();
});

function validateForm() {
  let ok = true;
  const fields = [
    { id: 'inp-name',       errId: 'err-name'       },
    { id: 'inp-start',      errId: 'err-start'      },
    { id: 'inp-end',        errId: 'err-end'        },
    { id: 'inp-cert-title', errId: 'err-cert-title' },
    { id: 'inp-organizer',  errId: 'err-organizer'  },
  ];
  fields.forEach(({ id, errId }) => {
    const inp = document.getElementById(id);
    const err = document.getElementById(errId);
    if (!inp.value.trim()) {
      inp.classList.add('err');
      err.classList.remove('hidden');
      ok = false;
    } else {
      inp.classList.remove('err');
      err.classList.add('hidden');
    }
  });
  // End date must not be before start date
  const startVal = document.getElementById('inp-start').value;
  const endVal   = document.getElementById('inp-end').value;
  if (startVal && endVal && endVal < startVal) {
    const endInp = document.getElementById('inp-end');
    const endErr = document.getElementById('err-end');
    endInp.classList.add('err');
    endErr.textContent = 'End date cannot be before start date';
    endErr.classList.remove('hidden');
    ok = false;
  }

  const csvErr = document.getElementById('err-csv');
  if (csvNames.length === 0) { csvErr.classList.remove('hidden'); ok = false; }
  else                        { csvErr.classList.add('hidden'); }
  return ok;
}

/* ── CSV handling ────────────────────────────────────────── */
document.getElementById('inp-csv').addEventListener('change', function () {
  if (this.files[0]) handleCSVFile(this.files[0]);
});

function handleCSVFile(file) {
  Papa.parse(file, {
    skipEmptyLines: true,
    complete(results) {
      const names = results.data
        .map(row => (row[0] || '').trim())
        .filter(Boolean);
      csvNames = [...new Set(names)];
      renderCSVPreview();
    }
  });
}

function renderCSVPreview() {
  const box = document.getElementById('csv-preview');
  if (csvNames.length === 0) { box.classList.add('hidden'); return; }

  const shown = csvNames.slice(0, 24);
  const extra = csvNames.length - shown.length;
  box.innerHTML = `
    <div class="csv-count">✓ ${csvNames.length} participant${csvNames.length !== 1 ? 's' : ''} found</div>
    <div class="csv-names">
      ${shown.map(n => `<span class="csv-tag">${esc(n)}</span>`).join('')}
      ${extra > 0 ? `<span class="csv-tag">+${extra} more</span>` : ''}
    </div>`;
  box.classList.remove('hidden');
  document.getElementById('err-csv').classList.add('hidden');
}

/* ── Logo handling ───────────────────────────────────────── */
document.getElementById('inp-logo').addEventListener('change', function () {
  if (this.files[0]) handleLogoFile(this.files[0]);
});

function handleLogoFile(file) {
  const reader = new FileReader();
  reader.onload = e => {
    logoDataURL = e.target.result;
    document.getElementById('logo-preview').src = logoDataURL;
    document.getElementById('logo-preview-wrap').classList.remove('hidden');
  };
  reader.readAsDataURL(file);
}

document.getElementById('btn-remove-logo').addEventListener('click', () => {
  logoDataURL = null;
  document.getElementById('logo-preview').src = '';
  document.getElementById('logo-preview-wrap').classList.add('hidden');
  document.getElementById('inp-logo').value = '';
});

/* ── Drag & drop ─────────────────────────────────────────── */
['csv-drop', 'logo-drop'].forEach(id => {
  const zone = document.getElementById(id);
  zone.addEventListener('dragover',  e => { e.preventDefault(); zone.classList.add('drag-over'); });
  zone.addEventListener('dragleave', ()  => zone.classList.remove('drag-over'));
  zone.addEventListener('drop', e => {
    e.preventDefault();
    zone.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (!file) return;
    if (id === 'csv-drop')  handleCSVFile(file);
    else                     handleLogoFile(file);
  });
});

/* ═══════════════════════════════════════════════════════════
   CERTIFICATE GENERATION
═══════════════════════════════════════════════════════════ */
function setCertData(ev, name) {
  document.getElementById('cert-title-el').textContent = ev.certTitle.toUpperCase();
  document.getElementById('cert-event-el').textContent = ev.name;
  document.getElementById('cert-dates-el').textContent = fmtRange(ev.startDate, ev.endDate);
  document.getElementById('cert-org-el').textContent   = ev.organizerName;

  // Participant name + dynamic font size
  const nameEl = document.getElementById('cert-name-el');
  nameEl.textContent = name;
  const len = name.length;
  nameEl.style.fontSize = len > 40 ? '28px' : len > 30 ? '34px' : len > 22 ? '40px' : '46px';

  // Logo
  const logoImg = document.getElementById('cert-logo-img');
  if (ev.logo) {
    logoImg.src = ev.logo;
    logoImg.classList.remove('hidden');
  } else {
    logoImg.classList.add('hidden');
    logoImg.src = '';
  }
}

async function startGeneration() {
  if (isGenerating) return;
  const ev = events.find(e => e.id === selectedId);
  if (!ev) return;

  isGenerating = true;
  const btn  = document.getElementById('btn-generate');
  const prog = document.getElementById('gen-progress');

  btn.disabled = true;
  btn.innerHTML = `<div class="spinner"></div> Preparing…`;
  prog.textContent = '';

  try {
    // Wait for fonts
    await document.fonts.ready;

    const zip   = new JSZip();
    const total = ev.participants.length;

    for (let i = 0; i < total; i++) {
      const name = ev.participants[i];

      // Update certificate DOM
      setCertData(ev, name);

      // Let the browser paint
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

      // Capture
      const certEl = document.getElementById('certificate');
      const canvas = await html2canvas(certEl, {
        scale:           2,
        useCORS:         true,
        logging:         false,
        backgroundColor: '#FFFEF7',
        windowWidth:     1122,
        windowHeight:    794,
      });

      // Build PDF
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit:        'px',
        format:      [1122, 794],
        hotfixes:    ['px_scaling'],
      });
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 1122, 794);

      // Add to ZIP
      const safe = name.replace(/[^a-z0-9 ]/gi, '').trim().replace(/\s+/g, '_') || `participant_${i + 1}`;
      zip.file(`${safe}_certificate.pdf`, pdf.output('arraybuffer'));

      btn.innerHTML = `<div class="spinner"></div> Generating ${i + 1} / ${total}…`;
    }

    // Compress & download
    btn.innerHTML = `<div class="spinner"></div> Zipping…`;
    const blob    = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 6 } });
    const zipName = ev.name.replace(/[^a-z0-9 ]/gi, '').trim().replace(/\s+/g, '_') || 'certificates';
    saveAs(blob, `${zipName}_certificates.zip`);

    btn.disabled     = false;
    btn.innerHTML    = `✓ Downloaded!`;
    prog.textContent = `${total} certificate${total !== 1 ? 's' : ''} saved`;

    setTimeout(() => {
      btn.innerHTML    = `⬇&nbsp; Generate &amp; Download All (${total})`;
      prog.textContent = '';
    }, 5000);

  } catch (err) {
    console.error('Generation error:', err);
    const ev2 = events.find(e => e.id === selectedId);
    btn.disabled  = false;
    btn.innerHTML = `⬇&nbsp; Generate &amp; Download All (${ev2 ? ev2.participants.length : ''})`;
    prog.textContent = '⚠ Something went wrong — please try again';
    setTimeout(() => { prog.textContent = ''; }, 5000);
  } finally {
    isGenerating = false;
  }
}

/* ═══════════════════════════════════════════════════════════
   WIRING — buttons & keyboard
═══════════════════════════════════════════════════════════ */
document.getElementById('btn-new-event').addEventListener('click',    openModal);
document.getElementById('btn-empty-create').addEventListener('click', openModal);
document.getElementById('btn-mobile-new').addEventListener('click',   openModal);
document.getElementById('btn-close-modal').addEventListener('click',  closeModal);
document.getElementById('btn-cancel-modal').addEventListener('click', closeModal);

// Click outside modal to close
document.getElementById('modal-overlay').addEventListener('click', function (e) {
  if (e.target === this) closeModal();
});

// Esc to close modal
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !document.getElementById('modal-overlay').classList.contains('hidden')) {
    closeModal();
  }
});

// Mobile sidebar toggle
document.getElementById('btn-menu').addEventListener('click', () => {
  document.getElementById('sidebar').classList.toggle('open');
  document.getElementById('mobile-overlay').classList.toggle('open');
});
document.getElementById('mobile-overlay').addEventListener('click', () => {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('mobile-overlay').classList.remove('open');
});

/* ═══════════════════════════════════════════════════════════
   INIT
═══════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  loadEvents();
  seedIfEmpty();
  // Auto-select the most recent event so the screen isn't blank
  if (events.length > 0) {
    const sorted = [...events].sort((a, b) => b.createdAt - a.createdAt);
    selectedId = sorted[0].id;
  }
  renderSidebar();
  renderMain();
});
