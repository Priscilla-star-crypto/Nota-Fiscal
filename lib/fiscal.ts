export type DocumentType = 'CNPJ' | 'CPF';
export type InvoiceStatus = 'draft' | 'processing' | 'authorized' | 'error' | 'cancelled';
export type MeiEnquadramento = 'servicos' | 'comercio' | 'ambos' | 'caminhoneiro';
export type IbsCbsModo = 'dispensado_mei' | 'transicao_2026' | 'destaque_manual';
export type FinNfse = '0' | '1' | '2';
export type CatalogItemType = 'servico' | 'mercadoria';
export type FiscalDocumentModel = 'NFSe' | 'NFe' | 'NFCe';
export type FiscalEnvironment = 'homologacao' | 'producao';
export type FiscalProviderId =
  | 'sandbox_homologacao'
  | 'emissor_nacional_direto'
  | 'focus_nfe'
  | 'enotas'
  | 'plugnotas';

export interface MeiProfile {
  ownerId: string;
  cnpj: string;
  razaoSocial: string;
  nomeFantasia: string;
  inscricaoMunicipal: string;
  cnaePrincipal: string;
  atividadeDescricao: string;
  municipio: string;
  uf: string;
  codigoMunicipioIbge: string;
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  email: string;
  telefone: string;
  enquadramento: MeiEnquadramento;
  mesAberturaAno: number;
  proximoNumeroNfse: number;
  fiscalAmbiente?: FiscalEnvironment;
  fiscalProvedor?: FiscalProviderId;
  certificadoA1Configurado?: boolean;
  certificadoA1Titular?: string;
  certificadoA1Validade?: string;
  lgpdConsentimentoEm?: string;
}

export interface ClientRecord {
  id: string;
  ownerId: string;
  tipoDocumento: DocumentType;
  documento: string;
  nomeRazaoSocial: string;
  nomeFantasia: string;
  email: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  municipio: string;
  uf: string;
  codigoMunicipioIbge: string;
  ultimoServicoDescricao: string;
  ultimoCodigoLc116: string;
  ultimoValor: number;
}

export interface CatalogItemRecord {
  id: string;
  ownerId: string;
  tipoItem: CatalogItemType;
  titulo: string;
  descricao: string;
  valorPadrao: number;
  cnaeRelacionado: string;
  codigoLc116: string;
  codigoNbs: string;
  codigoNcm: string;
  cfop: string;
  csosn: string;
  aliquotaIss: number;
  cIndOpSugerido: string;
  cClassTribSugerido: string;
}

export interface InvoiceRecord {
  id: string;
  ownerId: string;
  numeroNfse: number;
  serieDps: string;
  numeroDps: number;
  chaveAcesso: string;
  codigoVerificacao: string;
  status: InvoiceStatus;
  tipoDocumentoFiscal?: FiscalDocumentModel;
  ambiente?: FiscalEnvironment;
  provedorFiscal?: FiscalProviderId;
  competencia: string; // YYYY-MM
  dataEmissao: string;
  tomadorId: string;
  tomadorTipoDoc: DocumentType;
  tomadorDocumento: string;
  tomadorNome: string;
  tomadorEmail: string;
  tomadorEndereco: string;
  tomadorMunicipio: string;
  tomadorUf: string;
  codigoLc116: string;
  codigoNbs: string;
  atividadeTitulo: string;
  discriminacao: string;
  valorServicos: number;
  descontoIncondicionado: number;
  aliquotaIss: number;
  issRetido: boolean;
  inssRetido: boolean;
  valorIssRetido: number;
  valorInssRetido: number;
  valorLiquido: number;
  // Reforma Tributária — LC 214/2025 & NT 009/2026 (IBS/CBS)
  ibsCbsModo: IbsCbsModo;
  finNFSe: FinNfse;
  cIndOp: string;
  cstIbsCbs: string;
  cClassTrib: string;
  aliquotaIbs: number;
  aliquotaCbs: number;
  valorIbs: number;
  valorCbs: number;
  erroCodigo?: string;
  erroMensagemOriginal?: string;
  erroTraduzido?: string;
  erroSugestao?: string;
  xmlRetencaoAte?: string;
  xmlHashSha256?: string;
  cancelamentoMotivo: string;
}

export interface DasGuideRecord {
  id: string;
  ownerId: string;
  competencia: string; // YYYY-MM
  ano: number;
  mes: number;
  valor: number;
  vencimento: string;
  status: 'pending' | 'paid';
  dataPagamento: string;
}

