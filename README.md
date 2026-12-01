# Etsy Listing → Sheet

Chuột phải vào một listing trên Etsy → **Push lên Sheet** → hộp thoại hiện ra:
- **Cột 2**: link listing (tự điền, đã bỏ `?ref=...`)
- **Cột 4**: bạn tự gõ ghi chú (vd `bbt + s25`). Các ghi chú dùng gần đây hiện thành nút bấm nhanh.

Bấm **Push** (hoặc Enter) → hộp thoại đóng ngay, việc ghi chạy nền. Link được ghi vào **dòng trống đầu tiên của Cột 2** trong Sheet, ghi chú vào Cột 4. Kết quả hiện ở thông báo nhỏ góc dưới phải. Nếu listing đã có trong Sheet, thông báo báo dòng trùng kèm nút **Vẫn push**.

### Theo dõi lệnh chạy nền

Số trên icon extension cập nhật realtime:
- **Số xanh** (vd `2`): số lệnh push đang chạy. Chuyển sang nền đỏ nếu đang có lệnh lỗi.
- **`!N` đỏ**: không còn lệnh nào chạy, nhưng có N lệnh lỗi.
- Không có số: mọi lệnh đã xong.

Bấm vào icon để xem danh sách lệnh: link, ghi chú, dòng đã ghi, lỗi nếu có. Lệnh lỗi có nút **Thử lại**, lệnh trùng có nút **Vẫn push**. Lệnh lỗi được giữ lại tới khi bạn thử lại hoặc xoá.

## Bước 1 — Cài Apps Script vào Google Sheet

1. Mở Google Sheet của bạn → **Tiện ích mở rộng → Apps Script**.
2. Xoá code mặc định, dán toàn bộ nội dung file `apps-script/Code.gs`. Nếu Sheet có nhiều tab, sửa `SHEET_NAME` thành tên tab cần ghi. Lưu (Ctrl+S).
3. **Triển khai → Tùy chọn triển khai mới** → biểu tượng bánh răng → chọn **Ứng dụng web**.
   - Thực thi dưới dạng: **Tôi**
   - Người có quyền truy cập: **Bất kỳ ai**
4. Bấm **Triển khai**, cấp quyền khi được hỏi, rồi copy **URL ứng dụng web** (kết thúc bằng `/exec`).

> Nếu sau này sửa code Apps Script: **Triển khai → Quản lý triển khai → sửa (bút chì) → Phiên bản: Mới** để giữ nguyên URL.

## Bước 2 — Cài extension vào Chrome

1. Mở `chrome://extensions`, bật **Chế độ dành cho nhà phát triển** (góc trên phải).
2. Bấm **Tải tiện ích đã giải nén** → chọn thư mục `etsy-link-to-sheet`.
3. Bấm icon extension trên thanh công cụ → **Cài đặt** → dán URL `/exec` → **Lưu** → **Kiểm tra kết nối**.

## Dùng

- Ở trang tìm kiếm / trang shop: chuột phải vào ảnh hoặc tên listing → **Push lên Sheet**.
- Đang ở trong trang listing: chuột phải chỗ trống → **Push listing này lên Sheet**.
- Esc hoặc bấm ra ngoài để huỷ.

Sau khi sửa code extension: vào `chrome://extensions` bấm ↻ trên extension, rồi F5 lại tab Etsy.
