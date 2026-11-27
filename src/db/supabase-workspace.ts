import {
  AuditLogRecord,
  CatalogItemRecord,
  CatalogItemType,
  ClientRecord,
  DasGuideRecord,
  DocumentType,
  FinNfse,
  FiscalDocumentModel,
  FiscalEnvironment,
  FiscalProviderId,
  IbsCbsModo,
  InvoiceRecord,
  InvoiceStatus,
  MeiEnquadramento,
  MeiProfile,
  calculateDasValue,
  cleanDigits,
} from '../../lib/fiscal.ts';
import { getSupabaseAdminClient } from '../lib/supabase-server.ts';
import type { CloudWorkspaceBundle } from './workspace.ts';

interface SupaUserRow {
  id: number;
  uid: string;
  email: string;
}

interface SupaProfileRow {
  owner_id: string;
  cnpj: string;
  razao_social: string;
  nome_fantasia: string;
  inscricao_municipal: string;
  cnae_principal: string;
  atividade_descricao: string;
  municipio: string;
  uf: string;
  codigo_municipio_ibge: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  email: string;
  telefone: string;
  enquadramento: string;
  mes_abertura_ano: number;
  proximo_numero_nfse: number;
  fiscal_ambiente: string;
  fiscal_provedor: string;
  certificado_a1_configurado: boolean;
  certificado_a1_titular: string;
  certificado_a1_validade: string;
  lgpd_consentimento_em: string;
}

interface SupaClientRow {
  external_id: string;
  owner_id: string;
  tipo_documento: string;
  documento: string;
  nome_razao_social: string;
  nome_fantasia: string;
  email: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  municipio: string;
  uf: string;
  codigo_municipio_ibge: string;
  ultimo_servico_descricao: string;
  ultimo_codigo_lc116: string;
  ultimo_valor: number;
}

interface SupaCatalogRow {
  external_id: string;
  owner_id: string;
  tipo_item: string;
  titulo: string;
  descricao: string;
  valor_padrao: number;
  cnae_relacionado: string;
  codigo_lc116: string;
  codigo_nbs: string;
  codigo_ncm: string;
  cfop: string;
  csosn: string;
  aliquota_iss: number;
  c_ind_op_sugerido: string;
  c_class_trib_sugerido: string;
}

interface SupaInvoiceRow {
  external_id: string;
  owner_id: string;
  numero_nfse: number;
  serie_dps: string;
  numero_dps: number;
  chave_acesso: string;
  codigo_verificacao: string;
  status: string;
  tipo_documento_fiscal: string;
  ambiente: string;
  provedor_fiscal: string;
  competencia: string;
  data_emissao: string;
  tomador_id: string;
  tomador_tipo_doc: string;
  tomador_documento: string;
  tomador_nome: string;
  tomador_email: string;
  tomador_endereco: string;
  tomador_municipio: string;
  tomador_uf: string;
  codigo_lc116: string;
  codigo_nbs: string;
  atividade_titulo: string;
  discriminacao: string;
  valor_servicos: number;
  desconto_incondicionado: number;
  aliquota_iss: number;
  iss_retido: boolean;
  inss_retido: boolean;
  valor_iss_retido: number;
  valor_inss_retido: number;
  valor_liquido: number;
  ibs_cbs_modo: string;
  fin_nfse: string;
  c_ind_op: string;
  cst_ibs_cbs: string;
  c_class_trib: string;
  aliquota_ibs: number;
  aliquota_cbs: number;
  valor_ibs: number;
  valor_cbs: number;
  erro_codigo: string;
  erro_mensagem_original: string;
  erro_traduzido: string;
  erro_sugestao: string;
  xml_retencao_ate: string;
  xml_hash_sha256: string;
  cancelamento_motivo: string;
}

interface SupaDasRow {
  external_id: string;
  owner_id: string;
  competencia: string;
  ano: number;
  mes: number;
  valor: number;
  vencimento: string;
  status: string;
  data_pagamento: string;
}

