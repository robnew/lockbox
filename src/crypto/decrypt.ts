/**
 * Decryption functions using AES-GCM
 * Handles both text and file decryption with proper header parsing
 */

import { 
  parseHeader, 
  KdfType,
  HeaderMetadata 
} from './header.js';
import { 
  deriveKey, 
  KdfType as DeriveKdfType,
  ARGON2_DEFAULTS,
  PBKDF2_DEFAULTS 
} from './deriveKey.js';
import { 
  utf8BytesToString 
} from './bytes.js';

export interface DecryptionOptions {
  argon2Params?: typeof ARGON2_DEFAULTS;
  pbkdf2Params?: typeof PBKDF2_DEFAULTS;
}

export interface DecryptionResult {
  data: Uint8Array;
  metadata: HeaderMetadata;
  isText: boolean;
}

/**
 * Decrypt data using AES-GCM with the specified passphrase
 */
export async function decrypt(
  encryptedData: Uint8Array,
  passphrase: string,
  options: DecryptionOptions = {}
): Promise<DecryptionResult> {
  if (encryptedData.length === 0) {
    throw new Error('Cannot decrypt empty data');
  }

  if (!passphrase || passphrase.length === 0) {
    throw new Error('Passphrase is required');
  }

  // Parse header to extract metadata and ciphertext
  const { metadata, ciphertext } = parseHeader(encryptedData);

  if (ciphertext.length === 0) {
    throw new Error('No ciphertext found');
  }

  // Derive decryption key using the same parameters from header
  const kdfType = metadata.kdf as DeriveKdfType;
  let decryptionKey: CryptoKey;
  
  if (metadata.kdf === KdfType.ARGON2ID) {
    decryptionKey = await deriveKey(
      passphrase, 
      metadata.salt, 
      kdfType, 
      options.argon2Params ?? ARGON2_DEFAULTS
    );
  } else {
    decryptionKey = await deriveKey(
      passphrase, 
      metadata.salt, 
      kdfType, 
      options.pbkdf2Params ?? PBKDF2_DEFAULTS
    );
  }

  try {
    // Decrypt the ciphertext using AES-GCM
    const decryptedArrayBuffer = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv: metadata.iv as BufferSource,
        tagLength: 128 // 128-bit authentication tag
      },
      decryptionKey,
      ciphertext as BufferSource
    );

    const decryptedData = new Uint8Array(decryptedArrayBuffer);

    // Try to determine if this is text or binary data
    let isText = false;
    if (!metadata.originalFilename) {
      // If no original filename, assume it might be text
      try {
        utf8BytesToString(decryptedData);
        isText = true;
      } catch {
        // Not valid UTF-8, treat as binary
        isText = false;
      }
    }

    return {
      data: decryptedData,
      metadata,
      isText
    };
  } catch (error) {
    if (error instanceof Error) {
      if (error.name === 'OperationError' || error.message.includes('OperationError')) {
        throw new Error('Decryption failed: Invalid passphrase or corrupted data');
      }
    }
    throw new Error(`Decryption failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Decrypt and return as text string
 */
export async function decryptText(
  encryptedData: Uint8Array,
  passphrase: string,
  options: DecryptionOptions = {}
): Promise<string> {
  const result = await decrypt(encryptedData, passphrase, options);
  
  try {
    return utf8BytesToString(result.data);
  } catch (error) {
    throw new Error('Decrypted data is not valid UTF-8 text');
  }
}

/**
 * Decrypt and return as file data with metadata
 */
export async function decryptFile(
  encryptedData: Uint8Array,
  passphrase: string,
  options: DecryptionOptions = {}
): Promise<{ data: Uint8Array; filename: string }> {
  const result = await decrypt(encryptedData, passphrase, options);
  
  // Use original filename if available, otherwise generate a default
  const filename = result.metadata.originalFilename || 'decrypted.bin';
  
  return {
    data: result.data,
    filename
  };
}

/**
 * Validate encrypted data format without attempting decryption
 */
export function validateEncryptedData(data: Uint8Array): { valid: boolean; error?: string } {
  try {
    if (data.length < 40) {
      return { valid: false, error: 'Data too short to contain valid header' };
    }

    parseHeader(data);
    
    return { valid: true };
  } catch (error) {
    return { 
      valid: false, 
      error: error instanceof Error ? error.message : 'Unknown validation error' 
    };
  }
}

/**
 * Get metadata from encrypted data without decryption
 */
export function getEncryptedDataMetadata(data: Uint8Array): HeaderMetadata {
  const { metadata } = parseHeader(data);
  return metadata;
}