export interface AuditLogRecord {
  id: string;
  ownerId: string;
  acao: string;
  recurso: string;
  detalhes: string;
  ambiente: FiscalEnvironment;
  criadoEm: string;
}

export interface ServiceCatalogItem {
  codigoLc116: string;
  codigoNbs: string;
  cIndOpSugerido: string;
  cClassTribSugerido: string;
  tituloPopular: string;
  descricaoFiscal: string;
  palavrasChave: string[];
  aliquotaSugerida: number;
  templateDiscriminacao: string;
}

export const MEI_ANNUAL_LIMIT = 81000;
export const MEI_EXCESS_20_LIMIT = 97200;
export const MEI_TRUCKER_ANNUAL_LIMIT = 251600;
export const SALARIO_MINIMO_2026 = 1621;

export const REFORMA_TRIBUTARIA_2026 = {
  aliquotaIbsTeste: 0.1,
  aliquotaCbsTeste: 0.9,
  cIndOpPadrao: '100301',
  cstDispensado: '410',
  cClassTribDispensado: '410001',
  cstTributado: '000',
  cClassTribTributado: '000001',
};

export const MEI_SERVICE_CATALOG: ServiceCatalogItem[] = [
  {
    codigoLc116: '01.01',
    codigoNbs: '1.1502.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Desenvolvimento de Software e Sistemas',
    descricaoFiscal: 'Análise e desenvolvimento de sistemas sob encomenda',
    palavrasChave: ['programação', 'dev', 'software', 'site', 'app', 'web', 'sistema', 'ti', 'api'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Serviços de desenvolvimento, manutenção e evolução de software/aplicação web conforme escopo acordado na competência.',
  },
  {
    codigoLc116: '01.07',
    codigoNbs: '1.1502.30.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Suporte Técnico em Informática e TI',
    descricaoFiscal: 'Suporte técnico em informática, instalação e manutenção de software',
    palavrasChave: ['suporte', 'ti', 'helpdesk', 'infraestrutura', 'nuvem', 'servidor'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Suporte técnico especializado em tecnologia da informação, configuração de ambientes e atendimento remoto.',
  },
  {
    codigoLc116: '01.08',
    codigoNbs: '1.1502.20.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Criação de Sites, Portais e Conteúdo Web',
    descricaoFiscal: 'Planejamento, confecção, manutenção e atualização de páginas eletrônicas',
    palavrasChave: ['site', 'landing page', 'wordpress', 'ecommerce', 'portal', 'hospedagem'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Planejamento, criação, publicação e manutenção técnica de páginas eletrônicas e conteúdo digital.',
  },
  {
    codigoLc116: '17.01',
    codigoNbs: '1.1401.11.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Consultoria Empresarial e Administrativa',
    descricaoFiscal: 'Assessoria ou consultoria de qualquer natureza',
    palavrasChave: ['consultoria', 'assessoria', 'gestão', 'negócios', 'estratégia', 'processos'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Prestação de serviços de consultoria operacional, diagnóstico de processos e acompanhamento estratégico.',
  },
  {
    codigoLc116: '17.02',
    codigoNbs: '1.1409.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Serviços Administrativos e Apoio de Escritório',
    descricaoFiscal: 'Datilografia, digitação, secretaria, apoio administrativo e preparação de documentos',
    palavrasChave: ['administrativo', 'secretaria', 'assistente virtual', 'digitação', 'planilhas'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Serviços de apoio administrativo, organização documental, atendimento e rotina de escritório.',
  },
  {
    codigoLc116: '17.06',
    codigoNbs: '1.1403.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Marketing Digital, Tráfego Pago e Publicidade',
    descricaoFiscal: 'Propaganda e publicidade, promoção de vendas e elaboração de campanhas',
    palavrasChave: ['marketing', 'social media', 'redes sociais', 'tráfego', 'ads', 'publicidade', 'conteúdo'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Gestão de campanhas digitais, criação de conteúdo para redes sociais e otimização de tráfego online.',
  },
  {
    codigoLc116: '23.01',
    codigoNbs: '1.1404.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Design Gráfico, Identidade Visual e UI/UX',
    descricaoFiscal: 'Serviços de programação visual, comunicação visual e desenho industrial',
    palavrasChave: ['design', 'gráfico', 'ui', 'ux', 'logo', 'identidade visual', 'figma', 'arte'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Criação de identidade visual, peças gráficas digitais e prototipação de interface de usuário.',
  },
  {
    codigoLc116: '13.03',
    codigoNbs: '1.1405.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Fotografia e Produção de Imagens',
    descricaoFiscal: 'Fotografia e cinematografia, inclusive revelação, ampliação e reprodução',
    palavrasChave: ['foto', 'fotografia', 'ensaio', 'cobertura', 'evento', 'imagem'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Serviços de captação fotográfica profissional, tratamento e entrega de imagens digitais em alta resolução.',
  },
  {
    codigoLc116: '13.02',
    codigoNbs: '1.1405.20.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Edição de Vídeo, Áudio e Pós-Produção',
    descricaoFiscal: 'Fonografia ou gravação de sons e edição audiovisual',
    palavrasChave: ['vídeo', 'edição', 'reels', 'youtube', 'áudio', 'podcast', 'motion'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Edição de vídeo, finalização audiovisual, tratamento de áudio e legendagem para mídia digital.',
  },
  {
    codigoLc116: '08.02',
    codigoNbs: '1.2205.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Aulas Particulares, Cursos e Treinamentos',
    descricaoFiscal: 'Instrução, treinamento, orientação pedagógica e educacional',
    palavrasChave: ['aula', 'curso', 'treinamento', 'mentoria', 'workshop', 'professor', 'idiomas'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Ministração de aulas, treinamento técnico e capacitação profissional conforme carga horária combinada.',
  },
  {
    codigoLc116: '14.01',
    codigoNbs: '1.2001.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Manutenção de Computadores, Celulares e Máquinas',
    descricaoFiscal: 'Lubrificação, limpeza, revisão, conserto e manutenção de máquinas e equipamentos',
    palavrasChave: ['manutenção', 'conserto', 'reparo', 'computador', 'notebook', 'celular', 'técnico'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Diagnóstico técnico, limpeza preventiva, troca de componentes e manutenção corretiva de equipamentos.',
  },
  {
    codigoLc116: '07.02',
    codigoNbs: '1.0101.20.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Instalações Elétricas, Hidráulicas e Reparos',
    descricaoFiscal: 'Execução de serviços de instalação elétrica, hidráulica e pequenos reparos prediais',
    palavrasChave: ['elétrica', 'eletricista', 'hidráulica', 'encanador', 'pintura', 'reparo', 'obra'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Execução de serviços técnicos de instalação, reparo e manutenção predial conforme vistoria.',
  },
  {
    codigoLc116: '06.01',
    codigoNbs: '1.2501.10.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Estética, Cabeleireiro e Cuidados Pessoais',
    descricaoFiscal: 'Barbearia, cabeleireiros, manicuros, pedicuros e tratamento de pele',
    palavrasChave: ['cabeleireiro', 'barbeiro', 'manicure', 'estética', 'beleza', 'maquiagem'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Atendimento e execução de serviços especializados de estética e cuidados pessoais.',
  },
  {
    codigoLc116: '17.09',
    codigoNbs: '1.1409.30.00',
    cIndOpSugerido: '100301',
    cClassTribSugerido: '000001',
    tituloPopular: 'Tradução, Redação e Revisão de Textos',
    descricaoFiscal: 'Tradução, interpretação, redação e revisão editorial',
    palavrasChave: ['tradução', 'tradutor', 'redação', 'copywriting', 'revisão', 'texto'],
    aliquotaSugerida: 2,
    templateDiscriminacao:
      'Serviços de redação, revisão ortográfica e tradução técnica/editorial de materiais escritos.',
  },
];

export function cleanDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function validateCPF(cpf: string): boolean {
  const digits = cleanDigits(cpf);
  if (digits.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(digits)) return false;

  let sum = 0;
  for (let i = 0; i < 9; i++) {
    sum += parseInt(digits[i], 10) * (10 - i);
  }
  let remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  if (remainder !== parseInt(digits[9], 10)) return false;

  sum = 0;
  for (let i = 0; i < 10; i++) {
    sum += parseInt(digits[i], 10) * (11 - i);
  }
  remainder = (sum * 10) % 11;
  if (remainder === 10 || remainder === 11) remainder = 0;
  return remainder === parseInt(digits[10], 10);
}

export function validateCNPJ(cnpj: string): boolean {
  const digits = cleanDigits(cnpj);
  if (digits.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(digits)) return false;

  const calcDigit = (base: string, weights: number[]): number => {
    let total = 0;
    for (let i = 0; i < weights.length; i++) {
      total += parseInt(base[i], 10) * weights[i];
    }
    const mod = total % 11;
    return mod < 2 ? 0 : 11 - mod;
  };

  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const d1 = calcDigit(digits.slice(0, 12), w1);
  if (d1 !== parseInt(digits[12], 10)) return false;
  const d2 = calcDigit(digits.slice(0, 13), w2);
  return d2 === parseInt(digits[13], 10);
}

export function formatCNPJ(value: string): string {
  const d = cleanDigits(value).slice(0, 14);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

export function formatCPF(value: string): string {
  const d = cleanDigits(value).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

export function formatDocument(value: string, type?: DocumentType): string {
  const d = cleanDigits(value);
  if (type === 'CPF' || (!type && d.length <= 11)) {
    return formatCPF(d);
  }
  return formatCNPJ(d);
}

export function maskDocument(value: string, type: DocumentType): string {
  const d = cleanDigits(value);
  if (type === 'CPF' && d.length === 11) {
    return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
  }
  if (d.length === 14) {
    return `${d.slice(0, 2)}.***.***/${d.slice(8, 12)}-${d.slice(12, 14)}`;
  }
  return formatDocument(d, type);
}

export function formatCEP(value: string): string {
  const d = cleanDigits(value).slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5)}`;
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(Number.isFinite(value) ? value : 0);
}

export function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 1 || partsLengthFallback(name));
  if (parts.length === 0) return 'CL';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function partsLengthFallback(name: string): boolean {
  return name.trim().split(/\s+/).length <= 2;
}

export function calculateProportionalLimit(
  mesAberturaAno: number,
  enquadramento: MeiEnquadramento = 'servicos'
): number {
  const baseLimit =
    enquadramento === 'caminhoneiro' ? MEI_TRUCKER_ANNUAL_LIMIT : MEI_ANNUAL_LIMIT;
  const clamped = Math.min(12, Math.max(1, Math.round(mesAberturaAno || 1)));
  const activeMonths = 13 - clamped;
  return Math.round(((baseLimit * activeMonths) / 12) * 100) / 100;
}

export function calculateProportionalExcess20Limit(
  mesAberturaAno: number,
  enquadramento: MeiEnquadramento = 'servicos'
): number {
  const base = calculateProportionalLimit(mesAberturaAno, enquadramento);
  return Math.round(base * 1.2 * 100) / 100;
}

export function calculateDasValue(enquadramento: MeiEnquadramento): {
  total: number;
  inss: number;
  iss: number;
  icms: number;
} {
  // Base 2026: Salário Mínimo R$ 1.621,00 -> INSS 5% = R$ 81,05 (MEI Geral) | 12% = R$ 194,52 (MEI Caminhoneiro)
  if (enquadramento === 'caminhoneiro') {
    const inss = 194.52;
    const icms = 1.0;
    const iss = 5.0;
    return {
      total: Math.round((inss + icms + iss) * 100) / 100,
      inss,
      iss,
      icms,
    };
  }
  const inss = 81.05;
  const iss = enquadramento === 'servicos' || enquadramento === 'ambos' ? 5.0 : 0;
  const icms = enquadramento === 'comercio' || enquadramento === 'ambos' ? 1.0 : 0;
  return {
    total: Math.round((inss + iss + icms) * 100) / 100,
    inss,
    iss,
    icms,
  };
}

export function generateChaveAcesso(params: {
  codigoMunicipioIbge: string;
  cnpjPrestador: string;
  numeroNfse: number;
  competencia: string;
}): { chaveAcesso: string; codigoVerificacao: string } {
  const cMun = cleanDigits(params.codigoMunicipioIbge || '3550308').padStart(7, '0').slice(0, 7);
  const ambGer = '1';
  const tpInsc = '2';
  const cnpj = cleanDigits(params.cnpjPrestador || '00000000000000').padStart(14, '0').slice(0, 14);
  const nNfse = String(Math.max(1, params.numeroNfse)).padStart(13, '0');
  const [ano, mes] = (params.competencia || '2026-11').split('-');
  const aamm = `${(ano || '2026').slice(2, 4)}${(mes || '11').padStart(2, '0')}`;
  const randomSeed = String(Math.floor(100000 + Math.random() * 899999));

  const body = `${cMun}${ambGer}${tpInsc}${cnpj}${nNfse}${aamm}${cMun}${randomSeed}`;
  let sum = 0;
  let weight = 2;
  for (let i = body.length - 1; i >= 0; i--) {
    sum += parseInt(body[i], 10) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const mod = sum % 11;
  const dv = mod < 2 ? 0 : 11 - mod;
  const chaveAcesso = `${body.slice(0, 49)}${dv}`;

  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let verif = '';
  for (let i = 0; i < 8; i++) {
    verif += chars[(parseInt(chaveAcesso.slice(i * 4, i * 4 + 4), 10) + i * 7) % chars.length];
  }

  return { chaveAcesso, codigoVerificacao: verif };
}

export function generateDpsXml(invoice: InvoiceRecord, mei: MeiProfile): string {
  const escapeXml = (str: string) =>
    (str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;');

  const cnpjMei = cleanDigits(mei.cnpj);
  const docTomador = cleanDigits(invoice.tomadorDocumento);
  const cMun = cleanDigits(mei.codigoMunicipioIbge || '3550308');

  const ibsCbsBlock =
    invoice.ibsCbsModo === 'dispensado_mei'
      ? `
        <!-- Grupo IBSCBS (NT 009/2026): MEI dispensado do destaque na transição 2026 (LC 214/2025) -->
        <IBSCBS>
          <finNFSe>${escapeXml(invoice.finNFSe || '0')}</finNFSe>
          <indFinal>1</indFinal>
          <cIndOp>${escapeXml(invoice.cIndOp || '100301')}</cIndOp>
          <valores>
            <trib>
              <gIBSCBS>
                <CST>${escapeXml(invoice.cstIbsCbs || '410')}</CST>
                <cClassTrib>${escapeXml(invoice.cClassTrib || '410001')}</cClassTrib>
              </gIBSCBS>
            </trib>
          </valores>
        </IBSCBS>`
      : `
        <!-- Grupo IBSCBS (NT 009/2026 / LC 214/2025) -->
        <IBSCBS>
          <finNFSe>${escapeXml(invoice.finNFSe || '0')}</finNFSe>
          <indFinal>${invoice.tomadorTipoDoc === 'CPF' ? '1' : '0'}</indFinal>
          <cIndOp>${escapeXml(invoice.cIndOp || '100301')}</cIndOp>
          <valores>
            <trib>
              <gIBSCBS>
                <CST>${escapeXml(invoice.cstIbsCbs || '000')}</CST>
                <cClassTrib>${escapeXml(invoice.cClassTrib || '000001')}</cClassTrib>
                <pAliqIBS>${(invoice.aliquotaIbs || 0).toFixed(2)}</pAliqIBS>
                <vIBS>${(invoice.valorIbs || 0).toFixed(2)}</vIBS>
                <pAliqCBS>${(invoice.aliquotaCbs || 0).toFixed(2)}</pAliqCBS>
                <vCBS>${(invoice.valorCbs || 0).toFixed(2)}</vCBS>
              </gIBSCBS>
            </trib>
          </valores>
        </IBSCBS>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<NFSe xmlns="http://www.sped.fazenda.gov.br/nfse" versao="1.01">
  <infNFSe Id="NFS${escapeXml(invoice.chaveAcesso)}">
    <xLocEmi>${escapeXml(mei.municipio)} - ${escapeXml(mei.uf)}</xLocEmi>
    <xLocPrestacao>${escapeXml(invoice.tomadorMunicipio || mei.municipio)} - ${escapeXml(invoice.tomadorUf || mei.uf)}</xLocPrestacao>
    <nNFSe>${invoice.numeroNfse}</nNFSe>
    <cVerif>${escapeXml(invoice.codigoVerificacao)}</cVerif>
    <dhProc>${escapeXml(invoice.dataEmissao)}</dhProc>
    <emit>
      <CNPJ>${escapeXml(cnpjMei)}</CNPJ>
      <xNome>${escapeXml(mei.razaoSocial)}</xNome>
      <xFant>${escapeXml(mei.nomeFantasia || mei.razaoSocial)}</xFant>
      <enderNac>
        <xLgr>${escapeXml(mei.logradouro)}</xLgr>
        <nro>${escapeXml(mei.numero || 'S/N')}</nro>
        <xBairro>${escapeXml(mei.bairro)}</xBairro>
        <cMun>${escapeXml(cMun)}</cMun>
        <UF>${escapeXml(mei.uf)}</UF>
        <CEP>${escapeXml(cleanDigits(mei.cep))}</CEP>
      </enderNac>
      <regTrib>
        <opSimpNac>2</opSimpNac>
        <regApTribSN>1</regApTribSN>
      </regTrib>
    </emit>
    <DPS versao="1.01">
      <infDPS Id="DPS${escapeXml(cMun)}2${escapeXml(cnpjMei)}${String(invoice.numeroDps).padStart(15, '0')}">
        <tpAmb>1</tpAmb>
        <dhEmi>${escapeXml(invoice.dataEmissao)}</dhEmi>
        <serie>${escapeXml(invoice.serieDps)}</serie>
        <nDPS>${invoice.numeroDps}</nDPS>
        <dCompet>${escapeXml(invoice.competencia)}-01</dCompet>
        <tpEmit>1</tpEmit>
        <cLocEmi>${escapeXml(cMun)}</cLocEmi>
        <toma>
          <${invoice.tomadorTipoDoc}>${escapeXml(docTomador)}</${invoice.tomadorTipoDoc}>
          <xNome>${escapeXml(invoice.tomadorNome)}</xNome>
          <email>${escapeXml(invoice.tomadorEmail)}</email>
        </toma>
        <serv>
          <cServ>
            <cTribNac>${escapeXml(cleanDigits(invoice.codigoLc116).padEnd(6, '0'))}</cTribNac>
            <xDescServ>${escapeXml(invoice.discriminacao)}</xDescServ>
            <cNBS>${escapeXml(cleanDigits(invoice.codigoNbs))}</cNBS>
          </cServ>
        </serv>
        <valores>
          <vServPrest>
            <vServ>${invoice.valorServicos.toFixed(2)}</vServ>
            <vDescIncond>${invoice.descontoIncondicionado.toFixed(2)}</vDescIncond>
          </vServPrest>
          <trib>
            <tribMun>
              <tribISSQN>1</tribISSQN>
              <tpRetISSQN>${invoice.issRetido ? '2' : '1'}</tpRetISSQN>
              <pAliq>${invoice.aliquotaIss.toFixed(2)}</pAliq>
            </tribMun>
            <totTrib>
              <indTotTrib>0</indTotTrib>
            </totTrib>
          </trib>
        </valores>${ibsCbsBlock}
      </infDPS>
    </DPS>
  </infNFSe>
</NFSe>`;
}

export function exportInvoicesToCsv(invoices: InvoiceRecord[]): string {
  const headers = [
    'Numero NFSe',
    'Status',
    'Competencia',
    'Data Emissao',
    'Tomador',
    'Documento Tomador',
    'Codigo LC116',
    'Valor Servicos (R$)',
    'Desconto (R$)',
    'ISS Retido (R$)',
    'INSS Retido (R$)',
    'Valor Liquido (R$)',
    'Regime IBS/CBS',
    'CST/cClassTrib',
    'Valor IBS (R$)',
    'Valor CBS (R$)',
    'Chave de Acesso',
  ];

  const rows = invoices.map((inv) => [
    inv.numeroNfse || 'Rascunho',
    inv.status === 'authorized'
      ? 'Autorizada'
      : inv.status === 'cancelled'
      ? 'Cancelada'
      : inv.status === 'processing'
      ? 'Em Processamento'
      : 'Rascunho',
    inv.competencia,
    inv.dataEmissao ? new Date(inv.dataEmissao).toLocaleDateString('pt-BR') : '',
    `"${(inv.tomadorNome || '').replace(/"/g, '""')}"`,
    formatDocument(inv.tomadorDocumento, inv.tomadorTipoDoc),
    inv.codigoLc116,
    inv.valorServicos.toFixed(2).replace('.', ','),
    inv.descontoIncondicionado.toFixed(2).replace('.', ','),
    inv.valorIssRetido.toFixed(2).replace('.', ','),
    inv.valorInssRetido.toFixed(2).replace('.', ','),
    inv.valorLiquido.toFixed(2).replace('.', ','),
    inv.ibsCbsModo || 'dispensado_mei',
    `${inv.cstIbsCbs || '410'}/${inv.cClassTrib || '410001'}`,
    (inv.valorIbs || 0).toFixed(2).replace('.', ','),
    (inv.valorCbs || 0).toFixed(2).replace('.', ','),
    inv.chaveAcesso,
  ]);

  return [headers.join(';'), ...rows.map((r) => r.join(';'))].join('\n');
}

export const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export const XML_MIN_RETENTION_YEARS = 5;

export function computeXmlRetentionDate(emittedAtIso: string): string {
  const baseDate = emittedAtIso ? new Date(emittedAtIso) : new Date();
  const safeYear = Number.isNaN(baseDate.getTime())
    ? new Date().getFullYear()
    : baseDate.getFullYear();
  return `${safeYear + XML_MIN_RETENTION_YEARS + 1}-12-31`;
}

export async function computeSha256Hex(content: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const encoded = new TextEncoder().encode(content);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Fallback determinístico caso WebCrypto não esteja disponível
  let hash = 2166136261;
  for (let i = 0; i < content.length; i++) {
    hash ^= content.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function decideFiscalDocumentType(params: {
  tipoItem: CatalogItemType;
  tomadorTipoDoc: DocumentType;
  vendaPresencialVarejo?: boolean;
}): {
  modelo: FiscalDocumentModel;
  titulo: string;
  explicacaoSimples: string;
  orgaoAutorizador: string;
} {
  if (params.tipoItem === 'servico') {
    return {
      modelo: 'NFSe',
      titulo: 'NFS-e — Nota Fiscal de Serviço Eletrônica',
      orgaoAutorizador: 'Emissor Nacional (gov.br/nfse)',
      explicacaoSimples:
        'Como você está prestando um serviço, a nota correta para MEI é a NFS-e no Padrão Nacional. Ela substitui a antiga nota municipal e é obrigatória sempre que o cliente for empresa (CNPJ).',
    };
  }

  if (params.tomadorTipoDoc === 'CPF' && params.vendaPresencialVarejo !== false) {
    return {
      modelo: 'NFCe',
      titulo: 'NFC-e — Nota Fiscal de Consumidor Eletrônica (Modelo 65)',
      orgaoAutorizador: 'SEFAZ Estadual (Varejo)',
      explicacaoSimples:
        'Como você está vendendo uma mercadoria diretamente para consumidor final (CPF), o documento fiscal adequado é a NFC-e (cupom fiscal eletrônico estadual), e não a NFS-e de serviços.',
    };
  }

  return {
    modelo: 'NFe',
    titulo: 'NF-e — Nota Fiscal Eletrônica de Produto (Modelo 55)',
    orgaoAutorizador: 'SEFAZ Estadual (Mercadorias)',
    explicacaoSimples:
      'Venda de mercadoria para empresa (CNPJ) ou com entrega/transporte exige NF-e estadual (Modelo 55). Ela requer Inscrição Estadual ativa na SEFAZ do seu estado e certificado digital A1.',
  };
}

export function suggestFiscalCodesFromCnae(
  cnae: string,
  tipoItem: CatalogItemType = 'servico'
): {
  codigoLc116: string;
  codigoNbs: string;
  codigoNcm: string;
  cfop: string;
  csosn: string;
  cIndOpSugerido: string;
  cClassTribSugerido: string;
  justificativa: string;
} {
  const digits = cleanDigits(cnae);
  const prefix2 = digits.slice(0, 2);
  const prefix4 = digits.slice(0, 4);

  if (tipoItem === 'mercadoria') {
    const isAlimentacao = prefix2 === '56' || prefix2 === '10';
    const isVestuario = prefix2 === '14' || prefix4 === '4781';
    return {
      codigoLc116: '',
      codigoNbs: '',
      codigoNcm: isAlimentacao ? '21069090' : isVestuario ? '61091000' : '84713019',
      cfop: '5102',
      csosn: '102',
      cIndOpSugerido: '100101',
      cClassTribSugerido: '000001',
      justificativa: digits
        ? `Sugestão gerada para o CNAE ${digits}: CFOP 5102 (venda interna de mercadoria), CSOSN 102 (tributação Simples Nacional/MEI sem permissão de crédito) e NCM inicial de referência.`
        : 'Padrão MEI para venda de mercadorias: CFOP 5102 e CSOSN 102. Valide o NCM exato do produto com seu fornecedor ou contador.',
    };
  }

  let matched = MEI_SERVICE_CATALOG[0];
  if (prefix4 === '6201' || prefix4 === '6202' || prefix4 === '6203') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '01.01') || matched;
  } else if (prefix4 === '6209' || prefix4 === '9511') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '01.07') || matched;
  } else if (prefix4 === '6319') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '01.08') || matched;
  } else if (prefix2 === '73') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '17.06') || matched;
  } else if (prefix4 === '7410') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '23.01') || matched;
  } else if (prefix4 === '7420') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '13.03') || matched;
  } else if (prefix2 === '59') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '13.02') || matched;
  } else if (prefix2 === '85') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '08.02') || matched;
  } else if (prefix2 === '43') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '07.02') || matched;
  } else if (prefix2 === '96') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '06.01') || matched;
  } else if (prefix2 === '82') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '17.02') || matched;
  } else if (prefix2 === '70') {
    matched = MEI_SERVICE_CATALOG.find((s) => s.codigoLc116 === '17.01') || matched;
  }

  return {
    codigoLc116: matched.codigoLc116,
    codigoNbs: matched.codigoNbs,
    codigoNcm: '',
    cfop: '',
    csosn: '',
    cIndOpSugerido: matched.cIndOpSugerido,
    cClassTribSugerido: matched.cClassTribSugerido,
    justificativa: digits
      ? `Com base no CNAE ${digits}, sugerimos o item LC 116 ${matched.codigoLc116} (${matched.tituloPopular}) e NBS ${matched.codigoNbs}.`
      : `Sugestão padrão: item LC 116 ${matched.codigoLc116} (${matched.tituloPopular}).`,
  };
}