interface SupaAuditRow {
  external_id: string;
  owner_id: string;
  acao: string;
  recurso: string;
  detalhes: string;
  ambiente: string;
  criado_em: string;
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function mapProfile(row: SupaProfileRow): MeiProfile {
  return {
    ownerId: row.owner_id,
    cnpj: row.cnpj,
    razaoSocial: row.razao_social,
    nomeFantasia: row.nome_fantasia,
    inscricaoMunicipal: row.inscricao_municipal,
    cnaePrincipal: row.cnae_principal,
    atividadeDescricao: row.atividade_descricao,
    municipio: row.municipio,
    uf: row.uf,
    codigoMunicipioIbge: row.codigo_municipio_ibge,
    cep: row.cep,
    logradouro: row.logradouro,
    numero: row.numero,
    bairro: row.bairro,
    email: row.email,
    telefone: row.telefone,
    enquadramento: row.enquadramento as MeiEnquadramento,
    mesAberturaAno: row.mes_abertura_ano,
    proximoNumeroNfse: row.proximo_numero_nfse,
    fiscalAmbiente: row.fiscal_ambiente as FiscalEnvironment,
    fiscalProvedor: row.fiscal_provedor as FiscalProviderId,
    certificadoA1Configurado: row.certificado_a1_configurado,
    certificadoA1Titular: row.certificado_a1_titular,
    certificadoA1Validade: row.certificado_a1_validade,
    lgpdConsentimentoEm: row.lgpd_consentimento_em,
  };
}

function mapClient(row: SupaClientRow): ClientRecord {
  return {
    id: row.external_id,
    ownerId: row.owner_id,
    tipoDocumento: row.tipo_documento as DocumentType,
    documento: row.documento,
    nomeRazaoSocial: row.nome_razao_social,
    nomeFantasia: row.nome_fantasia,
    email: row.email,
    telefone: row.telefone,
    cep: row.cep,
    logradouro: row.logradouro,
    numero: row.numero,
    complemento: row.complemento,
    bairro: row.bairro,
    municipio: row.municipio,
    uf: row.uf,
    codigoMunicipioIbge: row.codigo_municipio_ibge,
    ultimoServicoDescricao: row.ultimo_servico_descricao,
    ultimoCodigoLc116: row.ultimo_codigo_lc116,
    ultimoValor: row.ultimo_valor,
  };
}

function mapCatalog(row: SupaCatalogRow): CatalogItemRecord {
  return {
    id: row.external_id,
    ownerId: row.owner_id,
    tipoItem: row.tipo_item as CatalogItemType,
    titulo: row.titulo,
    descricao: row.descricao,
    valorPadrao: row.valor_padrao,
    cnaeRelacionado: row.cnae_relacionado,
    codigoLc116: row.codigo_lc116,
    codigoNbs: row.codigo_nbs,
    codigoNcm: row.codigo_ncm,
    cfop: row.cfop,
    csosn: row.csosn,
    aliquotaIss: row.aliquota_iss,
    cIndOpSugerido: row.c_ind_op_sugerido,
    cClassTribSugerido: row.c_class_trib_sugerido,
  };
}

function mapInvoice(row: SupaInvoiceRow): InvoiceRecord {
  return {
    id: row.external_id,
    ownerId: row.owner_id,
    numeroNfse: row.numero_nfse,
    serieDps: row.serie_dps,
    numeroDps: row.numero_dps,
    chaveAcesso: row.chave_acesso,
    codigoVerificacao: row.codigo_verificacao,
    status: row.status as InvoiceStatus,
    tipoDocumentoFiscal: row.tipo_documento_fiscal as FiscalDocumentModel,
    ambiente: row.ambiente as FiscalEnvironment,
    provedorFiscal: row.provedor_fiscal as FiscalProviderId,
    competencia: row.competencia,
    dataEmissao: row.data_emissao,
    tomadorId: row.tomador_id,
    tomadorTipoDoc: row.tomador_tipo_doc as DocumentType,
    tomadorDocumento: row.tomador_documento,
    tomadorNome: row.tomador_nome,
    tomadorEmail: row.tomador_email,
    tomadorEndereco: row.tomador_endereco,
    tomadorMunicipio: row.tomador_municipio,
    tomadorUf: row.tomador_uf,
    codigoLc116: row.codigo_lc116,
    codigoNbs: row.codigo_nbs,
    atividadeTitulo: row.atividade_titulo,
    discriminacao: row.discriminacao,
    valorServicos: row.valor_servicos,
    descontoIncondicionado: row.desconto_incondicionado,
    aliquotaIss: row.aliquota_iss,
    issRetido: row.iss_retido,
    inssRetido: row.inss_retido,
    valorIssRetido: row.valor_iss_retido,
    valorInssRetido: row.valor_inss_retido,
    valorLiquido: row.valor_liquido,
    ibsCbsModo: row.ibs_cbs_modo as IbsCbsModo,
    finNFSe: row.fin_nfse as FinNfse,
    cIndOp: row.c_ind_op,
    cstIbsCbs: row.cst_ibs_cbs,
    cClassTrib: row.c_class_trib,
    aliquotaIbs: row.aliquota_ibs,
    aliquotaCbs: row.aliquota_cbs,
    valorIbs: row.valor_ibs,
    valorCbs: row.valor_cbs,
    erroCodigo: row.erro_codigo,
    erroMensagemOriginal: row.erro_mensagem_original,
    erroTraduzido: row.erro_traduzido,
    erroSugestao: row.erro_sugestao,
    xmlRetencaoAte: row.xml_retencao_ate,
    xmlHashSha256: row.xml_hash_sha256,
    cancelamentoMotivo: row.cancelamento_motivo,
  };
}

function mapDas(row: SupaDasRow): DasGuideRecord {
  return {
    id: row.external_id,
    ownerId: row.owner_id,
    competencia: row.competencia,
    ano: row.ano,
    mes: row.mes,
    valor: row.valor,
    vencimento: row.vencimento,
    status: row.status as 'pending' | 'paid',
    dataPagamento: row.data_pagamento,
  };
}

function mapAudit(row: SupaAuditRow): AuditLogRecord {
  return {
    id: row.external_id,
    ownerId: row.owner_id,
    acao: row.acao,
    recurso: row.recurso,
    detalhes: row.detalhes,
    ambiente: row.ambiente as FiscalEnvironment,
    criadoEm: row.criado_em,
  };
}

async function ensureSupabaseUser(uid: string, email: string): Promise<SupaUserRow> {
  const supabase = getSupabaseAdminClient();
  const { data, error } = await supabase
    .from('users')
    .upsert({ uid, email }, { onConflict: 'uid' })
    .select('id, uid, email')
    .single();

  if (error || !data) {
    throw new Error('Falha ao sincronizar conta de usuário no Supabase.', { cause: error });
  }
  return data as SupaUserRow;
}

function buildProfileRow(uid: string, userId: number, data: Omit<MeiProfile, 'ownerId'>) {
  return {
    user_id: userId,
    owner_id: uid,
    cnpj: cleanDigits(data.cnpj).slice(0, 14),
    razao_social: (data.razaoSocial || '').trim().slice(0, 160),
    nome_fantasia: (data.nomeFantasia || '').trim().slice(0, 120),
    inscricao_municipal: (data.inscricaoMunicipal || '').trim().slice(0, 30),
    cnae_principal: (data.cnaePrincipal || '').trim().slice(0, 20),
    atividade_descricao: (data.atividadeDescricao || '').trim().slice(0, 200),
    municipio: (data.municipio || '').trim().slice(0, 100),
    uf: (data.uf || '').toUpperCase().slice(0, 2),
    codigo_municipio_ibge: cleanDigits(data.codigoMunicipioIbge || '3550308')
      .padStart(7, '0')
      .slice(0, 7),
    cep: (data.cep || '').trim().slice(0, 9),
    logradouro: (data.logradouro || '').trim().slice(0, 160),
    numero: (data.numero || '').trim().slice(0, 20),
    bairro: (data.bairro || '').trim().slice(0, 100),
    email: (data.email || '').trim().slice(0, 160),
    telefone: (data.telefone || '').trim().slice(0, 25),
    enquadramento: data.enquadramento || 'servicos',
    mes_abertura_ano: Math.min(12, Math.max(1, Number(data.mesAberturaAno) || 1)),
    proximo_numero_nfse: Math.max(1, Number(data.proximoNumeroNfse) || 1),
    fiscal_ambiente: data.fiscalAmbiente || 'homologacao',
    fiscal_provedor: data.fiscalProvedor || 'sandbox_homologacao',
    certificado_a1_configurado: Boolean(data.certificadoA1Configurado),
    certificado_a1_titular: (data.certificadoA1Titular || '').slice(0, 100),
    certificado_a1_validade: (data.certificadoA1Validade || '').slice(0, 20),
    lgpd_consentimento_em: (data.lgpdConsentimentoEm || new Date().toISOString()).slice(0, 40),
  };
}

function buildClientRow(
  uid: string,
  userId: number,
  data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }
) {
  return {
    external_id: sanitizeId(data.id || '', 'cli'),
    user_id: userId,
    owner_id: uid,
    tipo_documento: data.tipoDocumento === 'CPF' ? 'CPF' : 'CNPJ',
    documento: cleanDigits(data.documento).slice(0, 14),
    nome_razao_social: (data.nomeRazaoSocial || '').trim().slice(0, 160),
    nome_fantasia: (data.nomeFantasia || '').trim().slice(0, 120),
    email: (data.email || '').trim().slice(0, 160),
    telefone: (data.telefone || '').trim().slice(0, 25),
    cep: (data.cep || '').trim().slice(0, 9),
    logradouro: (data.logradouro || '').trim().slice(0, 160),
    numero: (data.numero || '').trim().slice(0, 20),
    complemento: (data.complemento || '').trim().slice(0, 80),
    bairro: (data.bairro || '').trim().slice(0, 100),
    municipio: (data.municipio || '').trim().slice(0, 100),
    uf: (data.uf || '').toUpperCase().slice(0, 2),
    codigo_municipio_ibge: (data.codigoMunicipioIbge || '').slice(0, 7),
    ultimo_servico_descricao: (data.ultimoServicoDescricao || '').slice(0, 500),
    ultimo_codigo_lc116: (data.ultimoCodigoLc116 || '').slice(0, 10),
    ultimo_valor: Math.max(0, Number(data.ultimoValor) || 0),
  };
}

