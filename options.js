const urlInput = document.getElementById('url');
const statusEl = document.getElementById('status');

function setStatus(text, cls) {
  statusEl.textContent = text;
  statusEl.className = cls || '';
}

chrome.storage.sync.get('scriptUrl').then(({ scriptUrl }) => {
  if (scriptUrl) urlInput.value = scriptUrl;
});

function readUrl() {
  const url = urlInput.value.trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url)) {
    setStatus('URL phải có dạng https://script.google.com/macros/s/…/exec', 'err');
    return null;
  }
  return url;
}

document.getElementById('save').addEventListener('click', async () => {
  const url = readUrl();
  if (!url) return;
  await chrome.storage.sync.set({ scriptUrl: url });
  setStatus('Đã lưu ✓', 'ok');
});

document.getElementById('test').addEventListener('click', async () => {
  const url = readUrl();
  if (!url) return;
  setStatus('Đang kiểm tra…');
  try {
    const res = await fetch(url);
    const data = JSON.parse(await res.text());
    if (data.ok) setStatus(`Kết nối OK ✓ — file "${data.spreadsheet}", tab "${data.sheet}"`, 'ok');
    else setStatus('Apps Script báo lỗi: ' + data.error, 'err');
  } catch (err) {
    setStatus('Không kết nối được. Kiểm tra lại URL và quyền "Bất kỳ ai" khi deploy.', 'err');
  }
});
