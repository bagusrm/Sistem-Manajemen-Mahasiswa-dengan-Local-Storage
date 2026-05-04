/* =========================================================
   script.js — Sistem Manajemen Data Mahasiswa
   CRUD + Validasi + Pencarian + Filter + Export + Pagination
   ========================================================= */

'use strict';

// ── KONSTANTA ──────────────────────────────────────────────
const STORAGE_KEY = 'mahasiswa_db';
const PER_PAGE    = 8;

// ── STATE ──────────────────────────────────────────────────
let allData      = [];
let filtered     = [];
let currentPage  = 1;
let deleteTarget = null;

// ── INISIALISASI ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', init);

function init() {
  // Auth guard
  if (!sessionStorage.getItem('loggedIn')) {
    window.location.href = 'index.html';
    return;
  }

  // Tampilkan nama user
  const uname = sessionStorage.getItem('username') || 'Admin';
  const display = document.getElementById('userNameDisplay');
  const avatar  = document.getElementById('userAvatar');
  if (display) display.textContent = uname.charAt(0).toUpperCase() + uname.slice(1);
  if (avatar)  avatar.textContent  = uname.charAt(0).toUpperCase();

  // Muat data dari localStorage
  allData = loadData();

  // Render awal
  updateDashboard();
  renderTable();

  // Event listeners
  bindEvents();
}

// ── LOAD / SAVE DATA ───────────────────────────────────────
function loadData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || seedData();
  } catch { return seedData(); }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(allData));
}