function buildCatalogRow(
  uid: string,
  userId: number,
  data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
) {
  return {
    external_id: sanitizeId(data.id || '', 'cat'),
    user_id: userId,
    owner_id: uid,
    tipo_item: data.tipoItem === 'mercadoria' ? 'mercadoria' : 'servico',
    titulo: (data.titulo || '').trim().slice(0, 120),
    descricao: (data.descricao || '').trim().slice(0, 1000),
    valor_padrao: Math.max(0, Number(data.valorPadrao) || 0),
    cnae_relacionado: (data.cnaeRelacionado || '').trim().slice(0, 20),
    codigo_lc116: (data.codigoLc116 || '').trim().slice(0, 10),
    codigo_nbs: (data.codigoNbs || '').trim().slice(0, 20),
    codigo_ncm: (data.codigoNcm || '').trim().slice(0, 12),
    cfop: (data.cfop || '').trim().slice(0, 10),
    csosn: (data.csosn || '').trim().slice(0, 10),
    aliquota_iss: Math.min(5, Math.max(0, Number(data.aliquotaIss) || 0)),
    c_ind_op_sugerido: (data.cIndOpSugerido || '100301').trim().slice(0, 10),
    c_class_trib_sugerido: (data.cClassTribSugerido || '000001').trim().slice(0, 10),
  };
}

