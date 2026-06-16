# Beta Toilet

เกม HTML สำหรับ iPad มีหน้า login ด้วย PIN, ตั้งชื่อผู้เล่น, อัปโหลดรูปเป็นตัวละคร, เก็บดาว, หลบชักโครก และกด Flush เมื่อพลังเต็ม

## เปิดเล่นในเครื่อง

เปิดไฟล์ `index.html` ด้วย browser ได้ทันที

## ทดสอบผ่าน local server

```bash
python3 -m http.server 8765 --bind 0.0.0.0
```

ถ้าเปิดใน Chrome บน Mac เครื่องเดียวกัน ใช้:

`http://127.0.0.1:8765`

ถ้าเปิดใน Chrome/Safari บน iPad ที่อยู่ Wi-Fi เดียวกับ Mac ให้ใช้ IP ของ Mac เช่น:

`http://192.168.1.145:8765`

ถ้า iPad เปิดไม่ได้ ให้ดูว่า Mac และ iPad อยู่ Wi-Fi เดียวกัน และถ้า macOS ถามเรื่อง firewall ให้กด Allow สำหรับ Python

## เอาขึ้นออนไลน์แบบง่าย

อัปโหลดไฟล์เหล่านี้ไปที่ GitHub Pages, Netlify, Vercel หรือ static hosting อื่น:

- `index.html`
- `styles.css`
- `game.js`

หมายเหตุ: หน้า login นี้เป็น PIN ฝั่ง browser และเก็บในเครื่องด้วย `localStorage` เหมาะสำหรับเกมครอบครัว ไม่ใช่ระบบความปลอดภัยจริงสำหรับเว็บสาธารณะ
