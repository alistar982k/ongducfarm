# 🌾 Ông Đức Farm — Hệ Thống Quản Lý Nông Trại Đa Canh Cloud

> *"Nông Trại 3 Đời — Tôi Là Đời Thứ Nhất"*

**Ông Đức Farm** là ứng dụng web quản trị nông nghiệp đa canh (Trồng trọt, Vật nuôi, Thủy sản) theo mô hình **PWA Mobile-First**, vận hành hoàn toàn trên nền tảng đám mây (**Supabase + GitHub Pages + Google Drive + Gemini AI**). Hệ thống được thiết kế tối ưu cho mạng 4G ngoài thực địa, minh bạch tài chính, bảo mật phân quyền 3 lớp qua Google OAuth và hỗ trợ truy xuất nguồn gốc nông sản bằng mã QR.

---

## ✨ Tính Năng Nổi Bật

### 1. Quản Lý Đa Canh Toàn Diện
* **Trồng trọt:** Phân nhóm *Cây lâu năm* và *Cây ngắn ngày*.
* **Vật nuôi:** Phân nhóm *Gia súc* và *Gia cầm*.
* **Thủy sản:** Phân nhóm *Cá nước ngọt* và *Đặc sản thủy sản*.
* Quản lý động danh mục giống loài, thửa đất/nhà màng/chuồng trại/ao nuôi, giai đoạn sinh trưởng, tình trạng sức khỏe và tìm kiếm nhanh theo từ khóa.

### 2. Nhật Ký Thực Địa & Đóng Dấu Ảnh Chuẩn GPS (Timemark Style)
* Ghi nhận hoạt động hằng ngày (bón phân, tưới nước, cho ăn, tiêm vắc xin, kiểm tra dịch bệnh...).
* **Liên kết Nhà Kho tự động:** Khi xuất vật tư trong Nhật ký, hệ thống tự động trừ tồn kho và cộng chi phí (số lượng × đơn giá) trực tiếp vào lô canh tác.
* **Đóng dấu ảnh (Watermark) & Xem trước:** Tự động nén ảnh, chèn đồng hồ, thứ/ngày tháng (UTC+7), tên thửa đất/mã lô, nhân viên thực hiện, tọa độ GPS và tem thương hiệu **Ông Đức Farm** trước khi tải thẳng lên **Google Drive**.

### 3. Tài Chính Minh Bạch & Phân Tích Biểu Đồ
* Tách biệt rõ **Dòng tiền thực tế (Sổ Quỹ)** và **Kế hoạch các lô đang nuôi trồng** trên Dashboard để chống cộng trùng số liệu.
* Báo cáo dòng tiền 12 tháng theo năm.
* Biểu đồ **Chart.js** trực quan hóa cơ cấu chi phí và lợi nhuận kỳ vọng theo từng mảng.
* Cảnh báo tồn kho thấp tự động khi vật tư dưới 15 đơn vị.

### 4. Trợ Lý Ảo Nông Trại AI (Google Gemini)
* Kết nối trực tiếp dữ liệu thời gian thực của nông trại (lô đang nuôi, vật tư sắp hết, dịch bệnh, công việc tồn đọng, sổ quỹ tháng).
* Gợi ý tác vụ 1 chạm (*Báo cáo sáng*, *Quét rủi ro*, *Kế hoạch chăm sóc*, *Thu chi tháng*).
* Đồng bộ lịch sử trò chuyện trên Cloud (`chat_sessions`), hỗ trợ tìm kiếm từ khóa và gom nhóm theo ngày (Hôm nay, Hôm qua, 7 ngày qua...).
* Bảo mật API Key tuyệt đối thông qua **Supabase Edge Function**.

### 5. Thu Hoạch, Mã QR Truy Xuất & Tiện Ích Vận Hành
* **Thu hoạch & Truy xuất nguồn gốc:** Hỗ trợ thu hoạch một phần hoặc toàn bộ, tạo mã đóng gói và sinh mã QR dẫn tới trang `trace.html` để khách hàng/thương lái kiểm tra lịch sử canh tác.
* **Giao việc & Phân công:** Chủ trại giao việc có hạn chót, nhân viên đánh dấu hoàn thành ngay trên điện thoại.
* **Camera giám sát 24/7:** Xem nhiều khung hình (`1x1`, `2x2`, `3x3`) và chụp ảnh nhanh (Snapshot) lưu vào Google Drive & Nhật ký.
* **Thời tiết & Khuyến nông:** Lấy dữ liệu trực tiếp từ trạm khí tượng **Open-Meteo** cho 63 tỉnh thành Việt Nam (mặc định Tây Ninh) kèm khuyến cáo tưới tiêu và phòng nấm bệnh.
* **Xuất báo cáo & Sao lưu:** Xuất file **Excel (`.xlsx`)** và **PDF (`.pdf`)** theo đúng phân quyền vai trò; sao lưu toàn bộ cơ sở dữ liệu dạng **JSON**.