export function isWithinCancellationWindow(
  dataEmissaoIso: string,
  diasLimite = 30
): {
  allowed: boolean;
  daysElapsed: number;
  daysRemaining: number;
  guidance: string;
} {
  if (!dataEmissaoIso) {
    return {
      allowed: true,
      daysElapsed: 0,
      daysRemaining: diasLimite,
      guidance:
        'Cancelamento permitido diretamente no Emissor Nacional dentro do prazo de até 30 dias (observada a regra do município emissor).',
    };
  }
  const emitted = new Date(dataEmissaoIso);
  if (Number.isNaN(emitted.getTime())) {
    return {
      allowed: true,
      daysElapsed: 0,
      daysRemaining: diasLimite,
      guidance: 'Verifique o prazo municipal antes de cancelar definitivamente.',
    };
  }
  const diffMs = Math.max(0, Date.now() - emitted.getTime());
  const daysElapsed = Math.floor(diffMs / 86400000);
  const daysRemaining = Math.max(0, diasLimite - daysElapsed);
  const allowed = daysElapsed <= diasLimite;

  return {
    allowed,
    daysElapsed,
    daysRemaining,
    guidance: allowed
      ? `Emitida há ${daysElapsed} dia(s). Cancelamento direto disponível (restam ${daysRemaining} dias na janela padrão de ${diasLimite} dias do Padrão Nacional). Para erros simples sem desfazimento do serviço, prefira Nota Substituta.`
      : `Prazo direto de ${diasLimite} dias expirado (emitida há ${daysElapsed} dias). Após o prazo, o cancelamento exige abertura de processo administrativo na Prefeitura ou emissão de nota de estorno/substituição conforme orientação contábil.`,
  };
}

