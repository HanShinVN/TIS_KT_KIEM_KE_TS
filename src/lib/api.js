const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, '')
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY
export const isConfigured = Boolean(SUPABASE_URL && SUPABASE_KEY)

/** Lỗi khi không biết chắc server đã nhận hay chưa (mất mạng, quá giờ, server tạm ngưng). */
export class NetworkError extends Error {}

/** Gọi một hàm trong supabase/schema.sql. */
async function rpc(name, args = {}) {
  let response
  let data
  try {
    response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
      method: 'POST',
      headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(20000),
    })
    const text = await response.text()
    if (response.status >= 500) throw new Error()
    data = text ? JSON.parse(text) : null
  } catch {
    throw new NetworkError('Không kết nối được máy chủ')
  }
  if (!response.ok) throw new Error(data?.message || `Máy chủ báo lỗi ${response.status}`)
  return data
}

/** Trả về null nếu QR chưa được khai báo. */
export const lookupAsset = (qr_code) => rpc('lookup_asset', { p_qr_code: qr_code })
export const listAssets = () => rpc('list_assets')
export const declareAsset = (d) => rpc('declare_asset', {
  p_qr_code: d.qr_code, p_user_name: d.user_name, p_asset_type: d.asset_type, p_status: d.status,
  p_location: d.location, p_note: d.note, p_declared_by: d.declared_by, p_client_id: d.client_id,
})
export const voidAsset = (qr_code, by, reason) => rpc('void_asset', { p_qr_code: qr_code, p_voided_by: by, p_reason: reason })
export const labelInfo = (year) => rpc('label_info', { p_year: year })
export const registerLabels = (year, start, count, by) =>
  rpc('register_labels', { p_year: year, p_start: start, p_count: count, p_printed_by: by })
