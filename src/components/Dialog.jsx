import { useEffect, useRef } from 'react'

/** Hộp thoại gốc của trình duyệt: tự giữ focus và đóng bằng Esc. */
export default function Dialog({ onClose, dismissible = true, labelledBy, children }) {
  const ref = useRef(null)
  useEffect(() => {
    const dialog = ref.current
    if (!dialog.open) dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onCancel={(e) => { e.preventDefault(); if (dismissible) onClose() }}
      onKeyDown={(e) => { if (!dismissible && e.key === 'Escape') e.preventDefault() }}
      onClick={(e) => { if (dismissible && e.target === ref.current) onClose() }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  )
}
