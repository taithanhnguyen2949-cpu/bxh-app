'use strict';

/* =========================================================
   BXH Cá Nhân - toàn bộ logic ứng dụng
   Lưu dữ liệu bằng IndexedDB (không dùng localStorage).
   ========================================================= */

const DB_NAME = 'bxh-db';
const DB_VERSION = 1;
const CATEGORIES = ['Phim lẻ', 'Phim bộ', 'Truyện tranh', 'Truyện chữ'];
const STATUSES = ['Đang xem/đọc', 'Đã hoàn thành'];
const CRITERIA = [
  { key: 'a', label: 'Cuốn hút & Cốt truyện' },
  { key: 'b', label: 'Nhân vật & Cảm xúc' },
  { key: 'c', label: 'Đọng lại sau khi kết thúc' }
];
const MAX_IMG_BYTES = 300 * 1024;          // ảnh bìa tối đa 300KB
const BACKUP_WARN_MS = 7 * 24 * 3600 * 1000; // quá 7 ngày chưa sao lưu thì nhắc

// Ảnh bìa mặc định (SVG nhúng sẵn, không cần mạng)
const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="300" viewBox="0 0 200 300">' +
  '<rect width="200" height="300" fill="#394056"/>' +
  '<text x="100" y="165" font-size="64" text-anchor="middle">🎬</text></svg>'
);

let db = null;
let items = [];
let meta = {};
let editingId = null;
let coverData = '';
let importFileText = '';
let confirmResolve = null;
let toastTimer = null;

const $ = (id) => document.getElementById(id);

/* ---------- IndexedDB ---------- */
function openDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('items')) d.createObjectStore('items', { keyPath: 'id' });
      if (!d.objectStoreNames.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const txDone = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
const dbGetAll = (s) => reqP(db.transaction(s).objectStore(s).getAll());
const dbPut = (s, v) => reqP(db.transaction(s, 'readwrite').objectStore(s).put(v));
const dbDelete = (s, k) => reqP(db.transaction(s, 'readwrite').objectStore(s).delete(k));
const getMeta = (k) => reqP(db.transaction('meta').objectStore('meta').get(k)).then((r) => (r ? r.value : undefined));
const setMeta = (k, v) => dbPut('meta', { key: k, value: v });

/* ---------- Tiện ích ---------- */
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// Bỏ dấu tiếng Việt để tìm kiếm "không dấu" vẫn ra
const norm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

// Điểm hợp lệ: 1–10, bước 0.5
function clampScore(v) {
  v = parseFloat(v);
  if (isNaN(v)) return 5;
  return Math.min(10, Math.max(1, Math.round(v * 2) / 2));
}
// Trung bình làm tròn 1 chữ số thập phân (cộng 1e-9 để tránh sai số số thực)
function calcAvg(s) {
  return Math.round(((s.a + s.b + s.c) / 3 + 1e-9) * 10) / 10;
}
function showToast(msg) {
  const t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}
function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function fillSelect(sel, list, firstLabel) {
  sel.textContent = '';
  if (firstLabel) { const o = el('option', '', firstLabel); o.value = ''; sel.appendChild(o); }
  list.forEach((x) => { const o = el('option', '', x); o.value = x; sel.appendChild(o); });
}

/* ---------- Cửa sổ nổi ---------- */
function showModal(id) { $(id).hidden = false; document.body.classList.add('modal-open'); }
function hideModal(id) {
  $(id).hidden = true;
  if (!document.querySelector('.modal:not([hidden])')) document.body.classList.remove('modal-open');
}
function confirmBox(msg, okLabel) {
  return new Promise((resolve) => {
    $('confirmMsg').textContent = msg;
    $('confirmOk').textContent = okLabel || 'Đồng ý';
    confirmResolve = resolve;
    showModal('modalConfirm');
  });
}
function closeConfirm(value) {
  hideModal('modalConfirm');
  if (confirmResolve) { const r = confirmResolve; confirmResolve = null; r(value); }
}

/* ---------- Giao diện sáng / tối ---------- */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  $('btnTheme').textContent = theme === 'dark' ? '☀️' : '🌙';
  const m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', theme === 'dark' ? '#0f1115' : '#f3f4f8');
}
async function toggleTheme() {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  meta.theme = next;
  try { await setMeta('theme', next); } catch (e) { /* không lưu được cũng không sao */ }
}

