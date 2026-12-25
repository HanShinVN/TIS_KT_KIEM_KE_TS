import { formatDate, typeName } from '../config.js'

const COLUMNS = [
  ['Mã QR', 22, (a) => a.qr_code],
  ['Người sử dụng', 26, (a) => a.user_name],
  ['Mã loại', 18, (a) => a.asset_type],
  ['Tên loại', 20, (a) => typeName(a.asset_type)],
  ['Tình trạng', 16, (a) => a.status],
  ['Vị trí / Phòng ban', 22, (a) => a.location],
  ['Người khai báo', 26, (a) => a.declared_by],
  ['Ngày kiểm kê', 18, (a) => formatDate(a.declared_at)],
  ['Ghi chú', 36, (a) => a.note],
  ['Ngày bỏ QR', 18, (a) => formatDate(a.voided_at)],
  ['Người bỏ QR', 26, (a) => a.voided_by],
  ['Lý do bỏ', 36, (a) => a.void_reason],
]

export async function exportExcel(assets) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const header = COLUMNS.map(([value]) => ({ value, fontWeight: 'bold' }))
  const rows = assets.map((a) => COLUMNS.map(([, , get]) => ({ type: String, value: get(a) || '' })))
  const day = new Date().toLocaleDateString('sv-SE')
  await writeExcelFile([header, ...rows], {
    columns: COLUMNS.map(([, width]) => ({ width })),
    stickyRowsCount: 1,
  }).toFile(`kiem-ke-tai-san-${day}.xlsx`)
}
