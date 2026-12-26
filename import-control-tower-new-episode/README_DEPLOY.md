# Import Control Tower — New Episode (Script Scaffold)
หน่วยงาน: **Pharma & Medical** (5 ตำแหน่งส่วนกลาง: Manager, Asso Manager, Specialist Import, Senior Admin, Admin)

## วิธีทดสอบเปิดใช้งานทันที (ไม่ต้องลงเซิร์ฟเวอร์)
1. แตกไฟล์ ZIP นี้ลงบนคอมพิวเตอร์บริษัท
2. ดับเบิลคลิกเปิดไฟล์ `index.html` ด้วย Chrome หรือ Edge ได้ทันที (ออกแบบด้วย Classic Script Namespace `window.ICT` จึงไม่ติดปัญหา CORS บน `file://`)

## แนวทางต่อยอดทีละไฟล์บน Google AI Studio
- แก้กฎ Dropdown / วันหยุดไทย / เพดาน 45,000 บาท -> ส่งเฉพาะไฟล์ `scripts/01_config.js`
- แก้สูตร SLA / การล็อกปุ่มอนุมัติ Storage -> ส่งเฉพาะไฟล์ `scripts/03_rules_engine.js`
- เพิ่มระบบอ่านไฟล์ `Shipping_Upload_Template_V2_Central.xlsx` -> ส่งเฉพาะไฟล์ `scripts/04_excel_sync.js`
- เพิ่มฟอร์ม `+ ADD JOB` และหน้าต่าง Preview Diff -> ส่งเฉพาะไฟล์ `scripts/05_ui_portal_log.js`
- เพิ่มกราฟ SQCD และกล่อง Watchlist -> ส่งเฉพาะไฟล์ `scripts/06_ui_dashboard.js`

## กฎความปลอดภัย (Data Privacy)
- ห้ามนำไฟล์ Excel ที่มีราคาซื้อขายจริงหรือรายชื่อคู่ค้าจริงอัปโหลดขึ้น AI Studio ให้ใช้เฉพาะ `data/mock_master_data.json` ตลอดช่วงพัฒนา