/* ---------- Nén ảnh xuống ≤300KB bằng canvas ---------- */
function fileToImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Không đọc được ảnh này, hãy thử ảnh khác.')); };
    img.src = url;
  });
}
async function compressImage(file) {
  const img = await fileToImage(file);
  let maxSide = 900;
  let quality = 0.85;
  for (let i = 0; i < 24; i++) {
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';            // nền trắng cho ảnh PNG trong suốt
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const data = canvas.toDataURL('image/jpeg', quality);
    const bytes = Math.floor((data.length - data.indexOf(',') - 1) * 3 / 4);
    if (bytes <= MAX_IMG_BYTES) return data;
    // Giảm chất lượng trước, hết mức thì thu nhỏ kích thước
    if (quality > 0.55) quality -= 0.1; else maxSide = Math.round(maxSide * 0.8);
  }
  throw new Error('Không nén được ảnh xuống ≤300KB, hãy chọn ảnh khác.');
}

/* ---------- Form thêm / sửa ---------- */
function setCover(value) {
  coverData = value || '';
  $('fUrl').value = coverData && !coverData.startsWith('data:') ? coverData : '';
  $('coverPreview').src = coverData || PLACEHOLDER;
}
function setScore(key, v) {
  const k = key.toUpperCase();
  $('range' + k).value = v;
  $('num' + k).value = v;
}
function getScores() {
  const s = {};
  CRITERIA.forEach((c) => { s[c.key] = clampScore($('num' + c.key.toUpperCase()).value); });
  return s;
}
function updateAvg() {
  $('avgPreview').textContent = calcAvg(getScores()).toFixed(1);
}
function openForm(item) {
  editingId = item ? item.id : null;
  $('formTitle').textContent = item ? 'Sửa mục' : 'Thêm mục mới';
  $('fTitle').value = item ? item.title : '';
  $('fCategory').value = item ? item.category : CATEGORIES[0];
  $('fStatus').value = item ? item.status : STATUSES[0];
  setCover(item ? item.cover : '');
  CRITERIA.forEach((c) => setScore(c.key, item ? item.scores[c.key] : 5));
  $('fComment').value = item ? item.comment : '';
  $('fError').textContent = '';
  updateAvg();
  showModal('modalForm');
}
async function saveForm() {
  const title = $('fTitle').value.trim();
  if (!title) {
    $('fError').textContent = 'Vui lòng nhập tên phim/truyện.';
    $('fTitle').focus();
    return;
  }
  const scores = getScores();
  const old = editingId ? items.find((i) => i.id === editingId) : null;
  const now = Date.now();
  let cover = coverData;
  if (cover && !cover.startsWith('data:') && !/^https?:\/\//i.test(cover)) cover = ''; // URL không hợp lệ thì bỏ
  const item = {
    id: old ? old.id : newId(),
    title,
    category: $('fCategory').value,
    status: $('fStatus').value,
    cover,
    scores,
    avg: calcAvg(scores),
    comment: $('fComment').value.trim(),
    createdAt: old ? old.createdAt : now,
    updatedAt: now
  };
  try {
    await dbPut('items', item);   // tự động lưu ngay mỗi lần bấm Lưu
  } catch (e) {
    $('fError').textContent = 'Không lưu được: ' + (e && e.message ? e.message : 'lỗi bộ nhớ');
    return;
  }
  if (old) items[items.indexOf(old)] = item; else items.push(item);
  hideModal('modalForm');
  render();
  updateBanner();
  showToast(old ? 'Đã cập nhật' : 'Đã thêm mới');
}
async function deleteItem(item) {
  const ok = await confirmBox('Xóa “' + item.title + '”? Không thể hoàn tác.', 'Xóa');
  if (!ok) return;
  try {
    await dbDelete('items', item.id);
    items = items.filter((i) => i.id !== item.id);
    render();
    updateBanner();
    showToast('Đã xóa');
  } catch (e) {
    showToast('Không xóa được');
  }
}

/* ---------- Vẽ bảng xếp hạng ---------- */
function render() {
  // Sắp xếp theo điểm TB giảm dần (điểm làm tròn trước, rồi tới điểm chính xác, rồi tên)
  const exact = (it) => (it.scores.a + it.scores.b + it.scores.c) / 3;
  const ranked = items.slice().sort((x, y) =>
    (y.avg - x.avg) || (exact(y) - exact(x)) || x.title.localeCompare(y.title, 'vi'));
  // Hạng: cùng điểm thì cùng hạng. Hạng tính trên toàn bộ danh sách, không đổi khi lọc.
  const rankOf = new Map();
  ranked.forEach((it, i) => {
    rankOf.set(it.id, i > 0 && it.avg === ranked[i - 1].avg ? rankOf.get(ranked[i - 1].id) : i + 1);
  });

  const q = norm($('search').value.trim());
  const fc = $('filterCategory').value;
  const fs = $('filterStatus').value;
  const shown = ranked.filter((it) =>
    (!q || norm(it.title).includes(q)) && (!fc || it.category === fc) && (!fs || it.status === fs));

  const list = $('list');
  list.textContent = '';
  shown.forEach((it) => list.appendChild(buildCard(it, rankOf.get(it.id))));

  $('empty').hidden = items.length > 0;
  $('summary').textContent = items.length ? 'Hiển thị ' + shown.length + ' / ' + items.length + ' mục' : '';
  if (items.length && !shown.length) $('summary').textContent = 'Không có mục nào khớp bộ lọc.';
}
function buildCard(it, rank) {
  const card = el('article', 'card');

  const wrap = el('div', 'cover-wrap');
  const img = document.createElement('img');
  img.alt = 'Ảnh bìa ' + it.title;
  img.loading = 'lazy';
  img.src = it.cover || PLACEHOLDER;
  img.onerror = () => { img.onerror = null; img.src = PLACEHOLDER; }; // URL hỏng hoặc mất mạng
  wrap.appendChild(img);
  wrap.appendChild(el('span', 'rank' + (rank <= 3 ? ' r' + rank : ''), '#' + rank));
  card.appendChild(wrap);

  const info = el('div', 'info');
  info.appendChild(el('h3', '', it.title));
  const tags = el('div', 'tags');
  tags.appendChild(el('span', 'tag', it.category));
  tags.appendChild(el('span', 'tag', it.status));
  info.appendChild(tags);

  const avg = el('div', 'avg', it.avg.toFixed(1));
  avg.appendChild(el('small', '', ' / 10'));
  info.appendChild(avg);

  const sc = el('div', 'scores');
  CRITERIA.forEach((c) => {
    const row = el('div', '', c.label + ': ');
    row.appendChild(el('b', '', Number(it.scores[c.key]).toFixed(1)));
    sc.appendChild(row);
  });
  info.appendChild(sc);
  if (it.comment) info.appendChild(el('p', 'comment', it.comment));

  const act = el('div', 'card-actions');
  const bEdit = el('button', 'btn', '✏️ Sửa'); bEdit.type = 'button';
  bEdit.addEventListener('click', () => openForm(it));
  const bDel = el('button', 'btn', '🗑 Xóa'); bDel.type = 'button';
  bDel.addEventListener('click', () => deleteItem(it));
  act.appendChild(bEdit); act.appendChild(bDel);
  info.appendChild(act);

  card.appendChild(info);
  return card;
}

/* ---------- Nhắc sao lưu ---------- */
function updateBanner() {
  const b = $('backupBanner');
  const base = meta.lastExport || meta.firstUse || Date.now();
  const elapsed = Date.now() - base;
  if (items.length > 0 && elapsed > BACKUP_WARN_MS) {
    const days = Math.floor(elapsed / 86400000);
    b.textContent = meta.lastExport
      ? '⚠️ Đã ' + days + ' ngày chưa sao lưu — bấm Xuất JSON'
      : '⚠️ Bạn chưa sao lưu lần nào (đã ' + days + ' ngày) — bấm Xuất JSON';
    b.hidden = false;
  } else {
    b.hidden = true;
  }
}
async function markExported() {
  meta.lastExport = Date.now();
  try { await setMeta('lastExport', meta.lastExport); } catch (e) { /* bỏ qua */ }
  updateBanner();
}

/* ---------- Xuất JSON ---------- */
function buildExport() {
  return JSON.stringify({ app: 'bxh-ca-nhan', version: 1, exportedAt: new Date().toISOString(), items }, null, 1);
}
function dateStamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate());
}
// Trên iPhone, thẻ <a download> không chạy trong app, nên dùng plugin Share + Filesystem của Capacitor.
// Nếu không có plugin thì thử Web Share; không được nữa thì trả về false.
async function shareJsonFile(json, filename) {
  const cap = window.Capacitor;
  const P = cap && cap.Plugins;
  if (P && P.Filesystem && P.Share) {
    const w = await P.Filesystem.writeFile({ path: filename, data: json, directory: 'CACHE', encoding: 'utf8' });
    await P.Share.share({ title: 'Sao lưu BXH Cá Nhân', url: w.uri, dialogTitle: 'Lưu bản sao lưu' });
    return true;
  }
  if (navigator.canShare && typeof File === 'function') {
    const f = new File([json], filename, { type: 'application/json' });
    if (navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: filename }); return true; }
  }
  return false;
}
async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; }
  } catch (e) { /* thử cách dự phòng bên dưới */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px';
  document.body.appendChild(ta);
  ta.select();
  ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}
