import { NextRequest, NextResponse } from 'next/server';
import { InvoiceRecord } from '@/lib/fiscal';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import {
  cancelInvoiceForUser,
  deleteDraftInvoiceForUser,
  saveInvoiceForUser,
} from '@/src/db/workspace';

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as Partial<InvoiceRecord>;
    if (!body || !body.tomadorNome || !body.competencia) {
      return NextResponse.json(
        { error: 'Dados obrigatórios da nota fiscal ausentes.' },
        { status: 400 }
      );
    }

    const saved = await saveInvoiceForUser(
      authResult.caller.uid,
      authResult.caller.email,
      body as InvoiceRecord
    );
    return NextResponse.json(saved, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao salvar nota fiscal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as { id?: string; motivo?: string };
    const id = typeof body?.id === 'string' ? body.id.trim() : '';
    const motivo = typeof body?.motivo === 'string' ? body.motivo.trim() : '';

    if (!id || motivo.length < 5) {
      return NextResponse.json(
        { error: 'Informe o identificador da nota e um motivo com pelo menos 5 caracteres.' },
        { status: 400 }
      );
    }

    const updated = await cancelInvoiceForUser(
      authResult.caller.uid,
      authResult.caller.email,
      id,
      motivo
    );
    if (!updated) {
      return NextResponse.json({ error: 'Nota fiscal não encontrada.' }, { status: 404 });
    }
    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao cancelar nota fiscal.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  const invoiceId = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!invoiceId) {
    return NextResponse.json({ error: 'Identificador da nota ausente.' }, { status: 400 });
  }

  try {
    const res = await deleteDraftInvoiceForUser(authResult.caller.uid, invoiceId);
    if (res.blockedByRetention) {
      return NextResponse.json(
        { error: 'Notas emitidas ou canceladas devem ser mantidas por no mínimo 5 anos.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ deleted: res.deleted, id: invoiceId }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao excluir registro.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
