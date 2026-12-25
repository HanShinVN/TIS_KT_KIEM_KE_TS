import { useMemo, useState } from 'react'
import { Download, RefreshCw, Search, SlidersHorizontal } from 'lucide-react'
import { formatDate, STATUSES, typeName } from '../config.js'
import { exportExcel } from '../lib/exportExcel.js'
import { NO_FILTER } from '../App.jsx'
import { ListState, Status } from '../components/Bits.jsx'
import VoidForm from '../components/VoidForm.jsx'
import Dialog from '../components/Dialog.jsx'
import { AssetDetails } from './DeclarePage.jsx'

export const NOBODY = 'Chưa ghi nhận'
const plain = (s) => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd')
const unique = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'))
const PAGE = 100

export default function AssetsPage({ list, reload, filter, setFilter, user }) {
  const [selected, setSelected] = useState(null)
  const [limit, setLimit] = useState(PAGE)
  const [showFilters, setShowFilters] = useState(false)
  const [exportError, setExportError] = useState('')
  const items = list.items ?? []
  const set = (key) => (e) => { setFilter({ ...filter, [key]: e.target.value }); setLimit(PAGE) }

  const shown = useMemo(() => {
    const words = plain(filter.text).split(/\s+/).filter(Boolean)
    return (list.items ?? []).filter((a) => {
      if (filter.state && (filter.state === 'voided') !== Boolean(a.voided_at)) return false
      if (filter.type && a.asset_type !== filter.type) return false
      if (filter.status && a.status !== filter.status) return false
      if (filter.by && (a.declared_by || NOBODY) !== filter.by) return false
      const text = plain([a.qr_code, a.user_name, a.asset_type, typeName(a.asset_type), a.location, a.note, a.declared_by].join(' '))
      return words.every((w) => text.includes(w))
    })
  }, [list.items, filter])

  const activeFilters = ['type', 'status', 'by', 'state'].filter((key) => filter[key] !== NO_FILTER[key]).length
  const filtering = Object.keys(NO_FILTER).some((key) => filter[key] !== NO_FILTER[key])
  const statuses = unique([...STATUSES.map((s) => s.value), ...items.map((a) => a.status)])

  async function download() {
    setExportError('')
    try { await exportExcel(shown) } catch { setExportError('Không tạo được file Excel. Hãy thử lại.') }
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Danh sách tài sản</h1>
        <div className="inline">
          <button className={`button compact ${list.loading ? 'loading' : ''}`} onClick={reload} disabled={list.loading}><RefreshCw size={18} aria-hidden /><span>Tải lại</span></button>
          <button className="button compact" onClick={download} disabled={!shown.length}><Download size={18} aria-hidden /><span>Xuất Excel</span></button>
        </div>
      </div>
      {exportError && <p className="notice bad" role="alert">{exportError}</p>}
      <ListState list={list} reload={reload} />
      {items.length > 0 && (
        <>
          <div className="toolbar">
            <label className="search"><Search size={18} aria-hidden />
              <input type="search" aria-label="Tìm tài sản" placeholder="Tìm mã, tên, vị trí…" value={filter.text} onChange={set('text')} />
            </label>
            <button className="button filter-toggle" aria-expanded={showFilters} aria-controls="filters" onClick={() => setShowFilters(!showFilters)}>
              <SlidersHorizontal size={18} aria-hidden />Lọc{activeFilters > 0 && <b>{activeFilters}</b>}
            </button>
            <div id="filters" className={`filters ${showFilters ? 'open' : ''}`}><div>
            <select aria-label="Lọc theo loại" value={filter.type} onChange={set('type')}>
              <option value="">Mọi loại</option>
              {unique(items.map((a) => a.asset_type)).map((v) => <option key={v} value={v}>{typeName(v)}</option>)}
            </select>
            <select aria-label="Lọc theo tình trạng" value={filter.status} onChange={set('status')}>
              <option value="">Mọi tình trạng</option>
              {statuses.map((v) => <option key={v}>{v}</option>)}
            </select>
            <select aria-label="Lọc theo người khai báo" value={filter.by} onChange={set('by')}>
              <option value="">Mọi người khai báo</option>
              {unique(items.map((a) => a.declared_by || NOBODY)).map((v) => <option key={v}>{v}</option>)}
            </select>
            <select aria-label="Lọc theo QR" value={filter.state} onChange={set('state')}>
              <option value="active">QR đang dùng</option>
              <option value="voided">QR đã bỏ</option>
              <option value="">Tất cả QR</option>
            </select>
            </div></div>
          </div>
          <p className="muted" role="status">
            {shown.length} / {items.length} tài sản{' '}
            {filtering && <button className="link" onClick={() => setFilter(NO_FILTER)}>Xóa bộ lọc</button>}
          </p>
          {shown.length === 0 ? <p className="empty">Không có tài sản nào khớp bộ lọc.</p> : (
            <table className="assets">
              <thead><tr><th>Mã QR</th><th>Người sử dụng</th><th>Loại</th><th>Tình trạng</th><th>Người khai báo</th><th>Ngày kiểm kê</th></tr></thead>
              <tbody>
                {shown.slice(0, limit).map((a, i) => (
                  <tr key={a.id} style={{ '--i': Math.min(i, 12) }} onClick={() => setSelected(a)}>
                    <td><button className="link strong">{a.qr_code}</button></td>
                    <td>{a.user_name}</td>
                    <td>{typeName(a.asset_type)}</td>
                    <td>{a.voided_at ? <span className="status muted">Đã bỏ</span> : <Status value={a.status} />}</td>
                    <td data-label="Khai báo: ">{a.declared_by || <span className="muted">{NOBODY}</span>}</td>
                    <td className="muted">{formatDate(a.declared_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {shown.length > limit && <button className="button block" onClick={() => setLimit(limit + PAGE)}>Xem thêm {Math.min(PAGE, shown.length - limit)} tài sản</button>}
        </>
      )}
      {selected && <AssetDialog asset={selected} user={user} onClose={() => setSelected(null)} onVoided={() => { setSelected(null); reload() }} />}
    </div>
  )
}

function AssetDialog({ asset, user, onClose, onVoided }) {
  return (
    <Dialog onClose={onClose} labelledBy="asset-title">
      <h2 id="asset-title" className="code">{asset.qr_code}</h2>
      <AssetDetails asset={asset} />
      {!asset.voided_at && <VoidForm code={asset.qr_code} user={user} onVoided={onVoided} />}
      <button className="button dialog-close" onClick={onClose}>Đóng</button>
    </Dialog>
  )
}
