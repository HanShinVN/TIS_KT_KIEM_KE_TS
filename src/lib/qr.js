/** Bộ giải mã có sẵn của trình duyệt (Android) nhanh hơn; nơi không có (iPhone, Windows) dùng jsQR. */
export async function createDecoder() {
  let native = null
  try {
    if ((await window.BarcodeDetector?.getSupportedFormats())?.includes('qr_code')) {
      native = new window.BarcodeDetector({ formats: ['qr_code'] })
    }
  } catch { /* dùng jsQR */ }
  const { default: jsQR } = await import('jsqr')

  return async (canvas) => {
    if (native) {
      try {
        return (await native.detect(canvas))[0]?.rawValue.trim() ?? ''
      } catch { native = null }
    }
    const { data, width, height } = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height)
    return jsQR(data, width, height, { inversionAttempts: 'dontInvert' })?.data.trim() ?? ''
  }
}

/** Vẽ một vùng của nguồn vào canvas, giữ đúng tỷ lệ để ô QR không bị méo. */
export function drawRegion(canvas, source, { x, y, width, height }, maxSide) {
  const scale = Math.min(1, maxSide / Math.max(width, height))
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  canvas.getContext('2d', { willReadFrequently: true }).drawImage(source, x, y, width, height, 0, 0, canvas.width, canvas.height)
}

/** Phần khung hình camera đang hiện trên màn hình (video dùng object-fit: cover). */
export function visibleRegion(video) {
  const { videoWidth: vw, videoHeight: vh } = video
  const scale = Math.max(video.clientWidth / vw, video.clientHeight / vh)
  const width = Math.min(vw, video.clientWidth / scale)
  const height = Math.min(vh, video.clientHeight / scale)
  return { x: (vw - width) / 2, y: (vh - height) / 2, width, height }
}

export function centerSquare(region, ratio) {
  const side = Math.min(region.width, region.height) * ratio
  return { x: region.x + (region.width - side) / 2, y: region.y + (region.height - side) / 2, width: side, height: side }
}

export async function decodeFile(file) {
  const image = await createImageBitmap(file)
  const decode = await createDecoder()
  const canvas = document.createElement('canvas')
  const full = { x: 0, y: 0, width: image.width, height: image.height }
  for (const [region, size] of [[full, 1000], [full, 1800], [full, 500], [centerSquare(full, 0.6), 900]]) {
    drawRegion(canvas, image, region, size)
    const text = await decode(canvas)
    if (text) return text
  }
  return ''
}
