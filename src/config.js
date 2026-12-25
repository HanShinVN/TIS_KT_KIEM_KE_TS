export const ASSET_TYPES = [
  ['MH', 'Màn hình'],
  ['MI', 'Máy in'],
  ['MM_CHIEU', 'Máy chiếu'],
  ['MM_QUET-1130N', 'Máy quét 1130N'],
  ['MT_BANHP-S01', 'PC bàn'],
  ['MT_LAPTOP', 'Laptop'],
  ['TB_MAY-CC', 'Máy chấm công'],
  ['TB_SWITCH-PoE', 'Switch PoE'],
  ['TB_UPS', 'Bộ lưu điện'],
  ['TL_TULANH', 'Tủ lạnh'],
  ['MM_MLANH', 'Máy lạnh'],
  ['MM_NLANH-RWF', 'Máy nóng lạnh'],
]
export const OTHER = 'KHAC'

// value phải giữ nguyên để khớp với dữ liệu đã lưu.
export const STATUSES = [
  { value: 'Tốt', label: 'Tốt / Bình thường', tone: 'good' },
  { value: 'Chậm/Cũ', label: 'Chậm / Cũ', tone: 'warn' },
  { value: 'Hư hỏng', label: 'Hư hỏng / Sửa chữa', tone: 'bad' },
  { value: 'Chờ thanh lý', label: 'Chờ thanh lý', tone: 'muted' },
]

export const typeName = (code) => ASSET_TYPES.find(([value]) => value === code)?.[1] ?? code
export const statusTone = (value) => STATUSES.find((s) => s.value === value)?.tone ?? 'muted'
export const formatDate = (value) => value ? new Date(value).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
