-- PROJETO 2027: esquema inicial.
-- Execute uma vez no SQL Editor do Supabase (ou com `supabase db push`).
-- Toda tabela tem user_id e Row Level Security: cada pessoa só acessa os próprios registros.

create table public.settings (
  id uuid primary key default gen_random_uuid(),
  display_name text not null default '',
  reading_goal int not null default 12 check (reading_goal between 1 and 1000),
  study_goal_hours numeric(6,1) not null default 20 check (study_goal_hours > 0)
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  scope text not null check (scope in ('meta','tarefa','receita','despesa','estudo')),
  name text not null check (length(trim(name)) > 0)
);

create table public.goals (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  category_id uuid references public.categories on delete set null,
  deadline date,
  priority text not null default 'media' check (priority in ('alta','media','baixa')),
  status text not null default 'nao_iniciada' check (status in ('nao_iniciada','em_andamento','concluida','pausada')),
  measure text not null default 'manual' check (measure in ('manual','etapas','valor')),
  unit text,
  start_value numeric(14,2),
  current_value numeric(14,2),
  target_value numeric(14,2),
  manual_progress int not null default 0 check (manual_progress between 0 and 100),
  completed_on date
);
create table public.goal_steps (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals on delete cascade,
  title text not null,
  done_on date
);
create table public.goal_history (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references public.goals on delete cascade,
  date date not null,
  progress int not null check (progress between 0 and 100),
  value numeric(14,2),
  note text
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  institution text,
  category_id uuid references public.categories on delete set null,
  workload_hours numeric(7,1) check (workload_hours >= 0),
  start_date date,
  due_date date,
  completed_on date,
  status text not null default 'planejado' check (status in ('planejado','cursando','concluido','pausado')),
  manual_progress int not null default 0 check (manual_progress between 0 and 100),
  link text,
  notes text
);
create table public.course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references public.courses on delete cascade,
  title text not null,
  done_on date
);
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  minutes int not null check (minutes between 1 and 1440),
  course_id uuid references public.courses on delete set null,
  category_id uuid references public.categories on delete set null,
  notes text
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  notes text,
  date date not null,
  start_time text check (start_time ~ '^\d{2}:\d{2}$'),
  end_time text check (end_time ~ '^\d{2}:\d{2}$'),
  category_id uuid references public.categories on delete set null,
  course_id uuid references public.courses on delete set null,
  priority text not null default 'media' check (priority in ('alta','media','baixa')),
  is_appointment boolean not null default false,
  is_study boolean not null default false,
  repeat text not null default 'nao' check (repeat in ('nao','diaria','semanal','mensal')),
  repeat_days int[] not null default '{}',
  repeat_until date,
  reminder_minutes int check (reminder_minutes >= 0),
  done_on date
);
-- Ocorrências de tarefas repetidas que foram concluídas, movidas ou removidas.
create table public.task_occurrences (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks on delete cascade,
  original_date date not null,
  date date not null,
  start_time text check (start_time ~ '^\d{2}:\d{2}$'),
  end_time text check (end_time ~ '^\d{2}:\d{2}$'),
  done_on date,
  skipped boolean not null default false,
  unique (task_id, original_date)
);

create table public.habits (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  description text,
  frequency text not null default 'dias' check (frequency in ('dias','vezes')),
  weekdays int[] not null default '{0,1,2,3,4,5,6}',
  times_per_week int not null default 3 check (times_per_week between 1 and 7),
  start_date date not null,
  archived boolean not null default false
);
create table public.habit_logs (
  id uuid primary key default gen_random_uuid(),
  habit_id uuid not null references public.habits on delete cascade,
  date date not null,
  unique (habit_id, date)
);

