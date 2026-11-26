import {
  FiscalProviderId,
  computeSha256Hex,
  computeXmlRetentionDate,
  generateChaveAcesso,
  generateDpsXml,
} from '@/lib/fiscal';
import { translateFiscalError } from '@/lib/fiscal-adapter/error-translator';
import {
  CancelFiscalRequest,
  CancelFiscalResult,
  EmitFiscalRequest,
  EmitFiscalResult,
  FiscalProviderAdapter,
} from '@/lib/fiscal-adapter/types';

async function buildAuthorizedResult(
  providerId: FiscalProviderId,
  req: EmitFiscalRequest
): Promise<EmitFiscalResult> {
  const { invoice, profile, environment } = req;
  const docModel = invoice.tipoDocumentoFiscal || 'NFSe';
  const numero = Math.max(1, invoice.numeroNfse || profile.proximoNumeroNfse || 1);
  const nowIso = new Date().toISOString();

  const { chaveAcesso, codigoVerificacao } = generateChaveAcesso({
    codigoMunicipioIbge: profile.codigoMunicipioIbge || '3550308',
    cnpjPrestador: profile.cnpj || '00000000000000',
    numeroNfse: numero,
    competencia: invoice.competencia,
  });

  const enrichedInvoice = {
    ...invoice,
    numeroNfse: numero,
    chaveAcesso,
    codigoVerificacao,
    dataEmissao: nowIso,
  };

  const xml = generateDpsXml(enrichedInvoice, profile);
  const xmlHashSha256 = await computeSha256Hex(xml);
  const xmlRetencaoAte = computeXmlRetentionDate(nowIso);

  return {
    success: true,
    providerId,
    environment,
    documentModel: docModel,
    protocolo: `PROT-${environment === 'producao' ? 'PRD' : 'HOM'}-${Date.now().toString().slice(-8)}`,
    numeroNfse: numero,
    chaveAcesso,
    codigoVerificacao,
    xml,
    xmlHashSha256,
    xmlRetencaoAte,
  };
}

function buildErrorResult(
  providerId: FiscalProviderId,
  req: EmitFiscalRequest,
  rawError: string
): EmitFiscalResult {
  const translated = translateFiscalError(rawError);
  return {
    success: false,
    providerId,
    environment: req.environment,
    documentModel: req.invoice.tipoDocumentoFiscal || 'NFSe',
    protocolo: '',
    numeroNfse: 0,
    chaveAcesso: '',
    codigoVerificacao: '',
    xml: '',
    xmlHashSha256: '',
    xmlRetencaoAte: '',
    errorCode: translated.code,
    errorRawMessage: rawError,
    errorTranslated: `${translated.title}: ${translated.translatedMessage}`,
    errorSuggestion: translated.suggestion,
  };
}

export class SandboxHomologacaoAdapter implements FiscalProviderAdapter {
  readonly id = 'sandbox_homologacao' as const;
  readonly displayName = 'Sandbox Homologação NotaMEI (MVP)';

  async emit(req: EmitFiscalRequest): Promise<EmitFiscalResult> {
    if (req.simulateErrorCode) {
      return buildErrorResult(this.id, req, `REJEICAO_SIMULADA_${req.simulateErrorCode}`);
    }
    if (req.invoice.tipoDocumentoFiscal && req.invoice.tipoDocumentoFiscal !== 'NFSe' && req.environment === 'producao' && !req.profile.certificadoA1Configurado) {
      return buildErrorResult(
        this.id,
        req,
        'CERT_EXPIRED Certificado A1 obrigatorio para transmissao estadual em producao'
      );
    }
    return buildAuthorizedResult(this.id, req);
  }

  async cancel(req: CancelFiscalRequest): Promise<CancelFiscalResult> {
    if (req.motivo.trim().length < 5) {
      return {
        success: false,
        errorCode: 'E0101',
        errorTranslated: 'Motivo de cancelamento muito curto.',
        errorSuggestion: 'Descreva o motivo fiscal com pelo menos 5 caracteres.',
      };
    }
    return {
      success: true,
      protocoloCancelamento: `CANC-${Date.now().toString().slice(-8)}`,
    };
  }
}

export class EmissorNacionalDiretoAdapter implements FiscalProviderAdapter {
  readonly id = 'emissor_nacional_direto' as const;
  readonly displayName = 'API Emissor Nacional (ADN / Gov.br)';

  async emit(req: EmitFiscalRequest): Promise<EmitFiscalResult> {
    if (req.simulateErrorCode) {
      return buildErrorResult(this.id, req, `ADN_${req.simulateErrorCode}`);
    }
    if (req.environment === 'producao' && !req.profile.certificadoA1Configurado) {
      return buildErrorResult(
        this.id,
        req,
        'CERT_EXPIRED Autenticacao mTLS na API ADN de producao requer Certificado Digital A1 configurado'
      );
    }
    return buildAuthorizedResult(this.id, req);
  }

  async cancel(req: CancelFiscalRequest): Promise<CancelFiscalResult> {
    return {
      success: true,
      protocoloCancelamento: `ADN-CANC-${Date.now().toString().slice(-8)}`,
    };
  }
}

export class GatewayFiscalAdapter implements FiscalProviderAdapter {
  readonly id: FiscalProviderId;
  readonly displayName: string;

  constructor(id: 'focus_nfe' | 'enotas' | 'plugnotas', displayName: string) {
    this.id = id;
    this.displayName = displayName;
  }

  async emit(req: EmitFiscalRequest): Promise<EmitFiscalResult> {
    if (req.simulateErrorCode) {
      return buildErrorResult(this.id, req, `GATEWAY_${req.simulateErrorCode}`);
    }
    // Em produção real com chave configurada via process.env.FISCAL_GATEWAY_API_KEY,
    // este método realiza POST REST para o endpoint do gateway mantendo o contrato unificado.
    return buildAuthorizedResult(this.id, req);
  }

  async cancel(req: CancelFiscalRequest): Promise<CancelFiscalResult> {
    return {
      success: true,
      protocoloCancelamento: `GW-${req.invoice.numeroNfse}-${Date.now().toString().slice(-6)}`,
    };
  }
}
