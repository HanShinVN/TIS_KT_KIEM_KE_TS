import { RefreshCw } from 'lucide-react'
import { statusTone } from '../config.js'

export const Status = ({ value }) => <span className={`status ${statusTone(value)}`}>{value || 'Chưa rõ'}</span>

/** Dấu xác nhận tự vẽ nét. */
export const Tick = () => (
  <svg className="tick" viewBox="0 0 48 48" aria-hidden><circle cx="24" cy="24" r="22" /><path d="M14 24.5l7 7 13-14" /></svg>
)

/** Các trạng thái dùng chung của trang đọc danh sách. Trả về null khi đã có dữ liệu. */
export function ListState({ list, reload }) {
  if (list.error) {
    return (
      <div className="notice bad" role="alert">
        <p>Không tải được danh sách: {list.error}</p>
        <button className="button" onClick={reload}><RefreshCw size={16} aria-hidden />Thử lại</button>
      </div>
    )
  }
  if (!list.items) {
    return (
      <div className="skeleton" role="status" aria-label="Đang tải danh sách">
        {[0, 1, 2, 3, 4].map((i) => <span key={i} />)}
      </div>
    )
  }
  if (!list.items.length) {
    return (
      <div className="empty">
        <p>Chưa có tài sản nào.</p>
        <a className="button primary" href="#khai-bao">Khai báo tài sản đầu tiên</a>
      </div>
    )
  }
  return null
}
