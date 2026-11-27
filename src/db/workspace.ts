import { and, asc, desc, eq, inArray } from 'drizzle-orm';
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
import { db } from './index.ts';
import {
  auditLogs,
  catalogItems,
  clients,
  dasGuides,
  invoices,
  meiProfiles,
} from './schema.ts';
import { getOrCreateUser } from './users.ts';
import { isSupabaseConfigured } from '../lib/supabase-server.ts';
import {
  supaCancelInvoiceForUser,
  supaDeleteCatalogItemForUser,
  supaDeleteClientForUser,
  supaDeleteDraftInvoiceForUser,
  supaDeletePersonalDataLgpdForUser,
  supaGetWorkspaceForUser,
  supaRecordAuditLogForUser,
  supaSaveInvoiceForUser,
  supaSaveMeiProfileForUser,
  supaSyncWorkspaceForUser,
  supaToggleDasStatusForUser,
  supaUpsertCatalogItemForUser,
  supaUpsertClientForUser,
} from './supabase-workspace.ts';

export interface CloudWorkspaceBundle {
  profile: MeiProfile | null;
  clients: ClientRecord[];
  catalog: CatalogItemRecord[];
  invoices: InvoiceRecord[];
  dasGuides: DasGuideRecord[];
  auditLogs: AuditLogRecord[];
}

function mapProfileRow(row: typeof meiProfiles.$inferSelect): MeiProfile {
  return {
    ownerId: row.ownerId,
    cnpj: row.cnpj,
    razaoSocial: row.razaoSocial,
    nomeFantasia: row.nomeFantasia,
    inscricaoMunicipal: row.inscricaoMunicipal,
    cnaePrincipal: row.cnaePrincipal,
    atividadeDescricao: row.atividadeDescricao,
    municipio: row.municipio,
    uf: row.uf,
    codigoMunicipioIbge: row.codigoMunicipioIbge,
    cep: row.cep,
    logradouro: row.logradouro,
    numero: row.numero,
    bairro: row.bairro,
    email: row.email,
    telefone: row.telefone,
    enquadramento: row.enquadramento as MeiEnquadramento,
    mesAberturaAno: row.mesAberturaAno,
    proximoNumeroNfse: row.proximoNumeroNfse,
    fiscalAmbiente: row.fiscalAmbiente as FiscalEnvironment,
    fiscalProvedor: row.fiscalProvedor as FiscalProviderId,
    certificadoA1Configurado: row.certificadoA1Configurado,
    certificadoA1Titular: row.certificadoA1Titular,
    certificadoA1Validade: row.certificadoA1Validade,
    lgpdConsentimentoEm: row.lgpdConsentimentoEm,
  };
}

function mapClientRow(row: typeof clients.$inferSelect): ClientRecord {
  return {
    id: row.externalId,
    ownerId: row.ownerId,
    tipoDocumento: row.tipoDocumento as DocumentType,
    documento: row.documento,
    nomeRazaoSocial: row.nomeRazaoSocial,
    nomeFantasia: row.nomeFantasia,
    email: row.email,
    telefone: row.telefone,
    cep: row.cep,
    logradouro: row.logradouro,
    numero: row.numero,
    complemento: row.complemento,
    bairro: row.bairro,
    municipio: row.municipio,
    uf: row.uf,
    codigoMunicipioIbge: row.codigoMunicipioIbge,
    ultimoServicoDescricao: row.ultimoServicoDescricao,
    ultimoCodigoLc116: row.ultimoCodigoLc116,
    ultimoValor: row.ultimoValor,
  };
}

function mapCatalogRow(row: typeof catalogItems.$inferSelect): CatalogItemRecord {
  return {
    id: row.externalId,
    ownerId: row.ownerId,
    tipoItem: row.tipoItem as CatalogItemType,
    titulo: row.titulo,
    descricao: row.descricao,
    valorPadrao: row.valorPadrao,
    cnaeRelacionado: row.cnaeRelacionado,
    codigoLc116: row.codigoLc116,
    codigoNbs: row.codigoNbs,
    codigoNcm: row.codigoNcm,
    cfop: row.cfop,
    csosn: row.csosn,
    aliquotaIss: row.aliquotaIss,
    cIndOpSugerido: row.cIndOpSugerido,
    cClassTribSugerido: row.cClassTribSugerido,
  };
}

