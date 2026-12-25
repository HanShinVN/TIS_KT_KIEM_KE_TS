import QRCode from 'qrcode'
import logoMark from '../assets/logo-mark.png'

/** Giấy tem TOMY No. 132, khổ A4, đo từ bản scan. Đơn vị: mm. */
export const SHEET = {
  width: 210, height: 297,
  columns: 4, rows: 12,
  left: 9, top: 20.9,
  labelWidth: 45.7, labelHeight: 21.2,
  gapX: 3, gapY: 0,
}
export const PER_SHEET = SHEET.columns * SHEET.rows
export const MAX_LABELS = PER_SHEET * 20

// QR chừa lề hơn 3 mm mỗi phía và tem không có khung viền: máy in lệch 1-2 mm vẫn đẹp, vẫn quét được.
const QR_SIZE = 15
const QR_X = 3.4
const QR_Y = (SHEET.labelHeight - QR_SIZE) / 2
const TEXT_X = QR_X + QR_SIZE + 3
const TEXT_WIDTH = SHEET.labelWidth - TEXT_X - 2.8
const PT = 25.4 / 72 // 1 point = 0,353 mm
const BRAND = 'TIS Insurance Broker'

/** Nội dung QR cũng chính là chữ in trên tem, nên có thể nhập tay khi QR bị mờ. */
export const labelCode = (number, year) => `${String(number).padStart(4, '0')}/${year}`

export function slotPosition(index) {
  const column = index % SHEET.columns
  const row = Math.floor(index / SHEET.columns)
  return {
    x: SHEET.left + column * (SHEET.labelWidth + SHEET.gapX),
    y: SHEET.top + row * (SHEET.labelHeight + SHEET.gapY),
  }
}

/** Chữ trên tem. Độ rộng Helvetica đậm: 0,556 em mỗi chữ số, 0,278 em dấu gạch chéo. */
export function labelText(code) {
  const [number, year] = code.split('/')
  const size = Math.min(12.5 * PT, TEXT_WIDTH / (0.556 * (number.length + year.length) + 0.278))
  return { x: TEXT_X, number, year: `/${year}`, size, y: SHEET.labelHeight / 2 + 0.6, brand: BRAND, brandSize: 5.6 * PT, brandY: SHEET.labelHeight / 2 + 3.9 }
}

// Phiên bản 3 (29 x 29 ô): ô to hơn nên QR 15 mm đọc được từ xa ngang QR 17,5 mm phiên bản 4.
// Giữa QR chừa 9 x 5 ô cho logo, mức sửa lỗi H bù lại phần bị che.
const VERSION = 3
const HOLE = { width: 9, height: 5 }
const DIRECTIONS = [[1, 0], [0, 1], [-1, 0], [0, -1]]
const CURVE = 0.4477 // 1 - 0,5523: tay đòn Bezier của cung tròn

/** Nối các đỉnh (kèm hướng đi vào/đi ra) thành một nét kín có góc bo. */
function roundedLoop(corners) {
  const ops = []
  corners.forEach(({ x, y, from, to, radius }, i) => {
    const [fx, fy] = DIRECTIONS[from]
    const [tx, ty] = DIRECTIONS[to]
    ops.push([i ? 'L' : 'M', x - fx * radius, y - fy * radius])
    ops.push(['C', x - fx * radius * CURVE, y - fy * radius * CURVE, x + tx * radius * CURVE, y + ty * radius * CURVE, x + tx * radius, y + ty * radius])
  })
  return [...ops, ['Z']]
}

function roundedSquare(x, y, side, radius, reverse = false) {
  const corners = [[x + side, y, 0, 1], [x + side, y + side, 1, 2], [x, y + side, 2, 3], [x, y, 3, 0]]
    .map(([cx, cy, from, to]) => ({ x: cx, y: cy, radius, from, to }))
  // Đi ngược chiều để khoét lỗ.
  return roundedLoop(reverse ? corners.reverse().map((c) => ({ ...c, from: (c.to + 2) % 4, to: (c.from + 2) % 4 })) : corners)
}