create table public.accounts (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  type text not null default 'corrente' check (type in ('corrente','poupanca','reserva','dinheiro')),
  initial_balance numeric(14,2) not null default 0,
  opened_on date not null
);
create table public.cards (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  limit_amount numeric(14,2) not null default 0,
  closing_day int not null check (closing_day between 1 and 31),
  due_day int not null check (due_day between 1 and 31)
);
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('receita','despesa','transferencia','fatura')),
  description text not null,
  amount numeric(14,2) not null check (amount > 0),
  date date not null,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  category_id uuid references public.categories on delete set null,
  account_id uuid references public.accounts on delete cascade,
  to_account_id uuid references public.accounts on delete cascade,
  card_id uuid references public.cards on delete cascade,
  nature text not null default 'variavel' check (nature in ('fixa','variavel')),
  paid boolean not null default true,
  group_id uuid,
  installment int,
  installments int,
  notes text
);
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories on delete cascade,
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  amount numeric(14,2) not null check (amount > 0),
  unique (category_id, month)
);
create table public.assets (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  type text not null check (type in ('investimento','bem','financiamento','divida')),
  notes text
);
create table public.asset_values (
  id uuid primary key default gen_random_uuid(),
  asset_id uuid not null references public.assets on delete cascade,
  date date not null,
  value numeric(14,2) not null check (value >= 0)
);

create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) > 0),
  type text not null default 'tecnica' check (type in ('tecnica','comportamental')),
  level int not null default 1 check (level between 1 and 4),
  target_level int not null default 4 check (target_level between 1 and 4),
  notes text
);
create table public.skill_history (
  id uuid primary key default gen_random_uuid(),
  skill_id uuid not null references public.skills on delete cascade,
  date date not null,
  level int not null check (level between 1 and 4)
);
create table public.career_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('projeto','experiencia','conquista','curriculo','portfolio','feedback')),
  title text not null check (length(trim(title)) > 0),
  organization text,
  description text,
  start_date date,
  end_date date,
  status text not null default 'concluido' check (status in ('em_andamento','concluido')),
  link text
);

create table public.journal_entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  title text,
  content text not null default '',
  mood int check (mood between 1 and 5),
  achievements text,
  gratitude text,
  learnings text
);
create table public.letters (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  content text not null,
  written_on date not null,
  open_on date not null,
  opened_on date
);
create table public.attachments (
  id uuid primary key default gen_random_uuid(),
  entity_type text not null check (entity_type in ('diario','curso')),
  entity_id uuid not null,
  path text not null,
  name text not null,
  mime text not null,
  size int not null
);

create table public.books (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) > 0),
  author text,
  genre text,
  status text not null default 'quero_ler' check (status in ('quero_ler','lendo','concluido')),
  start_date date,
  end_date date,
  rating int check (rating between 1 and 5),
  notes text,
  quotes text[] not null default '{}'
);

create table public.monthly_reviews (
  id uuid primary key default gen_random_uuid(),
  month text not null check (month ~ '^\d{4}-\d{2}$'),
  learned text,
  highlights text,
  improve text,
  priorities text
);

-- Colunas comuns, índices, permissões e isolamento por usuário.
do $$
declare t text;
begin
  foreach t in array array['settings','categories','goals','goal_steps','goal_history','courses','course_modules',
    'study_sessions','tasks','task_occurrences','habits','habit_logs','accounts','cards','transactions','budgets',
    'assets','asset_values','skills','skill_history','career_items','journal_entries','letters','attachments',
    'books','monthly_reviews']
  loop
    execute format('alter table public.%I add column user_id uuid not null default auth.uid() references auth.users on delete cascade', t);
    execute format('alter table public.%I add column created_at timestamptz not null default now()', t);
    execute format('create index on public.%I (user_id, created_at, id)', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "somente a dona dos dados" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
  end loop;
end $$;

create unique index settings_por_usuario on public.settings (user_id);
create unique index revisao_por_mes on public.monthly_reviews (user_id, month);

-- Anexos: bucket privado, cada pessoa acessa apenas a pasta com o próprio id.
insert into storage.buckets (id, name, public, file_size_limit) values ('anexos', 'anexos', false, 10485760)
on conflict (id) do nothing;
create policy "anexos: somente a propria pasta" on storage.objects for all to authenticated
  using (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'anexos' and (storage.foldername(name))[1] = (select auth.uid())::text);
