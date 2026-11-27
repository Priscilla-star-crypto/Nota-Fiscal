-- Migration: Initial NotaMEI PostgreSQL schema for Supabase
-- Target REST endpoint: https://bzvgvkcwywihlkvfplcn.supabase.co/rest/v1/
-- Security: Enables Row Level Security (RLS) on all tables and isolates data per owner_id.

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS public.users (
  id serial PRIMARY KEY,
  uid text NOT NULL UNIQUE,
  email text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.mei_profiles (
  id serial PRIMARY KEY,
  user_id integer NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL UNIQUE,
  cnpj text NOT NULL,
  razao_social text NOT NULL,
  nome_fantasia text NOT NULL DEFAULT '',
  inscricao_municipal text NOT NULL DEFAULT '',
  cnae_principal text NOT NULL DEFAULT '',
  atividade_descricao text NOT NULL DEFAULT '',
  municipio text NOT NULL,
  uf text NOT NULL,
  codigo_municipio_ibge text NOT NULL DEFAULT '3550308',
  cep text NOT NULL DEFAULT '',
  logradouro text NOT NULL DEFAULT '',
  numero text NOT NULL DEFAULT '',
  bairro text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  telefone text NOT NULL DEFAULT '',
  enquadramento text NOT NULL DEFAULT 'servicos',
  mes_abertura_ano integer NOT NULL DEFAULT 1,
  proximo_numero_nfse integer NOT NULL DEFAULT 1,
  fiscal_ambiente text NOT NULL DEFAULT 'homologacao',
  fiscal_provedor text NOT NULL DEFAULT 'sandbox_homologacao',
  certificado_a1_configurado boolean NOT NULL DEFAULT false,
  certificado_a1_titular text NOT NULL DEFAULT '',
  certificado_a1_validade text NOT NULL DEFAULT '',
  lgpd_consentimento_em text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.clients (
  pk serial PRIMARY KEY,
  external_id text NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  tipo_documento text NOT NULL,
  documento text NOT NULL,
  nome_razao_social text NOT NULL,
  nome_fantasia text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  telefone text NOT NULL DEFAULT '',
  cep text NOT NULL DEFAULT '',
  logradouro text NOT NULL DEFAULT '',
  numero text NOT NULL DEFAULT '',
  complemento text NOT NULL DEFAULT '',
  bairro text NOT NULL DEFAULT '',
  municipio text NOT NULL DEFAULT '',
  uf text NOT NULL DEFAULT '',
  codigo_municipio_ibge text NOT NULL DEFAULT '',
  ultimo_servico_descricao text NOT NULL DEFAULT '',
  ultimo_codigo_lc116 text NOT NULL DEFAULT '',
  ultimo_valor double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT clients_owner_ext_unique UNIQUE (owner_id, external_id)
);

CREATE TABLE IF NOT EXISTS public.catalog_items (
  pk serial PRIMARY KEY,
  external_id text NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  tipo_item text NOT NULL DEFAULT 'servico',
  titulo text NOT NULL,
  descricao text NOT NULL DEFAULT '',
  valor_padrao double precision NOT NULL DEFAULT 0,
  cnae_relacionado text NOT NULL DEFAULT '',
  codigo_lc116 text NOT NULL DEFAULT '',
  codigo_nbs text NOT NULL DEFAULT '',
  codigo_ncm text NOT NULL DEFAULT '',
  cfop text NOT NULL DEFAULT '',
  csosn text NOT NULL DEFAULT '',
  aliquota_iss double precision NOT NULL DEFAULT 2,
  c_ind_op_sugerido text NOT NULL DEFAULT '100301',
  c_class_trib_sugerido text NOT NULL DEFAULT '000001',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT catalog_items_owner_ext_unique UNIQUE (owner_id, external_id)
);

CREATE TABLE IF NOT EXISTS public.invoices (
  pk serial PRIMARY KEY,
  external_id text NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  numero_nfse integer NOT NULL DEFAULT 0,
  serie_dps text NOT NULL DEFAULT '1',
  numero_dps integer NOT NULL DEFAULT 1,
  chave_acesso text NOT NULL DEFAULT '',
  codigo_verificacao text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft',
  tipo_documento_fiscal text NOT NULL DEFAULT 'NFSe',
  ambiente text NOT NULL DEFAULT 'homologacao',
  provedor_fiscal text NOT NULL DEFAULT 'sandbox_homologacao',
  competencia text NOT NULL,
  data_emissao text NOT NULL,
  tomador_id text NOT NULL DEFAULT '',
  tomador_tipo_doc text NOT NULL,
  tomador_documento text NOT NULL,
  tomador_nome text NOT NULL,
  tomador_email text NOT NULL DEFAULT '',
  tomador_endereco text NOT NULL DEFAULT '',
  tomador_municipio text NOT NULL DEFAULT '',
  tomador_uf text NOT NULL DEFAULT '',
  codigo_lc116 text NOT NULL,
  codigo_nbs text NOT NULL DEFAULT '',
  atividade_titulo text NOT NULL DEFAULT '',
  discriminacao text NOT NULL,
  valor_servicos double precision NOT NULL DEFAULT 0,
  desconto_incondicionado double precision NOT NULL DEFAULT 0,
  aliquota_iss double precision NOT NULL DEFAULT 0,
  iss_retido boolean NOT NULL DEFAULT false,
  inss_retido boolean NOT NULL DEFAULT false,
  valor_iss_retido double precision NOT NULL DEFAULT 0,
  valor_inss_retido double precision NOT NULL DEFAULT 0,
  valor_liquido double precision NOT NULL DEFAULT 0,
  ibs_cbs_modo text NOT NULL DEFAULT 'dispensado_mei',
  fin_nfse text NOT NULL DEFAULT '0',
  c_ind_op text NOT NULL DEFAULT '100301',
  cst_ibs_cbs text NOT NULL DEFAULT '410',
  c_class_trib text NOT NULL DEFAULT '410001',
  aliquota_ibs double precision NOT NULL DEFAULT 0,
  aliquota_cbs double precision NOT NULL DEFAULT 0,
  valor_ibs double precision NOT NULL DEFAULT 0,
  valor_cbs double precision NOT NULL DEFAULT 0,
  erro_codigo text NOT NULL DEFAULT '',
  erro_mensagem_original text NOT NULL DEFAULT '',
  erro_traduzido text NOT NULL DEFAULT '',
  erro_sugestao text NOT NULL DEFAULT '',
  xml_retencao_ate text NOT NULL DEFAULT '',
  xml_hash_sha256 text NOT NULL DEFAULT '',
  cancelamento_motivo text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT invoices_owner_ext_unique UNIQUE (owner_id, external_id)
);

CREATE TABLE IF NOT EXISTS public.das_guides (
  pk serial PRIMARY KEY,
  external_id text NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  competencia text NOT NULL,
  ano integer NOT NULL,
  mes integer NOT NULL,
  valor double precision NOT NULL DEFAULT 0,
  vencimento text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  data_pagamento text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT das_guides_owner_ext_unique UNIQUE (owner_id, external_id),
  CONSTRAINT das_guides_owner_comp_unique UNIQUE (owner_id, competencia)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  pk serial PRIMARY KEY,
  external_id text NOT NULL,
  user_id integer NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  owner_id text NOT NULL,
  acao text NOT NULL,
  recurso text NOT NULL,
  detalhes text NOT NULL DEFAULT '',
  ambiente text NOT NULL DEFAULT 'homologacao',
  criado_em text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT audit_logs_owner_ext_unique UNIQUE (owner_id, external_id)
);

CREATE INDEX IF NOT EXISTS clients_owner_idx ON public.clients (owner_id);
CREATE INDEX IF NOT EXISTS catalog_items_owner_idx ON public.catalog_items (owner_id);
CREATE INDEX IF NOT EXISTS invoices_owner_idx ON public.invoices (owner_id);
CREATE INDEX IF NOT EXISTS invoices_owner_comp_idx ON public.invoices (owner_id, competencia);
CREATE INDEX IF NOT EXISTS audit_logs_owner_idx ON public.audit_logs (owner_id);

DROP TRIGGER IF EXISTS trg_users_updated_at ON public.users;
CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON public.users
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_mei_profiles_updated_at ON public.mei_profiles;
CREATE TRIGGER trg_mei_profiles_updated_at BEFORE UPDATE ON public.mei_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_clients_updated_at ON public.clients;
CREATE TRIGGER trg_clients_updated_at BEFORE UPDATE ON public.clients
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_catalog_items_updated_at ON public.catalog_items;
CREATE TRIGGER trg_catalog_items_updated_at BEFORE UPDATE ON public.catalog_items
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_invoices_updated_at ON public.invoices;
CREATE TRIGGER trg_invoices_updated_at BEFORE UPDATE ON public.invoices
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_das_guides_updated_at ON public.das_guides;
CREATE TRIGGER trg_das_guides_updated_at BEFORE UPDATE ON public.das_guides
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row Level Security (RLS): blocks anonymous access on /rest/v1/
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mei_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.catalog_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.das_guides ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS users_owner_policy ON public.users;
CREATE POLICY users_owner_policy ON public.users
  FOR ALL TO authenticated
  USING (auth.uid()::text = uid)
  WITH CHECK (auth.uid()::text = uid);

DROP POLICY IF EXISTS mei_profiles_owner_policy ON public.mei_profiles;
CREATE POLICY mei_profiles_owner_policy ON public.mei_profiles
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS clients_owner_policy ON public.clients;
CREATE POLICY clients_owner_policy ON public.clients
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS catalog_items_owner_policy ON public.catalog_items;
CREATE POLICY catalog_items_owner_policy ON public.catalog_items
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS invoices_owner_policy ON public.invoices;
CREATE POLICY invoices_owner_policy ON public.invoices
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS das_guides_owner_policy ON public.das_guides;
CREATE POLICY das_guides_owner_policy ON public.das_guides
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);

DROP POLICY IF EXISTS audit_logs_owner_policy ON public.audit_logs;
CREATE POLICY audit_logs_owner_policy ON public.audit_logs
  FOR ALL TO authenticated
  USING (auth.uid()::text = owner_id)
  WITH CHECK (auth.uid()::text = owner_id);
