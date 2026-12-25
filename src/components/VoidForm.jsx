import { useState } from 'react'
import { Ban } from 'lucide-react'
import { voidAsset } from '../lib/api.js'

/** Bỏ QR: thao tác duy nhất còn lại với tài sản đã khai báo, không hoàn tác được. */
export default function VoidForm({ code, user, onVoided }) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(e) {
    e.preventDefault()
    if (!reason.trim()) { setError('Vui lòng nhập lý do.'); return }
    setBusy(true)
    setError('')
    try {
      await voidAsset(code, user, reason.trim())
    } catch (err) {
      setError(`Chưa bỏ được: ${err.message}`)
      setBusy(false)
      return
    }
    onVoided()
  }

  if (!open) {
    return <button type="button" className="button danger" onClick={() => setOpen(true)}><Ban size={18} aria-hidden />Bỏ QR này</button>
  }
  return (
    <form className="void-form" onSubmit={submit} noValidate>
      <p><strong>Bỏ {code}?</strong> QR này sẽ không dùng lại được và không thể hoàn tác. Muốn khai báo lại tài sản, hãy dán tem mới.</p>
      <label className="field"><span>Lý do</span>
        <input autoFocus value={reason} maxLength={300} onChange={(e) => { setReason(e.target.value); setError('') }} aria-invalid={Boolean(error)} />
      </label>
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="actions">
        <button type="button" className="button" onClick={() => setOpen(false)} disabled={busy}>Giữ lại</button>
        <button className="button primary" disabled={busy}>{busy ? 'Đang bỏ…' : 'Bỏ vĩnh viễn'}</button>
      </div>
    </form>
  )
}