async function doShare() {
  $('exportMsg').textContent = '';
  try {
    const ok = await shareJsonFile(buildExport(), 'bxh-backup-' + dateStamp() + '.json');
    if (ok) { await markExported(); showToast('Đã mở bảng lưu file'); }
    else $('exportMsg').textContent = 'Máy không hỗ trợ chia sẻ file. Hãy dùng nút “Sao chép”, rồi dán vào app Ghi chú.';
  } catch (e) {
    const m = String((e && e.message) || e);
    if (!/cancel/i.test(m)) $('exportMsg').textContent = 'Chưa lưu được (' + m + '). Hãy thử nút “Sao chép”.';
  }
}
async function doCopy() {
  const ok = await copyText(buildExport());
  if (ok) {
    await markExported();
    $('exportMsg').textContent = 'Đã sao chép! Mở app Ghi chú, dán vào và lưu lại để làm bản sao lưu.';
  } else {
    $('exportMsg').textContent = 'Không sao chép được. Hãy thử nút “Lưu / Chia sẻ file JSON”.';
  }
}

/* ---------- Nhập JSON ---------- */
function sanitizeItem(o) {
  if (!o || typeof o !== 'object') return null;
  const title = String(o.title || '').trim().slice(0, 150);
  if (!title) return null;
  const s = o.scores && typeof o.scores === 'object' ? o.scores : {};
  const scores = { a: clampScore(s.a), b: clampScore(s.b), c: clampScore(s.c) };
  const cover = typeof o.cover === 'string' && /^(data:image\/|https?:\/\/)/i.test(o.cover) ? o.cover : '';
  const now = Date.now();
  return {
    id: typeof o.id === 'string' && o.id ? o.id : newId(),
    title,
    category: CATEGORIES.includes(o.category) ? o.category : CATEGORIES[0],
    status: STATUSES.includes(o.status) ? o.status : STATUSES[0],
    cover,
    scores,
    avg: calcAvg(scores),
    comment: String(o.comment || '').slice(0, 500),
    createdAt: Number(o.createdAt) || now,
    updatedAt: Number(o.updatedAt) || now
  };
}
function readFileText(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error('Không đọc được file.'));
    r.readAsText(file);
  });
}
async function doImport() {
  const msg = $('importMsg');
  msg.textContent = '';
  const raw = importFileText || $('importText').value.trim();
  if (!raw) { msg.textContent = 'Chưa chọn file hoặc chưa dán nội dung JSON.'; return; }
  let list;
  try {
    const obj = JSON.parse(raw);
    list = Array.isArray(obj) ? obj : obj.items;
    if (!Array.isArray(list)) throw new Error('sai định dạng');
  } catch (e) {
    msg.textContent = 'Nội dung không đúng định dạng sao lưu của app này.';
    return;
  }
  const clean = list.map(sanitizeItem).filter(Boolean);
  if (!clean.length) { msg.textContent = 'Không có mục hợp lệ nào để nhập.'; return; }
  const ok = await confirmBox('Nhập ' + clean.length + ' mục? Mục trùng mã sẽ bị ghi đè, các mục khác được giữ nguyên.', 'Nhập');
  if (!ok) return;
  try {
    const t = db.transaction('items', 'readwrite');
    const s = t.objectStore('items');
    clean.forEach((i) => s.put(i));
    await txDone(t);
    items = await dbGetAll('items');
  } catch (e) {
    msg.textContent = 'Không nhập được: ' + (e && e.message ? e.message : 'lỗi bộ nhớ');
    return;
  }
  importFileText = '';
  $('importText').value = '';
  $('importFileName').textContent = '';
  hideModal('modalImport');
  render();
  updateBanner();
  showToast('Đã nhập ' + clean.length + ' mục');
}

