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

// Bấm icon extension → mở trang cài đặt
chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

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

// Hộp thoại đã đóng ngay; push chạy nền rồi báo kết quả bằng toast trên tab.
chrome.runtime.onMessage.addListener((msg, sender) => {
  if (!msg || msg.type !== 'push') return;
  const tabId = sender.tab && sender.tab.id;
  pushToSheet(msg).then((result) => {
    if (tabId == null) return;
    chrome.tabs
      .sendMessage(tabId, { type: 'push-result', result, link: msg.link, note: msg.note })
      .catch(() => {}); // tab đã đóng / chuyển trang thì bỏ qua
  });
});
