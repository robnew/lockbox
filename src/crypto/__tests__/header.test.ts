import { describe, it, expect } from 'vitest';
import {
  MAGIC_BYTES,
  CURRENT_VERSION,
  KdfType,
  validateMagic,
  validateVersion,
  parseHeader,
  createHeader,
  getHeaderSize
} from '../header.js';
import { randomBytes } from '../bytes.js';

describe('header utilities', () => {
  describe('validateMagic', () => {
    it('should validate correct magic bytes', () => {
      expect(validateMagic(MAGIC_BYTES)).toBe(true);
    });

    it('should reject incorrect magic bytes', () => {
      const wrongMagic = new Uint8Array([0x00, 0x00, 0x00, 0x00]);
      expect(validateMagic(wrongMagic)).toBe(false);
    });
  });

  describe('validateVersion', () => {
    it('should validate current version', () => {
      expect(validateVersion(CURRENT_VERSION)).toBe(true);
    });

    it('should reject wrong version', () => {
      expect(validateVersion(0x02)).toBe(false);
      expect(validateVersion(0x00)).toBe(false);
    });
  });

  describe('createHeader', () => {
    it('should create valid header without filename', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      
      const header = createHeader(KdfType.ARGON2ID, salt, iv);
      
      expect(header.length).toBe(40); // Base header size
      expect(header.slice(0, 4)).toEqual(MAGIC_BYTES);
      expect(header[4]).toBe(CURRENT_VERSION);
      expect(header[5]).toBe(KdfType.ARGON2ID);
      expect(header.slice(8, 24)).toEqual(salt);
      expect(header.slice(24, 36)).toEqual(iv);
    });

    it('should create valid header with filename', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const filename = 'test.txt';
      
      const header = createHeader(KdfType.PBKDF2, salt, iv, filename);
      
      expect(header.length).toBe(40 + filename.length);
      expect(header.slice(0, 4)).toEqual(MAGIC_BYTES);
      expect(header[4]).toBe(CURRENT_VERSION);
      expect(header[5]).toBe(KdfType.PBKDF2);
      
      // Check filename length (bytes 36-39, big-endian)
      const nameLen = (header[36] << 24) | (header[37] << 16) | (header[38] << 8) | header[39];
      expect(nameLen).toBe(filename.length);
      
      // Check filename content
      const filenameBytes = header.slice(40);
      expect(new TextDecoder().decode(filenameBytes)).toBe(filename);
    });

    it('should throw error for invalid salt length', () => {
      const salt = randomBytes(15); // Wrong length
      const iv = randomBytes(12);
      
      expect(() => createHeader(KdfType.ARGON2ID, salt, iv)).toThrow('Salt must be exactly 16 bytes');
    });

    it('should throw error for invalid IV length', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(11); // Wrong length
      
      expect(() => createHeader(KdfType.ARGON2ID, salt, iv)).toThrow('IV must be exactly 12 bytes');
    });
  });

  describe('parseHeader', () => {
    it('should parse header without filename', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const header = createHeader(KdfType.ARGON2ID, salt, iv);
      const ciphertext = new Uint8Array([1, 2, 3, 4]);
      const fullData = new Uint8Array([...header, ...ciphertext]);
      
      const result = parseHeader(fullData);
      
      expect(result.metadata.magic).toEqual(MAGIC_BYTES);
      expect(result.metadata.version).toBe(CURRENT_VERSION);
      expect(result.metadata.kdf).toBe(KdfType.ARGON2ID);
      expect(result.metadata.salt).toEqual(salt);
      expect(result.metadata.iv).toEqual(iv);
      expect(result.metadata.originalFilename).toBeUndefined();
      expect(result.ciphertext).toEqual(ciphertext);
    });

    it('should parse header with filename', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const filename = 'test.txt';
      const header = createHeader(KdfType.PBKDF2, salt, iv, filename);
      const ciphertext = new Uint8Array([1, 2, 3, 4]);
      const fullData = new Uint8Array([...header, ...ciphertext]);
      
      const result = parseHeader(fullData);
      
      expect(result.metadata.magic).toEqual(MAGIC_BYTES);
      expect(result.metadata.version).toBe(CURRENT_VERSION);
      expect(result.metadata.kdf).toBe(KdfType.PBKDF2);
      expect(result.metadata.salt).toEqual(salt);
      expect(result.metadata.iv).toEqual(iv);
      expect(result.metadata.originalFilename).toBe(filename);
      expect(result.ciphertext).toEqual(ciphertext);
    });

    it('should throw error for data too short', () => {
      const shortData = new Uint8Array(39);
      
      expect(() => parseHeader(shortData)).toThrow('Invalid header: too short');
    });

    it('should throw error for invalid magic bytes', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const header = createHeader(KdfType.ARGON2ID, salt, iv);
      header[0] = 0x00; // Corrupt magic
      
      expect(() => parseHeader(header)).toThrow('Invalid magic bytes');
    });

    it('should throw error for unsupported version', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const header = createHeader(KdfType.ARGON2ID, salt, iv);
      header[4] = 0x02; // Unsupported version
      
      expect(() => parseHeader(header)).toThrow('Unsupported version');
    });

    it('should throw error for unsupported KDF type', () => {
      const salt = randomBytes(16);
      const iv = randomBytes(12);
      const header = createHeader(KdfType.ARGON2ID, salt, iv);
      header[5] = 0x03; // Unsupported KDF
      
      expect(() => parseHeader(header)).toThrow('Unsupported KDF type');
    });
  });

  describe('getHeaderSize', () => {
    it('should return base header size without filename', () => {
      expect(getHeaderSize()).toBe(40);
    });

    it('should return header size with filename', () => {
      const filename = 'test.txt';
      expect(getHeaderSize(filename)).toBe(40 + filename.length);
    });

    it('should handle Unicode filename', () => {
      const filename = '测试.txt';
      const expectedSize = 40 + new TextEncoder().encode(filename).length;
      expect(getHeaderSize(filename)).toBe(expectedSize);
    });
  });
});