function mapInvoiceRow(row: typeof invoices.$inferSelect): InvoiceRecord {
  return {
    id: row.externalId,
    ownerId: row.ownerId,
    numeroNfse: row.numeroNfse,
    serieDps: row.serieDps,
    numeroDps: row.numeroDps,
    chaveAcesso: row.chaveAcesso,
    codigoVerificacao: row.codigoVerificacao,
    status: row.status as InvoiceStatus,
    tipoDocumentoFiscal: row.tipoDocumentoFiscal as FiscalDocumentModel,
    ambiente: row.ambiente as FiscalEnvironment,
    provedorFiscal: row.provedorFiscal as FiscalProviderId,
    competencia: row.competencia,
    dataEmissao: row.dataEmissao,
    tomadorId: row.tomadorId,
    tomadorTipoDoc: row.tomadorTipoDoc as DocumentType,
    tomadorDocumento: row.tomadorDocumento,
    tomadorNome: row.tomadorNome,
    tomadorEmail: row.tomadorEmail,
    tomadorEndereco: row.tomadorEndereco,
    tomadorMunicipio: row.tomadorMunicipio,
    tomadorUf: row.tomadorUf,
    codigoLc116: row.codigoLc116,
    codigoNbs: row.codigoNbs,
    atividadeTitulo: row.atividadeTitulo,
    discriminacao: row.discriminacao,
    valorServicos: row.valorServicos,
    descontoIncondicionado: row.descontoIncondicionado,
    aliquotaIss: row.aliquotaIss,
    issRetido: row.issRetido,
    inssRetido: row.inssRetido,
    valorIssRetido: row.valorIssRetido,
    valorInssRetido: row.valorInssRetido,
    valorLiquido: row.valorLiquido,
    ibsCbsModo: row.ibsCbsModo as IbsCbsModo,
    finNFSe: row.finNFSe as FinNfse,
    cIndOp: row.cIndOp,
    cstIbsCbs: row.cstIbsCbs,
    cClassTrib: row.cClassTrib,
    aliquotaIbs: row.aliquotaIbs,
    aliquotaCbs: row.aliquotaCbs,
    valorIbs: row.valorIbs,
    valorCbs: row.valorCbs,
    erroCodigo: row.erroCodigo,
    erroMensagemOriginal: row.erroMensagemOriginal,
    erroTraduzido: row.erroTraduzido,
    erroSugestao: row.erroSugestao,
    xmlRetencaoAte: row.xmlRetencaoAte,
    xmlHashSha256: row.xmlHashSha256,
    cancelamentoMotivo: row.cancelamentoMotivo,
  };
}

function mapDasRow(row: typeof dasGuides.$inferSelect): DasGuideRecord {
  return {
    id: row.externalId,
    ownerId: row.ownerId,
    competencia: row.competencia,
    ano: row.ano,
    mes: row.mes,
    valor: row.valor,
    vencimento: row.vencimento,
    status: row.status as 'pending' | 'paid',
    dataPagamento: row.dataPagamento,
  };
}

function mapAuditRow(row: typeof auditLogs.$inferSelect): AuditLogRecord {
  return {
    id: row.externalId,
    ownerId: row.ownerId,
    acao: row.acao,
    recurso: row.recurso,
    detalhes: row.detalhes,
    ambiente: row.ambiente as FiscalEnvironment,
    criadoEm: row.criadoEm,
  };
}

function sanitizeId(raw: string, prefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeProfileValues(uid: string, userId: number, data: Omit<MeiProfile, 'ownerId'>) {
  return {
    userId,
    ownerId: uid,
    cnpj: cleanDigits(data.cnpj).slice(0, 14),
    razaoSocial: (data.razaoSocial || '').trim().slice(0, 160),
    nomeFantasia: (data.nomeFantasia || '').trim().slice(0, 120),
    inscricaoMunicipal: (data.inscricaoMunicipal || '').trim().slice(0, 30),
    cnaePrincipal: (data.cnaePrincipal || '').trim().slice(0, 20),
    atividadeDescricao: (data.atividadeDescricao || '').trim().slice(0, 200),
    municipio: (data.municipio || '').trim().slice(0, 100),
    uf: (data.uf || '').toUpperCase().slice(0, 2),
    codigoMunicipioIbge: cleanDigits(data.codigoMunicipioIbge || '3550308')
      .padStart(7, '0')
      .slice(0, 7),
    cep: (data.cep || '').trim().slice(0, 9),
    logradouro: (data.logradouro || '').trim().slice(0, 160),
    numero: (data.numero || '').trim().slice(0, 20),
    bairro: (data.bairro || '').trim().slice(0, 100),
    email: (data.email || '').trim().slice(0, 160),
    telefone: (data.telefone || '').trim().slice(0, 25),
    enquadramento: data.enquadramento || 'servicos',
    mesAberturaAno: Math.min(12, Math.max(1, Number(data.mesAberturaAno) || 1)),
    proximoNumeroNfse: Math.max(1, Number(data.proximoNumeroNfse) || 1),
    fiscalAmbiente: data.fiscalAmbiente || 'homologacao',
    fiscalProvedor: data.fiscalProvedor || 'sandbox_homologacao',
    certificadoA1Configurado: Boolean(data.certificadoA1Configurado),
    certificadoA1Titular: (data.certificadoA1Titular || '').slice(0, 100),
    certificadoA1Validade: (data.certificadoA1Validade || '').slice(0, 20),
    lgpdConsentimentoEm: (data.lgpdConsentimentoEm || new Date().toISOString()).slice(0, 40),
  };
}

function normalizeClientValues(
  uid: string,
  userId: number,
  data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }
) {
  const externalId = sanitizeId(data.id || '', 'cli');
  return {
    externalId,
    userId,
    ownerId: uid,
    tipoDocumento: data.tipoDocumento === 'CPF' ? 'CPF' : 'CNPJ',
    documento: cleanDigits(data.documento).slice(0, 14),
    nomeRazaoSocial: (data.nomeRazaoSocial || '').trim().slice(0, 160),
    nomeFantasia: (data.nomeFantasia || '').trim().slice(0, 120),
    email: (data.email || '').trim().slice(0, 160),
    telefone: (data.telefone || '').trim().slice(0, 25),
    cep: (data.cep || '').trim().slice(0, 9),
    logradouro: (data.logradouro || '').trim().slice(0, 160),
    numero: (data.numero || '').trim().slice(0, 20),
    complemento: (data.complemento || '').trim().slice(0, 80),
    bairro: (data.bairro || '').trim().slice(0, 100),
    municipio: (data.municipio || '').trim().slice(0, 100),
    uf: (data.uf || '').toUpperCase().slice(0, 2),
    codigoMunicipioIbge: (data.codigoMunicipioIbge || '').slice(0, 7),
    ultimoServicoDescricao: (data.ultimoServicoDescricao || '').slice(0, 500),
    ultimoCodigoLc116: (data.ultimoCodigoLc116 || '').slice(0, 10),
    ultimoValor: Math.max(0, Number(data.ultimoValor) || 0),
  };
}