---

## 🔐 Hệ Thống Phân Quyền (RBAC — Google OAuth)

Người dùng đăng nhập trực tiếp bằng tài khoản **Google (Gmail)** thông qua **Google Identity Services (GIS)** và **Supabase Auth**, hệ thống tự động nhận diện vai trò dựa theo bảng `users`:

| Phân hệ / Chức năng | 👑 Owner (Chủ trại) | 👨‍🌾 Worker (Nhân viên) | 👁️ Viewer (Khách / Thương lái) |
| :--- | :---: | :---: | :---: |
| Xem lô trồng, vật nuôi, thủy sản, nhật ký, thu hoạch | ✅ | ✅ | ✅ |
| Ghi nhật ký, chụp ảnh GPS, cập nhật lô, thu hoạch | ✅ | ✅ | ❌ |
| Quản lý Nhà Kho & xuất vật tư | ✅ | ✅ | ❌ |
| Quản lý Công việc | Giao & xóa việc | Xem & hoàn thành việc được giao | ❌ |
| Xem Chi phí, Dự thu, Sổ Quỹ & Báo cáo Dòng tiền | ✅ | ❌ | ❌ |
| Quản lý Thửa đất, Tài khoản, Cấu hình Drive, Backup JSON | ✅ | ❌ | ❌ |
| Trợ Lý AI Nông Trại | ✅ | ❌ | ❌ |
| Quét mã QR Truy xuất nguồn gốc (`trace.html`) | ✅ | ✅ | ✅ (Công khai) |

---

## 🛠️ Công Nghệ & Kiến Trúc

* **Frontend:** HTML5, Tailwind CSS, Font Awesome 6, Vanilla JavaScript (ES6+), PWA (`manifest` + Service Worker).
* **Backend & Database:** Supabase (PostgreSQL — 11 bảng cốt lõi, Auth, Row Level Security, Edge Functions).
* **AI Engine:** Google Gemini (`gemini-3.8-flash`) gọi qua Supabase Edge Function (`gemini-farm-ai`).
* **Lưu trữ hình ảnh:** Google Drive thông qua Google Apps Script Web App.
* **Thư viện hỗ trợ:** `Chart.js`, `SheetJS (xlsx)`, `html2pdf.js`, `QRCode.js`.
* **Thời tiết:** Open-Meteo API.
* **Triển khai:** GitHub Pages.

### 11 Bảng Cơ Sở Dữ Liệu (Supabase PostgreSQL)
`users` • `categories` • `locations` • `batches` • `logs` • `inventory` • `harvests` • `tasks` • `ledger` • `cameras` • `chat_sessions`

---

## 📂 Cấu Trúc Thư Mục

```text
ongducfarm/
├── index.html                        # Giao diện ứng dụng chính (Mobile-first & Desktop)
├── styles.css                        # Định dạng giao diện, AI Markdown & Safe Area iOS/Android
├── app.js                            # Toàn bộ logic nghiệp vụ, đồng bộ song song & Watermark ảnh
├── sw.js                             # Service Worker PWA (chiến lược Network-First)
├── trace.html                        # Trang công khai truy xuất nguồn gốc nông sản qua mã QR
├── supabase_rls_security.sql         # Kịch bản SQL bật Row Level Security theo 3 vai trò
├── gemini-farm-ai-edge-function.ts   # Mã nguồn Supabase Edge Function proxy cho Gemini AI
└── README.md                         # Tài liệu hướng dẫn dự án
```

---

## 🚀 Hướng Dẫn Cài Đặt & Triển Khai

