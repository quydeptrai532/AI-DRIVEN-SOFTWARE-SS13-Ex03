# Nhật ký giao việc

## 1. Lời giao đã dùng

| Lần | Lời giao (chép nguyên văn) | Agent trả về gì | Bạn kiểm thế nào |
|---|---|---|---|
| 1 | "Liệt kê các đường API và trường hợp chưa có test trong server/index.js." | Bảng các đường `/api/health`, `/api/rooms`, `/api/bookings`, `/api/bookings/:id/cancel`, `/api/bookings/:id/reschedule`, đường `/api/*` khác; chỉ ra các trường hợp chưa có test như `GET /api/rooms` không date, chuỗi lặp trùng toàn bộ, hủy lại lịch đã hủy, hủy `following` khi mọi buổi đã bắt đầu, hủy bằng `POST`, đổi giờ về chính khung hiện tại, 404 đường lạ | Đọc lại `server/index.js` và đối chiếu từng test trong `tests/booking.api.test.js`, `tests/date.test.js`, `tests/safety.api.test.js`. Kết quả ghi ở bảng mục 1 của `answers.md` |
| 2 | "Chọn ít nhất ba trường hợp chưa có test, viết test giữ hành vi hiện tại, không sửa test cũ, chạy npm test rồi commit." | Tạo `tests/untested-routes.api.test.js` với 8 test; `npm test` 35 pass, 0 fail; commit `d943330` | Đọc lại file test mới, đối chiếu từng assert với code hiện tại; xem log `evidence/test-after-new-tests-35.txt`; `git show --name-status d943330` chỉ có 1 file thêm mới |
| 3 | "Tách các đường về lịch (/api/bookings, cancel, reschedule) sang server/bookings.js, không sửa file test; chạy lại test." | Tạo `server/bookings.js` chứa `handleBookings`; sửa `server/index.js` gọi `await handleBookings(...)`; `npm test` 35 pass, 0 fail; commit `8648a8a` | Xem `git diff --name-only d943330 8648a8a` chỉ có `server/index.js`, `server/bookings.js`, không có file test; đọc diff để chắc các phản hồi/status/mã lỗi giữ nguyên; chạy lại test, log `evidence/test-after-refactor-35.txt` |
| 4 | "So số test trước và sau refactor và đọc danh sách file đổi." | 35 test trước, 35 test sau, đều pass; file đổi: `server/bookings.js` (thêm mới), `server/index.js` (sửa) | Đối chiếu 3 log test (27 → 35 → 35) và `git log --oneline`, `git show --stat 8648a8a`; ghi vào `answers.md` và `evidence/` |
| 5 | "Chạy server với DB mới, mở web kiểm: đặt một lịch, hủy một lịch, hủy một chuỗi lặp; chụp ảnh vào evidence." | Server chạy ở `http://localhost:5191`; đặt lịch thành công; hủy một lịch chuyển `Đã hủy`; tạo và hủy chuỗi 3 buổi đều chuyển `Đã hủy`; 6 ảnh trong `evidence/` | Xem lại từng ảnh `evidence/01-*.png` đến `06-*.png`, đối chiếu chữ trên giao diện và kết quả trong `evidence/manual-web-check.md`; kiểm DB không còn `server/data.db` sau khi dọn |

## 2. Một chỗ agent làm lệch hoặc làm thiếu

- Lệch gì: Sau khi chạy `npm install`, agent để `package-lock.json` bị sửa (thêm mục `engines` vào gói gốc) nên `git status` có thêm file ngoài phạm vi refactor. Ngoài ra lần đầu thao tác web, agent điền trực tiếp các ô spinbutton của ô ngày nên bị lỗi `malformed_value` (ô ngày là `input[type=date]`).
- Phát hiện bằng cách nào: `git status --short` trước khi commit refactor; lỗi `malformed_value` in ra từ `agent-browser fill`. Ảnh/snapshot cho thấy ngày vẫn là 17/03/2027 nếu không sửa.
- Đã xử lý và kiểm lại ra sao: Chạy `git checkout -- package-lock.json` để loại thay đổi ngoài phạm vi, rồi commit refactor chỉ với `server/index.js` và `server/bookings.js` (`git show --stat 8648a8a` xác nhận 2 file). Với ô ngày, dùng `fill "input[type=date]" "2027-04-05"`, snapshot lại thấy `05/04/2027`, sau đó đặt chuỗi thành công và hiện `Đã đặt 3 buổi hằng tuần`.