function normalizeCatalogValues(
  uid: string,
  userId: number,
  data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
) {
  const externalId = sanitizeId(data.id || '', 'cat');
  return {
    externalId,
    userId,
    ownerId: uid,
    tipoItem: data.tipoItem === 'mercadoria' ? 'mercadoria' : 'servico',
    titulo: (data.titulo || '').trim().slice(0, 120),
    descricao: (data.descricao || '').trim().slice(0, 1000),
    valorPadrao: Math.max(0, Number(data.valorPadrao) || 0),
    cnaeRelacionado: (data.cnaeRelacionado || '').trim().slice(0, 20),
    codigoLc116: (data.codigoLc116 || '').trim().slice(0, 10),
    codigoNbs: (data.codigoNbs || '').trim().slice(0, 20),
    codigoNcm: (data.codigoNcm || '').trim().slice(0, 12),
    cfop: (data.cfop || '').trim().slice(0, 10),
    csosn: (data.csosn || '').trim().slice(0, 10),
    aliquotaIss: Math.min(5, Math.max(0, Number(data.aliquotaIss) || 0)),
    cIndOpSugerido: (data.cIndOpSugerido || '100301').trim().slice(0, 10),
    cClassTribSugerido: (data.cClassTribSugerido || '000001').trim().slice(0, 10),
  };
}

