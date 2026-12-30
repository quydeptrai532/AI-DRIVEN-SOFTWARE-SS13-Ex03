# Bài 09 – Tách phần lịch ra file riêng

Dự án làm bài: `starter-booking-app` được chép vào thư mục này. Các mốc commit:

| Commit | Nội dung |
|---|---|
| `117fcbb` | `chore: starting point` – mốc gốc, 27 test |
| `d943330` | `test: lock behavior for uncovered booking API routes` – thêm test giữ hành vi, 35 test |
| `8648a8a` | `refactor: extract booking routes into server/bookings.js` – tách phần lịch, không sửa file test |

## 1. Bảng đường API và trường hợp chưa có test

| Đường API | Hành vi hiện tại | Test trước refactor | Trường hợp chưa có test |
|---|---|---|---|
| `GET /api/health` | Trả `{ok: true}` | Chỉ được gọi ngầm khi chờ server khởi động | Không có test riêng kiểm body |
| `GET /api/rooms` (không có `date`) | Trả danh sách phòng `id, name, capacity` sắp xếp theo `id`, không có `bookedSlots` | Chưa | Toàn bộ đường này |
| `GET /api/rooms?date=...` | Trả phòng kèm `bookedSlots` chỉ gồm lịch `status='booked'`, sắp xếp theo `start_time` | Có một phần (kiểm 1 slot sau khi đặt) | Ngày không có lịch trả `[]`; lịch đã hủy không xuất hiện; thứ tự nhiều slot |
| `GET /api/bookings` (không có `owner`) | Trả tất cả lịch, sắp xếp theo `date`, `start_time`, `id` | Được gọi trong safety test nhưng không kiểm nội dung/thứ tự | Kiểm đầy đủ thứ tự và việc trả cả lịch của người khác |
| `GET /api/bookings?owner=...` | Lọc lịch theo `owner` | Có | Đã phủ cơ bản |
| `POST /api/bookings` (đặt đơn) | Tạo lịch, 400 khi dữ liệu sai, 409 khi trùng giờ | Có | Đã phủ cơ bản |
| `POST /api/bookings` (`repeatWeekly`) | Kiểm `weeks` 2–12; 409 khi tất cả tuần trùng; 409 `partialConflict` khi một phần trùng; 201 và tạo trong transaction khi hợp lệ/`skipConflicts` | Có một phần (partial conflict, `skipConflicts`, tạo 3 tuần) | Tất cả các tuần đều trùng trả 409 `"Tất cả các tuần được chọn đều đã có lịch đặt"` và không tạo bản ghi nào |
| `PATCH`/`POST /api/bookings/:id/cancel` | Hủy đơn hoặc hủy các buổi còn lại của chuỗi; 404, 400, 409 khi đã bắt đầu/đã qua | Có một phần | Hủy lại lịch đã hủy (single) trả 200 với `cancelledIds: []`; `scope: 'following'` khi mọi buổi đã bắt đầu trả 409; dùng `POST` thay `PATCH` |
| `PATCH /api/bookings/:id/reschedule` | Đổi giờ; 400/404/409/200 | Có một phần | Đổi về chính khung giờ hiện tại của nó trả 200 |
| Đường `/api/*` không khớp | Trả 404 `{error: 'Không tìm thấy'}` | Chưa | Toàn bộ đường này |
| Phục vụ file tĩnh (`GET`/`HEAD`, chặn path traversal) | Trả giao diện từ `dist/` | Chưa | Không chọn vì ngoài phần lịch |

### Các trường hợp đã chọn (8 trường hợp, viết trong `tests/untested-routes.api.test.js`)