function buildInvoiceRow(
  uid: string,
  userId: number,
  data: Omit<InvoiceRecord, 'ownerId'> & { id?: string }
) {
  return {
    external_id: sanitizeId(data.id || '', 'nfse'),
    user_id: userId,
    owner_id: uid,
    numero_nfse: Math.max(0, Number(data.numeroNfse) || 0),
    serie_dps: (data.serieDps || '1').slice(0, 10),
    numero_dps: Math.max(1, Number(data.numeroDps) || 1),
    chave_acesso: (data.chaveAcesso || '').slice(0, 60),
    codigo_verificacao: (data.codigoVerificacao || '').slice(0, 20),
    status: data.status || 'draft',
    tipo_documento_fiscal: data.tipoDocumentoFiscal || 'NFSe',
    ambiente: data.ambiente || 'homologacao',
    provedor_fiscal: data.provedorFiscal || 'sandbox_homologacao',
    competencia: (data.competencia || '').slice(0, 7),
    data_emissao: (data.dataEmissao || new Date().toISOString()).slice(0, 40),
    tomador_id: (data.tomadorId || '').slice(0, 128),
    tomador_tipo_doc: data.tomadorTipoDoc === 'CPF' ? 'CPF' : 'CNPJ',
    tomador_documento: cleanDigits(data.tomadorDocumento || '').slice(0, 14),
    tomador_nome: (data.tomadorNome || '').trim().slice(0, 160),
    tomador_email: (data.tomadorEmail || '').trim().slice(0, 160),
    tomador_endereco: (data.tomadorEndereco || '').trim().slice(0, 240),
    tomador_municipio: (data.tomadorMunicipio || '').trim().slice(0, 100),
    tomador_uf: (data.tomadorUf || '').toUpperCase().slice(0, 2),
    codigo_lc116: (data.codigoLc116 || '').slice(0, 10),
    codigo_nbs: (data.codigoNbs || '').slice(0, 20),
    atividade_titulo: (data.atividadeTitulo || '').slice(0, 160),
    discriminacao: (data.discriminacao || '').trim().slice(0, 2000),
    valor_servicos: Math.max(0, Number(data.valorServicos) || 0),
    desconto_incondicionado: Math.max(0, Number(data.descontoIncondicionado) || 0),
    aliquota_iss: Math.min(5, Math.max(0, Number(data.aliquotaIss) || 0)),
    iss_retido: Boolean(data.issRetido),
    inss_retido: Boolean(data.inssRetido),
    valor_iss_retido: Math.max(0, Number(data.valorIssRetido) || 0),
    valor_inss_retido: Math.max(0, Number(data.valorInssRetido) || 0),
    valor_liquido: Math.max(0, Number(data.valorLiquido) || 0),
    ibs_cbs_modo: data.ibsCbsModo || 'dispensado_mei',
    fin_nfse: data.finNFSe || '0',
    c_ind_op: (data.cIndOp || '100301').slice(0, 10),
    cst_ibs_cbs: (data.cstIbsCbs || '410').slice(0, 6),
    c_class_trib: (data.cClassTrib || '410001').slice(0, 10),
    aliquota_ibs: Math.max(0, Number(data.aliquotaIbs) || 0),
    aliquota_cbs: Math.max(0, Number(data.aliquotaCbs) || 0),
    valor_ibs: Math.max(0, Number(data.valorIbs) || 0),
    valor_cbs: Math.max(0, Number(data.valorCbs) || 0),
    erro_codigo: (data.erroCodigo || '').slice(0, 40),
    erro_mensagem_original: (data.erroMensagemOriginal || '').slice(0, 500),
    erro_traduzido: (data.erroTraduzido || '').slice(0, 500),
    erro_sugestao: (data.erroSugestao || '').slice(0, 500),
    xml_retencao_ate: (data.xmlRetencaoAte || '').slice(0, 20),
    xml_hash_sha256: (data.xmlHashSha256 || '').slice(0, 128),
    cancelamento_motivo: (data.cancelamentoMotivo || '').slice(0, 300),
  };
}

