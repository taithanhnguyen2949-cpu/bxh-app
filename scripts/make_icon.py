# Tạo icon app 1024x1024 (hình bục top 3) bằng Python thuần, không cần thư viện ngoài.
import math
import os
import struct
import zlib

W = H = 1024


def lerp(a, b, t):
    return int(a + (b - a) * t)


def chunk(tag, data):
    # Mỗi khối PNG gồm: độ dài + tên + dữ liệu + mã kiểm tra CRC
    body = tag + data
    return struct.pack(">I", len(data)) + body + struct.pack(">I", zlib.crc32(body) & 0xFFFFFFFF)


# Các cột bục: (x_trái, x_phải, y_trên, màu)
GOLD = (255, 200, 40)
SILVER = (200, 205, 215)
BRONZE = (205, 127, 50)
BARS = [
    (176, 400, 520, SILVER),
    (400, 624, 380, GOLD),
    (624, 848, 620, BRONZE),
]
BAR_BOTTOM = 860

rows = []
for y in range(H):
    t = y / (H - 1)
    # Nền chuyển màu từ tím sang xanh đậm
    bg = (lerp(108, 31, t), lerp(59, 42, t), lerp(232, 107, t))
    row = bytearray(bytes(bg) * W)
    for x0, x1, y0, color in BARS:
        if y0 <= y < BAR_BOTTOM:
            row[x0 * 3:x1 * 3] = bytes(color) * (x1 - x0)
    if BAR_BOTTOM <= y < BAR_BOTTOM + 30:
        row[140 * 3:884 * 3] = bytes((240, 240, 255)) * (884 - 140)
    # Hình tròn vàng phía trên cột giữa
    cy, r = 270, 95
    dy = y - cy
    if abs(dy) <= r:
        hw = int(math.sqrt(r * r - dy * dy))
        row[(512 - hw) * 3:(512 + hw) * 3] = bytes(GOLD) * (2 * hw)
    rows.append(b"\x00" + bytes(row))

raw = b"".join(rows)
png = (
    b"\x89PNG\r\n\x1a\n"
    + chunk(b"IHDR", struct.pack(">IIBBBBB", W, H, 8, 2, 0, 0, 0))
    + chunk(b"IDAT", zlib.compress(raw, 9))
    + chunk(b"IEND", b"")
)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "www", "icon.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
with open(out, "wb") as f:
    f.write(png)
print("Đã tạo icon:", os.path.normpath(out), len(png), "byte")
