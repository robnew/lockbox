/**
 * Header handling for Lockbox encrypted files
 * Binary format:
 * 4B magic = 0x4C 0x4F 0x43 0x4B  // "LOCK"
 * 1B version = 0x01
 * 1B kdf = 0x01 (argon2id) | 0x02 (pbkdf2)
 * 2B reserved = 0x0000
 * 16B salt
 * 12B iv
 * 4B originalNameLen (uint32 BE), followed by that many bytes (UTF-8) for original filename
 * N... ciphertext (includes GCM tag appended by subtle crypto)
 */

import { concatUint8Arrays, constantTimeEquals } from './bytes.js';

// Magic bytes for "LOCK"
export const MAGIC_BYTES = new Uint8Array([0x4C, 0x4F, 0x43, 0x4B]);

// Current format version
export const CURRENT_VERSION = 0x01;

// KDF types
export enum KdfType {
  ARGON2ID = 0x01,
  PBKDF2 = 0x02
}

// Header metadata interface
export interface HeaderMetadata {
  magic: Uint8Array;
  version: number;
  kdf: KdfType;
  salt: Uint8Array;
  iv: Uint8Array;
  originalFilename?: string;
}

// Full header with ciphertext
export interface EncryptedData {
  metadata: HeaderMetadata;
  ciphertext: Uint8Array;
}

/**
 * Validate magic bytes with constant-time comparison
 */
export function validateMagic(magic: Uint8Array): boolean {
  return constantTimeEquals(magic, MAGIC_BYTES);
}

/**
 * Validate version number
 */
export function validateVersion(version: number): boolean {
  return version === CURRENT_VERSION;
}

/**
 * Parse header from binary data
 * Returns metadata and remaining ciphertext
 */
export function parseHeader(data: Uint8Array): EncryptedData {
  if (data.length < 40) { // Minimum header size
    throw new Error('Invalid header: too short');
  }

  let offset = 0;

  // Read magic (4 bytes)
  const magic = data.slice(offset, offset + 4);
  offset += 4;
  
  if (!validateMagic(magic)) {
    throw new Error('Invalid magic bytes');
  }

  // Read version (1 byte)
  const version = data[offset];
  offset += 1;
  
  if (!validateVersion(version)) {
    throw new Error(`Unsupported version: ${version}`);
  }

  // Read KDF type (1 byte)
  const kdf = data[offset];
  offset += 1;
  
  if (kdf !== KdfType.ARGON2ID && kdf !== KdfType.PBKDF2) {
    throw new Error(`Unsupported KDF type: ${kdf}`);
  }

  // Skip reserved bytes (2 bytes)
  offset += 2;

  // Read salt (16 bytes)
  const salt = data.slice(offset, offset + 16);
  offset += 16;

  // Read IV (12 bytes)
  const iv = data.slice(offset, offset + 12);
  offset += 12;

  // Read original filename length (4 bytes, big-endian)
  const nameLenBytes = data.slice(offset, offset + 4);
  const nameLen = (nameLenBytes[0] << 24) | (nameLenBytes[1] << 16) | (nameLenBytes[2] << 8) | nameLenBytes[3];
  offset += 4;

  // Read original filename if present
  let originalFilename: string | undefined;
  if (nameLen > 0) {
    if (offset + nameLen > data.length) {
      throw new Error('Invalid header: filename extends beyond data');
    }
    const filenameBytes = data.slice(offset, offset + nameLen);
    try {
      originalFilename = new TextDecoder('utf-8', { fatal: true }).decode(filenameBytes);
    } catch (err) {
      throw new Error('Invalid UTF-8 in filename');
    }
    offset += nameLen;
  }

  // Remaining data is ciphertext
  const ciphertext = data.slice(offset);

  const metadata: HeaderMetadata = {
    magic,
    version,
    kdf,
    salt,
    iv,
    originalFilename
  };

  return {
    metadata,
    ciphertext
  };
}

/**
 * Create header binary data
 */
export function createHeader(
  kdf: KdfType,
  salt: Uint8Array,
  iv: Uint8Array,
  originalFilename?: string
): Uint8Array {
  if (salt.length !== 16) {
    throw new Error('Salt must be exactly 16 bytes');
  }
  if (iv.length !== 12) {
    throw new Error('IV must be exactly 12 bytes');
  }

  const parts: Uint8Array[] = [];

  // Magic bytes
  parts.push(MAGIC_BYTES);

  // Version
  parts.push(new Uint8Array([CURRENT_VERSION]));

  // KDF type
  parts.push(new Uint8Array([kdf]));

  // Reserved bytes (2 bytes)
  parts.push(new Uint8Array([0x00, 0x00]));

  // Salt
  parts.push(salt);

  // IV
  parts.push(iv);

  // Original filename
  let filenameBytes = new Uint8Array(0);
  if (originalFilename) {
    filenameBytes = new TextEncoder().encode(originalFilename);
  }

  // Filename length (4 bytes, big-endian)
  const nameLen = filenameBytes.length;
  const nameLenBytes = new Uint8Array(4);
  nameLenBytes[0] = (nameLen >>> 24) & 0xFF;
  nameLenBytes[1] = (nameLen >>> 16) & 0xFF;
  nameLenBytes[2] = (nameLen >>> 8) & 0xFF;
  nameLenBytes[3] = nameLen & 0xFF;
  parts.push(nameLenBytes);

  // Filename bytes
  if (filenameBytes.length > 0) {
    parts.push(filenameBytes);
  }

  return concatUint8Arrays(...parts);
}

/**
 * Get the total header size for given filename
 */
export function getHeaderSize(originalFilename?: string): number {
  let size = 40; // Base header size
  if (originalFilename) {
    size += new TextEncoder().encode(originalFilename).length;
  }
  return size;
}
