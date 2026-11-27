import { NextRequest, NextResponse } from 'next/server';
import { CatalogItemRecord } from '@/lib/fiscal';
import { requireFirebaseAuth } from '@/src/lib/api-auth';
import { deleteCatalogItemForUser, upsertCatalogItemForUser } from '@/src/db/workspace';

export async function POST(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  try {
    const body = (await req.json()) as Partial<Omit<CatalogItemRecord, 'ownerId'>>;
    if (!body || !body.titulo) {
      return NextResponse.json(
        { error: 'Título do serviço ou produto é obrigatório.' },
        { status: 400 }
      );
    }

    const saved = await upsertCatalogItemForUser(
      authResult.caller.uid,
      authResult.caller.email,
      body as Omit<CatalogItemRecord, 'ownerId' | 'id'> & { id?: string }
    );
    return NextResponse.json(saved, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao salvar item favorito.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await requireFirebaseAuth(req);
  if ('response' in authResult) return authResult.response;

  const itemId = req.nextUrl.searchParams.get('id')?.trim() || '';
  if (!itemId) {
    return NextResponse.json({ error: 'Identificador do item ausente.' }, { status: 400 });
  }

  try {
    await deleteCatalogItemForUser(authResult.caller.uid, itemId);
    return NextResponse.json({ deleted: true, id: itemId }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Erro ao remover item favorito.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
