import {
  FiscalDocumentModel,
  FiscalEnvironment,
  FiscalProviderId,
  InvoiceRecord,
  MeiProfile,
} from '@/lib/fiscal';

export interface EmitFiscalRequest {
  invoice: InvoiceRecord;
  profile: MeiProfile;
  environment: FiscalEnvironment;
  simulateErrorCode?: string;
}

export interface EmitFiscalResult {
  success: boolean;
  providerId: FiscalProviderId;
  environment: FiscalEnvironment;
  documentModel: FiscalDocumentModel;
  protocolo: string;
  numeroNfse: number;
  chaveAcesso: string;
  codigoVerificacao: string;
  xml: string;
  xmlHashSha256: string;
  xmlRetencaoAte: string;
  errorCode?: string;
  errorRawMessage?: string;
  errorTranslated?: string;
  errorSuggestion?: string;
}

export interface CancelFiscalRequest {
  invoice: InvoiceRecord;
  profile: MeiProfile;
  motivo: string;
  environment: FiscalEnvironment;
}

export interface CancelFiscalResult {
  success: boolean;
  protocoloCancelamento?: string;
  errorCode?: string;
  errorTranslated?: string;
  errorSuggestion?: string;
}

export interface FiscalProviderAdapter {
  readonly id: FiscalProviderId;
  readonly displayName: string;
  emit(req: EmitFiscalRequest): Promise<EmitFiscalResult>;
  cancel(req: CancelFiscalRequest): Promise<CancelFiscalResult>;
}

export interface ProviderComparisonRow {
  id: FiscalProviderId;
  nome: string;
  tipo: string;
  custo: string;
  cobertura: string;
  certificado: string;
  confiabilidade: string;
  pros: string[];
  contras: string[];
  recomendadoPara: string;
}

export const FISCAL_PROVIDER_COMPARISON: ProviderComparisonRow[] = [
  {
    id: 'emissor_nacional_direto',
    nome: 'API Emissor Nacional (ADN / SEFIN Gov.br)',
    tipo: 'Integração Direta Governamental',
    custo: 'Gratuito (zero taxa por nota)',
    cobertura: '100% dos municípios para MEI (Padrão Nacional obrigatório)',
    certificado: 'Certificado Digital A1/A3 (mTLS) ou login Gov.br (via portal)',
    confiabilidade: 'Média-Alta (sujeito a instabilidades pontuais do ADN)',
    pros: [
      'Custo zero de intermediação por nota emitida (ideal para margem MEI)',
      'Padrão único nacional para NFS-e de MEI em todo o Brasil',
      'Atualizações imediatas conforme Notas Técnicas (ex.: NT 009/2026 IBS/CBS)',
    ],
    contras: [
      'Não cobre NF-e / NFC-e de mercadorias (exige conexão separada com SEFAZ)',
      'Requer Certificado A1 por CNPJ para mTLS automatizado em servidor',
      'Fila, retentativa e monitoramento de instabilidade ficam por sua conta',
    ],
    recomendadoPara: 'Escala gratuita de NFS-e exclusivamente para MEI de serviços com e-CNPJ A1',
  },
  {
    id: 'focus_nfe',
    nome: 'Focus NFe',
    tipo: 'Gateway Fiscal REST Unificado',
    custo: 'R$ 89–149/mês (planos por volume / CNPJ)',
    cobertura: 'Nacional + 1.800+ prefeituras + NF-e/NFC-e em todas as SEFAZ',
    certificado: 'Upload seguro de A1 via API (armazenamento gerenciado)',
    confiabilidade: 'Alta (SLA comercial, fila automática e webhooks)',
    pros: [
      'API única cobre NFS-e Nacional, prefeituras legadas, NF-e (55) e NFC-e (65)',
      'Ambiente de homologação simples com token único de API',
      'Retentativa automática quando prefeitura/SEFAZ oscila',
    ],
    contras: [
      'Custo fixo por CNPJ pode pesar em plano 100% gratuito sem receita',
      'Dependência de terceiro para disponibilidade',
    ],
    recomendadoPara: 'MVP rápido com múltiplos modelos (NFS-e + NF-e/NFC-e) e plano pago',
  },
  {
    id: 'enotas',
    nome: 'eNotas Gateway',
    tipo: 'Gateway Fiscal + Gestão de Municípios',
    custo: 'Planos por pacotes de empresas/notas (sob consulta / ~R$ 99+/mês)',
    cobertura: 'Nacional + ampla rede de prefeituras + NF-e/NFC-e',
    certificado: 'A1 gerenciado ou credencial municipal quando aplicável',
    confiabilidade: 'Alta (especialista em recorrência e SaaS)',
    pros: [
      'Forte em fluxos assíncronos e webhooks para plataformas SaaS',
      'Abstrai diferenças de layout municipal e cancelamentos',
    ],
    contras: [
      'Preço mais elevado para microempreendedores individuais em estágio inicial',
      'Requer negociação comercial para muitos CNPJs MEI',
    ],
    recomendadoPara: 'SaaS com cobrança recorrente e tíquete médio mais alto',
  },
  {
    id: 'plugnotas',
    nome: 'PlugNotas (TecnoSpeed)',
    tipo: 'Gateway Fiscal Multi-Documentos',
    custo: 'Modelo por faixa de CNPJs/notas (~R$ 79–199+/mês)',
    cobertura: 'NFS-e Nacional + 2.000+ prefeituras + NF-e/NFC-e/CT-e',
    certificado: 'Upload A1 via API com renovação assistida',
    confiabilidade: 'Muito Alta (infraestrutura robusta com mensageria)',
    pros: [
      'Excelente cobertura municipal + SEFAZ estadual no mesmo JSON',
      'Diagnóstico detalhado de rejeições e fila resiliente',
    ],
    contras: [
      'Curva inicial de onboarding comercial por CNPJ',
      'Custo por CNPJ ativo exige modelo freemium sustentável',
    ],
    recomendadoPara: 'Operação híbrida (serviços + comércio) em escala média/alta',
  },
];