function normalizeInvoiceValues(
  uid: string,
  userId: number,
  data: Omit<InvoiceRecord, 'ownerId'> & { id?: string }
) {
  const externalId = sanitizeId(data.id || '', 'nfse');
  return {
    externalId,
    userId,
    ownerId: uid,
    numeroNfse: Math.max(0, Number(data.numeroNfse) || 0),
    serieDps: (data.serieDps || '1').slice(0, 10),
    numeroDps: Math.max(1, Number(data.numeroDps) || 1),
    chaveAcesso: (data.chaveAcesso || '').slice(0, 60),
    codigoVerificacao: (data.codigoVerificacao || '').slice(0, 20),
    status: data.status || 'draft',
    tipoDocumentoFiscal: data.tipoDocumentoFiscal || 'NFSe',
    ambiente: data.ambiente || 'homologacao',
    provedorFiscal: data.provedorFiscal || 'sandbox_homologacao',
    competencia: (data.competencia || '').slice(0, 7),
    dataEmissao: (data.dataEmissao || new Date().toISOString()).slice(0, 40),
    tomadorId: (data.tomadorId || '').slice(0, 128),
    tomadorTipoDoc: data.tomadorTipoDoc === 'CPF' ? 'CPF' : 'CNPJ',
    tomadorDocumento: cleanDigits(data.tomadorDocumento || '').slice(0, 14),
    tomadorNome: (data.tomadorNome || '').trim().slice(0, 160),
    tomadorEmail: (data.tomadorEmail || '').trim().slice(0, 160),
    tomadorEndereco: (data.tomadorEndereco || '').trim().slice(0, 240),
    tomadorMunicipio: (data.tomadorMunicipio || '').trim().slice(0, 100),
    tomadorUf: (data.tomadorUf || '').toUpperCase().slice(0, 2),
    codigoLc116: (data.codigoLc116 || '').slice(0, 10),
    codigoNbs: (data.codigoNbs || '').slice(0, 20),
    atividadeTitulo: (data.atividadeTitulo || '').slice(0, 160),
    discriminacao: (data.discriminacao || '').trim().slice(0, 2000),
    valorServicos: Math.max(0, Number(data.valorServicos) || 0),
    descontoIncondicionado: Math.max(0, Number(data.descontoIncondicionado) || 0),
    aliquotaIss: Math.min(5, Math.max(0, Number(data.aliquotaIss) || 0)),
    issRetido: Boolean(data.issRetido),
    inssRetido: Boolean(data.inssRetido),
    valorIssRetido: Math.max(0, Number(data.valorIssRetido) || 0),
    valorInssRetido: Math.max(0, Number(data.valorInssRetido) || 0),
    valorLiquido: Math.max(0, Number(data.valorLiquido) || 0),
    ibsCbsModo: data.ibsCbsModo || 'dispensado_mei',
    finNFSe: data.finNFSe || '0',
    cIndOp: (data.cIndOp || '100301').slice(0, 10),
    cstIbsCbs: (data.cstIbsCbs || '410').slice(0, 6),
    cClassTrib: (data.cClassTrib || '410001').slice(0, 10),
    aliquotaIbs: Math.max(0, Number(data.aliquotaIbs) || 0),
    aliquotaCbs: Math.max(0, Number(data.aliquotaCbs) || 0),
    valorIbs: Math.max(0, Number(data.valorIbs) || 0),
    valorCbs: Math.max(0, Number(data.valorCbs) || 0),
    erroCodigo: (data.erroCodigo || '').slice(0, 40),
    erroMensagemOriginal: (data.erroMensagemOriginal || '').slice(0, 500),
    erroTraduzido: (data.erroTraduzido || '').slice(0, 500),
    erroSugestao: (data.erroSugestao || '').slice(0, 500),
    xmlRetencaoAte: (data.xmlRetencaoAte || '').slice(0, 20),
    xmlHashSha256: (data.xmlHashSha256 || '').slice(0, 128),
    cancelamentoMotivo: (data.cancelamentoMotivo || '').slice(0, 300),
  };
}

export async function getWorkspaceForUser(
  uid: string,
  email: string
): Promise<CloudWorkspaceBundle> {
  if (isSupabaseConfigured()) {
    return supaGetWorkspaceForUser(uid, email);
  }
  try {
    await getOrCreateUser(uid, email);

    const [profileRows, clientRows, catalogRows, invoiceRows, dasRows, auditRows] =
      await Promise.all([
        db.select().from(meiProfiles).where(eq(meiProfiles.ownerId, uid)).limit(1),
        db
          .select()
          .from(clients)
          .where(eq(clients.ownerId, uid))
          .orderBy(asc(clients.nomeRazaoSocial)),
        db
          .select()
          .from(catalogItems)
          .where(eq(catalogItems.ownerId, uid))
          .orderBy(asc(catalogItems.titulo)),
        db
          .select()
          .from(invoices)
          .where(eq(invoices.ownerId, uid))
          .orderBy(desc(invoices.dataEmissao)),
        db.select().from(dasGuides).where(eq(dasGuides.ownerId, uid)),
        db
          .select()
          .from(auditLogs)
          .where(eq(auditLogs.ownerId, uid))
          .orderBy(desc(auditLogs.criadoEm))
          .limit(50),
      ]);

    return {
      profile: profileRows[0] ? mapProfileRow(profileRows[0]) : null,
      clients: clientRows.map(mapClientRow),
      catalog: catalogRows.map(mapCatalogRow),
      invoices: invoiceRows.map(mapInvoiceRow),
      dasGuides: dasRows.map(mapDasRow),
      auditLogs: auditRows.map(mapAuditRow),
    };
  } catch (error) {
    console.error('Database workspace query failed:', error);
    throw new Error('Não foi possível carregar os dados da nuvem. Tente novamente.', {
      cause: error,
    });
  }
}

