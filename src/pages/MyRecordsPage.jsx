import { useState } from 'react'
import { RefreshCw, Trash2 } from 'lucide-react'
import { typeName } from '../config.js'
import { removeRecord, retryRecord, syncPending, useRecords } from '../lib/storage.js'
import { Status } from '../components/Bits.jsx'

const STATE = { sent: ['good', 'Đã gửi'], pending: ['warn', 'Chờ gửi'], failed: ['bad', 'Không gửi được'] }

export default function MyRecordsPage() {
  const records = useRecords()
  const [busy, setBusy] = useState(false)
  const pending = records.filter((r) => r.state === 'pending').length
  const today = records.filter((r) => new Date(r.at).toDateString() === new Date().toDateString()).length

  async function run(task) {
    setBusy(true)
    try { await task() } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <h1>Khai báo từ thiết bị này</h1>
      {records.length > 0 && <p className="muted">Hôm nay {today} tài sản, tổng cộng {records.length}.</p>}
      {pending > 0 && (
        <div className="notice warn">
          <p>{pending} bản đang chờ gửi lên máy chủ.</p>
          <button className="button" disabled={busy} onClick={() => run(syncPending)}>
            <RefreshCw size={16} aria-hidden />{busy ? 'Đang gửi…' : 'Gửi ngay'}
          </button>
        </div>
      )}
      {!records.length && <p className="empty">Chưa có khai báo nào trên thiết bị này.</p>}
      <ul className="records">
        {records.map((r, i) => (
          <li key={r.id} style={{ '--i': Math.min(i, 12) }}>
            <div className="record-head">
              <strong>{r.data.qr_code}</strong>
              <span className={`status ${STATE[r.state][0]}`}>{STATE[r.state][1]}</span>
            </div>
            <p>{r.data.user_name} · {typeName(r.data.asset_type)} · <Status value={r.data.status} /></p>
            <p className="muted">
              Khai báo bởi {r.data.declared_by}, {new Date(r.at).toLocaleString('vi-VN')}
            </p>
            {r.state === 'failed' && (
              <>
                <p className="field-error">{r.error}</p>
                <div className="inline">
                  <button className="button" disabled={busy} onClick={() => run(() => retryRecord(r.id))}><RefreshCw size={16} aria-hidden />Gửi lại</button>
                  <button className="button" disabled={busy} onClick={() => confirm(`Xóa bản chưa gửi của ${r.data.qr_code}? Không thể khôi phục.`) && removeRecord(r.id)}>
                    <Trash2 size={16} aria-hidden />Xóa
                  </button>
                </div>
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
