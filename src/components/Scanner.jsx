import { useEffect, useRef, useState } from 'react'
import { Camera, CameraOff, Flashlight, ImageUp } from 'lucide-react'
import { centerSquare, createDecoder, decodeFile, drawRegion, visibleRegion } from '../lib/qr.js'
import { cameraWasOn, rememberCamera } from '../lib/storage.js'
import { Tick } from './Bits.jsx'

const FOUND_PAUSE = 550 // đủ để thấy dấu xác nhận trước khi chuyển sang form

function cameraError(error) {
  if (!window.isSecureContext) return 'Camera chỉ hoạt động khi mở trang bằng https.'
  if (error.name === 'NotAllowedError') return 'Trình duyệt đang chặn camera. Hãy cấp quyền camera cho trang này rồi thử lại.'
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return 'Không tìm thấy camera trên thiết bị.'
  if (error.name === 'NotReadableError') return 'Camera đang được ứng dụng khác sử dụng.'
  return 'Không bật được camera. Bạn có thể quét từ ảnh hoặc nhập mã bằng tay.'
}

export default function Scanner({ onScan }) {
  const [on, setOn] = useState(cameraWasOn)
  const [phase, setPhase] = useState('starting') // starting | scanning | found
  const [torch, setTorch] = useState(null) // null: máy không có đèn
  const [error, setError] = useState('')
  const videoRef = useRef(null)
  const trackRef = useRef(null)
  const onScanRef = useRef(onScan)
  useEffect(() => { onScanRef.current = onScan })

  useEffect(() => {
    if (!on) return undefined
    const video = videoRef.current
    let active = true
    let stream
    let timer
    setPhase('starting')
    setTorch(null)

    async function run() {
      try {
        if (!navigator.mediaDevices) throw new Error()
        stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } },
        })
        if (!active) { stream.getTracks().forEach((t) => t.stop()); return }
        video.srcObject = stream
        await video.play()
        const decode = await createDecoder()
        if (!active) return
        trackRef.current = stream.getVideoTracks()[0]
        if (trackRef.current.getCapabilities?.().torch) setTorch(false)
        rememberCamera(true)
        setPhase('scanning')

        const canvas = document.createElement('canvas')
        let turn = 0
        const scan = async () => {
          if (!active) return
          let text = ''
          if (video.videoWidth) {
            // Luân phiên: cả khung (tem ở gần) và vùng giữa phóng to (tem nhỏ, ở xa).
            const region = visibleRegion(video)
            drawRegion(canvas, video, turn++ % 2 ? centerSquare(region, 0.5) : region, 800)
            text = await decode(canvas).catch(() => '')
          }
          if (!active) return
          if (!text) { timer = setTimeout(scan, 60); return }
          video.pause()
          navigator.vibrate?.(120)
          setPhase('found')
          timer = setTimeout(() => active && onScanRef.current(text), FOUND_PAUSE)
        }
        scan()
      } catch (e) {
        if (!active) return
        setError(cameraError(e))
        setOn(false)
        rememberCamera(false)
      }
    }
    run()

    return () => {
      active = false
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
      video.srcObject = null
    }
  }, [on])

  async function scanImage(e) {
    const file = e.target.files[0]
    e.target.value = ''
    if (!file) return
    setError('')
    const text = await decodeFile(file).catch(() => '')
    if (text) onScan(text)
    else setError('Không tìm thấy mã QR trong ảnh. Hãy chụp gần và rõ hơn.')
  }

  async function toggleTorch() {
    try {
      await trackRef.current.applyConstraints({ advanced: [{ torch: !torch }] })
      setTorch(!torch)
    } catch { setTorch(null) }
  }

  return (
    <section aria-label="Quét mã QR" className="scanner">
      <div className={`camera ${on ? phase : 'off'}`}>
        <video ref={videoRef} muted playsInline aria-hidden />
        {on ? (
          <>
            <div className="viewfinder" aria-hidden>
              <span /><span /><span /><span />
              {phase === 'scanning' && <i />}
              {phase === 'found' && <Tick />}
            </div>
            <p className="camera-hint" role="status">
              {phase === 'starting' && 'Đang bật camera…'}
              {phase === 'scanning' && 'Đang tự động quét. Đưa mã QR vào khung.'}
              {phase === 'found' && 'Đã nhận mã'}
            </p>
          </>
        ) : (
          <button className="button primary large" onClick={() => { setError(''); setOn(true) }}>
            <Camera size={20} aria-hidden />Bật camera
          </button>
        )}
      </div>
      {error && <p className="notice bad" role="alert">{error}</p>}
      <div className="camera-tools">
        <label className="button">
          <ImageUp size={18} aria-hidden />Quét từ ảnh
          <input type="file" accept="image/*" onChange={scanImage} className="visually-hidden" />
        </label>
        {on && torch !== null && (
          <button className="button" onClick={toggleTorch} aria-pressed={torch}><Flashlight size={18} aria-hidden />Đèn</button>
        )}
        {on && (
          <button className="button" onClick={() => { setOn(false); rememberCamera(false) }}>
            <CameraOff size={18} aria-hidden />Tắt camera
          </button>
        )}
      </div>
    </section>
  )
}