export async function saveMeiProfileForUser(
  uid: string,
  email: string,
  data: Omit<MeiProfile, 'ownerId'>
): Promise<MeiProfile> {
  if (isSupabaseConfigured()) {
    return supaSaveMeiProfileForUser(uid, email, data);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const values = normalizeProfileValues(uid, user.id, data);

    const [saved] = await db
      .insert(meiProfiles)
      .values(values)
      .onConflictDoUpdate({
        target: meiProfiles.ownerId,
        set: {
          cnpj: values.cnpj,
          razaoSocial: values.razaoSocial,
          nomeFantasia: values.nomeFantasia,
          inscricaoMunicipal: values.inscricaoMunicipal,
          cnaePrincipal: values.cnaePrincipal,
          atividadeDescricao: values.atividadeDescricao,
          municipio: values.municipio,
          uf: values.uf,
          codigoMunicipioIbge: values.codigoMunicipioIbge,
          cep: values.cep,
          logradouro: values.logradouro,
          numero: values.numero,
          bairro: values.bairro,
          email: values.email,
          telefone: values.telefone,
          enquadramento: values.enquadramento,
          mesAberturaAno: values.mesAberturaAno,
          proximoNumeroNfse: values.proximoNumeroNfse,
          fiscalAmbiente: values.fiscalAmbiente,
          fiscalProvedor: values.fiscalProvedor,
          certificadoA1Configurado: values.certificadoA1Configurado,
          certificadoA1Titular: values.certificadoA1Titular,
          certificadoA1Validade: values.certificadoA1Validade,
          lgpdConsentimentoEm: values.lgpdConsentimentoEm,
          updatedAt: new Date(),
        },
      })
      .returning();

    await recordAuditLogForUser(uid, email, {
      acao: 'ATUALIZAR_PERFIL',
      recurso: 'MeiProfile',
      detalhes: `CNPJ ${values.cnpj} · Ambiente ${values.fiscalAmbiente}`,
      ambiente: values.fiscalAmbiente as FiscalEnvironment,
    });

    return mapProfileRow(saved);
  } catch (error) {
    console.error('Database profile save failed:', error);
    throw new Error('Não foi possível salvar os dados do MEI.', { cause: error });
  }
}

