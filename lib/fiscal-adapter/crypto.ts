import crypto from 'crypto';

// Ephemeral fallback key only when CERTIFICATE_ENCRYPTION_KEY is not yet configured in environment secrets.
let ephemeralKey: Buffer | null = null;

function resolveMasterKey(): Buffer {
  const raw = process.env.CERTIFICATE_ENCRYPTION_KEY?.trim();
  if (raw) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    return crypto.createHash('sha256').update(raw, 'utf8').digest();
  }
  if (!ephemeralKey) {
    ephemeralKey = crypto.randomBytes(32);
  }
  return ephemeralKey;
}

export interface EncryptedEnvelope {
  algorithm: 'aes-256-gcm';
  ivBase64: string;
  authTagBase64: string;
  ciphertextBase64: string;
  keyConfiguredViaEnv: boolean;
}

export function encryptSensitivePayload(plaintext: string): EncryptedEnvelope {
  const key = resolveMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return {
    algorithm: 'aes-256-gcm',
    ivBase64: iv.toString('base64'),
    authTagBase64: authTag.toString('base64'),
    ciphertextBase64: encrypted.toString('base64'),
    keyConfiguredViaEnv: Boolean(process.env.CERTIFICATE_ENCRYPTION_KEY?.trim()),
  };
}

export function decryptSensitivePayload(envelope: EncryptedEnvelope): string {
  const key = resolveMasterKey();
  const iv = Buffer.from(envelope.ivBase64, 'base64');
  const authTag = Buffer.from(envelope.authTagBase64, 'base64');
  const ciphertext = Buffer.from(envelope.ciphertextBase64, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
