// Client-side AES-GCM 256-bit Password Vault encryption via Web Crypto API.
// Master passphrase never leaves the browser; only ciphertext + IV + salt are stored.

const PBKDF2_ITERATIONS = 150000;
const VERIFIER_PLAINTEXT = 'kestrel-vault-verified-v1';

function bufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function generateSaltBase64(): string {
  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  return bufferToBase64(salt.buffer);
}

export async function deriveVaultKey(passphrase: string, saltBase64: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    'PBKDF2',
    false,
    ['deriveKey']
  );
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: base64ToBuffer(saltBase64),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptSecret(plaintext: string, key: CryptoKey): Promise<{ ciphertext: string; iv: string }> {
  const enc = new TextEncoder();
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    enc.encode(plaintext)
  );
  return {
    ciphertext: bufferToBase64(encrypted),
    iv: bufferToBase64(iv.buffer),
  };
}

export async function decryptSecret(ciphertextBase64: string, ivBase64: string, key: CryptoKey): Promise<string> {
  const dec = new TextDecoder();
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: new Uint8Array(base64ToBuffer(ivBase64)) },
    key,
    base64ToBuffer(ciphertextBase64)
  );
  return dec.decode(decrypted);
}

export async function createVaultVerifier(passphrase: string): Promise<{
  salt: string;
  verifier: string;
  verifierIv: string;
  key: CryptoKey;
}> {
  const salt = generateSaltBase64();
  const key = await deriveVaultKey(passphrase, salt);
  const { ciphertext, iv } = await encryptSecret(VERIFIER_PLAINTEXT, key);
  return {
    salt,
    verifier: ciphertext,
    verifierIv: iv,
    key,
  };
}

export async function verifyVaultPassphrase(
  passphrase: string,
  salt: string,
  verifier: string,
  verifierIv: string
): Promise<CryptoKey | null> {
  try {
    const key = await deriveVaultKey(passphrase, salt);
    const decoded = await decryptSecret(verifier, verifierIv, key);
    return decoded === VERIFIER_PLAINTEXT ? key : null;
  } catch {
    return null;
  }
}

export function generateStrongPassword(options: {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const nums = '23456789';
  const syms = '!@#$%^&*()-_=+[]{}';

  let charset = '';
  if (options.uppercase) charset += upper;
  if (options.lowercase) charset += lower;
  if (options.numbers) charset += nums;
  if (options.symbols) charset += syms;
  if (!charset) charset = lower + nums;

  const length = Math.max(8, Math.min(48, options.length));
  const randomValues = new Uint32Array(length);
  crypto.getRandomValues(randomValues);

  let password = '';
  for (let i = 0; i < length; i += 1) {
    password += charset[randomValues[i] % charset.length];
  }
  return password;
}

export function estimatePasswordStrength(password: string): { label: string; score: number } {
  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (password.length >= 16) score += 1;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1;
  if (/\d/.test(password)) score += 1;
  if (/[^a-zA-Z0-9]/.test(password)) score += 1;

  if (score <= 2) return { label: 'Weak', score: 1 };
  if (score <= 4) return { label: 'Moderate', score: 2 };
  if (score === 5) return { label: 'Strong', score: 3 };
  return { label: 'Very strong', score: 4 };
}
