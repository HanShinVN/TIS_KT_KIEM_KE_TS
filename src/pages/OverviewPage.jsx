import { STATUSES, typeName } from '../config.js'
import { ListState } from '../components/Bits.jsx'
import { NOBODY } from './AssetsPage.jsx'

function countBy(items, get) {
  const counts = new Map()
  items.forEach((a) => counts.set(get(a), (counts.get(get(a)) ?? 0) + 1))
  return [...counts].sort((a, b) => b[1] - a[1])
}

export default function OverviewPage({ list, reload, onFilter }) {
  const all = list.items ?? []
  const items = all.filter((a) => !a.voided_at)
  const withStatus = (value) => items.filter((a) => a.status === value).length
  const figures = [
    ['Đang dùng QR', items.length, {}],
    ['Hư hỏng', withStatus('Hư hỏng'), { status: 'Hư hỏng' }],
    ['Chờ thanh lý', withStatus('Chờ thanh lý'), { status: 'Chờ thanh lý' }],
    ['QR đã bỏ', all.length - items.length, { state: 'voided' }],
  ]
  const order = STATUSES.map((s) => s.value)
  const rank = (value) => (order.includes(value) ? order.indexOf(value) : order.length)

  return (
    <div className="page">
      <h1>Tổng quan</h1>
      <ListState list={list} reload={reload} />
      {all.length > 0 && (
        <>
          <div className="figures">
            {figures.map(([label, value, patch]) => (
              <button key={label} onClick={() => onFilter(patch)}><span>{label}</span><strong>{value.toLocaleString('vi-VN')}</strong></button>
            ))}
          </div>
          <div className="groups">
            <BarList title="Tình trạng" total={items.length} label={(v) => v || 'Chưa rõ'} onPick={(status) => onFilter({ status })}
              rows={countBy(items, (a) => a.status).sort((a, b) => rank(a[0]) - rank(b[0]))} />
            <BarList title="Loại tài sản" total={items.length} label={(v) => typeName(v) || 'Chưa rõ'} onPick={(type) => onFilter({ type })}
              rows={countBy(items, (a) => a.asset_type)} />
            <BarList title="Người khai báo" total={items.length} label={(v) => v} onPick={(by) => onFilter({ by })}
              rows={countBy(items, (a) => a.declared_by || NOBODY)} />
          </div>
        </>
      )}
    </div>
  )
}

/** Mỗi dòng ghi sẵn số lượng, thanh chỉ để so sánh nhanh. */
function BarList({ title, rows, total, label, onPick }) {
  const max = Math.max(1, ...rows.map(([, count]) => count))
  return (
    <section className="panel">
      <h2>{title}</h2>
      {rows.length === 0 && <p className="muted">Chưa có dữ liệu.</p>}
      <ul className="bars">
        {rows.map(([value, count], i) => (
          <li key={value}>
            <button onClick={() => onPick(value)} title={`${label(value)}: ${count} tài sản, ${Math.round((count / total) * 100)}%`}>
              <span>{label(value)}</span><strong>{count}</strong>
              <i style={{ width: `${(count / max) * 100}%`, '--i': Math.min(i, 8) }} />
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
