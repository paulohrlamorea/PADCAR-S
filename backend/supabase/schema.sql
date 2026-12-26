-- =====================================================================
-- PADCAR'S — Schema do Banco de Dados + Políticas de Segurança (RLS)
-- Cole este código no SQL Editor do Supabase e clique em "Run"
-- =====================================================================

-- 1. TABELA DE PERFIS (extensão da tabela auth.users)
create table if not exists public.perfis (
id uuid primary key references auth.users(id) on delete cascade,
nome_completo text,
telefone text,
perfil_uso text default 'Motorista / Entusiasta',
plano text default 'Free' check (plano in ('Free', 'Pro')),
created_at timestamptz default now()
);

alter table public.perfis enable row level security;

create policy "Usuario ve apenas o proprio perfil"
on public.perfis for select
using (auth.uid() = id);

create policy "Usuario atualiza apenas o proprio perfil"
on public.perfis for update
using (auth.uid() = id);

-- Trigger: cria automaticamente o perfil ao cadastrar (Email ou Google)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$ begin insert into public.perfis (id, nome_completo, telefone, perfil_uso) values ( new.id, coalesce(new.raw_user_meta_data->>'nome_completo', new.raw_user_meta_data->>'full_name', ''), coalesce(new.raw_user_meta_data->>'telefone', ''), coalesce(new.raw_user_meta_data->>'perfil_uso', 'Motorista / Entusiasta') ) on conflict (id) do nothing; return new; end; $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute procedure public.handle_new_user();

-- 2. TABELA DE VEÍCULOS DA GARAGEM
create table if not exists public.veiculos_garagem (
id uuid primary key default gen_random_uuid(),
user_id uuid not null references auth.users(id) on delete cascade,
montadora text not null,
modelo text not null,
ano int not null check (ano >= 1950 and ano <= 2030),
motor text,
created_at timestamptz default now()
);

alter table public.veiculos_garagem enable row level security;

create policy "Usuario ve apenas os proprios carros"
on public.veiculos_garagem for select
using (auth.uid() = user_id);

create policy "Usuario cadastra apenas no proprio user_id"
on public.veiculos_garagem for insert
with check (auth.uid() = user_id);

create policy "Usuario atualiza apenas os proprios carros"
on public.veiculos_garagem for update
using (auth.uid() = user_id);

create policy "Usuario exclui apenas os proprios carros"
on public.veiculos_garagem for delete
using (auth.uid() = user_id);

-- 3. TABELA DE PEÇAS (Catálogo público de leitura)
create table if not exists public.pecas (
id uuid primary key default gen_random_uuid(),
nome text not null,
codigo_oem text not null unique,
categoria text not null,
montadora text not null,
tier text not null default 'Free' check (tier in ('Free', 'Pro')),
created_at timestamptz default now()
);

alter table public.pecas enable row level security;

create policy "Catalogo de pecas e publico para leitura"
on public.pecas for select
using (true);

-- Dados iniciais de exemplo para testar a Home e o Explorar
insert into public.pecas (nome, codigo_oem, categoria, montadora, tier) values
('Pastilha de Freio Dianteira', '77365481', 'Freios', 'Fiat', 'Pro'),
('Filtro de Óleo Sintético', '55230822', 'Filtros', 'Fiat', 'Free'),
('Vela de Ignição Iridium', '04C905616', 'Motor', 'VW', 'Pro'),
('Amortecedor Dianteiro', '51934502', 'Suspensão', 'Fiat', 'Free'),
('Bateria 60Ah Selada', '94701234', 'Elétrica', 'Chevrolet', 'Free'),
('Filtro de Ar do Motor', '17801-0M020', 'Filtros', 'Toyota', 'Pro')
on conflict (codigo_oem) do nothing;

-- 4. TABELA DE ESCANEAMENTOS (Histórico do usuário)
create table if not exists public.escaneamentos (
id uuid primary key default gen_random_uuid(),
user_id uuid not null references auth.users(id) on delete cascade,
veiculo_id uuid references public.veiculos_garagem(id) on delete set null,
peca_nome text not null,
codigo_oem text,
modo text default 'photo' check (modo in ('photo', 'oem')),
created_at timestamptz default now()
);

alter table public.escaneamentos enable row level security;

create policy "Usuario ve apenas os proprios escaneamentos"
on public.escaneamentos for select
using (auth.uid() = user_id);

create policy "Usuario registra apenas os proprios escaneamentos"
on public.escaneamentos for insert
with check (auth.uid() = user_id);