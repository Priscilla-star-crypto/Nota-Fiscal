export interface TranslatedFiscalError {
  code: string;
  title: string;
  translatedMessage: string;
  suggestion: string;
  fieldHint?: 'tomador' | 'servico' | 'profile' | 'ibscbs' | 'certificado' | 'system';
}

const KNOWN_ERROR_RULES: Array<{
  patterns: string[];
  code: string;
  title: string;
  translatedMessage: string;
  suggestion: string;
  fieldHint: TranslatedFiscalError['fieldHint'];
}> = [
  {
    patterns: ['E0014', 'INSCRICAO MUNICIPAL', 'IM NAO ENCONTRADA', 'CCM'],
    code: 'E0014',
    title: 'Inscrição Municipal não vinculada',
    translatedMessage:
      'A prefeitura ou o Emissor Nacional não encontrou a Inscrição Municipal (CCM) ativa para este CNPJ.',
    suggestion:
      'Acesse Meu MEI, confira o número da Inscrição Municipal na prefeitura da sua cidade e tente emitir novamente.',
    fieldHint: 'profile',
  },
  {
    patterns: ['E0160', 'CNAE', 'ITEM LISTA', 'LC116', 'NAO HABILITADO'],
    code: 'E0160',
    title: 'Serviço incompatível com o CNAE do MEI',
    translatedMessage:
      'O código de serviço (LC 116) escolhido não corresponde às atividades registradas no CNPJ do seu MEI.',
    suggestion:
      'Volte ao Passo 2, selecione um serviço compatível com o seu CNAE ou atualize suas ocupações no Portal do Empreendedor.',
    fieldHint: 'servico',
  },
  {
    patterns: ['E0312', 'TOMADOR', 'CPF INVALIDO', 'CNPJ INVALIDO', 'DOCUMENTO'],
    code: 'E0312',
    title: 'CPF ou CNPJ do cliente inválido',
    translatedMessage:
      'O documento do tomador (CPF/CNPJ) foi recusado na validação cadastral da Receita/Prefeitura.',
    suggestion:
      'Confira os dígitos do CPF ou CNPJ no Passo 1 e use a consulta automática para preencher o cadastro oficial.',
    fieldHint: 'tomador',
  },
  {
    patterns: ['E0715', 'ALIQUOTA', 'ISS', 'SIMEI', 'RETENCAO'],
    code: 'E0715',
    title: 'Conflito de alíquota ou retenção de ISS para MEI',
    translatedMessage:
      'A nota foi enviada com alíquota ou retenção de ISS incompatível com o regime fixo do MEI (SIMEI).',
    suggestion:
      'Mantenha a proteção MEI ativa (ISS Retido desativado), salvo se o tomador exigir retenção por exceção do art. 3º da LC 116.',
    fieldHint: 'servico',
  },
  {
    patterns: ['NT009', 'IBSCBS', 'CCLASSTRIB', 'CINDOP', 'CST'],
    code: 'NT009_IBSCBS',
    title: 'Divergência nos campos da Reforma Tributária (IBS/CBS)',
    translatedMessage:
      'O código de classificação tributária (cClassTrib) ou indicador de operação (cIndOp) não corresponde ao CST selecionado.',
    suggestion:
      'Como MEI em 2026, utilize o modo padrão "Dispensado MEI (CST 410)" ou valide o cClassTrib com seu contador.',
    fieldHint: 'ibscbs',
  },
  {
    patterns: ['204', 'DUPLICIDADE', '539', 'DPS JA PROCESSADA'],
    code: 'E0204',
    title: 'Numeração ou DPS em duplicidade',
    translatedMessage:
      'Já existe uma nota autorizada com este mesmo número de DPS/NFS-e na base fiscal.',
    suggestion:
      'Atualize o "Próximo Nº de NFS-e" em Meu MEI para o número seguinte disponível e clique em Reenviar.',
    fieldHint: 'profile',
  },
  {
    patterns: ['CERT', 'A1', 'PFX', 'EXPIRADO', 'ASSINATURA', 'MTLS'],
    code: 'CERT_EXPIRED',
    title: 'Certificado Digital A1 ausente ou vencido',
    translatedMessage:
      'Não foi possível assinar o XML ou autenticar via mTLS porque o certificado digital A1 está vencido ou não configurado.',
    suggestion:
      'Carregue um certificado A1 (.pfx) válido na seção Integração Fiscal em Meu MEI ou utilize a emissão direta pelo portal Gov.br.',
    fieldHint: 'certificado',
  },
  {
    patterns: ['TIMEOUT', 'INDISPONIVEL', '503', '504', 'E0999', 'CONEXAO'],
    code: 'E0999',
    title: 'Instabilidade temporária na Prefeitura / SEFAZ',
    translatedMessage:
      'O servidor da Prefeitura ou do Ambiente Nacional não respondeu a tempo durante a transmissão.',
    suggestion:
      'Seus dados ficaram salvos com segurança. Aguarde alguns instantes e clique em "Corrigir e Reenviar".',
    fieldHint: 'system',
  },
];

export function translateFiscalError(rawError: string): TranslatedFiscalError {
  const normalized = (rawError || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  for (const rule of KNOWN_ERROR_RULES) {
    if (rule.patterns.some((p) => normalized.includes(p))) {
      return {
        code: rule.code,
        title: rule.title,
        translatedMessage: rule.translatedMessage,
        suggestion: rule.suggestion,
        fieldHint: rule.fieldHint,
      };
    }
  }

  return {
    code: 'E0000',
    title: 'Rejeição cadastral ou técnica no órgão emissor',
    translatedMessage:
      'O órgão emissor retornou uma recusa para os dados informados nesta nota.',
    suggestion:
      'Revise CPF/CNPJ do tomador, município IBGE do prestador e código de serviço LC 116 antes de tentar reenviar.',
    fieldHint: 'system',
  };
}

export const SIMULATABLE_ERRORS = [
  { code: '', label: 'Nenhum (autorização normal em homologação)' },
  { code: 'E0160', label: 'Simular E0160 — CNAE incompatível com LC 116' },
  { code: 'E0014', label: 'Simular E0014 — Inscrição Municipal não vinculada' },
  { code: 'E0715', label: 'Simular E0715 — Conflito de retenção/alíquota ISS' },
  { code: 'NT009_IBSCBS', label: 'Simular NT009 — Erro cClassTrib / IBS-CBS' },
  { code: 'E0999', label: 'Simular E0999 — Timeout / Instabilidade SEFAZ' },
];
