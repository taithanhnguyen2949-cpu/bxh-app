# bxh-app
# BXH Cá Nhân: hướng dẫn cho người mới hoàn toàn

Bạn chỉ cần iPhone, Safari, tài khoản GitHub (miễn phí) và app eSign. **Không cần máy tính.**

> **Cập nhật tháng 12/2026:** máy macOS của GitHub nay là macOS 26. Workflow đã chọn sẵn `macos-26`.
> Nếu lúc bấm chạy mà phải chờ rất lâu ("Waiting for a runner"), xem Phần G, mục 1.

---

## A. Tạo tài khoản GitHub (bỏ qua nếu đã có)

1. Mở **Safari**, vào `github.com`.
2. Bấm **Sign up**.
3. Nhập email, mật khẩu, tên đăng nhập (viết liền, không dấu). Bấm **Continue**.
4. Làm theo các câu hỏi xác minh (chọn hình, giải câu đố).
5. GitHub gửi **mã 8 số** vào email của bạn. Mở email, chép mã, dán lại vào GitHub.
6. Xong. Đăng nhập lại nếu được hỏi.

## B. Tạo kho chứa (repository)

1. Ở trang chủ GitHub, bấm dấu **+** (góc trên) → **New repository**.
2. Ô **Repository name** gõ: `bxh-app`
3. Chọn **Public** (bắt buộc: repo công khai thì máy build miễn phí).
4. Bấm **Create repository**.

## C. Đưa code lên GitHub (không cần máy tính)

iPhone không tải cả thư mục lên được, nên mình tạo từng file. Có **12 file**. Làm lần lượt theo thứ tự này:

**Cách 1 (nên dùng): tạo file bằng giao diện web**

1. Trong repo `bxh-app`, bấm **Add file** → **Create new file**.
2. Ô tên file ở trên cùng: gõ **đường dẫn đầy đủ**, ví dụ `www/index.html`. Gõ dấu `/` thì GitHub tự tạo thư mục.
3. Dán nội dung file vào ô lớn bên dưới (copy từ khối code tương ứng trong cuộc trò chuyện).
4. Bấm **Commit changes...** → **Commit changes** (nút xanh).
5. Lặp lại cho từng file theo thứ tự:
   1. `.gitignore`
   2. `package.json`
   3. `capacitor.config.json`
   4. `scripts/make_icon.py`
   5. `www/index.html`
   6. `www/style.css`
   7. `www/app.js`
   8. `www/manifest.json`
   9. `README.md`
   10. **cuối cùng:** `.github/workflows/build-ipa.yml`

⚠️ **Tạo file workflow `build-ipa.yml` CUỐI CÙNG.** Mỗi lần lưu file, GitHub có thể tự chạy build. Nếu tạo workflow trước, nó sẽ chạy khi code chưa đủ và báo lỗi đỏ (không hại gì, chỉ rối mắt).

Lưu ý: file `icon.png` **không cần tạo**, workflow tự sinh khi build.

**Cách 2: dùng trình soạn thảo web (có thể tiện hơn)**

1. Ở trang repo, trên thanh địa chỉ Safari, đổi `github.com` thành `github.dev` rồi mở.
2. Bấm biểu tượng tờ giấy có dấu + để tạo file mới, gõ đường dẫn (ví dụ `www/app.js`), dán nội dung.
3. Xong hết, bấm biểu tượng nhánh (Source Control) → gõ lời nhắn → bấm dấu ✓ để Commit.

## D. Chạy build ra file IPA

1. Vào repo → tab **Actions**. Nếu GitHub hỏi bật Actions, bấm nút xanh đồng ý.
2. Bên trái chọn **Build iOS IPA**.
3. Bấm **Run workflow**. Ô "Loại máy macOS" cứ để `macos-26`. Bấm nút xanh **Run workflow**.
4. Làm mới trang, bấm vào dòng build vừa xuất hiện, bấm **Build IPA chưa ký** để xem log. Chấm vàng là đang chạy, ✅ xanh là xong, ❌ đỏ là lỗi.
5. Build lần đầu mất khoảng **10–15 phút**.
6. Xong, kéo xuống cuối trang chạy build, mục **Artifacts**, bấm **BXH-unsigned.ipa** để tải.
7. Safari tải về file nén (tên dạng `BXH-unsigned.ipa.zip`) vào app **Tệp** (Files). Mở Tệp → Tải xuống (Downloads) → chạm vào file zip để giải nén, sẽ ra file `BXH-unsigned.ipa`.

## E. Ký bằng eSign và cài app

