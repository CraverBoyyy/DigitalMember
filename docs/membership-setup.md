# ระดับสมาชิกและบัตรรายปี

## กติกา (แก้ได้ที่ `lib/membership.ts`)

| ระดับ | ยอดจ่ายจริงต่อปี | ส่วนลด |
|---|---|---|
| Green | - | 0% |
| Red | 10,000 บาท | 3% |
| Silver | 20,000 บาท | 5% |
| Gold | 30,000 บาท | 7% |
| Black | เชิญเท่านั้น | 10% |

- ยอดครบเลื่อนทันที สูงสุดปีละ 1 ขั้น ยอดเริ่มนับใหม่ 1 ม.ค.
- สิ้นปียอดไม่ถึงเกณฑ์ของระดับที่ถือ จะลดลง 1 ขั้น
- บัตรรายปี 399 บาท ส่วนลด 15% ไม่บวกกับส่วนลดระดับ
- พนักงานต้องกรอกยอดบิลทุกครั้ง

## ติดตั้ง

รันใน Supabase > SQL Editor ตามลำดับ: `001_membership.sql` แล้ว `002_spend_tiers.sql`

## เชิญบัตร Black

Supabase > Table Editor > `black_invites` > Insert row: `member_id` (คัดลอกจากตาราง `members`) และ `expires_on` (เช่น 2027-12-31)

## ติดตั้งส่วนใหม่

รัน `supabase/migrations/004_items_and_member_admin.sql` ใน Supabase > SQL Editor

รันต่อด้วย `supabase/migrations/005_loyalty_admin_tiers.sql`

## การใช้งาน

- Loyalty Card = บัตรรายปี 399 บาท เปิดได้เฉพาะ `/admin` แท็บ "เพิ่ม Loyalty Card"
- แก้ข้อมูลและเพิ่ม/ลบแต้ม: `/admin/members`
- ของแลก: สร้างใน `/admin` แท็บ "ของแลก" แล้วพนักงานแลก/ใช้ในหน้า `/staff`