function seedData() {
  const today = new Date().toISOString().split('T')[0];
  const seed = [
    { nim:'2021001001', nama:'Andi Prasetyo',       jurusan:'Teknik Informatika',   semester:'5', tanggal: today },
    { nim:'2021002015', nama:'Budi Santoso',         jurusan:'Sistem Informasi',      semester:'5', tanggal: today },
    { nim:'2022003008', nama:'Citra Dewi Lestari',   jurusan:'Manajemen',             semester:'3', tanggal: today },
    { nim:'2020004022', nama:'Deni Firmansyah',      jurusan:'Teknik Elektro',        semester:'7', tanggal: today },
    { nim:'2023005031', nama:'Eka Putri Rahayu',     jurusan:'Akuntansi',             semester:'1', tanggal: today },
  ];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

// ── NAVIGASI HALAMAN ───────────────────────────────────────
function showPage(page) {
  document.getElementById('pageDashboard').style.display = page === 'dashboard' ? '' : 'none';
  document.getElementById('pageData').style.display      = page === 'data'      ? '' : 'none';

  document.getElementById('navDashboard').classList.toggle('active', page === 'dashboard');
  document.getElementById('navData').classList.toggle('active', page === 'data');

  const titles = { dashboard: 'Dashboard Utama', data: 'Data Mahasiswa' };
  document.getElementById('topbarTitle').textContent = titles[page] || '';

  if (page === 'dashboard') updateDashboard();
  if (page === 'data')      { currentPage = 1; applyFilter(); }

  return false;
}

// ── DASHBOARD STATS ────────────────────────────────────────
function updateDashboard() {
  const total    = allData.length;
  const jurusans = new Set(allData.map(m => m.jurusan)).size;
  const today    = new Date().toISOString().split('T')[0];
  const baru     = allData.filter(m => m.tanggal === today).length;

  setEl('statTotal',   total);
  setEl('statJurusan', jurusans);
  setEl('statAktif',   total);
  setEl('statBaru',    baru);

  // Tabel terbaru
  const recent  = [...allData].reverse().slice(0, 5);
  const tbody   = document.getElementById('recentBody');
  if (!tbody) return;

  if (!recent.length) {
    tbody.innerHTML = '<tr><td colspan="4"><div class="empty-state"><p>Belum ada data mahasiswa.</p></div></td></tr>';
    return;
  }

  tbody.innerHTML = recent.map(m => `
    <tr>
      <td class="td-nim">${esc(m.nim)}</td>
      <td class="td-name">${esc(m.nama)}</td>
      <td><span class="badge badge-primary">${esc(m.jurusan)}</span></td>
      <td><span class="badge badge-accent">Semester ${esc(m.semester)}</span></td>
    </tr>
  `).join('');
}

// ── FILTER & PENCARIAN ─────────────────────────────────────
function applyFilter() {
  const q = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  const j = document.getElementById('filterJurusan')?.value || '';

  filtered = allData.filter(m => {
    const matchQ = !q || m.nim.toLowerCase().includes(q) ||
                         m.nama.toLowerCase().includes(q) ||
                         m.jurusan.toLowerCase().includes(q);
    const matchJ = !j || m.jurusan === j;
    return matchQ && matchJ;
  });

  const total = filtered.length;
  const sub   = document.getElementById('tableSubtitle');
  if (sub) sub.textContent = `Menampilkan ${total} dari ${allData.length} data`;

  renderTable();
}

// ── RENDER TABEL ───────────────────────────────────────────
function renderTable() {
  const tbody = document.getElementById('dataBody');
  if (!tbody) return;

  const src    = filtered.length || document.getElementById('searchInput')?.value || document.getElementById('filterJurusan')?.value
                 ? filtered : allData;
  filtered = src; // keep consistent

  const total  = src.length;
  const pages  = Math.ceil(total / PER_PAGE) || 1;
  if (currentPage > pages) currentPage = pages;

  const start  = (currentPage - 1) * PER_PAGE;
  const slice  = src.slice(start, start + PER_PAGE);

  if (!slice.length) {
    tbody.innerHTML = `
      <tr><td colspan="6">
        <div class="empty-state">
          <svg class="empty-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.5">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <p>Data tidak ditemukan. Coba kata kunci berbeda.</p>
        </div>
      </td></tr>`;
    document.getElementById('paginationArea').style.display = 'none';
    return;
  }

  tbody.innerHTML = slice.map((m, i) => `
    <tr>
      <td style="color:var(--text-muted); font-size:12px;">${start + i + 1}</td>
      <td class="td-nim">${esc(m.nim)}</td>
      <td class="td-name">${esc(m.nama)}</td>
      <td><span class="badge badge-primary">${esc(m.jurusan)}</span></td>
      <td><span class="badge badge-accent">Semester ${esc(m.semester)}</span></td>
      <td>
        <div class="action-buttons" style="justify-content:center;">
          <button class="btn btn-outline btn-sm" onclick="openEditModal(${allData.indexOf(m)})" title="Edit">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/></svg>
            Edit
          </button>
          <button class="btn btn-danger btn-sm" onclick="confirmDelete(${allData.indexOf(m)})" title="Hapus">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>
            Hapus
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  // Pagination
  renderPagination(total, pages);
}

function renderPagination(total, pages) {
  const area = document.getElementById('paginationArea');
  const info = document.getElementById('paginationInfo');
  const ctrl = document.getElementById('paginationControls');
  if (!area) return;

  if (total <= PER_PAGE) {
    area.style.display = 'none';
    return;
  }

  area.style.display = 'flex';
  const start = (currentPage - 1) * PER_PAGE + 1;
  const end   = Math.min(currentPage * PER_PAGE, total);
  info.textContent = `Menampilkan ${start}–${end} dari ${total} data`;

  let html = `<button class="page-btn" onclick="goPage(${currentPage-1})" ${currentPage===1?'disabled':''}>
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg>
  </button>`;

  for (let p = 1; p <= pages; p++) {
    if (pages <= 7 || p === 1 || p === pages || Math.abs(p - currentPage) <= 1) {
      html += `<button class="page-btn ${p===currentPage?'active':''}" onclick="goPage(${p})">${p}</button>`;
    } else if (Math.abs(p - currentPage) === 2) {
      html += `<button class="page-btn" disabled>...</button>`;
    }
  }

  html += `<button class="page-btn" onclick="goPage(${currentPage+1})" ${currentPage===pages?'disabled':''}>
    <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg>
  </button>`;

  ctrl.innerHTML = html;
}

function goPage(p) {
  const pages = Math.ceil(filtered.length / PER_PAGE) || 1;
  if (p < 1 || p > pages) return;
  currentPage = p;
  renderTable();
}

// ── MODAL ──────────────────────────────────────────────────
function openAddModal() {
  clearForm();
  document.getElementById('modalTitle').textContent = 'Tambah Data Mahasiswa';
  document.getElementById('editIndex').value = '';
  document.getElementById('modalOverlay').classList.add('active');
  document.getElementById('fieldNim').focus();
}

function openEditModal(idx) {
  const m = allData[idx];
  if (!m) return;
  clearForm();
  document.getElementById('modalTitle').textContent = 'Edit Data Mahasiswa';
  document.getElementById('editIndex').value   = idx;
  document.getElementById('fieldNim').value    = m.nim;
  document.getElementById('fieldNama').value   = m.nama;
  document.getElementById('fieldJurusan').value= m.jurusan;
  document.getElementById('fieldSemester').value= m.semester;
  document.getElementById('modalOverlay').classList.add('active');
  document.getElementById('fieldNama').focus();
}

function closeModal() {
  document.getElementById('modalOverlay').classList.remove('active');
}

function clearForm() {
  ['fieldNim','fieldNama','fieldJurusan','fieldSemester'].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.classList.remove('is-invalid'); }
  });
  ['errNim','errNama','errJurusan','errSemester'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('show');
  });
}

// ── SIMPAN DATA ────────────────────────────────────────────
function saveForm() {
  const nim      = document.getElementById('fieldNim').value.trim();
  const nama     = document.getElementById('fieldNama').value.trim();
  const jurusan  = document.getElementById('fieldJurusan').value;
  const semester = document.getElementById('fieldSemester').value;
  const editIdx  = document.getElementById('editIndex').value;

  let valid = true;

  // Validasi NIM
  setFieldError('fieldNim', 'errNim', !nim || nim.length < 8, 'NIM wajib diisi (minimal 8 karakter).');
  if (!nim || nim.length < 8) valid = false;

  // Cek NIM duplikat
  if (nim && nim.length >= 8) {
    const dupIdx = allData.findIndex(m => m.nim === nim);
    if (dupIdx !== -1 && String(dupIdx) !== String(editIdx)) {
      setFieldError('fieldNim', 'errNim', true, 'NIM sudah terdaftar dalam sistem.');
      valid = false;
    }
  }

  setFieldError('fieldNama', 'errNama', !nama || nama.length < 3, 'Nama lengkap wajib diisi (minimal 3 karakter).');
  if (!nama || nama.length < 3) valid = false;

  setFieldError('fieldJurusan', 'errJurusan', !jurusan, 'Jurusan wajib dipilih.');
  if (!jurusan) valid = false;

  setFieldError('fieldSemester', 'errSemester', !semester, 'Semester wajib dipilih.');
  if (!semester) valid = false;

  if (!valid) return;

  const today = new Date().toISOString().split('T')[0];

  if (editIdx !== '') {
    allData[parseInt(editIdx)] = { nim, nama, jurusan, semester, tanggal: allData[parseInt(editIdx)].tanggal || today };
    showToast('Data mahasiswa berhasil diperbarui.', 'success');
  } else {
    allData.push({ nim, nama, jurusan, semester, tanggal: today });
    showToast('Data mahasiswa berhasil ditambahkan.', 'success');
  }

  saveData();
  closeModal();
  filtered = [...allData];
  applyFilter();
  updateDashboard();
}

function setFieldError(fieldId, errId, hasError, message) {
  const field = document.getElementById(fieldId);
  const err   = document.getElementById(errId);
  if (!field || !err) return;
  field.classList.toggle('is-invalid', hasError);
  err.classList.toggle('show', hasError);
  if (hasError) err.textContent = message;
}

// ── HAPUS DATA ─────────────────────────────────────────────
function confirmDelete(idx) {
  deleteTarget = idx;
  document.getElementById('confirmName').textContent = allData[idx]?.nama || '';
  document.getElementById('confirmOverlay').classList.add('active');
}

function closeConfirm() {
  document.getElementById('confirmOverlay').classList.remove('active');
  deleteTarget = null;
}

function doDelete() {
  if (deleteTarget === null) return;
  const nama = allData[deleteTarget]?.nama;
  allData.splice(deleteTarget, 1);
  saveData();
  filtered = [...allData];
  closeConfirm();
  applyFilter();
  updateDashboard();
  showToast(`Data "${nama}" berhasil dihapus.`, 'danger');
}

// ── EXPORT CSV ─────────────────────────────────────────────
function exportCSV() {
  if (!allData.length) { showToast('Tidak ada data untuk diekspor.', 'warning'); return; }
  const headers = ['NIM','Nama Lengkap','Jurusan','Semester'];
  const rows    = allData.map(m => [m.nim, m.nama, m.jurusan, `Semester ${m.semester}`]);
  const csv     = [headers, ...rows].map(r => r.map(c => `"${c}"`).join(',')).join('\n');
  const blob    = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url     = URL.createObjectURL(blob);
  const a       = document.createElement('a');
  a.href = url;
  a.download = `data_mahasiswa_${new Date().toISOString().split('T')[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('Data berhasil diekspor ke CSV.', 'success');
}

// ── LOGOUT ─────────────────────────────────────────────────
function doLogout() {
  sessionStorage.clear();
  window.location.href = 'index.html';
}

// ── TOAST ──────────────────────────────────────────────────
function showToast(msg, type = 'success') {
  const icons = {
    success: '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>',
    danger:  '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/></svg>',
    warning: '<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>',
  };
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `${icons[type] || ''}<span>${esc(msg)}</span>`;
  const container = document.getElementById('toastContainer');
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(24px)'; el.style.transition = 'all 0.3s'; setTimeout(() => el.remove(), 300); }, 3200);
}

// ── EVENT BINDING ──────────────────────────────────────────
function bindEvents() {
  // Modal simpan
  document.getElementById('btnSimpan')?.addEventListener('click', saveForm);

  // Modal tutup
  document.getElementById('modalCloseBtn')?.addEventListener('click', closeModal);
  document.getElementById('btnBatalModal')?.addEventListener('click', closeModal);

  // Konfirmasi hapus
  document.getElementById('confirmCloseBtn')?.addEventListener('click', closeConfirm);
  document.getElementById('btnBatalHapus')?.addEventListener('click', closeConfirm);
  document.getElementById('btnKonfirmasiHapus')?.addEventListener('click', doDelete);

  // Click luar modal
  document.getElementById('modalOverlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById('confirmOverlay')?.addEventListener('click', e => {
    if (e.target === e.currentTarget) closeConfirm();
  });

  // Search & filter
  let searchTimer;
  document.getElementById('searchInput')?.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { currentPage = 1; applyFilter(); }, 280);
  });

  document.getElementById('filterJurusan')?.addEventListener('change', () => {
    currentPage = 1;
    applyFilter();
  });

  // Enter di form modal
  document.getElementById('formMahasiswa')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); saveForm(); }
  });

  // ESC tutup modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeModal();
      closeConfirm();
    }
  });
}

// ── HELPER ─────────────────────────────────────────────────
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function esc(str) {
  return String(str)
    .replace(/&/g,'&amp;')
    .replace(/</g,'&lt;')
    .replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;')
    .replace(/'/g,'&#039;');
}

// ── INIT FILTERED ──────────────────────────────────────────
filtered = [...allData];