export async function upsertClientForUser(
  uid: string,
  email: string,
  data: Omit<ClientRecord, 'ownerId' | 'id'> & { id?: string }
): Promise<ClientRecord> {
  if (isSupabaseConfigured()) {
    return supaUpsertClientForUser(uid, email, data);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const values = normalizeClientValues(uid, user.id, data);

    const [saved] = await db
      .insert(clients)
      .values(values)
      .onConflictDoUpdate({
        target: [clients.ownerId, clients.externalId],
        set: {
          tipoDocumento: values.tipoDocumento,
          documento: values.documento,
          nomeRazaoSocial: values.nomeRazaoSocial,
          nomeFantasia: values.nomeFantasia,
          email: values.email,
          telefone: values.telefone,
          cep: values.cep,
          logradouro: values.logradouro,
          numero: values.numero,
          complemento: values.complemento,
          bairro: values.bairro,
          municipio: values.municipio,
          uf: values.uf,
          codigoMunicipioIbge: values.codigoMunicipioIbge,
          ultimoServicoDescricao: values.ultimoServicoDescricao,
          ultimoCodigoLc116: values.ultimoCodigoLc116,
          ultimoValor: values.ultimoValor,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapClientRow(saved);
  } catch (error) {
    console.error('Database client upsert failed:', error);
    throw new Error('Não foi possível salvar o tomador.', { cause: error });
  }
}

export async function deleteClientForUser(uid: string, clientId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    return supaDeleteClientForUser(uid, clientId);
  }
  try {
    await db
      .delete(clients)
      .where(and(eq(clients.ownerId, uid), eq(clients.externalId, clientId)));
  } catch (error) {
    console.error('Database client delete failed:', error);
    throw new Error('Não foi possível remover o tomador.', { cause: error });
  }
}

export async function upsertCatalogItemForUser(
  uid: string,
  email: string,
  data: Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
): Promise<CatalogItemRecord> {
  if (isSupabaseConfigured()) {
    return supaUpsertCatalogItemForUser(uid, email, data);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const values = normalizeCatalogValues(uid, user.id, data);

    const [saved] = await db
      .insert(catalogItems)
      .values(values)
      .onConflictDoUpdate({
        target: [catalogItems.ownerId, catalogItems.externalId],
        set: {
          tipoItem: values.tipoItem,
          titulo: values.titulo,
          descricao: values.descricao,
          valorPadrao: values.valorPadrao,
          cnaeRelacionado: values.cnaeRelacionado,
          codigoLc116: values.codigoLc116,
          codigoNbs: values.codigoNbs,
          codigoNcm: values.codigoNcm,
          cfop: values.cfop,
          csosn: values.csosn,
          aliquotaIss: values.aliquotaIss,
          cIndOpSugerido: values.cIndOpSugerido,
          cClassTribSugerido: values.cClassTribSugerido,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapCatalogRow(saved);
  } catch (error) {
    console.error('Database catalog upsert failed:', error);
    throw new Error('Não foi possível salvar o item favorito.', { cause: error });
  }
}

export async function deleteCatalogItemForUser(uid: string, itemId: string): Promise<void> {
  if (isSupabaseConfigured()) {
    return supaDeleteCatalogItemForUser(uid, itemId);
  }
  try {
    await db
      .delete(catalogItems)
      .where(and(eq(catalogItems.ownerId, uid), eq(catalogItems.externalId, itemId)));
  } catch (error) {
    console.error('Database catalog delete failed:', error);
    throw new Error('Não foi possível remover o item favorito.', { cause: error });
  }
}

export async function saveInvoiceForUser(
  uid: string,
  email: string,
  record: InvoiceRecord
): Promise<InvoiceRecord> {
  if (isSupabaseConfigured()) {
    return supaSaveInvoiceForUser(uid, email, record);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const values = normalizeInvoiceValues(uid, user.id, record);

    const saved = await db.transaction(async (tx) => {
      const [upserted] = await tx
        .insert(invoices)
        .values(values)
        .onConflictDoUpdate({
          target: [invoices.ownerId, invoices.externalId],
          set: {
            numeroNfse: values.numeroNfse,
            serieDps: values.serieDps,
            numeroDps: values.numeroDps,
            chaveAcesso: values.chaveAcesso,
            codigoVerificacao: values.codigoVerificacao,
            status: values.status,
            tipoDocumentoFiscal: values.tipoDocumentoFiscal,
            ambiente: values.ambiente,
            provedorFiscal: values.provedorFiscal,
            competencia: values.competencia,
            dataEmissao: values.dataEmissao,
            tomadorId: values.tomadorId,
            tomadorTipoDoc: values.tomadorTipoDoc,
            tomadorDocumento: values.tomadorDocumento,
            tomadorNome: values.tomadorNome,
            tomadorEmail: values.tomadorEmail,
            tomadorEndereco: values.tomadorEndereco,
            tomadorMunicipio: values.tomadorMunicipio,
            tomadorUf: values.tomadorUf,
            codigoLc116: values.codigoLc116,
            codigoNbs: values.codigoNbs,
            atividadeTitulo: values.atividadeTitulo,
            discriminacao: values.discriminacao,
            valorServicos: values.valorServicos,
            descontoIncondicionado: values.descontoIncondicionado,
            aliquotaIss: values.aliquotaIss,
            issRetido: values.issRetido,
            inssRetido: values.inssRetido,
            valorIssRetido: values.valorIssRetido,
            valorInssRetido: values.valorInssRetido,
            valorLiquido: values.valorLiquido,
            ibsCbsModo: values.ibsCbsModo,
            finNFSe: values.finNFSe,
            cIndOp: values.cIndOp,
            cstIbsCbs: values.cstIbsCbs,
            cClassTrib: values.cClassTrib,
            aliquotaIbs: values.aliquotaIbs,
            aliquotaCbs: values.aliquotaCbs,
            valorIbs: values.valorIbs,
            valorCbs: values.valorCbs,
            erroCodigo: values.erroCodigo,
            erroMensagemOriginal: values.erroMensagemOriginal,
            erroTraduzido: values.erroTraduzido,
            erroSugestao: values.erroSugestao,
            xmlRetencaoAte: values.xmlRetencaoAte,
            xmlHashSha256: values.xmlHashSha256,
            cancelamentoMotivo: values.cancelamentoMotivo,
            updatedAt: new Date(),
          },
        })
        .returning();

      if (values.status === 'authorized' && values.numeroNfse > 0) {
        await tx
          .update(meiProfiles)
          .set({
            proximoNumeroNfse: values.numeroNfse + 1,
            updatedAt: new Date(),
          })
          .where(eq(meiProfiles.ownerId, uid));

        if (values.tomadorId) {
          await tx
            .update(clients)
            .set({
              ultimoServicoDescricao: values.discriminacao.slice(0, 500),
              ultimoCodigoLc116: values.codigoLc116,
              ultimoValor: values.valorServicos,
              updatedAt: new Date(),
            })
            .where(and(eq(clients.ownerId, uid), eq(clients.externalId, values.tomadorId)));
        }
      }

      const acao =
        values.status === 'authorized'
          ? 'EMISSAO_AUTORIZADA'
          : values.status === 'error'
          ? 'EMISSAO_REJEITADA'
          : 'RASCUNHO_SALVO';

      await tx.insert(auditLogs).values({
        externalId: sanitizeId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 'aud'),
        userId: user.id,
        ownerId: uid,
        acao,
        recurso: values.tipoDocumentoFiscal || 'NFSe',
        detalhes: `${values.tomadorNome} · ${values.erroCodigo || `Nº ${values.numeroNfse}`}`.slice(
          0,
          300
        ),
        ambiente: values.ambiente,
        criadoEm: new Date().toISOString(),
      });

      return upserted;
    });

    return mapInvoiceRow(saved);
  } catch (error) {
    console.error('Database invoice save failed:', error);
    throw new Error('Não foi possível persistir a nota fiscal.', { cause: error });
  }
}

export async function cancelInvoiceForUser(
  uid: string,
  email: string,
  invoiceId: string,
  motivo: string
): Promise<InvoiceRecord | null> {
  if (isSupabaseConfigured()) {
    return supaCancelInvoiceForUser(uid, email, invoiceId, motivo);
  }
  const cleanMotivo = motivo.trim().slice(0, 300);
  try {
    const user = await getOrCreateUser(uid, email);
    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(invoices)
        .set({
          status: 'cancelled',
          cancelamentoMotivo: cleanMotivo,
          updatedAt: new Date(),
        })
        .where(and(eq(invoices.ownerId, uid), eq(invoices.externalId, invoiceId)))
        .returning();

      if (!row) return null;

      await tx.insert(auditLogs).values({
        externalId: sanitizeId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 'aud'),
        userId: user.id,
        ownerId: uid,
        acao: 'CANCELAMENTO_NOTA',
        recurso: 'Invoice',
        detalhes: `Nota ${invoiceId} cancelada`,
        ambiente: row.ambiente,
        criadoEm: new Date().toISOString(),
      });

      return row;
    });

    return updated ? mapInvoiceRow(updated) : null;
  } catch (error) {
    console.error('Database invoice cancellation failed:', error);
    throw new Error('Não foi possível cancelar a nota fiscal.', { cause: error });
  }
}

export async function deleteDraftInvoiceForUser(
  uid: string,
  invoiceId: string
): Promise<{ deleted: boolean; blockedByRetention?: boolean }> {
  if (isSupabaseConfigured()) {
    return supaDeleteDraftInvoiceForUser(uid, invoiceId);
  }
  try {
    const [existing] = await db
      .select({ status: invoices.status })
      .from(invoices)
      .where(and(eq(invoices.ownerId, uid), eq(invoices.externalId, invoiceId)))
      .limit(1);

    if (!existing) return { deleted: false };
    if (existing.status === 'authorized' || existing.status === 'cancelled') {
      return { deleted: false, blockedByRetention: true };
    }

    await db
      .delete(invoices)
      .where(
        and(
          eq(invoices.ownerId, uid),
          eq(invoices.externalId, invoiceId),
          inArray(invoices.status, ['draft', 'error', 'processing'])
        )
      );

    return { deleted: true };
  } catch (error) {
    console.error('Database draft delete failed:', error);
    throw new Error('Não foi possível excluir o registro.', { cause: error });
  }
}

export async function toggleDasStatusForUser(
  uid: string,
  email: string,
  ano: number,
  mes: number
): Promise<DasGuideRecord> {
  if (isSupabaseConfigured()) {
    return supaToggleDasStatusForUser(uid, email, ano, mes);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const competencia = `${ano}-${String(mes).padStart(2, '0')}`;

    const [profileRow] = await db
      .select({ enquadramento: meiProfiles.enquadramento })
      .from(meiProfiles)
      .where(eq(meiProfiles.ownerId, uid))
      .limit(1);

    const [existing] = await db
      .select()
      .from(dasGuides)
      .where(and(eq(dasGuides.ownerId, uid), eq(dasGuides.competencia, competencia)))
      .limit(1);

    const dasCalc = calculateDasValue(
      (profileRow?.enquadramento as MeiEnquadramento) || 'servicos'
    );
    const nextMonth = mes === 12 ? 1 : mes + 1;
    const nextYear = mes === 12 ? ano + 1 : ano;
    const vencimento = `20/${String(nextMonth).padStart(2, '0')}/${nextYear}`;
    const newStatus: 'paid' | 'pending' = existing?.status === 'paid' ? 'pending' : 'paid';
    const dataPagamento = newStatus === 'paid' ? new Date().toISOString().slice(0, 10) : '';

    const [saved] = await db
      .insert(dasGuides)
      .values({
        externalId: competencia,
        userId: user.id,
        ownerId: uid,
        competencia,
        ano,
        mes,
        valor: existing?.valor || dasCalc.total,
        vencimento,
        status: newStatus,
        dataPagamento,
      })
      .onConflictDoUpdate({
        target: [dasGuides.ownerId, dasGuides.competencia],
        set: {
          status: newStatus,
          dataPagamento,
          valor: existing?.valor || dasCalc.total,
          updatedAt: new Date(),
        },
      })
      .returning();

    return mapDasRow(saved);
  } catch (error) {
    console.error('Database DAS toggle failed:', error);
    throw new Error('Não foi possível atualizar o status da guia DAS.', { cause: error });
  }
}

export async function recordAuditLogForUser(
  uid: string,
  email: string,
  input: {
    acao: string;
    recurso: string;
    detalhes: string;
    ambiente?: FiscalEnvironment;
  }
): Promise<AuditLogRecord> {
  if (isSupabaseConfigured()) {
    return supaRecordAuditLogForUser(uid, email, input);
  }
  try {
    const user = await getOrCreateUser(uid, email);
    const externalId = sanitizeId(
      `aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      'aud'
    );

    const [inserted] = await db
      .insert(auditLogs)
      .values({
        externalId,
        userId: user.id,
        ownerId: uid,
        acao: input.acao.slice(0, 60),
        recurso: input.recurso.slice(0, 60),
        detalhes: input.detalhes.slice(0, 300),
        ambiente: input.ambiente || 'homologacao',
        criadoEm: new Date().toISOString(),
      })
      .returning();

    return mapAuditRow(inserted);
  } catch (error) {
    console.error('Database audit log failed:', error);
    throw new Error('Não foi possível registrar o log de auditoria.', { cause: error });
  }
}

export async function syncWorkspaceForUser(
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
  if (isSupabaseConfigured()) {
    return supaSyncWorkspaceForUser(uid, email, payload);
  }
  try {
    const user = await getOrCreateUser(uid, email);

    await db.transaction(async (tx) => {
      if (payload.profile) {
        const [existingProfile] = await tx
          .select({ id: meiProfiles.id })
          .from(meiProfiles)
          .where(eq(meiProfiles.ownerId, uid))
          .limit(1);

        const pValues = normalizeProfileValues(uid, user.id, payload.profile);
        if (!existingProfile) {
          await tx.insert(meiProfiles).values(pValues);
        } else if (payload.overwriteProfile) {
          await tx
            .update(meiProfiles)
            .set({ ...pValues, updatedAt: new Date() })
            .where(eq(meiProfiles.ownerId, uid));
        }
      }

      for (const client of payload.clients || []) {
        const cValues = normalizeClientValues(uid, user.id, client);
        await tx
          .insert(clients)
          .values(cValues)
          .onConflictDoUpdate({
            target: [clients.ownerId, clients.externalId],
            set: { ...cValues, updatedAt: new Date() },
          });
      }

      for (const item of payload.catalog || []) {
        const catValues = normalizeCatalogValues(uid, user.id, item);
        await tx
          .insert(catalogItems)
          .values(catValues)
          .onConflictDoUpdate({
            target: [catalogItems.ownerId, catalogItems.externalId],
            set: { ...catValues, updatedAt: new Date() },
          });
      }

      for (const inv of payload.invoices || []) {
        const invValues = normalizeInvoiceValues(uid, user.id, inv);
        await tx
          .insert(invoices)
          .values(invValues)
          .onConflictDoUpdate({
            target: [invoices.ownerId, invoices.externalId],
            set: { ...invValues, updatedAt: new Date() },
          });
      }

      for (const das of payload.dasGuides || []) {
        const competencia = (das.competencia || '').slice(0, 7);
        if (!competencia) continue;
        await tx
          .insert(dasGuides)
          .values({
            externalId: sanitizeId(das.id || competencia, 'das'),
            userId: user.id,
            ownerId: uid,
            competencia,
            ano: Number(das.ano) || new Date().getFullYear(),
            mes: Number(das.mes) || 1,
            valor: Math.max(0, Number(das.valor) || 0),
            vencimento: (das.vencimento || '').slice(0, 20),
            status: das.status === 'paid' ? 'paid' : 'pending',
            dataPagamento: (das.dataPagamento || '').slice(0, 20),
          })
          .onConflictDoUpdate({
            target: [dasGuides.ownerId, dasGuides.competencia],
            set: {
              status: das.status === 'paid' ? 'paid' : 'pending',
              dataPagamento: (das.dataPagamento || '').slice(0, 20),
              valor: Math.max(0, Number(das.valor) || 0),
              updatedAt: new Date(),
            },
          });
      }

      if (payload.auditAction) {
        await tx.insert(auditLogs).values({
          externalId: sanitizeId(`aud_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`, 'aud'),
          userId: user.id,
          ownerId: uid,
          acao: payload.auditAction.slice(0, 60),
          recurso: 'Workspace',
          detalhes: (payload.auditDetails || '').slice(0, 300),
          ambiente: payload.profile?.fiscalAmbiente || 'homologacao',
          criadoEm: new Date().toISOString(),
        });
      }
    });

    return await getWorkspaceForUser(uid, email);
  } catch (error) {
    console.error('Database workspace sync failed:', error);
    throw new Error('Não foi possível sincronizar os dados na nuvem.', { cause: error });
  }
}

export async function deletePersonalDataLgpdForUser(uid: string): Promise<void> {
  if (isSupabaseConfigured()) {
    return supaDeletePersonalDataLgpdForUser(uid);
  }
  try {
    await db.transaction(async (tx) => {
      await tx.delete(meiProfiles).where(eq(meiProfiles.ownerId, uid));
      await tx.delete(clients).where(eq(clients.ownerId, uid));
      await tx.delete(catalogItems).where(eq(catalogItems.ownerId, uid));
      await tx.delete(dasGuides).where(eq(dasGuides.ownerId, uid));
      await tx
        .delete(invoices)
        .where(
          and(
            eq(invoices.ownerId, uid),
            inArray(invoices.status, ['draft', 'error', 'processing'])
          )
        );
      await tx.delete(auditLogs).where(eq(auditLogs.ownerId, uid));
    });
  } catch (error) {
    console.error('Database LGPD deletion failed:', error);
    throw new Error('Não foi possível concluir a exclusão dos dados pessoais.', { cause: error });
  }
}