export async function supaGetWorkspaceForUser(
  uid: string,
  email: string
): Promise<CloudWorkspaceBundle> {
  try {
    await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();

    const [profRes, cliRes, catRes, invRes, dasRes, audRes] = await Promise.all([
      supabase.from('mei_profiles').select('*').eq('owner_id', uid).maybeSingle(),
      supabase
        .from('clients')
        .select('*')
        .eq('owner_id', uid)
        .order('nome_razao_social', { ascending: true }),
      supabase
        .from('catalog_items')
        .select('*')
        .eq('owner_id', uid)
        .order('titulo', { ascending: true }),
      supabase
        .from('invoices')
        .select('*')
        .eq('owner_id', uid)
        .order('data_emissao', { ascending: false }),
      supabase.from('das_guides').select('*').eq('owner_id', uid),
      supabase
        .from('audit_logs')
        .select('*')
        .eq('owner_id', uid)
        .order('criado_em', { ascending: false })
        .limit(50),
    ]);

    if (
      profRes.error ||
      cliRes.error ||
      catRes.error ||
      invRes.error ||
      dasRes.error ||
      audRes.error
    ) {
      throw new Error('Falha ao consultar tabelas no Supabase.');
    }

    return {
      profile: profRes.data ? mapProfile(profRes.data as SupaProfileRow) : null,
      clients: ((cliRes.data || []) as SupaClientRow[]).map(mapClient),
      catalog: ((catRes.data || []) as SupaCatalogRow[]).map(mapCatalog),
      invoices: ((invRes.data || []) as SupaInvoiceRow[]).map(mapInvoice),
      dasGuides: ((dasRes.data || []) as SupaDasRow[]).map(mapDas),
      auditLogs: ((audRes.data || []) as SupaAuditRow[]).map(mapAudit),
    };
  } catch (error) {
    console.error('Supabase workspace query failed:', error);
    throw new Error('Não foi possível carregar os dados no Supabase. Tente novamente.', {
      cause: error,
    });
  }
}

export async function supaSaveMeiProfileForUser(
  uid: string,
  email: string,
  data: Omit<MeiProfile, 'ownerId'>
): Promise<MeiProfile> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const row = buildProfileRow(uid, user.id, data);

    const { data: saved, error } = await supabase
      .from('mei_profiles')
      .upsert(row, { onConflict: 'owner_id' })
      .select('*')
      .single();

    if (error || !saved) {
      throw new Error('Falha ao gravar perfil MEI no Supabase.', { cause: error });
    }

    await supaRecordAuditLogForUser(uid, email, {
      acao: 'ATUALIZAR_PERFIL',
      recurso: 'MeiProfile',
      detalhes: `CNPJ ${row.cnpj} · Ambiente ${row.fiscal_ambiente}`,
      ambiente: row.fiscal_ambiente as FiscalEnvironment,
    });

    return mapProfile(saved as SupaProfileRow);
  } catch (error) {
    console.error('Supabase profile save failed:', error);
    throw new Error('Não foi possível salvar os dados do MEI.', { cause: error });
  }
}

