import { useState } from 'react'
import logo from '../assets/logo.png'
import { saveUser } from '../lib/storage.js'
import Dialog from './Dialog.jsx'

export default function NameDialog({ current, onClose }) {
  const [name, setName] = useState(current)
  const [error, setError] = useState('')

  function submit(e) {
    e.preventDefault()
    const clean = name.trim().replace(/\s+/g, ' ')
    if (clean.split(' ').length < 2) {
      setError('Vui lòng nhập đầy đủ họ và tên.')
      return
    }
    saveUser(clean)
    onClose()
  }

  return (
    <Dialog onClose={onClose} dismissible={Boolean(current)} labelledBy="name-title">
      <form onSubmit={submit} noValidate>
        {!current && <img src={logo} alt="TIS Insurance Broker" className="welcome-logo" />}
        <h2 id="name-title">{current ? 'Đổi người khai báo' : 'Bạn là ai?'}</h2>
        <p className="muted">
          Tên này được lưu trên thiết bị và gắn vào mỗi tài sản bạn khai báo.
          {current && ' Các bản đã khai báo trước đó giữ nguyên tên cũ.'}
        </p>
        <label className="field">
          <span>Họ và tên</span>
          <input
            autoFocus autoComplete="name" maxLength={80} value={name}
            onChange={(e) => { setName(e.target.value); setError('') }}
            aria-invalid={Boolean(error)} aria-describedby={error ? 'name-error' : undefined}
          />
          {error && <small id="name-error" className="field-error">{error}</small>}
        </label>
        <div className="actions">
          {current && <button type="button" className="button" onClick={onClose}>Hủy</button>}
          <button className="button primary">{current ? 'Lưu tên' : 'Bắt đầu kiểm kê'}</button>
        </div>
      </form>
    </Dialog>
  )
}
