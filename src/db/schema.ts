import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const meiProfiles = pgTable('mei_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  ownerId: text('owner_id').notNull().unique(),
  cnpj: text('cnpj').notNull(),
  razaoSocial: text('razao_social').notNull(),
  nomeFantasia: text('nome_fantasia').notNull().default(''),
  inscricaoMunicipal: text('inscricao_municipal').notNull().default(''),
  cnaePrincipal: text('cnae_principal').notNull().default(''),
  atividadeDescricao: text('atividade_descricao').notNull().default(''),
  municipio: text('municipio').notNull(),
  uf: text('uf').notNull(),
  codigoMunicipioIbge: text('codigo_municipio_ibge').notNull().default('3550308'),
  cep: text('cep').notNull().default(''),
  logradouro: text('logradouro').notNull().default(''),
  numero: text('numero').notNull().default(''),
  bairro: text('bairro').notNull().default(''),
  email: text('email').notNull().default(''),
  telefone: text('telefone').notNull().default(''),
  enquadramento: text('enquadramento').notNull().default('servicos'),
  mesAberturaAno: integer('mes_abertura_ano').notNull().default(1),
  proximoNumeroNfse: integer('proximo_numero_nfse').notNull().default(1),
  fiscalAmbiente: text('fiscal_ambiente').notNull().default('homologacao'),
  fiscalProvedor: text('fiscal_provedor').notNull().default('sandbox_homologacao'),
  certificadoA1Configurado: boolean('certificado_a1_configurado').notNull().default(false),
  certificadoA1Titular: text('certificado_a1_titular').notNull().default(''),
  certificadoA1Validade: text('certificado_a1_validade').notNull().default(''),
  lgpdConsentimentoEm: text('lgpd_consentimento_em').notNull().default(''),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const clients = pgTable(
  'clients',
  {
    pk: serial('pk').primaryKey(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    tipoDocumento: text('tipo_documento').notNull(),
    documento: text('documento').notNull(),
    nomeRazaoSocial: text('nome_razao_social').notNull(),
    nomeFantasia: text('nome_fantasia').notNull().default(''),
    email: text('email').notNull().default(''),
    telefone: text('telefone').notNull().default(''),
    cep: text('cep').notNull().default(''),
    logradouro: text('logradouro').notNull().default(''),
    numero: text('numero').notNull().default(''),
    complemento: text('complemento').notNull().default(''),
    bairro: text('bairro').notNull().default(''),
    municipio: text('municipio').notNull().default(''),
    uf: text('uf').notNull().default(''),
    codigoMunicipioIbge: text('codigo_municipio_ibge').notNull().default(''),
    ultimoServicoDescricao: text('ultimo_servico_descricao').notNull().default(''),
    ultimoCodigoLc116: text('ultimo_codigo_lc116').notNull().default(''),
    ultimoValor: doublePrecision('ultimo_valor').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('clients_owner_ext_idx').on(table.ownerId, table.externalId),
    index('clients_owner_idx').on(table.ownerId),
  ]
);

export const catalogItems = pgTable(
  'catalog_items',
  {
    pk: serial('pk').primaryKey(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    tipoItem: text('tipo_item').notNull().default('servico'),
    titulo: text('titulo').notNull(),
    descricao: text('descricao').notNull().default(''),
    valorPadrao: doublePrecision('valor_padrao').notNull().default(0),
    cnaeRelacionado: text('cnae_relacionado').notNull().default(''),
    codigoLc116: text('codigo_lc116').notNull().default(''),
    codigoNbs: text('codigo_nbs').notNull().default(''),
    codigoNcm: text('codigo_ncm').notNull().default(''),
    cfop: text('cfop').notNull().default(''),
    csosn: text('csosn').notNull().default(''),
    aliquotaIss: doublePrecision('aliquota_iss').notNull().default(2),
    cIndOpSugerido: text('c_ind_op_sugerido').notNull().default('100301'),
    cClassTribSugerido: text('c_class_trib_sugerido').notNull().default('000001'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('catalog_items_owner_ext_idx').on(table.ownerId, table.externalId),
    index('catalog_items_owner_idx').on(table.ownerId),
  ]
);

export const invoices = pgTable(
  'invoices',
  {
    pk: serial('pk').primaryKey(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    numeroNfse: integer('numero_nfse').notNull().default(0),
    serieDps: text('serie_dps').notNull().default('1'),
    numeroDps: integer('numero_dps').notNull().default(1),
    chaveAcesso: text('chave_acesso').notNull().default(''),
    codigoVerificacao: text('codigo_verificacao').notNull().default(''),
    status: text('status').notNull().default('draft'),
    tipoDocumentoFiscal: text('tipo_documento_fiscal').notNull().default('NFSe'),
    ambiente: text('ambiente').notNull().default('homologacao'),
    provedorFiscal: text('provedor_fiscal').notNull().default('sandbox_homologacao'),
    competencia: text('competencia').notNull(),
    dataEmissao: text('data_emissao').notNull(),
    tomadorId: text('tomador_id').notNull().default(''),
    tomadorTipoDoc: text('tomador_tipo_doc').notNull(),
    tomadorDocumento: text('tomador_documento').notNull(),
    tomadorNome: text('tomador_nome').notNull(),
    tomadorEmail: text('tomador_email').notNull().default(''),
    tomadorEndereco: text('tomador_endereco').notNull().default(''),
    tomadorMunicipio: text('tomador_municipio').notNull().default(''),
    tomadorUf: text('tomador_uf').notNull().default(''),
    codigoLc116: text('codigo_lc116').notNull(),
    codigoNbs: text('codigo_nbs').notNull().default(''),
    atividadeTitulo: text('atividade_titulo').notNull().default(''),
    discriminacao: text('discriminacao').notNull(),
    valorServicos: doublePrecision('valor_servicos').notNull().default(0),
    descontoIncondicionado: doublePrecision('desconto_incondicionado').notNull().default(0),
    aliquotaIss: doublePrecision('aliquota_iss').notNull().default(0),
    issRetido: boolean('iss_retido').notNull().default(false),
    inssRetido: boolean('inss_retido').notNull().default(false),
    valorIssRetido: doublePrecision('valor_iss_retido').notNull().default(0),
    valorInssRetido: doublePrecision('valor_inss_retido').notNull().default(0),
    valorLiquido: doublePrecision('valor_liquido').notNull().default(0),
    ibsCbsModo: text('ibs_cbs_modo').notNull().default('dispensado_mei'),
    finNFSe: text('fin_nfse').notNull().default('0'),
    cIndOp: text('c_ind_op').notNull().default('100301'),
    cstIbsCbs: text('cst_ibs_cbs').notNull().default('410'),
    cClassTrib: text('c_class_trib').notNull().default('410001'),
    aliquotaIbs: doublePrecision('aliquota_ibs').notNull().default(0),
    aliquotaCbs: doublePrecision('aliquota_cbs').notNull().default(0),
    valorIbs: doublePrecision('valor_ibs').notNull().default(0),
    valorCbs: doublePrecision('valor_cbs').notNull().default(0),
    erroCodigo: text('erro_codigo').notNull().default(''),
    erroMensagemOriginal: text('erro_mensagem_original').notNull().default(''),
    erroTraduzido: text('erro_traduzido').notNull().default(''),
    erroSugestao: text('erro_sugestao').notNull().default(''),
    xmlRetencaoAte: text('xml_retencao_ate').notNull().default(''),
    xmlHashSha256: text('xml_hash_sha256').notNull().default(''),
    cancelamentoMotivo: text('cancelamento_motivo').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('invoices_owner_ext_idx').on(table.ownerId, table.externalId),
    index('invoices_owner_idx').on(table.ownerId),
    index('invoices_owner_comp_idx').on(table.ownerId, table.competencia),
  ]
);

export const dasGuides = pgTable(
  'das_guides',
  {
    pk: serial('pk').primaryKey(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    competencia: text('competencia').notNull(),
    ano: integer('ano').notNull(),
    mes: integer('mes').notNull(),
    valor: doublePrecision('valor').notNull().default(0),
    vencimento: text('vencimento').notNull(),
    status: text('status').notNull().default('pending'),
    dataPagamento: text('data_pagamento').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('das_guides_owner_ext_idx').on(table.ownerId, table.externalId),
    uniqueIndex('das_guides_owner_comp_idx').on(table.ownerId, table.competencia),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    pk: serial('pk').primaryKey(),
    externalId: text('external_id').notNull(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    ownerId: text('owner_id').notNull(),
    acao: text('acao').notNull(),
    recurso: text('recurso').notNull(),
    detalhes: text('detalhes').notNull().default(''),
    ambiente: text('ambiente').notNull().default('homologacao'),
    criadoEm: text('criado_em').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('audit_logs_owner_ext_idx').on(table.ownerId, table.externalId),
    index('audit_logs_owner_idx').on(table.ownerId),
  ]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  meiProfile: one(meiProfiles, {
    fields: [users.id],
    references: [meiProfiles.userId],
  }),
  clients: many(clients),
  catalogItems: many(catalogItems),
  invoices: many(invoices),
  dasGuides: many(dasGuides),
  auditLogs: many(auditLogs),
}));

export const meiProfilesRelations = relations(meiProfiles, ({ one }) => ({
  user: one(users, {
    fields: [meiProfiles.userId],
    references: [users.id],
  }),
}));

export const clientsRelations = relations(clients, ({ one }) => ({
  user: one(users, {
    fields: [clients.userId],
    references: [users.id],
  }),
}));

export const catalogItemsRelations = relations(catalogItems, ({ one }) => ({
  user: one(users, {
    fields: [catalogItems.userId],
    references: [users.id],
  }),
}));

export const invoicesRelations = relations(invoices, ({ one }) => ({
  user: one(users, {
    fields: [invoices.userId],
    references: [users.id],
  }),
}));

export const dasGuidesRelations = relations(dasGuides, ({ one }) => ({
  user: one(users, {
    fields: [dasGuides.userId],
    references: [users.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  user: one(users, {
    fields: [auditLogs.userId],
    references: [users.id],
  }),
}));
