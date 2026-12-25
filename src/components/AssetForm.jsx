import { useState } from 'react'
import { Save } from 'lucide-react'
import { ASSET_TYPES, OTHER, STATUSES } from '../config.js'

export default function AssetForm({ user, saving, onSubmit }) {
  const [form, setForm] = useState({ user_name: '', type: '', otherType: '', status: 'Tốt', location: '', note: '' })
  const [errors, setErrors] = useState({})
  const bind = (key) => ({
    id: `f-${key}`,
    value: form[key],
    onChange: (e) => { setForm((f) => ({ ...f, [key]: e.target.value })); setErrors((x) => ({ ...x, [key]: '' })) },
    'aria-invalid': Boolean(errors[key]),
    'aria-describedby': errors[key] ? `e-${key}` : undefined,
  })
  const errorText = (key) => errors[key] && <small id={`e-${key}`} className="field-error">{errors[key]}</small>

  function submit(e) {
    e.preventDefault()
    const found = {}
    if (!form.user_name.trim()) found.user_name = 'Vui lòng nhập người sử dụng.'
    if (!form.type) found.type = 'Vui lòng chọn loại tài sản.'
    if (form.type === OTHER && !form.otherType.trim()) found.otherType = 'Vui lòng nhập tên loại tài sản.'
    setErrors(found)
    const first = Object.keys(found)[0]
    if (first) { document.getElementById(`f-${first}`)?.focus(); return }
    onSubmit({
      user_name: form.user_name.trim(),
      asset_type: form.type === OTHER ? form.otherType.trim() : form.type,
      status: form.status,
      location: form.location.trim(),
      note: form.note.trim(),
    })
  }

  return (
    <form onSubmit={submit} noValidate className="asset-form">
      <div className="field">
        <div className="label-row">
          <label htmlFor="f-user_name">Người sử dụng</label>
          <button type="button" className="link" onClick={() => { setForm((f) => ({ ...f, user_name: user })); setErrors((x) => ({ ...x, user_name: '' })) }}>
            Là tôi
          </button>
        </div>
        <input {...bind('user_name')} maxLength={120} autoComplete="off" />
        {errorText('user_name')}
      </div>

      <div className="field">
        <label htmlFor="f-type">Loại tài sản</label>
        <select {...bind('type')}>
          <option value="" disabled>Chọn loại</option>
          {ASSET_TYPES.map(([value, label]) => <option key={value} value={value}>{label} ({value})</option>)}
          <option value={OTHER}>Khác (nhập tay)</option>
        </select>
        {errorText('type')}
      </div>
      {form.type === OTHER && (
        <div className="field">
          <label htmlFor="f-otherType">Tên loại tài sản</label>
          <input {...bind('otherType')} maxLength={120} autoComplete="off" />
          {errorText('otherType')}
        </div>
      )}

      <fieldset className="field">
        <legend>Tình trạng</legend>
        <div className="choices">
          {STATUSES.map((s) => (
            <label key={s.value} className={`choice ${s.tone}`}>
              <input type="radio" name="status" checked={form.status === s.value} onChange={() => setForm((f) => ({ ...f, status: s.value }))} />
              {s.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className="field half">
        <label htmlFor="f-location">Vị trí / Phòng ban <em>(không bắt buộc)</em></label>
        <input {...bind('location')} maxLength={120} autoComplete="off" />
      </div>
      <div className="field half">
        <label htmlFor="f-note">Ghi chú <em>(không bắt buộc)</em></label>
        <textarea {...bind('note')} rows={1} maxLength={500} />
      </div>

      <p className="muted">Người khai báo: <strong>{user}</strong>. Sau khi lưu sẽ không sửa lại được, hãy kiểm tra kỹ.</p>
      <button className="button primary large block" disabled={saving}>
        <Save size={20} aria-hidden />{saving ? 'Đang lưu…' : 'Lưu thông tin'}
      </button>
    </form>
  )
}