### Bước 1: Thiết lập Cơ sở dữ liệu & Bảo mật RLS trên Supabase
1. Tạo dự án trên [Supabase](https://supabase.com) và khởi tạo 11 bảng dữ liệu.
2. Vào **SQL Editor → New query**, chạy toàn bộ nội dung tệp `supabase_rls_security.sql` để bật **Row Level Security (RLS)** theo đúng vai trò (`owner`, `worker`, `viewer`) và giữ quyền đọc công khai cho luồng quét mã QR (`trace.html`).
3. Thêm dòng tài khoản Chủ trang trại đầu tiên vào bảng `users` với đúng địa chỉ Gmail và `role = 'owner'`.

### Bước 2: Cấu hình Đăng nhập Google (Google OAuth)
1. Trên **Google Cloud Console**, tạo **OAuth 2.0 Client ID (Web application)** và thêm tên miền triển khai vào mục **Authorized JavaScript origins** (ví dụ: `https://<username>.github.io`).
2. Vào **Supabase Dashboard → Authentication → Providers → Google**, bật Google Provider và dán Client ID vào mục cấu hình.
3. Cập nhật `SUPABASE_URL`, `SUPABASE_KEY` và `GOOGLE_CLIENT_ID` trong tệp `app.js`.

### Bước 3: Triển khai Trợ Lý AI (Supabase Edge Function)
1. Vào **Supabase Dashboard → Edge Functions → Deploy a new function → Via Editor**, đặt tên hàm là `gemini-farm-ai`.
2. Dán mã nguồn từ tệp `gemini-farm-ai-edge-function.ts` (đảm bảo endpoint sử dụng model mới nhất `gemini-3.8-flash`) và bấm **Deploy**.
3. Vào **Edge Functions → Secrets**, tạo biến môi trường:
   ```text
   GEMINI_API_KEY = <API_KEY_CUA_BAN_TU_GOOGLE_AI_STUDIO>
   ```
4. Điền URL hàm Edge Function vào biến `AI_PROXY_URL` trong tệp `app.js`:
   ```javascript
   const AI_PROXY_URL = 'https://<PROJECT_REF>.supabase.co/functions/v1/gemini-farm-ai';
   ```

### Bước 4: Cấu hình Google Drive Lưu Ảnh Thực Địa
1. Tạo một Google Apps Script nhận dữ liệu JSON (`base64`, `filename`, `mimeType`), lưu ảnh vào thư mục Google Drive của bạn và trả về đường dẫn ảnh công khai.
2. Triển khai Apps Script dưới dạng **Web App** (quyền truy cập *Anyone*), sau đó gắn URL vào `DEFAULT_DRIVE_URL` trong `app.js` hoặc cấu hình trực tiếp trong mục **Quản Lý → Cấu Hình Google Drive** trên giao diện ứng dụng.

### Bước 5: Xuất bản lên GitHub Pages
1. Đẩy các tệp `index.html`, `styles.css`, `app.js`, `sw.js`, `trace.html` lên nhánh chính của kho GitHub.
2. Vào **Settings → Pages**, chọn nguồn triển khai từ nhánh `main` (thư mục `/root`).
3. Truy cập đường dẫn HTTPS của GitHub Pages và có thể chọn **"Thêm vào màn hình chính" (Add to Home Screen)** trên điện thoại để sử dụng như ứng dụng di động.

---

## ⚡ Tối Ưu Hiệu Năng & Trải Nghiệm Thực Địa

* **Đồng bộ song song (`Promise.all`):** Tải đồng thời 11 bảng từ Supabase thay vì gọi tuần tự, rút ngắn thời gian mở app trên mạng 4G.
* **Chống giật biểu đồ & tiết kiệm pin:** Tự tạm dừng đồng bộ định kỳ 30 giây khi ẩn tab/tắt màn hình, so sánh chữ ký dữ liệu trước khi vẽ lại giao diện và tự đồng bộ lại ngay khi mở app (`visibilitychange`).
* **Tối ưu bộ nhớ & băng thông:** Áp dụng `defer` cho các thư viện nặng, `loading="lazy"` cho ảnh nhật ký, giới hạn bộ nhớ đệm `localStorage` để chống tràn bộ nhớ trên trình duyệt di động.
* **Thao tác 1 chạm ngoài vườn:** Trang bị nút nổi (FAB) cho **Ghi Nhật Ký** và **Trợ Lý AI** trên điện thoại cùng thanh cảnh báo tự động khi mất kết nối mạng.

---

## 📄 Giấy Phép

Dự án nội bộ phát triển cho hệ thống vận hành **Ông Đức Farm**.