export async function supaUpsertClientForUser(
  uid: string,
  email: string,
  data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }
): Promise<ClientRecord> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const row = buildClientRow(uid, user.id, data);

    const { data: saved, error } = await supabase
      .from('clients')
      .upsert(row, { onConflict: 'owner_id,external_id' })
      .select('*')
      .single();

    if (error || !saved) {
      throw new Error('Falha ao gravar tomador no Supabase.', { cause: error });
    }
    return mapClient(saved as SupaClientRow);
  } catch (error) {
    console.error('Supabase client upsert failed:', error);
    throw new Error('Não foi possível salvar o tomador.', { cause: error });
  }
}

export async function supaDeleteClientForUser(uid: string, clientId: string): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from('clients')
      .delete()
      .eq('owner_id', uid)
      .eq('external_id', clientId);
    if (error) {
      throw new Error('Falha ao remover tomador no Supabase.', { cause: error });
    }
  } catch (error) {
    console.error('Supabase client delete failed:', error);
    throw new Error('Não foi possível remover o tomador.', { cause: error });
  }
}

export async function supaUpsertCatalogItemForUser(
  uid: string,
  email: string,
  data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
): Promise<CatalogItemRecord> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const row = buildCatalogRow(uid, user.id, data);

    const { data: saved, error } = await supabase
      .from('catalog_items')
      .upsert(row, { onConflict: 'owner_id,external_id' })
      .select('*')
      .single();

    if (error || !saved) {
      throw new Error('Falha ao gravar favorito no Supabase.', { cause: error });
    }
    return mapCatalog(saved as SupaCatalogRow);
  } catch (error) {
    console.error('Supabase catalog upsert failed:', error);
    throw new Error('Não foi possível salvar o item favorito.', { cause: error });
  }
}

export async function supaDeleteCatalogItemForUser(uid: string, itemId: string): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();
    const { error } = await supabase
      .from('catalog_items')
      .delete()
      .eq('owner_id', uid)
      .eq('external_id', itemId);
    if (error) {
      throw new Error('Falha ao remover item no Supabase.', { cause: error });
    }
  } catch (error) {
    console.error('Supabase catalog delete failed:', error);
    throw new Error('Não foi possível remover o item favorito.', { cause: error });
  }
}

export async function supaSaveInvoiceForUser(
  uid: string,
  email: string,
  record: InvoiceRecord
): Promise<InvoiceRecord> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const row = buildInvoiceRow(uid, user.id, record);

    const { data: saved, error } = await supabase
      .from('invoices')
      .upsert(row, { onConflict: 'owner_id,external_id' })
      .select('*')
      .single();

    if (error || !saved) {
      throw new Error('Falha ao gravar nota no Supabase.', { cause: error });
    }

    if (row.status === 'authorized' && row.numero_nfse > 0) {
      await supabase
        .from('mei_profiles')
        .update({ proximo_numero_nfse: row.numero_nfse + 1 })
        .eq('owner_id', uid);

      if (row.tomador_id) {
        await supabase
          .from('clients')
          .update({
            ultimo_servico_descricao: row.discriminacao.slice(0, 500),
            ultimo_codigo_lc116: row.codigo_lc116,
            ultimo_valor: row.valor_servicos,
          })
          .eq('owner_id', uid)
          .eq('external_id', row.tomador_id);
      }
    }

    const acao =
      row.status === 'authorized'
        ? 'EMISSAO_AUTORIZADA'
        : row.status === 'error'
        ? 'EMISSAO_REJEITADA'
        : 'RASCUNHO_SALVO';

    await supaRecordAuditLogForUser(uid, email, {
      acao,
      recurso: row.tipo_documento_fiscal || 'NFSe',
      detalhes: `${row.tomador_nome} · ${row.erro_codigo || `Nº ${row.numero_nfse}`}`.slice(
        0,
        300
      ),
      ambiente: row.ambiente as FiscalEnvironment,
    });

    return mapInvoice(saved as SupaInvoiceRow);
  } catch (error) {
    console.error('Supabase invoice save failed:', error);
    throw new Error('Não foi possível persistir a nota fiscal.', { cause: error });
  }
}

