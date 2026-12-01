// Popup: danh sách lệnh push, cập nhật realtime theo storage.local "jobs".
const listEl = document.getElementById('list');
const pendingEl = document.getElementById('count-pending');
const errorEl = document.getElementById('count-error');
let jobs = [];

document.getElementById('settings').addEventListener('click', () => chrome.runtime.openOptionsPage());
document.getElementById('clear').addEventListener('click', () => send({ type: 'clear-finished' }));

function send(msg) {
  return chrome.runtime.sendMessage(msg).catch(() => {});
}

function ago(ts) {
  const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (s < 60) return s + ' giây trước';
  if (s < 3600) return Math.floor(s / 60) + ' phút trước';
  if (s < 86400) return Math.floor(s / 3600) + ' giờ trước';
  return new Date(ts).toLocaleString('vi-VN');
}

function shortLink(link) {
  const m = String(link).match(/\/listing\/(\d+)(?:\/([^/?#]*))?/);
  return m ? m[1] + (m[2] ? ' · ' + m[2] : '') : link;
}

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function button(label, onClick, primary) {
  const b = el('button', primary ? 'primary' : '', label);
  b.addEventListener('click', onClick);
  return b;
}

const STATUS_TEXT = { pending: 'Đang push…', ok: 'Xong', duplicate: 'Trùng', error: 'Lỗi' };

function render() {
  const pending = jobs.filter((j) => j.status === 'pending').length;
  const errors = jobs.filter((j) => j.status === 'error').length;
  pendingEl.textContent = `Đang chạy: ${pending}`;
  errorEl.textContent = `Lỗi: ${errors}`;
  errorEl.style.color = errors ? '#b91c1c' : '';
  errorEl.style.fontWeight = errors ? '600' : '';

  listEl.replaceChildren();
  if (!jobs.length) {
    listEl.appendChild(el('li', 'empty', 'Chưa có lệnh push nào.'));
    listEl.firstChild.style.display = 'block';
    return;
  }

  for (const j of jobs) {
    const li = el('li', j.status);
    li.appendChild(el('span', 'dot'));

    const info = el('div');
    const a = el('a', 'link', shortLink(j.link));
    a.href = j.link; a.target = '_blank'; a.title = j.link;
    info.appendChild(a);

    let meta = STATUS_TEXT[j.status] || j.status;
    if (j.status === 'ok') meta += ' · dòng ' + j.row;
    if (j.status === 'duplicate') meta += ' · đã có ở dòng ' + j.row;
    if (j.note) meta += ' · "' + j.note + '"';
    meta += ' · ' + ago(j.finishedAt || j.createdAt);
    info.appendChild(el('div', 'meta', meta));
    if (j.status === 'error' && j.error) info.appendChild(el('div', 'err', j.error));
    li.appendChild(info);

    const actions = el('div', 'actions');
    if (j.status === 'error') actions.appendChild(button('Thử lại', () => send({ type: 'retry', id: j.id }), true));
    if (j.status === 'duplicate') actions.appendChild(button('Vẫn push', () => send({ type: 'retry', id: j.id, force: true }), true));
    if (j.status !== 'pending') actions.appendChild(button('Xoá', () => send({ type: 'dismiss', id: j.id })));
    li.appendChild(actions);

    listEl.appendChild(li);
  }
}

chrome.storage.local.get('jobs').then((d) => { jobs = d.jobs || []; render(); });
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === 'local' && changes.jobs) { jobs = changes.jobs.newValue || []; render(); }
});
setInterval(render, 15000); // cập nhật "x giây trước"
