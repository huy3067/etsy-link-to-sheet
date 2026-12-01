/**
 * Apps Script nhận link listing từ extension và ghi vào Google Sheet.
 * Cột A (Cột 1) = STT, Cột B (Cột 2) = link, Cột D (Cột 4) = ghi chú.
 *
 * Dán file này vào: Google Sheet > Tiện ích mở rộng > Apps Script.
 */

// Tên tab trong Sheet. Để trống = dùng tab đầu tiên.
const SHEET_NAME = '';

// Hàng bắt đầu có dữ liệu (hàng 1 là tiêu đề).
const FIRST_DATA_ROW = 2;

function getSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sh = SHEET_NAME ? ss.getSheetByName(SHEET_NAME) : ss.getSheets()[0];
  if (!sh) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '"');
  return sh;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// Dùng cho nút "Kiểm tra kết nối" trong extension.
function doGet() {
  try {
    const sh = getSheet_();
    return json_({ ok: true, spreadsheet: sh.getParent().getName(), sheet: sh.getName() });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const data = JSON.parse(e.postData.contents);
    const link = String(data.link || '').trim();
    const note = String(data.note || '').trim();
    if (!link) return json_({ ok: false, error: 'Thiếu link' });

    const sh = getSheet_();
    const lastRow = Math.max(sh.getLastRow(), FIRST_DATA_ROW - 1);
    const count = lastRow - FIRST_DATA_ROW + 1;
    const values = count > 0 ? sh.getRange(FIRST_DATA_ROW, 1, count, 2).getValues() : [];

    // Chống trùng: so theo ID listing.
    const idMatch = link.match(/listing\/(\d+)/);
    if (idMatch && !data.force) {
      for (let i = 0; i < values.length; i++) {
        if (String(values[i][1]).indexOf('/listing/' + idMatch[1]) !== -1) {
          return json_({ ok: false, duplicate: true, row: FIRST_DATA_ROW + i });
        }
      }
    }

    // Ghi vào hàng đầu tiên còn trống ở Cột 2 (bảng có sẵn STT, checkbox...).
    let row = -1;
    for (let i = 0; i < values.length; i++) {
      if (values[i][1] === '') { row = FIRST_DATA_ROW + i; break; }
    }
    if (row === -1) row = lastRow + 1;

    sh.getRange(row, 2).setValue(link);
    sh.getRange(row, 4).setValue(note);
    const sttCell = sh.getRange(row, 1);
    if (sttCell.getValue() === '') sttCell.setValue(row - FIRST_DATA_ROW + 1);

    return json_({ ok: true, row: row });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    lock.releaseLock();
  }
}