export async function supaCancelInvoiceForUser(
  uid: string,
  email: string,
  invoiceId: string,
  motivo: string
): Promise<InvoiceRecord | null> {
  const cleanMotivo = motivo.trim().slice(0, 300);
  try {
    await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const { data: updated, error } = await supabase
      .from('invoices')
      .update({
        status: 'cancelled',
        cancelamento_motivo: cleanMotivo,
      })
      .eq('owner_id', uid)
      .eq('external_id', invoiceId)
      .select('*')
      .maybeSingle();

    if (error) {
      throw new Error('Falha ao cancelar nota no Supabase.', { cause: error });
    }
    if (!updated) return null;

    await supaRecordAuditLogForUser(uid, email, {
      acao: 'CANCELAMENTO_NOTA',
      recurso: 'Invoice',
      detalhes: `Nota ${invoiceId} cancelada`,
      ambiente: (updated.ambiente || 'homologacao') as FiscalEnvironment,
    });

    return mapInvoice(updated as SupaInvoiceRow);
  } catch (error) {
    console.error('Supabase invoice cancel failed:', error);
    throw new Error('Não foi possível cancelar a nota fiscal.', { cause: error });
  }
}

export async function supaDeleteDraftInvoiceForUser(
  uid: string,
  invoiceId: string
): Promise<{ deleted: boolean; blockedByRetention?: boolean }> {
  try {
    const supabase = getSupabaseAdminClient();
    const { data: existing, error: fetchError } = await supabase
      .from('invoices')
      .select('status')
      .eq('owner_id', uid)
      .eq('external_id', invoiceId)
      .maybeSingle();

    if (fetchError) {
      throw new Error('Falha ao consultar nota no Supabase.', { cause: fetchError });
    }
    if (!existing) return { deleted: false };
    if (existing.status === 'authorized' || existing.status === 'cancelled') {
      return { deleted: false, blockedByRetention: true };
    }

    const { error: delError } = await supabase
      .from('invoices')
      .delete()
      .eq('owner_id', uid)
      .eq('external_id', invoiceId)
      .in('status', ['draft', 'error', 'processing']);

    if (delError) {
      throw new Error('Falha ao excluir registro no Supabase.', { cause: delError });
    }

    return { deleted: true };
  } catch (error) {
    console.error('Supabase draft delete failed:', error);
    throw new Error('Não foi possível excluir o registro.', { cause: error });
  }
}

export async function supaToggleDasStatusForUser(
  uid: string,
  email: string,
  ano: number,
  mes: number
): Promise<DasGuideRecord> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const competencia = `${ano}-${String(mes).padStart(2, '0')}`;

    const [profileRes, existingRes] = await Promise.all([
      supabase.from('mei_profiles').select('enquadramento').eq('owner_id', uid).maybeSingle(),
      supabase
        .from('das_guides')
        .select('*')
        .eq('owner_id', uid)
        .eq('competencia', competencia)
        .maybeSingle(),
    ]);

    const dasCalc = calculateDasValue(
      (profileRes.data?.enquadramento as MeiEnquadramento) || 'servicos'
    );
    const nextMonth = mes === 12 ? 1 : mes + 1;
    const nextYear = mes === 12 ? ano + 1 : ano;
    const vencimento = `20/${String(nextMonth).padStart(2, '0')}/${nextYear}`;
    const newStatus: 'paid' | 'pending' =
      existingRes.data?.status === 'paid' ? 'pending' : 'paid';
    const dataPagamento = newStatus === 'paid' ? new Date().toISOString().slice(0, 10) : '';

    const { data: saved, error } = await supabase
      .from('das_guides')
      .upsert(
        {
          external_id: competencia,
          user_id: user.id,
          owner_id: uid,
          competencia,
          ano,
          mes,
          valor: existingRes.data?.valor || dasCalc.total,
          vencimento,
          status: newStatus,
          data_pagamento: dataPagamento,
        },
        { onConflict: 'owner_id,competencia' }
      )
      .select('*')
      .single();

    if (error || !saved) {
      throw new Error('Falha ao atualizar DAS no Supabase.', { cause: error });
    }

    return mapDas(saved as SupaDasRow);
  } catch (error) {
    console.error('Supabase DAS toggle failed:', error);
    throw new Error('Não foi possível atualizar o status da guia DAS.', { cause: error });
  }
}