/** Đi theo đường biên của các ô đen, để những ô kề nhau liền thành một nét bo tròn. */
function traceModules(isDark, size) {
  const edges = new Map() // "x,y" -> các hướng đi ra
  const add = (x, y, direction) => edges.set(`${x},${y}`, [...(edges.get(`${x},${y}`) ?? []), direction])
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (!isDark(x, y)) continue
      if (!isDark(x, y - 1)) add(x, y, 0)
      if (!isDark(x + 1, y)) add(x + 1, y, 1)
      if (!isDark(x, y + 1)) add(x + 1, y + 1, 2)
      if (!isDark(x - 1, y)) add(x, y + 1, 3)
    }
  }
  const take = (key, direction) => {
    const left = edges.get(key).filter((d) => d !== direction)
    if (left.length) edges.set(key, left)
    else edges.delete(key)
  }
  const ops = []
  while (edges.size) {
    const [startKey, [startDirection]] = edges.entries().next().value
    let [x, y] = startKey.split(',').map(Number)
    let direction = startDirection
    const corners = []
    do {
      take(`${x},${y}`, direction)
      x += DIRECTIONS[direction][0]
      y += DIRECTIONS[direction][1]
      const next = edges.get(`${x},${y}`) ?? [startDirection]
      const right = (direction + 1) % 4 // hai ô chỉ chạm góc thì tách rời
      const to = next.includes(right) ? right : next[0]
      if (to !== direction) corners.push({ x, y, from: direction, to, radius: to === right ? 0.46 : 0.28 })
      direction = to
    } while (`${x},${y}` !== startKey || direction !== startDirection)
    ops.push(...roundedLoop(corners))
  }
  return ops
}

/** Nét vẽ của QR (một hình duy nhất) và khung logo, tọa độ mm tính từ góc trên trái của tem. */
export function qrShapes(code) {
  const { modules } = QRCode.create(code, { errorCorrectionLevel: 'H', version: VERSION })
  const n = modules.size
  const unit = QR_SIZE / n
  const holeX = (n - HOLE.width) / 2
  const holeY = (n - HOLE.height) / 2
  const inEye = (x, y) => (x < 7 && y < 7) || (x >= n - 7 && y < 7) || (x < 7 && y >= n - 7)
  const inHole = (x, y) => x >= holeX && x < holeX + HOLE.width && y >= holeY && y < holeY + HOLE.height
  const isDark = (x, y) => x >= 0 && y >= 0 && x < n && y < n && !inEye(x, y) && !inHole(x, y) && Boolean(modules.get(y, x))

  const ops = traceModules(isDark, n)
  for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
    ops.push(...roundedSquare(x, y, 7, 2), ...roundedSquare(x + 1, y + 1, 5, 1.2, true), ...roundedSquare(x + 2, y + 2, 3, 0.9))
  }
  const logoWidth = (HOLE.width - 1) * unit
  const logoHeight = logoWidth / 2
  return {
    ops: ops.map(([op, ...points]) => [op, ...points.map((v, i) => (i % 2 ? QR_Y : QR_X) + v * unit)]),
    logo: { x: QR_X + (QR_SIZE - logoWidth) / 2, y: QR_Y + (QR_SIZE - logoHeight) / 2, width: logoWidth, height: logoHeight },
  }
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('Không tải được logo'))
    image.src = src
  })
}

const INK = [24, 26, 31]
const GRAY = [92, 96, 106]
const PDF_OPS = { M: 'm', L: 'l', C: 'c', Z: 'h' }

/** skip: số ô bỏ trống ở đầu tờ đầu tiên (tem đã bóc). */
export async function createLabelPdf({ year, start, count, skip, offset, outline }) {
  const [{ jsPDF }, logo] = await Promise.all([import('jspdf'), loadImage(logoMark)])
  const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true, floatPrecision: 3 })
  pdf.setProperties({ title: `Tem kiểm kê ${labelCode(start, year)}` })
  pdf.viewerPreferences({ PrintScaling: 'None' }) // nhắc trình in giữ tỷ lệ 100%
  pdf.setDrawColor(150).setLineWidth(0.1)

  for (let i = 0; i < count; i++) {
    const slot = (skip + i) % PER_SHEET
    if (i > 0 && slot === 0) pdf.addPage()
    const position = slotPosition(slot)
    const x = position.x + offset.x
    const y = position.y + offset.y
    const code = labelCode(start + i, year)
    const { ops, logo: box } = qrShapes(code)
    if (outline) pdf.roundedRect(x, y, SHEET.labelWidth, SHEET.labelHeight, 1, 1)
    pdf.setFillColor(...INK)
    pdf.path(ops.map(([op, ...points]) => ({ op: PDF_OPS[op], c: points.map((v, k) => (k % 2 ? y : x) + v) }))).fill()
    pdf.addImage(logo, 'PNG', x + box.x, y + box.y, box.width, box.height, 'logo')

    const text = labelText(code)
    pdf.setFont('helvetica', 'bold').setFontSize(text.size / PT).setTextColor(...INK)
    pdf.text(text.number, x + text.x, y + text.y)
    const numberWidth = pdf.getTextWidth(text.number)
    pdf.setFont('helvetica', 'normal').setTextColor(...GRAY)
    pdf.text(text.year, x + text.x + numberWidth, y + text.y)
    pdf.setFontSize(text.brandSize / PT)
    pdf.text(text.brand, x + text.x, y + text.brandY)
  }
  return pdf
}
export { logoMark }
