import { FiscalProviderId } from '@/lib/fiscal';
import {
  EmissorNacionalDiretoAdapter,
  GatewayFiscalAdapter,
  SandboxHomologacaoAdapter,
} from '@/lib/fiscal-adapter/adapters';
import { FiscalProviderAdapter } from '@/lib/fiscal-adapter/types';

export * from '@/lib/fiscal-adapter/types';
export * from '@/lib/fiscal-adapter/error-translator';

export function getFiscalAdapter(providerId?: FiscalProviderId): FiscalProviderAdapter {
  switch (providerId) {
    case 'emissor_nacional_direto':
      return new EmissorNacionalDiretoAdapter();
    case 'focus_nfe':
      return new GatewayFiscalAdapter('focus_nfe', 'Focus NFe Gateway');
    case 'enotas':
      return new GatewayFiscalAdapter('enotas', 'eNotas Gateway');
    case 'plugnotas':
      return new GatewayFiscalAdapter('plugnotas', 'PlugNotas (TecnoSpeed)');
    case 'sandbox_homologacao':
    default:
      return new SandboxHomologacaoAdapter();
  }
}
