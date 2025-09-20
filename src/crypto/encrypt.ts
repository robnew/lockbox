/**
 * Encryption functions using AES-GCM
 * Handles both text and file encryption with proper header creation
 */

import { 
  createHeader, 
  KdfType, 
  HeaderMetadata,
  getHeaderSize 
} from './header.js';
import { 
  deriveKey, 
  KdfType as DeriveKdfType,
  ARGON2_DEFAULTS,
  PBKDF2_DEFAULTS 
} from './deriveKey.js';
import { 
  stringToUtf8Bytes, 
  randomBytes, 
  concatUint8Arrays 
} from './bytes.js';

export interface EncryptionOptions {
  kdf?: KdfType;
  argon2Params?: typeof ARGON2_DEFAULTS;
  pbkdf2Params?: typeof PBKDF2_DEFAULTS;
}

export interface EncryptionResult {
  data: Uint8Array;
  metadata: HeaderMetadata;
}

/**
 * Encrypt data using AES-GCM with the specified passphrase
 */
export async function encrypt(
  data: Uint8Array,
  passphrase: string,
  originalFilename?: string,
  options: EncryptionOptions = {}
): Promise<EncryptionResult> {
  if (data.length === 0) {
    throw new Error('Cannot encrypt empty data');
  }

  if (!passphrase || passphrase.length === 0) {
    throw new Error('Passphrase is required');
  }

  // Generate random salt and IV
  const salt = randomBytes(16);
  const iv = randomBytes(12);

  // Determine KDF type and parameters
  const kdf = options.kdf ?? KdfType.ARGON2ID;
  const kdfType = kdf as DeriveKdfType;

  // Derive encryption key
  let encryptionKey: CryptoKey;
  if (kdf === KdfType.ARGON2ID) {
    encryptionKey = await deriveKey(
      passphrase, 
      salt, 
      kdfType, 
      options.argon2Params ?? ARGON2_DEFAULTS
    );
  } else {
    encryptionKey = await deriveKey(
      passphrase, 
      salt, 
      kdfType, 
      options.pbkdf2Params ?? PBKDF2_DEFAULTS
    );
  }

  // Encrypt the data using AES-GCM
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: 'AES-GCM',
      iv: iv as BufferSource,
      tagLength: 128 // 128-bit authentication tag
    },
    encryptionKey,
    data as BufferSource
  );

  // Convert ciphertext to Uint8Array
  const ciphertextBytes = new Uint8Array(ciphertext);

  // Create header
  const header = createHeader(kdf, salt, iv, originalFilename);

  // Combine header and ciphertext
  const encryptedData = concatUint8Arrays(header, ciphertextBytes);

  const metadata: HeaderMetadata = {
    magic: new Uint8Array([0x4C, 0x4F, 0x43, 0x4B]), // "LOCK"
    version: 0x01,
    kdf,
    salt,
    iv,
    originalFilename
  };

  return {
    data: encryptedData,
    metadata
  };
}

/**
 * Encrypt text string
 */
export async function encryptText(
  text: string,
  passphrase: string,
  options: EncryptionOptions = {}
): Promise<EncryptionResult> {
  const textBytes = stringToUtf8Bytes(text);
  return encrypt(textBytes, passphrase, undefined, options);
}

/**
 * Encrypt file data
 */
export async function encryptFile(
  fileData: Uint8Array,
  filename: string,
  passphrase: string,
  options: EncryptionOptions = {}
): Promise<EncryptionResult> {
  return encrypt(fileData, passphrase, filename, options);
}

/**
 * Get estimated encryption overhead
 */
export function getEncryptionOverhead(originalFilename?: string): number {
  return getHeaderSize(originalFilename) + 16; // Header + GCM tag
}

/**
 * Check if data size is within reasonable limits for browser memory
 */
export function validateDataSize(data: Uint8Array, maxSize: number = 500 * 1024 * 1024): void {
  if (data.length > maxSize) {
    throw new Error(`Data size (${data.length} bytes) exceeds maximum allowed size (${maxSize} bytes)`);
  }
}
