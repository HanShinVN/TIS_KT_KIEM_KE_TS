import { lazy, Suspense, useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { ChartPie, History, List, Printer, ScanLine, UserRound } from 'lucide-react'
import logo from './assets/logo.png'
import { isConfigured, listAssets } from './lib/api.js'
import { syncPending, useRecords, useUser } from './lib/storage.js'
import NameDialog from './components/NameDialog.jsx'
import DeclarePage from './pages/DeclarePage.jsx'
import MyRecordsPage from './pages/MyRecordsPage.jsx'
import AssetsPage from './pages/AssetsPage.jsx'
import OverviewPage from './pages/OverviewPage.jsx'

// Chỉ dùng trên laptop, nên điện thoại không phải tải phần này.
const LabelsPage = lazy(() => import('./pages/LabelsPage.jsx'))

const TABS = [
  { id: 'khai-bao', label: 'Khai báo', icon: ScanLine },
  { id: 'cua-toi', label: 'Của tôi', icon: History },
  { id: 'danh-sach', label: 'Danh sách', icon: List },
  { id: 'tong-quan', label: 'Tổng quan', icon: ChartPie },
  { id: 'in-tem', label: 'In tem', icon: Printer, laptopOnly: true },
]
const laptop = window.matchMedia('(min-width: 1024px)')
const useIsLaptop = () => useSyncExternalStore((fn) => {
  laptop.addEventListener('change', fn)
  return () => laptop.removeEventListener('change', fn)
}, () => laptop.matches)
const tabFromHash = () => TABS.find((t) => t.id === location.hash.slice(1))?.id ?? TABS[0].id
export const NO_FILTER = { text: '', type: '', status: '', by: '', state: 'active' }

export default function App() {
  const user = useUser()
  const waiting = useRecords().filter((r) => r.state !== 'sent').length
  const isLaptop = useIsLaptop()
  const tabs = TABS.filter((t) => isLaptop || !t.laptopOnly)
  const [hashTab, setTab] = useState(tabFromHash)
  const tab = tabs.some((t) => t.id === hashTab) ? hashTab : TABS[0].id
  const [editingName, setEditingName] = useState(false)
  const [code, setCode] = useState('')
  const [filter, setFilter] = useState(NO_FILTER)
  const [list, setList] = useState({ items: null, loading: false, error: '' })

  useEffect(() => {
    const show = () => { setTab(tabFromHash()); window.scrollTo(0, 0) }
    const onHash = () => {
      if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { show(); return }
      const transition = document.startViewTransition(() => flushSync(show))
      transition.ready.catch(() => {}) // bị bỏ qua khi tab ẩn hoặc bấm liên tiếp
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const onOnline = () => { if (isConfigured) syncPending() }
    onOnline()
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [])

  const loadList = useCallback(async () => {
    setList((l) => ({ ...l, loading: true, error: '' }))
    try {
      setList({ items: await listAssets(), loading: false, error: '' })
    } catch (error) {
      setList((l) => ({ ...l, loading: false, error: error.message }))
    }
  }, [])

  useEffect(() => {
    if (['danh-sach', 'tong-quan'].includes(tab)) loadList()
  }, [tab, loadList])

  const openFilter = (patch) => { setFilter({ ...NO_FILTER, ...patch }); location.hash = 'danh-sach' }

  if (!isConfigured) {
    return (
      <main className="page narrow">
        <h1>Chưa kết nối Supabase</h1>
        <p>Thiếu biến môi trường <code>VITE_SUPABASE_URL</code> hoặc <code>VITE_SUPABASE_KEY</code>. Thêm trong Vercel rồi deploy lại (xem README).</p>
      </main>
    )
  }

  return (
    <>
      <header className="topbar">
        <img src={logo} alt="TIS Insurance Broker" className="topbar-logo" />
        <nav className="tabs" aria-label="Chức năng">
          {tabs.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} aria-current={tab === id ? 'page' : undefined}>
              <span className="tab-icon">
                <Icon size={20} aria-hidden />
                {id === 'cua-toi' && waiting > 0 && <span className="badge" aria-label={`${waiting} bản chưa gửi`}>{waiting}</span>}
              </span>
              <span>{label}</span>
            </a>
          ))}
        </nav>
        {user && (
          <button className="user-button" onClick={() => setEditingName(true)} title="Đổi tên người khai báo">
            <UserRound size={18} aria-hidden /><span>{user}</span>
          </button>
        )}
      </header>

      <main>
        {import.meta.env.VITE_MOCK && <p className="mock-bar">Đang dùng dữ liệu thử, tắt server là mất.</p>}
        {tab === 'khai-bao' && user && <DeclarePage user={user} code={code} setCode={setCode} />}
        {tab === 'cua-toi' && <MyRecordsPage />}
        {tab === 'danh-sach' && <AssetsPage list={list} reload={loadList} filter={filter} setFilter={setFilter} user={user} />}
        {tab === 'tong-quan' && <OverviewPage list={list} reload={loadList} onFilter={openFilter} />}
        {tab === 'in-tem' && <Suspense fallback={<p className="empty">Đang mở…</p>}><LabelsPage user={user} /></Suspense>}
      </main>

      {(!user || editingName) && <NameDialog current={user} onClose={() => setEditingName(false)} />}
    </>
  )
}
