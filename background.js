const LISTING_PATTERNS = ['*://*.etsy.com/*listing/*'];

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    // Chuột phải vào link / ảnh listing (trang tìm kiếm, shop, ...)
    chrome.contextMenus.create({
      id: 'push-link',
      title: 'Push lên Sheet',
      contexts: ['link'],
      targetUrlPatterns: LISTING_PATTERNS
    });
    // Chuột phải vào chỗ trống khi đang ở trang listing
    chrome.contextMenus.create({
      id: 'push-page',
      title: 'Push listing này lên Sheet',
      contexts: ['page'],
      documentUrlPatterns: LISTING_PATTERNS
    });
  });
});

// Rút gọn link: bỏ ?ref=..., bỏ /de/, giữ ID + slug
function cleanListingUrl(url) {
  const m = String(url).match(/\/listing\/(\d+)(\/[^/?#]*)?/);
  if (!m) return url;
  return 'https://www.etsy.com/listing/' + m[1] + (m[2] || '');
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!tab || tab.id == null) return;
  const raw = info.menuItemId === 'push-link' ? info.linkUrl : info.pageUrl;
  const link = cleanListingUrl(raw);
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['dialog.js'] });
    await chrome.tabs.sendMessage(tab.id, { type: 'open-dialog', link });
  } catch (err) {
    console.error('Không mở được hộp thoại:', err);
  }
});

async function pushToSheet({ link, note, force }) {
  const { scriptUrl } = await chrome.storage.sync.get('scriptUrl');
  if (!scriptUrl) {
    chrome.runtime.openOptionsPage();
    return { ok: false, error: 'Chưa nhập URL Apps Script. Mở trang cài đặt để nhập.' };
  }
  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ link, note, force: !!force })
    });
    const text = await res.text();
    try {
      return JSON.parse(text);
    } catch {
      return { ok: false, error: 'Apps Script trả về không phải JSON. Kiểm tra quyền truy cập "Bất kỳ ai" khi deploy.' };
    }
  } catch (err) {
    return { ok: false, error: 'Lỗi mạng: ' + err.message };
  }
}

// ---------------------------------------------------------------------------
// Hàng đợi push chạy nền. Mỗi lần push là một "job" lưu trong storage.local
// để popup hiển thị realtime; badge trên icon = số job đang chạy, hoặc !N lỗi.
//   job = { id, link, note, force, status: 'pending'|'ok'|'duplicate'|'error',
//           row, error, createdAt, finishedAt, tabId }
// ---------------------------------------------------------------------------
const MAX_JOBS = 50;
let jobs = null;               // bản trong bộ nhớ, nạp từ storage lần đầu
let saveChain = Promise.resolve();

async function loadJobs() {
  if (jobs) return jobs;
  const data = await chrome.storage.local.get('jobs');
  if (jobs) return jobs; // một lời gọi khác đã nạp xong trước
  jobs = data.jobs || [];
  // Service worker vừa khởi động: job "pending" cũ không còn chạy nữa.
  let changed = false;
  for (const j of jobs) {
    if (j.status === 'pending') {
      Object.assign(j, { status: 'error', error: 'Bị gián đoạn (trình duyệt/extension khởi động lại).', finishedAt: Date.now() });
      changed = true;
    }
  }
  if (changed) saveJobs(); else updateBadge();
  return jobs;
}

function saveJobs() {
  // Giữ mọi job đang chạy / lỗi, chỉ cắt bớt job cũ đã xong.
  if (jobs.length > MAX_JOBS) {
    const keep = jobs.filter((j) => j.status === 'pending' || j.status === 'error');
    const done = jobs.filter((j) => !(j.status === 'pending' || j.status === 'error'));
    jobs = [...keep, ...done.slice(0, Math.max(0, MAX_JOBS - keep.length))]
      .sort((a, b) => b.createdAt - a.createdAt);
  }
  const snapshot = jobs.map((j) => ({ ...j }));
  saveChain = saveChain.then(() => chrome.storage.local.set({ jobs: snapshot })).catch(() => {});
  updateBadge();
}

function updateBadge() {
  const pending = jobs.filter((j) => j.status === 'pending').length;
  const errors = jobs.filter((j) => j.status === 'error').length;
  let text = '', color = '#2563eb', title = 'Etsy → Sheet';
  if (pending > 0) {
    text = String(pending);
    color = errors > 0 ? '#dc2626' : '#2563eb';
    title += ` · ${pending} lệnh đang chạy` + (errors ? ` · ${errors} lỗi` : '');
  } else if (errors > 0) {
    text = '!' + errors;
    color = '#dc2626';
    title += ` · ${errors} lệnh lỗi — bấm để xem`;
  }
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
  if (chrome.action.setBadgeTextColor) chrome.action.setBadgeTextColor({ color: '#ffffff' });
  chrome.action.setTitle({ title });
}

async function runJob(job) {
  Object.assign(job, { status: 'pending', error: null, row: null, finishedAt: null });
  saveJobs();

  const result = await pushToSheet(job);
  job.status = result.ok ? 'ok' : result.duplicate ? 'duplicate' : 'error';
  job.row = result.row || null;
  job.error = result.ok || result.duplicate ? null : (result.error || 'Lỗi không rõ.');
  job.finishedAt = Date.now();
  saveJobs();

  if (job.tabId != null) {
    chrome.tabs
      .sendMessage(job.tabId, { type: 'push-result', jobId: job.id, result })
      .catch(() => {}); // tab đã đóng / chuyển trang thì bỏ qua
  }
}

async function handleMessage(msg, sender) {
  await loadJobs();
  switch (msg.type) {
    case 'push': {
      const job = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        link: msg.link, note: msg.note || '', force: !!msg.force,
        createdAt: Date.now(), tabId: sender.tab ? sender.tab.id : null
      };
      jobs.unshift(job);
      runJob(job);
      return { id: job.id };
    }
    case 'retry': {
      const job = jobs.find((j) => j.id === msg.id);
      if (!job || job.status === 'pending') return { ok: false };
      if (msg.force) job.force = true;
      if (sender.tab) job.tabId = sender.tab.id; // từ toast: báo lại vào tab đó
      runJob(job);
      return { ok: true };
    }
    case 'dismiss':
      jobs = jobs.filter((j) => j.id !== msg.id || j.status === 'pending');
      saveJobs();
      return { ok: true };
    case 'clear-finished':
      jobs = jobs.filter((j) => j.status === 'pending');
      saveJobs();
      return { ok: true };
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !['push', 'retry', 'dismiss', 'clear-finished'].includes(msg.type)) return;
  handleMessage(msg, sender).then(sendResponse);
  return true;
});

// Nạp ngay khi service worker chạy để badge đúng sau khi mở lại trình duyệt.
loadJobs();
