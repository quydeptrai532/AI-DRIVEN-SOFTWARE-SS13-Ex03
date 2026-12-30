# Kiểm tra web thủ công (sau refactor)

Server chạy `node server/index.js` với CSDL mới (`server/data.db` đã xóa trước khi chạy), mở http://localhost:5191 bằng agent-browser.

| Bước | Thao tác | Kết quả | Bằng chứng |
|---|---|---|---|
| 1 | Màn `Đặt phòng`, nhập nội dung `Hop kiem tra refactor`, Phòng Sen, ngày 17/03/2027, 09:00–10:00, bấm `Đặt phòng` | Hiện thông báo `Đã đặt phòng` | evidence/01-dat-lich.png |
| 2 | Sang `Lịch của tôi`, bấm `Hủy lịch` ở thẻ vừa đặt | Hiện hộp thoại `Xác nhận hủy lịch` | evidence/02-xac-nhan-huy.png |
| 3 | Bấm `Xác nhận hủy` | Thẻ chuyển sang `Đã hủy`, nút `Hủy lịch` biến mất, bản ghi vẫn còn | evidence/03-da-huy-mot-lich.png |
| 4 | Về `Đặt phòng`, nhập `Hop lap hang tuan`, Phòng Sen, ngày 05/04/2027, 09:00–10:00, tích `Lặp hằng tuần`, số tuần 3, bấm `Đặt phòng` | Hiện `Đã đặt 3 buổi hằng tuần` | evidence/04-dat-chuoi-lap.png |
| 5 | Sang `Lịch của tôi`, bấm `Hủy lịch` ở buổi 05/04/2027 của chuỗi | Hộp thoại có `Chỉ hủy buổi này` và `Hủy các buổi còn lại` | evidence/05-xac-nhan-huy-chuoi.png |
| 6 | Bấm `Hủy các buổi còn lại` | Cả 3 buổi 05/04, 12/04, 19/04/2027 chuyển `Đã hủy`, vẫn giữ nhãn `Lặp hằng tuần`, không còn nút `Hủy lịch` | evidence/06-da-huy-chuoi-lap.png |
