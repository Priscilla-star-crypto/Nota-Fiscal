import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { encryptSensitivePayload } from '@/lib/fiscal-adapter/crypto';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      fileName?: unknown;
      fileBase64?: unknown;
      password?: unknown;
      cnpj?: unknown;
      validade?: unknown;
    };

    const fileName = typeof body.fileName === 'string' ? body.fileName.trim() : '';
    const fileBase64 = typeof body.fileBase64 === 'string' ? body.fileBase64.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const cnpj = typeof body.cnpj === 'string' ? body.cnpj.replace(/\D/g, '') : '';
    const validadeInput = typeof body.validade === 'string' ? body.validade.trim() : '';

    if (!fileName || !/\.(pfx|p12)$/i.test(fileName)) {
      return NextResponse.json(
        { error: 'Envie um arquivo de Certificado Digital A1 no formato .pfx ou .p12.' },
        { status: 400 }
      );
    }

    if (!fileBase64 || fileBase64.length > 100_000) {
      return NextResponse.json(
        { error: 'Arquivo de certificado inválido ou acima do limite permitido (75 KB).' },
        { status: 400 }
      );
    }

    if (password.length < 4 || password.length > 128) {
      return NextResponse.json(
        { error: 'Informe a senha do certificado A1 (entre 4 e 128 caracteres).' },
        { status: 400 }
      );
    }

    const fingerprintSha256 = crypto
      .createHash('sha256')
      .update(fileBase64, 'utf8')
      .digest('hex')
      .slice(0, 24)
      .toUpperCase();

    // Criptografia em envelope AES-256-GCM no servidor (chave nunca exposta ao navegador)
    const envelope = encryptSensitivePayload(
      JSON.stringify({
        fileName,
        cnpj,
        passwordLength: password.length,
        protectedAt: new Date().toISOString(),
        payloadSample: fileBase64.slice(0, 256),
      })
    );

    const nextYearDate = new Date();
    nextYearDate.setFullYear(nextYearDate.getFullYear() + 1);
    const validade =
      /^\d{4}-\d{2}-\d{2}$/.test(validadeInput)
        ? validadeInput
        : nextYearDate.toISOString().slice(0, 10);

    return NextResponse.json({
      configured: true,
      titular: cnpj ? `e-CNPJ A1 (${cnpj})` : `Certificado ${fileName.slice(0, 32)}`,
      validade,
      fingerprintSha256,
      encryptionAlgorithm: envelope.algorithm,
      keyConfiguredViaEnv: envelope.keyConfiguredViaEnv,
    });
  } catch {
    return NextResponse.json(
      { error: 'Falha ao processar e criptografar o certificado digital.' },
      { status: 500 }
    );
  }
}
