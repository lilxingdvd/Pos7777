# CAT TOWN POS

ระบบขายหน้าร้านสำหรับร้านชำแมวเหมียว

## Technology

- Frontend: HTML, CSS, JavaScript
- Hosting: GitHub Pages
- Backend: Google Apps Script
- Database: Google Sheets

## Project Structure

CAT-TOWN-POS/
│
├── index.html
├── style.css
├── config.js
├── app.js
└── README.md

Google Apps Script:
└── Code.gs


## 1. Create Google Sheets

สร้าง Google Sheets ใหม่

คัดลอก Spreadsheet ID จาก URL

ตัวอย่าง:

https://docs.google.com/spreadsheets/d/SPREADSHEET_ID/edit


## 2. Setup Apps Script

1. เปิด Google Sheets
2. ไปที่ Extensions
3. เลือก Apps Script
4. วาง Code.gs
5. บันทึกโครงการ


## 3. Script Properties

ไปที่ Project Settings
เลือก Script Properties

เพิ่ม:

SPREADSHEET_ID = ID ของ Google Sheets
POS_PIN = PIN สำหรับเข้าระบบ


## 4. Create Database

เลือกฟังก์ชัน setup

กด Run

อนุญาตสิทธิ์การเข้าถึง Google Sheets

ระบบจะสร้างตารางฐานข้อมูล


## 5. Deploy Apps Script

1. กด Deploy
2. เลือก New deployment
3. เลือก Web app
4. Execute as: Me
5. Who has access: Anyone
6. กด Deploy
7. คัดลอก Web App URL


คำเตือน:
การตั้งค่า Anyone ทำให้ URL สามารถถูกเรียกจากภายนอกได้
PIN และ Session จึงต้องได้รับการป้องกันเพิ่มเติม
ไม่ควรใช้ข้อมูลลูกค้าที่ละเอียดอ่อนในระบบรุ่นนี้


## 6. Configure Frontend

เปิด config.js

เปลี่ยน:

API_URL:
"ใส่_URL_WEB_APP_ของ_GOOGLE_APPS_SCRIPT_ที่นี่"

เป็น URL ที่ได้จาก Apps Script


## 7. Upload to GitHub

สร้าง Repository ใหม่

อัปโหลดไฟล์:

index.html
style.css
config.js
app.js
README.md


## 8. Enable GitHub Pages

1. เข้า Repository
2. เปิด Settings
3. เลือก Pages
4. Source: Deploy from a branch
5. Branch: main
6. Folder: /root
7. Save


รอ GitHub สร้างเว็บไซต์


## 9. Start Using

เปิด URL ของ GitHub Pages

กรอก PIN

เพิ่มสินค้า

เริ่มขายสินค้า


## Current Features

- PIN login
- Product management
- SKU
- Barcode search
- Shopping cart
- Cash payment
- Transfer payment
- Credit sale
- Expense recording
- Dashboard
- Cash calculator
- Calculator
- Stock tracking
- Sales history in Google Sheets


## Important Limitations

รุ่นนี้ยังไม่ใช่ระบบบัญชีที่ผ่านการตรวจสอบ
และยังไม่ควรใช้เป็นระบบหลักโดยไม่ทดสอบ

รายการที่ต้องพัฒนาต่อ:

- Split payment
- Product returns
- Supplier management
- Purchase orders
- Debt collection UI
- Cash shift management UI
- Detailed cash counting per shift
- Sales history UI
- Receipt printing
- Stock movement report
- Profit reports by date
- Backup and restore
- User permissions
- Login rate limiting
- Session revocation
- Audit and reconciliation
- Safer transaction recovery

Google Sheets ไม่ใช่ฐานข้อมูลแบบ Transactional Database
หากเกิดข้อผิดพลาดระหว่างบันทึกหลายชีต
อาจมีข้อมูลบางส่วนถูกบันทึกไปแล้ว

ควรสำรองข้อมูลก่อนใช้งานจริง
