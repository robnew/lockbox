/**
 * Key derivation functions using Argon2id and PBKDF2
 * Uses Web Crypto API for PBKDF2 and @noble/hashes for Argon2id
 */

import { argon2id } from '@noble/hashes/argon2';
import { KdfType } from './header.js';

// Re-export KdfType for other modules
export { KdfType };
import { stringToUtf8Bytes } from './bytes.js';

// Argon2id default parameters
export const ARGON2_DEFAULTS = {
  memory: 8 * 1024 * 1024, // 8 MB (further reduced for compatibility)
  iterations: 3,
  parallelism: 1,
  hashLength: 32 // 256 bits
} as const;

// PBKDF2 default parameters
export const PBKDF2_DEFAULTS = {
  iterations: 310000,
  hashLength: 32 // 256 bits
} as const;

export interface Argon2Params {
  memory: number;
  iterations: number;
  parallelism: number;
  hashLength: number;
}

export interface Pbkdf2Params {
  iterations: number;
  hashLength: number;
}

/**
 * Derive key using Argon2id
 */
export async function deriveKeyArgon2id(
  passphrase: string,
  salt: Uint8Array,
  params: Argon2Params = ARGON2_DEFAULTS
): Promise<CryptoKey> {
  const passphraseBytes = stringToUtf8Bytes(passphrase);
  
  const hash = argon2id(passphraseBytes, salt, {
    m: params.memory,
    t: params.iterations,
    p: params.parallelism,
    dkLen: params.hashLength
  });

  // Convert hash to CryptoKey for AES-GCM
  return crypto.subtle.importKey(
    'raw',
    hash as BufferSource,
    { name: 'AES-GCM' },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Derive key using PBKDF2
 */
export async function deriveKeyPbkdf2(
  passphrase: string,
  salt: Uint8Array,
  params: Pbkdf2Params = PBKDF2_DEFAULTS
): Promise<CryptoKey> {
  // Import passphrase as CryptoKey for PBKDF2
  const passphraseKey = await crypto.subtle.importKey(
    'raw',
    stringToUtf8Bytes(passphrase) as BufferSource,
    'PBKDF2',
    false,
    ['deriveKey']
  );

  // Derive the AES key using PBKDF2
  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt as BufferSource,
      iterations: params.iterations,
      hash: 'SHA-256'
    },
    passphraseKey,
    {
      name: 'AES-GCM',
      length: 256
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Derive key using the specified KDF type
 */
export async function deriveKey(
  passphrase: string,
  salt: Uint8Array,
  kdfType: KdfType,
  params?: Argon2Params | Pbkdf2Params
): Promise<CryptoKey> {
  switch (kdfType) {
    case KdfType.ARGON2ID:
      return deriveKeyArgon2id(passphrase, salt, params as Argon2Params);
    case KdfType.PBKDF2:
      return deriveKeyPbkdf2(passphrase, salt, params as Pbkdf2Params);
    default:
      throw new Error(`Unsupported KDF type: ${kdfType}`);
  }
}

/**
 * Estimate memory usage for Argon2id parameters
 */
export function estimateArgon2Memory(params: Argon2Params): number {
  return params.memory;
}

/**
 * Estimate time complexity for Argon2id parameters
 */
export function estimateArgon2Time(params: Argon2Params): number {
  // Rough estimation based on memory and iterations
  return params.memory * params.iterations;
}

/**
 * Validate Argon2id parameters
 */
export function validateArgon2Params(params: Argon2Params): string[] {
  const errors: string[] = [];

  if (params.memory < 1024) {
    errors.push('Memory must be at least 1KB');
  }
  if (params.memory > 1024 * 1024 * 1024) { // 1GB
    errors.push('Memory must be at most 1GB');
  }
  if (params.iterations < 1) {
    errors.push('Iterations must be at least 1');
  }
  if (params.iterations > 100) {
    errors.push('Iterations must be at most 100');
  }
  if (params.parallelism < 1) {
    errors.push('Parallelism must be at least 1');
  }
  if (params.parallelism > 16) {
    errors.push('Parallelism must be at most 16');
  }
  if (params.hashLength < 16) {
    errors.push('Hash length must be at least 16 bytes');
  }
  if (params.hashLength > 64) {
    errors.push('Hash length must be at most 64 bytes');
  }

  return errors;
}

/**
 * Validate PBKDF2 parameters
 */
export function validatePbkdf2Params(params: Pbkdf2Params): string[] {
  const errors: string[] = [];

  if (params.iterations < 100000) {
    errors.push('Iterations must be at least 100,000 for security');
  }
  if (params.iterations > 10000000) {
    errors.push('Iterations must be at most 10,000,000');
  }
  if (params.hashLength < 16) {
    errors.push('Hash length must be at least 16 bytes');
  }
  if (params.hashLength > 64) {
    errors.push('Hash length must be at most 64 bytes');
  }

  return errors;
}