export function generateDasIcsCalendar(year: number, dasValue: number): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NotaMEI//Agenda Fiscal MEI//PT-BR',
    'CALSCALE:GREGORIAN',
  ];

  for (let m = 1; m <= 12; m++) {
    const dueMonth = m === 12 ? 1 : m + 1;
    const dueYear = m === 12 ? year + 1 : year;
    const dt = `${dueYear}${String(dueMonth).padStart(2, '0')}20`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:das-mei-${year}-${m}@notamei.app`,
      `DTSTART;VALUE=DATE:${dt}`,
      `SUMMARY:Vencimento DAS-MEI (${MONTH_SHORT_PT[m - 1]}/${year}) - ${formatCurrencyBRL(dasValue)}`,
      'DESCRIPTION:Emita ou pague sua guia DAS-MEI no PGMEI ate o dia 20 para evitar multa e juros.',
      'BEGIN:VALARM',
      'TRIGGER:-P2D',
      'ACTION:DISPLAY',
      'DESCRIPTION:Lembrete DAS-MEI vence em 2 dias',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function generateDasnIcsCalendar(year: number): string {
  const declarationYear = year + 1;
  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NotaMEI//Agenda Fiscal MEI//PT-BR',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:dasn-simei-${year}@notamei.app`,
    `DTSTART;VALUE=DATE:${declarationYear}0531`,
    `SUMMARY:Prazo final DASN-SIMEI (Ano-base ${year})`,
    'DESCRIPTION:Envie a Declaracao Anual do Simples Nacional do MEI (DASN-SIMEI) ate 31 de maio para evitar multa MAED (min. R$ 50,00).',
    'BEGIN:VALARM',
    'TRIGGER:-P10D',
    'ACTION:DISPLAY',
    'DESCRIPTION:Faltam 10 dias para o prazo final da DASN-SIMEI',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

