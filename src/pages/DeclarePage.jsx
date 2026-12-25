import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, QrCode } from 'lucide-react'
import { declareAsset, lookupAsset, NetworkError } from '../lib/api.js'
import { addRecord, useRecords } from '../lib/storage.js'
import { formatDate, typeName } from '../config.js'
import AssetForm from '../components/AssetForm.jsx'
import VoidForm from '../components/VoidForm.jsx'
import Scanner from '../components/Scanner.jsx'
import { Status, Tick } from '../components/Bits.jsx'

const newId = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`

export default function DeclarePage({ user, code, setCode }) {
  const [message, setMessage] = useState(null)
  const finish = (next) => { setMessage(next); setCode(''); window.scrollTo(0, 0) }

  return (
    <div className={`page ${code ? 'narrow' : 'scan-page'}`}>
      {message && !code && (
        <p className={`notice ${message.tone}`} role="status"><Tick />{message.text}</p>
      )}
      {code
        ? <Declaration key={code} code={code} user={user} onDone={finish} onBack={() => finish(null)} />
        : <CodeInput onCode={(value) => { setMessage(null); setCode(value) }} />}
    </div>
  )
}

function CodeInput({ onCode }) {
  const [manual, setManual] = useState('')
  const accept = (value) => value.trim() && onCode(value.trim())
  const recent = useRecords().slice(0, 5)
  return (
    <>
      <h1>Quét mã tài sản</h1>
      <Scanner onScan={accept} />
      <div className="scan-side">
      <form className="manual" onSubmit={(e) => { e.preventDefault(); accept(manual) }}>
        <label htmlFor="manual-code">Hoặc nhập mã bằng tay</label>
        <div className="inline">
          <input id="manual-code" value={manual} onChange={(e) => setManual(e.target.value)} autoComplete="off" autoCapitalize="off" spellCheck={false} />
          <button className="button" disabled={!manual.trim()}>Tiếp tục</button>
        </div>
      </form>
      {recent.length > 0 && (
        <section className="recent">
          <h2>Vừa khai báo</h2>
          <ul>{recent.map((r) => <li key={r.id}><strong>{r.data.qr_code}</strong><span>{typeName(r.data.asset_type)}</span><span className="muted">{r.data.user_name}</span></li>)}</ul>
          <a className="link" href="#cua-toi">Xem tất cả</a>
        </section>
      )}
      </div>
    </>
  )
}

function Declaration({ code, user, onDone, onBack }) {
  // checking | new | found | unknown (không tra cứu được)
  const [lookup, setLookup] = useState({ state: 'checking' })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const clientId = useRef(null)

  const check = useCallback(async (isCurrent = () => true) => {
    setLookup({ state: 'checking' })
    let next
    try {
      const asset = await lookupAsset(code)
      next = asset ? { state: 'found', asset } : { state: 'new' }
    } catch (e) {
      next = { state: 'unknown', error: e.message }
    }
    if (isCurrent()) setLookup(next)
  }, [code])

  useEffect(() => {
    let current = true
    check(() => current)
    return () => { current = false }
  }, [check])

  async function save(values) {
    setSaving(true)
    setError('')
    clientId.current ??= newId() // giữ nguyên khi bấm lưu lại, để server nhận ra bản trùng
    const data = { qr_code: code, ...values, declared_by: user, client_id: clientId.current }
    const record = { id: data.client_id, at: Date.now(), data }
    try {
      const reply = await declareAsset(data)
      if (reply.result === 'duplicate' || reply.result === 'voided') {
        setError(reply.message || 'Mã này đã có dữ liệu.')
        check()
        return
      }
      if (reply.result !== 'success') throw new Error('Máy chủ không xác nhận đã lưu')
      addRecord({ ...record, state: 'sent' })
      onDone({ tone: 'good', text: `Đã lưu ${code}. Sẵn sàng quét mã tiếp theo.` })
    } catch (e) {
      if (e instanceof NetworkError) {
        if (addRecord({ ...record, state: 'pending' })) {
          onDone({ tone: 'warn', text: `Mất kết nối. ${code} đã lưu tạm trên máy và sẽ tự gửi khi có mạng.` })
        } else {
          setError('Mất kết nối và trình duyệt không cho lưu tạm. Hãy giữ trang này và bấm lưu lại khi có mạng.')
        }
      } else {
        setError(`Chưa lưu được: ${e.message}`)
      }
    } finally {
      setSaving(false)
    }
  }

  const { state, asset } = lookup
  return (
    <div className="declaration">
      <button className="link back" onClick={onBack} disabled={saving}><ArrowLeft size={18} aria-hidden />Quét mã khác</button>
      <h1 className="code"><QrCode size={24} aria-hidden />{code}</h1>
      {error && <p className="notice bad" role="alert">{error}</p>}
      {state === 'checking' && <div className="skeleton" role="status" aria-label="Đang kiểm tra mã"><span /><span /><span /></div>}
      {state === 'new' && <p className="notice good" role="status">Tài sản mới, chưa có dữ liệu.</p>}
      {state === 'unknown' && (
        <div className="notice warn" role="status">
          <p>Chưa kiểm tra được mã này đã khai báo hay chưa ({lookup.error}). Bạn vẫn có thể nhập và lưu.</p>
          <button className="button" onClick={() => check()} disabled={saving}>Kiểm tra lại</button>
        </div>
      )}
      {state === 'found' && (
        <section className="found">
          <p className={`notice ${asset.voided_at ? 'bad' : 'warn'}`} role="status">
            {asset.voided_at ? 'QR này đã bỏ, không dùng lại được. Hãy dán tem mới.' : 'QR này đã được khai báo và không thể sửa.'}
          </p>
          <AssetDetails asset={asset} />
          {!asset.voided_at && (
            <VoidForm code={code} user={user} onVoided={() => onDone({ tone: 'good', text: `Đã bỏ ${code}. Dán tem mới nếu cần khai báo lại tài sản.` })} />
          )}
        </section>
      )}
      {(state === 'new' || state === 'unknown') && (
        <AssetForm user={user} saving={saving} onSubmit={save} />
      )}
    </div>
  )
}

export function AssetDetails({ asset }) {
  const rows = [
    ['Người sử dụng', asset.user_name],
    ['Loại tài sản', typeName(asset.asset_type)],
    ['Tình trạng', <Status key="s" value={asset.status} />],
    ['Vị trí / Phòng ban', asset.location],
    ['Ghi chú', asset.note],
    ['Người khai báo', asset.declared_by],
    ['Ngày kiểm kê', formatDate(asset.declared_at)],
    ['Bỏ QR bởi', asset.voided_by],
    ['Ngày bỏ', formatDate(asset.voided_at)],
    ['Lý do bỏ', asset.void_reason],
  ].filter(([, value]) => value)
  return <dl className="details">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
}
