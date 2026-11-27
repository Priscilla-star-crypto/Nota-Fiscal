import { NextRequest, NextResponse } from 'next/server';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import {
  deletePersonalDataLgpdForUser,
  getWorkspaceForUser,
  syncWorkspaceForUser,
} from '@/src/db/workspace';

export async function GET(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const data = await getWorkspaceForUser(authResult.caller.uid, authResult.caller.email);
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro ao carregar dados do workspace.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as {
      profile?: Parameters<typeof syncWorkspaceForUser>[2]['profile'];
      clients?: Parameters<typeof syncWorkspaceForUser>[2]['clients'];
      catalog?: Parameters<typeof syncWorkspaceForUser>[2]['catalog'];
      invoices?: Parameters<typeof syncWorkspaceForUser>[2]['invoices'];
      dasGuides?: Parameters<typeof syncWorkspaceForUser>[2]['dasGuides'];
      overwriteProfile?: boolean;
      auditAction?: string;
      auditDetails?: string;
    };

    const updated = await syncWorkspaceForUser(authResult.caller.uid, authResult.caller.email, {
      profile: body?.profile ?? null,
      clients: Array.isArray(body?.clients) ? body.clients : [],
      catalog: Array.isArray(body?.catalog) ? body.catalog : [],
      invoices: Array.isArray(body?.invoices) ? body.invoices : [],
      dasGuides: Array.isArray(body?.dasGuides) ? body.dasGuides : [],
      overwriteProfile: Boolean(body?.overwriteProfile),
      auditAction: typeof body?.auditAction === 'string' ? body.auditAction : undefined,
      auditDetails: typeof body?.auditDetails === 'string' ? body.auditDetails : undefined,
    });

    return NextResponse.json(updated, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro ao sincronizar workspace.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    await deletePersonalDataLgpdForUser(authResult.caller.uid);
    const remaining = await getWorkspaceForUser(authResult.caller.uid, authResult.caller.email);
    return NextResponse.json(remaining, { status: 200 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Erro ao excluir dados pessoais.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
