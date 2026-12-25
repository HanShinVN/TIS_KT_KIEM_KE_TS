-- KIỂM KÊ TÀI SẢN TIS - cơ sở dữ liệu Supabase
-- Dán toàn bộ file vào Supabase > SQL Editor > Run. Chỉ chạy một lần trên project mới.
--
-- Trình duyệt không được đọc/ghi thẳng vào bảng, chỉ gọi được các hàm bên dưới.
-- Vì vậy quy tắc "đã khai báo thì không sửa được, chỉ được bỏ" nằm ở database, không vượt qua từ web được.

begin;

create table public.assets (
  id          bigint generated always as identity primary key,
  qr_code     text not null unique check (qr_code = btrim(qr_code) and char_length(qr_code) between 1 and 500),
  user_name   text not null check (char_length(user_name) between 1 and 120),
  asset_type  text not null check (char_length(asset_type) between 1 and 120),
  status      text not null check (char_length(status) between 1 and 60),
  location    text not null default '' check (char_length(location) <= 120),
  note        text not null default '' check (char_length(note) <= 500),
  declared_by text not null default '' check (char_length(declared_by) <= 80),
  declared_at timestamptz not null default now(),
  client_id   text,
  voided_at   timestamptz,
  voided_by   text check (char_length(voided_by) between 1 and 80),
  void_reason text check (char_length(void_reason) between 1 and 300),
  check ((voided_at is null) = (voided_by is null) and (voided_at is null) = (void_reason is null))
);
comment on table public.assets is 'Mỗi QR một dòng. QR đã bỏ vẫn giữ dòng để không ai dùng lại.';

create table public.label_prints (
  id           bigint generated always as identity primary key,
  year         int not null check (year between 2000 and 2099),
  start_number int not null check (start_number >= 1),
  count        int not null check (count between 1 and 960),
  printed_by   text not null default '' check (char_length(printed_by) <= 80),
  printed_at   timestamptz not null default now()
);

alter table public.assets enable row level security;
alter table public.label_prints enable row level security;
revoke all on public.assets, public.label_prints from anon, authenticated;

-- Khóa nội dung: thao tác UPDATE duy nhất hợp lệ là bỏ một QR đang dùng.
create function public.assets_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.voided_at is not null then
    raise exception 'QR này đã bỏ, không thể thay đổi';
  end if;
  if new.voided_at is null
     or (to_jsonb(new) - array['voided_at', 'voided_by', 'void_reason'])
        is distinct from (to_jsonb(old) - array['voided_at', 'voided_by', 'void_reason']) then
    raise exception 'Tài sản đã khai báo không thể sửa, chỉ có thể bỏ QR';
  end if;
  return new;
end $$;
create trigger assets_guard before update on public.assets
  for each row execute function public.assets_guard();

create function public.lookup_asset(p_qr_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select to_jsonb(a) - 'client_id' from public.assets a where a.qr_code = btrim(p_qr_code);
$$;

-- Trả về một jsonb duy nhất để không bị giới hạn 1000 dòng của API.
create function public.list_assets() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(to_jsonb(a) - 'client_id' order by a.declared_at desc, a.id desc), '[]') from public.assets a;
$$;

create function public.declare_asset(
  p_qr_code text, p_user_name text, p_asset_type text, p_status text,
  p_location text, p_note text, p_declared_by text, p_client_id text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare existing public.assets;
begin
  if coalesce(btrim(p_declared_by), '') = '' then raise exception 'Thiếu tên người khai báo'; end if;

  insert into public.assets (qr_code, user_name, asset_type, status, location, note, declared_by, client_id)
  values (btrim(p_qr_code), btrim(p_user_name), btrim(p_asset_type), btrim(p_status),
          coalesce(btrim(p_location), ''), coalesce(btrim(p_note), ''), btrim(p_declared_by), p_client_id)
  on conflict (qr_code) do nothing;
  if found then return jsonb_build_object('result', 'success'); end if;

  select * into existing from public.assets where qr_code = btrim(p_qr_code);
  -- Máy gửi lại do mất mạng giữa chừng: lần trước đã lưu rồi.
  if existing.client_id = p_client_id then return jsonb_build_object('result', 'success'); end if;
  if existing.voided_at is not null then
    return jsonb_build_object('result', 'voided', 'message', 'QR này đã bỏ, không dùng lại được');
  end if;
  return jsonb_build_object('result', 'duplicate',
    'message', 'QR này đã được khai báo (người dùng: ' || existing.user_name || ')');
end $$;

create function public.void_asset(p_qr_code text, p_voided_by text, p_reason text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(btrim(p_voided_by), '') = '' then raise exception 'Thiếu tên người thực hiện'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'Vui lòng nhập lý do bỏ QR'; end if;
  update public.assets
     set voided_at = now(), voided_by = btrim(p_voided_by), void_reason = btrim(p_reason)
   where qr_code = btrim(p_qr_code) and voided_at is null;
  if not found then raise exception 'Không tìm thấy QR đang dùng để bỏ'; end if;
end $$;

-- Số tem tiếp theo của năm: sau tem đã in và sau mã đã khai báo.
create function public.next_label(p_year int) returns int
language sql stable security definer set search_path = '' as $$
  select 1 + greatest(
    (select coalesce(max(start_number + count - 1), 0) from public.label_prints where year = p_year),
    (select coalesce(max(split_part(qr_code, '/', 1)::int), 0) from public.assets
      where qr_code ~ ('^[0-9]{4,6}/' || p_year || '$')));
$$;

create function public.label_info(p_year int) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('next', public.next_label(p_year), 'prints',
    (select coalesce(jsonb_agg(to_jsonb(p) order by p.id desc), '[]') from public.label_prints p));
$$;

-- p_start null: cấp số tiếp theo. Có p_start: in lại (chỉ ghi nhận nếu có số mới). Trả về STT đầu tiên.
create function public.register_labels(p_year int, p_start int, p_count int, p_printed_by text) returns int
language plpgsql security definer set search_path = '' as $$
declare
  next_number int;
  first_number int;
begin
  -- Xếp hàng để hai máy in cùng lúc không nhận trùng số.
  lock table public.label_prints in share row exclusive mode;
  next_number := public.next_label(p_year);
  first_number := coalesce(p_start, next_number);
  if first_number + p_count - 1 > 999999 then raise exception 'STT quá lớn'; end if;
  if first_number + p_count > next_number then
    insert into public.label_prints (year, start_number, count, printed_by)
    values (p_year, first_number, p_count, coalesce(btrim(p_printed_by), ''));
  end if;
  return first_number;
end $$;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function
  public.lookup_asset(text), public.list_assets(), public.void_asset(text, text, text),
  public.declare_asset(text, text, text, text, text, text, text, text),
  public.label_info(int), public.register_labels(int, int, int, text)
to anon, authenticated;

commit;