1. Bạn đã có eSign thì bỏ qua cài đặt. Chưa có thì cài lại bằng đúng nguồn bạn đã dùng trước đây.
2. Mở eSign → mục **Import** (hoặc Nhập) → chọn file `BXH-unsigned.ipa` trong Tệp.
3. Thêm chứng chỉ ký: dùng **Apple ID miễn phí** (thêm Apple ID vào eSign) hoặc chứng chỉ bạn đã có. Giao diện từng phiên bản eSign khác nhau chút, bạn cứ tìm mục có chữ Apple ID / Certificate / Chứng chỉ.
   - Apple ID miễn phí ký được **7 ngày**, hết hạn phải ký lại.
   - Chứng chỉ trả phí (99 USD/năm) ký được 1 năm. Dùng cá nhân thì bản miễn phí là đủ.
4. Bấm **Sign** (Ký) rồi **Install** (Cài). Màn hình chính sẽ có app **BXH Cá Nhân**.
5. Mở lần đầu: nếu báo "Nhà phát triển không đáng tin cậy", vào **Cài đặt → Cài đặt chung → VPN & Quản lý thiết bị** → chọn tên Apple ID của bạn → **Tin cậy**.

⚠️ **Đừng đổi Bundle ID** (`com.manuel.bxh`) khi ký trong eSign. Đổi là iPhone coi như app khác và **dữ liệu cũ sẽ không còn**.

## F. Cập nhật app sau này

1. ⚠️ **TRƯỚC KHI CÀI BẢN MỚI:** mở app cũ → bấm **Xuất JSON** → **Lưu / Chia sẻ file JSON** → lưu vào app Tệp. Đây là bản sao lưu duy nhất của bạn.
2. Vào GitHub, mở file cần sửa → bấm biểu tượng cây bút ✏️ → sửa → **Commit changes**. Workflow tự chạy lại.
3. Tải IPA mới (làm lại Phần D), ký lại bằng eSign (Phần E).
4. Mở app mới → **Nhập JSON** → chọn file sao lưu để khôi phục.

Mẹo: app tự nhắc khi quá 7 ngày chưa sao lưu. Hãy xuất JSON mỗi tuần.

## G. Khi gặp lỗi

**1. Chờ mãi không thấy chạy ("Waiting for a runner")**
Máy macOS của GitHub thỉnh thoảng bị nghẽn. Cách xử lý:
- Chờ thêm 10–20 phút.
- Hoặc bấm vào build đang chờ → **Cancel workflow**, rồi **Run workflow** lại và ở ô "Loại máy macOS" chọn `macos-15`.
- Xem `githubstatus.com` có báo sự cố "Actions" không.
- Tuyệt đối không tự sửa thành `macos-14` (đã ngừng hỗ trợ).

**2. Workflow báo ❌ đỏ**
1. Bấm vào dòng build đỏ → bấm bước có dấu ❌.
2. Kéo log lên tìm dòng đầu tiên chứa chữ `error` (lỗi đầu tiên mới là nguyên nhân, đừng đọc dòng cuối).
3. Một số lỗi thường gặp:
   - `npm error ... notarget` hoặc `ETARGET`: sai số phiên bản trong `package.json`. Kiểm tra lại đúng như bản gốc.
   - `Capacitor ... version conflict`: ba gói `@capacitor/core`, `@capacitor/cli`, `@capacitor/ios` phải cùng `6.2.1`.
   - `Signing ... requires a development team`: mở file workflow, kiểm tra 4 dòng `CODE_SIGNING_ALLOWED=NO`... không bị mất.
   - Lỗi chép sai file (thiếu ngoặc, lệch thụt đầu dòng trong file `.yml`): tạo lại file đó, chép nguyên văn.
4. Sau khi build đỏ, vào cuối trang chạy build, mục Artifacts có thêm **build-log**. Tải về để xem toàn bộ log.

**3. IPA không cài được**
- Chứng chỉ hết hạn: ký lại.
- Chưa Tin cậy nhà phát triển: làm bước 5 Phần E.
- iOS quá cũ: app cần iOS 13 trở lên.

**4. Mất dữ liệu sau khi cập nhật**
Mở app → **Nhập JSON** → chọn file sao lưu mới nhất trong Tệp. Mục đã có thì được ghi đè, mục khác được giữ nguyên.

**5. Ảnh bìa bị mờ**
Ảnh được nén xuống ≤300KB để khỏi đầy bộ nhớ. Hãy chọn ảnh gốc sắc nét hơn trước khi tải lên.

**6. Ảnh dán bằng URL không hiện**
Ảnh dán URL cần có mạng. Muốn xem khi không có mạng, hãy tải ảnh về máy và dùng "Chọn ảnh từ máy".

---

Giới hạn cần biết: GitHub Actions miễn phí cho repo public. App không cần mạng để dùng (trừ ảnh dán URL).
