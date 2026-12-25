import { useCallback, useEffect, useMemo, useState } from 'react'
import { FileDown, RotateCcw } from 'lucide-react'
import { createLabelPdf, labelCode, labelText, logoMark, MAX_LABELS, PER_SHEET, qrShapes, SHEET, slotPosition } from '../lib/labels.js'
import { formatDate } from '../config.js'
import { labelInfo, registerLabels } from '../lib/api.js'
import { savePrintOffset, usePrintOffset } from '../lib/storage.js'

const inRange = (text, min, max) => /^\d+$/.test(text) && Number(text) >= min && Number(text) <= max
const rangeText = (start, count, year) =>
  count === 1 ? labelCode(start, year) : `${labelCode(start, year)} đến ${labelCode(start + count - 1, year)}`

export default function LabelsPage({ user }) {
  const offset = usePrintOffset()
  const [year, setYear] = useState(() => String(new Date().getFullYear()))
  const [start, setStart] = useState(null) // null: database cấp số tiếp theo
  const [count, setCount] = useState(String(PER_SHEET))
  const [first, setFirst] = useState('1')
  const [outline, setOutline] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  const [info, setInfo] = useState({ year: null, next: 1, prints: [] })
  const [infoError, setInfoError] = useState('')

  const yearNumber = inRange(year, 2000, 2099) ? Number(year) : null
  const loadInfo = useCallback(async (isCurrent = () => true) => {
    if (!yearNumber) return
    setInfoError('')
    try {
      const reply = await labelInfo(yearNumber)
      if (isCurrent()) setInfo({ year: yearNumber, ...reply })
    } catch (error) {
      if (isCurrent()) setInfoError(error.message)
    }
  }, [yearNumber])
  useEffect(() => {
    let current = true
    loadInfo(() => current)
    return () => { current = false }
  }, [loadInfo])

  const startText = start ?? String(info.next)
  const errors = {
    year: !inRange(year, 2000, 2099) && 'Năm từ 2000 đến 2099.',
    start: !inRange(startText, 1, 999999) && 'STT phải là số từ 1.',
    count: !inRange(count, 1, MAX_LABELS) && `Từ 1 đến ${MAX_LABELS} tem.`,
    first: !inRange(first, 1, PER_SHEET) && `Từ 1 đến ${PER_SHEET}.`,
  }
  const valid = !Object.values(errors).some(Boolean)
  const job = useMemo(
    () => (valid ? { year: Number(year), start: Number(startText), count: Number(count), skip: Number(first) - 1 } : null),
    [valid, year, startText, count, first],
  )
  const loadingInfo = info.year !== yearNumber

  async function download(e) {
    e.preventDefault()
    if (!job) return
    setBusy(true)
    setMessage(null)
    try {
      // Máy khác có thể vừa lấy số đang hiển thị, nên dùng số database trả về.
      const first = outline ? job.start : await registerLabels(job.year, start === null ? null : job.start, job.count, user)
      const pdf = await createLabelPdf({ ...job, start: first, offset, outline })
      pdf.save(`tem-kiem-ke-${job.year}-${first}-${first + job.count - 1}${outline ? '-thu' : ''}.pdf`)
      const range = rangeText(first, job.count, job.year)
      if (outline) {
        setMessage({ tone: 'good', text: `Đã tạo file in thử ${range}. Bản thử không tính vào số đã in.` })
        return
      }
      setStart(null)
      setMessage({ tone: 'good', text: `Đã tạo file ${range}. Khi in, chọn khổ A4 và tỷ lệ 100%.` })
      loadInfo()
    } catch (error) {
      setMessage({ tone: 'bad', text: `Không tạo được file: ${error.message}` })
    } finally {
      setBusy(false)
    }
  }

  function reprint(p) {
    setYear(String(p.year)); setStart(String(p.start_number)); setCount(String(p.count)); setMessage(null)
    window.scrollTo(0, 0)
  }

  const input = (key, label, value, onChange) => (
    <div className="field">
      <label htmlFor={`l-${key}`}>{label}</label>
      <input id={`l-${key}`} inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value.trim())}
        aria-invalid={Boolean(errors[key])} aria-describedby={errors[key] ? `le-${key}` : undefined} />
      {errors[key] && <small id={`le-${key}`} className="field-error">{errors[key]}</small>}
    </div>
  )

  return (
    <div className="page">
      <h1>In tem QR</h1>
      <div className="labels">
        <div className="label-history">
          <form onSubmit={download} noValidate className="panel">
            <div className="pair">
              {input('year', 'Năm kiểm kê', year, (v) => { setYear(v); setStart(null) })}
              {input('start', 'Từ STT', startText, setStart)}
            </div>
            <div className="pair">
              {input('count', 'Số tem', count, setCount)}
              {input('first', 'Bắt đầu ở ô', first, setFirst)}
            </div>
            <p className="muted">
              {job && <><strong>{rangeText(job.start, job.count, job.year)}</strong>, cần {Math.ceil((job.skip + job.count) / PER_SHEET)} tờ. </>}
              Tờ đã bóc bớt tem? Bấm vào ô trống đầu tiên trên hình.
            </p>
            <details>
              <summary>Canh lề máy in</summary>
              <div>
                <p className="muted">In thử lên giấy thường, áp lên tờ tem và soi trước đèn. Nếu lệch, nhập số mm cần dịch.</p>
                <div className="pair">
                  {[['x', 'Sang phải (mm)'], ['y', 'Xuống dưới (mm)']].map(([axis, label]) => (
                    <label key={axis} className="field"><span>{label}</span>
                      <input type="number" step="0.5" min="-10" max="10" defaultValue={offset[axis]}
                        onChange={(e) => {
                          const value = e.target.valueAsNumber || 0
                          if (Math.abs(value) <= 10) savePrintOffset({ ...offset, [axis]: value })
                        }} />
                    </label>
                  ))}
                </div>
                <label className="check"><input type="checkbox" checked={outline} onChange={(e) => setOutline(e.target.checked)} />In viền tem (bản in thử)</label>
              </div>
            </details>
            {infoError && (
              <div className="notice bad" role="alert"><p>Không lấy được số tem: {infoError}</p>
                <button type="button" className="button" onClick={() => loadInfo()}>Thử lại</button></div>
            )}
            {message && <p className={`notice ${message.tone}`} role="status">{message.text}</p>}
            <button className="button primary large block" disabled={!job || busy || loadingInfo}>
              <FileDown size={20} aria-hidden />{busy ? 'Đang tạo file…' : loadingInfo ? 'Đang lấy số tiếp theo…' : outline ? 'Tải PDF in thử' : 'Tải PDF để in'}
            </button>
          </form>

          {info.prints.length > 0 && (
            <section>
              <h2>Tem đã in</h2>
              <ul>
                {info.prints.map((p) => (
                  <li key={p.id}>
                    <div><strong>{rangeText(p.start_number, p.count, p.year)}</strong><p className="muted">{p.count} tem, {p.printed_by}, {formatDate(p.printed_at)}</p></div>
                    <button className="button" onClick={() => reprint(p)}><RotateCcw size={16} aria-hidden />In lại</button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        <SheetPreview job={job} onPick={(index) => setFirst(String(index + 1))} />
      </div>
    </div>
  )
}

function SheetPreview({ job, onPick }) {
  const labels = useMemo(() => {
    if (!job) return []
    return Array.from({ length: Math.min(job.count, PER_SHEET - job.skip) }, (_, i) => {
      const code = labelCode(job.start + i, job.year)
      const { ops, logo } = qrShapes(code)
      const path = ops.map(([op, ...points]) => op + points.map((v) => v.toFixed(2)).join(' ')).join('')
      return { code, path, logo, text: labelText(code), ...slotPosition(job.skip + i) }
    })
  }, [job])

  return (
    <svg className="sheet" viewBox={`0 0 ${SHEET.width} ${SHEET.height}`} role="img" aria-label="Xem trước tờ tem đầu tiên">
      {Array.from({ length: PER_SHEET }, (_, i) => (
        <rect key={i} {...slotPosition(i)} width={SHEET.labelWidth} height={SHEET.labelHeight} rx="1"
          className={`slot ${job && i < job.skip ? 'skipped' : ''}`} onClick={() => onPick(i)} />
      ))}
      {labels.map((l) => (
        <g key={l.code} transform={`translate(${l.x} ${l.y})`}>
          <path d={l.path} />
          <image href={logoMark} {...l.logo} />
          <text x={l.text.x} y={l.text.y} fontSize={l.text.size} className="label-number">{l.text.number}<tspan>{l.text.year}</tspan></text>
          <text x={l.text.x} y={l.text.brandY} fontSize={l.text.brandSize} className="label-brand">{l.text.brand}</text>
        </g>
      ))}
    </svg>
  )
}
