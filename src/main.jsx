import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './styles.css'
import App from './App.jsx'

// Sau khi deploy bản mới, tab đang mở không còn tải được file cũ: tự tải lại trang một lần.
window.addEventListener('vite:preloadError', (event) => {
  const last = Number(sessionStorage.getItem('tis.reloaded'))
  if (Date.now() - last < 10000) return
  event.preventDefault()
  sessionStorage.setItem('tis.reloaded', Date.now())
  location.reload()
})

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>)
