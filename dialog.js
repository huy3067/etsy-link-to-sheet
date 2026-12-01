// Hộp thoại "Push lên Sheet", chèn vào trang Etsy khi bấm menu chuột phải.
(() => {
  if (window.__etsyPushSheetLoaded) return;
  window.__etsyPushSheetLoaded = true;

  const MAX_RECENT = 8;

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'open-dialog') openDialog(msg.link);
  });

  function esc(s) {
    return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  }

  async function openDialog(link) {
    document.getElementById('etsy-push-sheet-host')?.remove();

    const host = document.createElement('div');
    host.id = 'etsy-push-sheet-host';
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483647;';
    const root = host.attachShadow({ mode: 'open' });

    const { recentNotes = [] } = await chrome.storage.local.get('recentNotes');

    root.innerHTML = `
      <style>
        * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
        .backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.35); display: flex; align-items: center; justify-content: center; }
        .box { width: 480px; max-width: calc(100vw - 32px); background: #fff; color: #1f2937; border-radius: 12px;
               box-shadow: 0 20px 50px rgba(0,0,0,.25); overflow: hidden; }
        .head { background: #2e6b52; color: #fff; padding: 12px 16px; font-weight: 600; font-size: 15px; }
        .body { padding: 16px; display: grid; gap: 12px; }
        label { display: grid; gap: 4px; font-size: 12px; font-weight: 600; color: #374151; }
        input { width: 100%; padding: 8px 10px; border: 1px solid #d1d5db; border-radius: 8px; font-size: 14px; color: #111827; }
        input:focus { outline: 2px solid #2e6b52; outline-offset: -1px; border-color: #2e6b52; }
        .chips { display: flex; flex-wrap: wrap; gap: 6px; }
        .chip { border: 1px solid #d1d5db; background: #f9fafb; border-radius: 999px; padding: 3px 10px; font-size: 12px; cursor: pointer; color: #374151; }
        .chip:hover { background: #e8f2ed; border-color: #2e6b52; }
        .status { font-size: 13px; min-height: 18px; }
        .status.err { color: #b91c1c; } .status.ok { color: #15803d; } .status.warn { color: #b45309; }
        .foot { display: flex; justify-content: flex-end; gap: 8px; padding: 0 16px 16px; }
        button.btn { padding: 8px 16px; border-radius: 8px; font-size: 14px; cursor: pointer; border: 1px solid #d1d5db; background: #fff; color: #374151; }
        button.primary { background: #2e6b52; border-color: #2e6b52; color: #fff; font-weight: 600; }
        button:disabled { opacity: .6; cursor: default; }
      </style>
      <div class="backdrop">
        <div class="box" role="dialog" aria-label="Push lên Sheet">
          <div class="head">Push lên Sheet</div>
          <div class="body">
            <label>Cột 2 – Link listing
              <input id="link" value="${esc(link)}" />
            </label>
            <label>Cột 4 – Ghi chú
              <input id="note" placeholder="vd: bbt + s25" autocomplete="off" />
            </label>
            <div class="chips">${recentNotes.map((n) => `<button class="chip" type="button" data-v="${esc(n)}">${esc(n)}</button>`).join('')}</div>
            <div class="status" id="status"></div>
          </div>
          <div class="foot">
            <button class="btn" id="cancel" type="button">Huỷ</button>
            <button class="btn primary" id="push" type="button">Push</button>
          </div>
        </div>
      </div>`;

    document.documentElement.appendChild(host);

    const $ = (id) => root.getElementById(id);
    const linkInput = $('link'), noteInput = $('note'), status = $('status'), pushBtn = $('push');
    let force = false;

    const close = () => host.remove();
    const setStatus = (text, cls) => { status.textContent = text; status.className = 'status ' + (cls || ''); };

    root.querySelectorAll('.chip').forEach((c) =>
      c.addEventListener('click', () => { noteInput.value = c.dataset.v; noteInput.focus(); }));
    $('cancel').addEventListener('click', close);
    root.querySelector('.backdrop').addEventListener('click', (e) => { if (e.target === e.currentTarget) close(); });
    root.addEventListener('keydown', (e) => {
      e.stopPropagation(); // không để phím tắt của Etsy bắt
      if (e.key === 'Escape') close();
      if (e.key === 'Enter') submit();
    });
    linkInput.addEventListener('input', () => { force = false; });
    pushBtn.addEventListener('click', submit);

    async function submit() {
      if (pushBtn.disabled) return;
      const linkVal = linkInput.value.trim();
      const note = noteInput.value.trim();
      if (!linkVal) { setStatus('Thiếu link.', 'err'); return; }

      pushBtn.disabled = true;
      setStatus('Đang push…');
      let res;
      try {
        res = await chrome.runtime.sendMessage({ type: 'push', link: linkVal, note, force });
      } catch (err) {
        res = { ok: false, error: 'Extension vừa được cập nhật, hãy tải lại trang (F5).' };
      }
      pushBtn.disabled = false;

      if (res && res.ok) {
        setStatus('Đã thêm vào dòng ' + res.row + ' ✓', 'ok');
        if (note) {
          const list = [note, ...recentNotes.filter((n) => n !== note)].slice(0, MAX_RECENT);
          chrome.storage.local.set({ recentNotes: list });
        }
        setTimeout(close, 1000);
      } else if (res && res.duplicate) {
        force = true;
        pushBtn.textContent = 'Vẫn push';
        setStatus('Listing này đã có ở dòng ' + res.row + '. Bấm "Vẫn push" để thêm lần nữa.', 'warn');
      } else {
        setStatus((res && res.error) || 'Lỗi không rõ.', 'err');
      }
    }

    noteInput.focus();
  }
})();
