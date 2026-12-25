# Kiểm kê tài sản TIS

Ứng dụng React để in tem QR, quét và khai báo tài sản. Dữ liệu lưu trong Supabase, web chạy trên Vercel.

## Chức năng

- **Người khai báo**: lần đầu mở app sẽ hỏi họ tên, lưu trên thiết bị đó và gắn vào mọi thao tác. Bấm vào tên ở góc phải để đổi.
- **Khai báo**: quét bằng camera, quét từ ảnh hoặc nhập mã tay. Khi mất mạng, bản khai báo được giữ trên máy và tự gửi lại.
- **QR đã khai báo thì khóa**: không sửa được, chỉ có thể *Bỏ QR này* (kèm lý do). QR đã bỏ không dùng lại được, tài sản cần dán tem mới.
- **Danh sách / Tổng quan**: tìm kiếm, lọc, xuất Excel, thống kê theo người khai báo, tình trạng, loại.
- **In tem** (chỉ hiện trên laptop / màn hình rộng từ 1024px): tạo PDF tem QR (logo TIS ở giữa, kèm `STT/năm`) cho giấy TOMY No. 132, 48 tem/tờ. Khổ giấy nằm ở [src/lib/labels.js](src/lib/labels.js).

## Khi in tem

- Chọn khổ A4 và tỷ lệ **100% / Kích thước thực**, không chọn "Vừa trang".
- Lần đầu nên bật *In viền tem*, in ra giấy thường rồi áp lên tờ tem. Nếu lệch, chỉnh ở *Canh lề máy in*.
- Cùng STT và năm luôn cho ra cùng một mã QR, nên in lại lúc nào cũng được. STT mới do database cấp nên không trùng giữa các máy.

## Cài đặt

1. **Supabase**: tạo project, mở **SQL Editor**, dán toàn bộ [supabase/schema.sql](supabase/schema.sql) rồi bấm **Run**.
2. **Vercel**: import repo GitHub này (Vercel tự nhận Vite). Ở **Environment Variables** thêm:
   - `VITE_SUPABASE_URL`: Project URL
   - `VITE_SUPABASE_KEY`: publishable key (hoặc anon key). **Không** dùng secret / service_role key.
3. Deploy. Nếu đổi biến môi trường thì phải deploy lại.

> App không có đăng nhập: ai mở được trang web đều xem được danh sách, khai báo và bỏ QR dưới tên tự nhập.
>
> Supabase gói miễn phí tạm dừng project sau khoảng một tuần không dùng. Trước đợt kiểm kê, vào trang quản trị Supabase để bật lại nếu cần.

## Phát triển

```
npm install
npm run dev
```

Rồi mở http://localhost:5173 (không mở trực tiếp file `index.html`).

- Chưa có `.env.local`: app tự dùng **dữ liệu thử** trong bộ nhớ, tắt server là mất.
- Muốn dùng Supabase thật: chép `.env.example` thành `.env.local`, điền khóa rồi chạy lại `npm run dev`.