export async function supaRecordAuditLogForUser(
  uid: string,
  email: string,
  input: {
    acao: string;
    recurso: string;
    detalhes: string;
    ambiente?: FiscalEnvironment;
  }
): Promise<AuditLogRecord> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();
    const externalId = sanitizeId(
      `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      'aud'
    );

    const { data: inserted, error } = await supabase
      .from('audit_logs')
      .insert({
        external_id: externalId,
        user_id: user.id,
        owner_id: uid,
        acao: input.acao.slice(0, 60),
        recurso: input.recurso.slice(0, 60),
        detalhes: input.detalhes.slice(0, 300),
        ambiente: input.ambiente || 'homologacao',
        criado_em: new Date().toISOString(),
      })
      .select('*')
      .single();

    if (error || !inserted) {
      throw new Error('Falha ao gravar auditoria no Supabase.', { cause: error });
    }

    return mapAudit(inserted as SupaAuditRow);
  } catch (error) {
    console.error('Supabase audit log failed:', error);
    throw new Error('Não foi possível registrar o log de auditoria.', { cause: error });
  }
}

export async function supaSyncWorkspaceForUser(
  uid: string,
  email: string,
  payload: {
    profile?: Omit<MeiProfile, 'ownerId'> | null;
    clients?: Array<Omit<ClientRecord, 'ownerId'>>;
    catalog?: Array<Omit<CatalogItemRecord, 'ownerId'>>;
    invoices?: Array<Omit<InvoiceRecord, 'ownerId'>>;
    dasGuides?: Array<Omit<DasGuideRecord, 'ownerId'>>;
    overwriteProfile?: boolean;
    auditAction?: string;
    auditDetails?: string;
  }
): Promise<CloudWorkspaceBundle> {
  try {
    const user = await ensureSupabaseUser(uid, email);
    const supabase = getSupabaseAdminClient();

    if (payload.profile) {
      const { data: existingProfile } = await supabase
        .from('mei_profiles')
        .select('id')
        .eq('owner_id', uid)
        .maybeSingle();

      if (!existingProfile || payload.overwriteProfile) {
        await supabase
          .from('mei_profiles')
          .upsert(buildProfileRow(uid, user.id, payload.profile), { onConflict: 'owner_id' });
      }
    }

    if (payload.clients && payload.clients.length > 0) {
      await supabase
        .from('clients')
        .upsert(
          payload.clients.map((c) => buildClientRow(uid, user.id, c)),
          { onConflict: 'owner_id,external_id' }
        );
    }

    if (payload.catalog && payload.catalog.length > 0) {
      await supabase
        .from('catalog_items')
        .upsert(
          payload.catalog.map((item) => buildCatalogRow(uid, user.id, item)),
          { onConflict: 'owner_id,external_id' }
        );
    }

    if (payload.invoices && payload.invoices.length > 0) {
      await supabase
        .from('invoices')
        .upsert(
          payload.invoices.map((inv) => buildInvoiceRow(uid, user.id, inv)),
          { onConflict: 'owner_id,external_id' }
        );
    }

    if (payload.dasGuides && payload.dasGuides.length > 0) {
      const rows = payload.dasGuides
        .filter((d) => Boolean(d.competencia))
        .map((das) => ({
          external_id: sanitizeId(das.id || das.competencia, 'das'),
          user_id: user.id,
          owner_id: uid,
          competencia: das.competencia.slice(0, 7),
          ano: Number(das.ano) || new Date().getFullYear(),
          mes: Number(das.mes) || 1,
          valor: Math.max(0, Number(das.valor) || 0),
          vencimento: (das.vencimento || '').slice(0, 20),
          status: das.status === 'paid' ? 'paid' : 'pending',
          data_pagamento: (das.dataPagamento || '').slice(0, 20),
        }));
      if (rows.length > 0) {
        await supabase.from('das_guides').upsert(rows, { onConflict: 'owner_id,competencia' });
      }
    }

    if (payload.auditAction) {
      await supaRecordAuditLogForUser(uid, email, {
        acao: payload.auditAction,
        recurso: 'Workspace',
        detalhes: payload.auditDetails || '',
        ambiente: payload.profile?.fiscalAmbiente || 'homologacao',
      });
    }

    return await supaGetWorkspaceForUser(uid, email);
  } catch (error) {
    console.error('Supabase workspace sync failed:', error);
    throw new Error('Não foi possível sincronizar os dados no Supabase.', { cause: error });
  }
}

export async function supaDeletePersonalDataLgpdForUser(uid: string): Promise<void> {
  try {
    const supabase = getSupabaseAdminClient();
    await Promise.all([
      supabase.from('mei_profiles').delete().eq('owner_id', uid),
      supabase.from('clients').delete().eq('owner_id', uid),
      supabase.from('catalog_items').delete().eq('owner_id', uid),
      supabase.from('das_guides').delete().eq('owner_id', uid),
      supabase
        .from('invoices')
        .delete()
        .eq('owner_id', uid)
        .in('status', ['draft', 'error', 'processing']),
      supabase.from('audit_logs').delete().eq('owner_id', uid),
    ]);
  } catch (error) {
    console.error('Supabase LGPD deletion failed:', error);
    throw new Error('Não foi possível concluir a exclusão dos dados pessoais.', { cause: error });
  }
}
