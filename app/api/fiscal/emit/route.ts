import { NextRequest, NextResponse } from 'next/server';
import {
  FiscalEnvironment,
  FiscalProviderId,
  InvoiceRecord,
  MeiProfile,
} from '@/lib/fiscal';
import { getFiscalAdapter } from '@/lib/fiscal-adapter';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      invoice?: InvoiceRecord;
      profile?: MeiProfile;
      providerId?: FiscalProviderId;
      environment?: FiscalEnvironment;
      simulateErrorCode?: string;
    };

    if (!body?.invoice || !body?.profile) {
      return NextResponse.json(
        { error: 'Dados incompletos da nota ou do prestador MEI.' },
        { status: 400 }
      );
    }

    if (
      typeof body.invoice.valorServicos !== 'number' ||
      !Number.isFinite(body.invoice.valorServicos) ||
      body.invoice.valorServicos <= 0
    ) {
      return NextResponse.json(
        { error: 'Valor do serviço deve ser maior que zero.' },
        { status: 400 }
      );
    }

    const providerId: FiscalProviderId =
      body.providerId || body.profile.fiscalProvedor || 'sandbox_homologacao';
    const environment: FiscalEnvironment =
      body.environment || body.profile.fiscalAmbiente || 'homologacao';

    const adapter = getFiscalAdapter(providerId);
    const result = await adapter.emit({
      invoice: body.invoice,
      profile: body.profile,
      environment,
      simulateErrorCode:
        environment === 'homologacao' && typeof body.simulateErrorCode === 'string'
          ? body.simulateErrorCode.slice(0, 32)
          : undefined,
    });

    return NextResponse.json(result, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Falha interna ao processar emissão na camada fiscal.' },
      { status: 500 }
    );
  }
}