| # | Trường hợp | Test |
|---|---|---|
| 1 | `GET /api/rooms` không `date` trả phòng theo `id`, không có `bookedSlots` | `GET /api/rooms without date returns rooms ordered by id without bookedSlots` |
| 2 | `GET /api/rooms?date=` chỉ trả slot đang đặt, đúng thứ tự, bỏ lịch đã hủy; ngày trống trả `[]` | `GET /api/rooms?date lists only booked slots sorted by start time and excludes cancelled ones` |
| 3 | Chuỗi lặp trùng toàn bộ tuần trả 409 và không tạo bản ghi | `POST /api/bookings weekly returns 409 when every week conflicts and creates nothing` |
| 4 | Hủy lại lịch đã hủy trả 200 với `cancelledIds: []`, trạng thái vẫn `cancelled` | `cancelling an already cancelled booking answers 200 with no cancelledIds` |
| 5 | `scope: 'following'` khi toàn bộ buổi đã bắt đầu trả 409, không đổi trạng thái | `cancel with scope following answers 409 when all occurrences already started` |
| 6 | Hủy lịch chấp nhận cả phương thức `POST` | `cancel accepts POST as well as PATCH` |
| 7 | Đổi giờ về chính khung giờ hiện tại của lịch trả 200 | `rescheduling a booking to its own current slot answers 200` |
| 8 | Đường `/api/` không tồn tại trả 404 `{error: 'Không tìm thấy'}` | `unknown /api path answers 404 with error message` |

Lưu ý: test cho trường hợp 5 dùng ngày tính từ hôm chạy (`localIsoDate(-21)`) để chuỗi 3 tuần đều đã qua theo giờ Việt Nam.

## 2. Số test trước và sau

| Thời điểm | Lệnh | Tổng test | Pass | Fail | Bằng chứng |
|---|---|---|---|---|---|
| Trước khi thêm test (`117fcbb`) | `npm test` | 27 | 27 | 0 | `evidence/test-baseline-27.txt` |
| Sau khi thêm test, trước refactor (`d943330`) | `npm test` | 35 | 35 | 0 | `evidence/test-after-new-tests-35.txt` |
| Sau refactor (`8648a8a`) | `npm test` | 35 | 35 | 0 | `evidence/test-after-refactor-35.txt` |

Số test trước và sau refactor bằng nhau (35 = 35); 8 test mới được giữ nguyên, không sửa file test khi refactor.

## 3. Danh sách file đổi

| Commit | File | Loại |
|---|---|---|
| `d943330` (viết test) | `tests/untested-routes.api.test.js` | Thêm mới (A) |
| `8648a8a` (refactor) | `server/bookings.js` | Thêm mới (A) – chứa 4 đường `/api/bookings` |
| `8648a8a` (refactor) | `server/index.js` | Sửa (M) – chỉ còn health, rooms, gọi `handleBookings`, phục vụ giao diện |

`git diff --name-only d943330 8648a8a` cho đúng 2 file trên; không có file test nào bị sửa. Xem `evidence/git-log.txt` và `evidence/refactor-files-changed.txt`.

## 4. Kiểm tra web

Chi tiết và ảnh trong `evidence/manual-web-check.md` cùng các ảnh `evidence/01-*.png` … `evidence/06-*.png`.

| Việc cần thử | Kết quả |
|---|---|
| Đặt một lịch | Đặt `Hop kiem tra refactor`, Phòng Sen, 17/03/2027 09:00–10:00 thành công, hiện `Đã đặt phòng` |
| Hủy một lịch | Xác nhận trong hộp thoại; thẻ chuyển `Đã hủy`, vẫn còn trong danh sách, mất nút `Hủy lịch`, khung giờ mở lại để đặt mới |
| Hủy một chuỗi lặp | Tạo chuỗi 3 tuần (`Đã đặt 3 buổi hằng tuần`), bấm `Hủy lịch` ở buổi đầu và chọn `Hủy các buổi còn lại`; cả 3 buổi chuyển `Đã hủy` |

## 5. Hành vi lạ ghi lại (không sửa trong commit refactor)

| # | Hành vi quan sát được | Mức xử lý |
|---|---|---|
| 1 | Hủy lại một lịch đã hủy bằng `scope: 'single'` trả 200 `{status: 'cancelled', cancelledIds: []}` thay vì báo đã hủy trước đó | Ghi lại, giữ nguyên bằng test #4 |
| 2 | Gọi hủy với `scope: 'following'` trên lịch không thuộc chuỗi (`seriesId` rỗng) rơi về nhánh hủy đơn, không báo lỗi | Ghi lại, giữ nguyên |
| 3 | Đổi giờ về đúng khung giờ hiện tại của chính lịch đó trả 200 dù không có thay đổi | Ghi lại, giữ nguyên bằng test #7 |
| 4 | Hủy lịch chấp nhận cả `PATCH` và `POST` cho cùng một đường | Ghi lại, giữ nguyên bằng test #6 |

## 6. Nhật ký giao việc

Xem `ai-log.md`.