/* ---------- Gắn sự kiện ---------- */
function bindEvents() {
  fillSelect($('filterCategory'), CATEGORIES, 'Tất cả phân loại');
  fillSelect($('filterStatus'), STATUSES, 'Mọi trạng thái');
  fillSelect($('fCategory'), CATEGORIES);
  fillSelect($('fStatus'), STATUSES);

  $('btnTheme').addEventListener('click', toggleTheme);
  $('btnAdd').addEventListener('click', () => openForm(null));
  $('btnExport').addEventListener('click', () => { $('exportMsg').textContent = ''; showModal('modalExport'); });
  $('backupBanner').addEventListener('click', () => { $('exportMsg').textContent = ''; showModal('modalExport'); });
  $('btnImport').addEventListener('click', () => { $('importMsg').textContent = ''; showModal('modalImport'); });
  $('search').addEventListener('input', render);
  $('filterCategory').addEventListener('change', render);
  $('filterStatus').addEventListener('change', render);
  $('btnSave').addEventListener('click', saveForm);
  $('btnShare').addEventListener('click', doShare);
  $('btnCopy').addEventListener('click', doCopy);
  $('btnDoImport').addEventListener('click', doImport);
  $('confirmOk').addEventListener('click', () => closeConfirm(true));
  $('confirmCancel').addEventListener('click', () => closeConfirm(false));
  document.querySelectorAll('[data-close]').forEach((b) =>
    b.addEventListener('click', () => hideModal(b.dataset.close)));

  // Thanh trượt và ô số luôn đồng bộ với nhau
  CRITERIA.forEach((c) => {
    const K = c.key.toUpperCase();
    const range = $('range' + K);
    const num = $('num' + K);
    range.addEventListener('input', () => { num.value = range.value; updateAvg(); });
    num.addEventListener('input', () => {
      const v = parseFloat(num.value);
      if (!isNaN(v)) range.value = clampScore(v);
      updateAvg();
    });
    num.addEventListener('change', () => { num.value = clampScore(num.value); range.value = num.value; updateAvg(); });
  });

  // Ảnh bìa
  $('fFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    $('fError').textContent = '';
    try { setCover(await compressImage(f)); showToast('Đã nén ảnh'); }
    catch (err) { $('fError').textContent = err.message; }
    e.target.value = '';
  });
  $('fUrl').addEventListener('input', () => {
    const v = $('fUrl').value.trim();
    coverData = v;
    $('coverPreview').src = /^https?:\/\//i.test(v) ? v : PLACEHOLDER;
  });
  $('coverPreview').addEventListener('error', () => { $('coverPreview').src = PLACEHOLDER; });
  $('btnCoverClear').addEventListener('click', () => setCover(''));

  // Chọn file JSON để nhập
  $('importFile').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    try {
      importFileText = await readFileText(f);
      $('importFileName').textContent = 'Đã chọn: ' + f.name;
      $('importMsg').textContent = '';
    } catch (err) {
      importFileText = '';
      $('importMsg').textContent = err.message;
    }
    e.target.value = '';
  });
}

/* ---------- Khởi động ---------- */
async function init() {
  bindEvents();
  try {
    db = await openDb();
  } catch (e) {
    $('empty').hidden = false;
    $('empty').textContent = 'Không mở được bộ nhớ của app. Hãy khởi động lại app.';
    return;
  }
  meta.theme = await getMeta('theme');
  meta.lastExport = await getMeta('lastExport');
  meta.firstUse = await getMeta('firstUse');
  if (!meta.firstUse) { meta.firstUse = Date.now(); await setMeta('firstUse', meta.firstUse); }
  applyTheme(meta.theme || 'dark');
  items = await dbGetAll('items');
  // Xin iOS giữ dữ liệu lâu dài (không phải máy nào cũng đồng ý)
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  updateBanner();
}
init();
