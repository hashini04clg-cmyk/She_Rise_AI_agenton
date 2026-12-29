// Encrypted device-local persistence using Web Crypto API (AES-GCM 256-bit)
// Keeps learning progress, preferences, saved resources, and PDF summaries safe on-device.

const KEY_STORAGE = 'she_rise_vault_key_v1';
const DATA_PREFIX = 'she_rise_enc_';

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getOrCreateVaultKey(): Promise<CryptoKey | null> {
  if (typeof window === 'undefined' || !window.crypto?.subtle) {
    return null;
  }
  try {
    const raw = window.localStorage.getItem(KEY_STORAGE);
    if (raw) {
      const keyBytes = fromBase64(raw);
      return await window.crypto.subtle.importKey(
        'raw',
        keyBytes.buffer.slice(keyBytes.byteOffset, keyBytes.byteOffset + keyBytes.byteLength) as ArrayBuffer,
        'AES-GCM',
        false,
        ['encrypt', 'decrypt'],
      );
    }
    const newKey = await window.crypto.subtle.generateKey(
      {name: 'AES-GCM', length: 256},
      true,
      ['encrypt', 'decrypt'],
    );
    const exported = new Uint8Array(await window.crypto.subtle.exportKey('raw', newKey));
    window.localStorage.setItem(KEY_STORAGE, toBase64(exported));
    return newKey;
  } catch {
    return null;
  }
}

export async function saveEncryptedItem<T>(name: string, value: T): Promise<void> {
  try {
    const json = JSON.stringify(value);
    const key = await getOrCreateVaultKey();
    if (!key) {
      window.localStorage.setItem(`${DATA_PREFIX}${name}`, json);
      return;
    }
    const iv = window.crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(json);
    const cipherBuf = await window.crypto.subtle.encrypt(
      {name: 'AES-GCM', iv},
      key,
      encoded,
    );
    const payload = {
      v: 1,
      iv: toBase64(iv),
      data: toBase64(new Uint8Array(cipherBuf)),
    };
    window.localStorage.setItem(`${DATA_PREFIX}${name}`, JSON.stringify(payload));
  } catch {
    // Gracefully skip if storage is full or restricted in private browsing
  }
}

export async function loadEncryptedItem<T>(name: string, fallback: T): Promise<T> {
  try {
    const raw = window.localStorage.getItem(`${DATA_PREFIX}${name}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as {v?: number; iv?: string; data?: string};
    if (parsed && parsed.v === 1 && parsed.iv && parsed.data) {
      const key = await getOrCreateVaultKey();
      if (!key) return fallback;
      const ivBytes = fromBase64(parsed.iv);
      const cipherBytes = fromBase64(parsed.data);
      const plainBuf = await window.crypto.subtle.decrypt(
        {
          name: 'AES-GCM',
          iv: ivBytes.buffer.slice(ivBytes.byteOffset, ivBytes.byteOffset + ivBytes.byteLength) as ArrayBuffer,
        },
        key,
        cipherBytes.buffer.slice(
          cipherBytes.byteOffset,
          cipherBytes.byteOffset + cipherBytes.byteLength,
        ) as ArrayBuffer,
      );
      const text = new TextDecoder().decode(plainBuf);
      return JSON.parse(text) as T;
    }
    return parsed as unknown as T;
  } catch {
    return fallback;
  }
}

export function clearEncryptedItem(name: string): void {
  try {
    window.localStorage.removeItem(`${DATA_PREFIX}${name}`);
  } catch {
    // Ignore
  }
}

export function wipeAllUserData(): void {
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith(DATA_PREFIX) || k === KEY_STORAGE)) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore
  }
}
