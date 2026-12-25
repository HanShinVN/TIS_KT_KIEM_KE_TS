// Supabase giả để thử app: chạy đúng file supabase/schema.sql trên Postgres trong bộ nhớ (PGlite),
// gọi hàm bằng quyền "anon" như trình duyệt thật. Dữ liệu mất khi tắt.
// Vite tự dùng file này khi chạy `npm run dev` mà chưa điền .env.local.
import fs from 'node:fs'
import { PGlite } from '@electric-sql/pglite'

async function createDatabase() {
  const db = new PGlite()
  await db.exec('create role anon; create role authenticated;')
  await db.exec(fs.readFileSync(new URL('../supabase/schema.sql', import.meta.url), 'utf8'))
  await db.exec(`
    insert into assets (qr_code, user_name, asset_type, status, declared_by, declared_at) values
    ('TIS-MH-0001', 'Trần Thị Mẫu', 'MH', 'Tốt', '', '2025-12-01 09:12+07'),
    ('TIS-LT-0002', 'Nguyễn Văn Thử', 'MT_LAPTOP', 'Chậm/Cũ', '', '2025-12-01 09:20+07'),
    ('TIS-MI-0003', 'Phòng Hành chính', 'MI', 'Hư hỏng', '', '2025-12-02 14:05+07');
    grant usage on schema public to anon;
    set role anon;`)
  return db
}

/** Trả về middleware nhận các lời gọi /rest/v1/rpc/<hàm>. */
export async function mockSupabase() {
  const db = await createDatabase()
  return (req, res) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    let body = ''
    req.setEncoding('utf8')
    req.on('data', (chunk) => { body += chunk })
    req.on('end', async () => {
      try {
        const name = req.url.match(/^\/rest\/v1\/rpc\/(\w+)$/)?.[1]
        if (!name) throw new Error('not found')
        const args = Object.entries(JSON.parse(body || '{}'))
        if (args.some(([key]) => !/^\w+$/.test(key))) throw new Error('bad argument')
        const call = args.map(([key], i) => `${key} => $${i + 1}`).join(', ')
        const { rows } = await db.query(`select public.${name}(${call}) as value`, args.map(([, value]) => value))
        res.end(JSON.stringify(rows[0].value === '' ? null : rows[0].value))
      } catch (error) {
        res.statusCode = 400
        res.end(JSON.stringify({ message: error.message }))
      }
    })
  }
}
