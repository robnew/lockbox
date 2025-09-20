import { describe, it, expect } from 'vitest';
import { encryptText, encryptFile } from '../encrypt.js';
import { decryptText, decryptFile } from '../decrypt.js';
import { KdfType } from '../header.js';
import { stringToUtf8Bytes, uint8ArrayToBase64, base64ToUint8Array } from '../bytes.js';

describe('encrypt/decrypt integration', () => {
  const testPassphrase = 'test-passphrase-123!@#';
  const testText = 'Hello, 世界! This is a test message.';
  const testFilename = 'test.txt';

  describe('text encryption/decryption', () => {
    it('should encrypt and decrypt text with Argon2id', async () => {
      // Encrypt
      const encrypted = await encryptText(testText, testPassphrase, { kdf: KdfType.ARGON2ID });
      
      expect(encrypted.data).toBeInstanceOf(Uint8Array);
      expect(encrypted.data.length).toBeGreaterThan(testText.length);
      expect(encrypted.metadata.kdf).toBe(KdfType.ARGON2ID);
      expect(encrypted.metadata.salt.length).toBe(16);
      expect(encrypted.metadata.iv.length).toBe(12);

      // Decrypt
      const decrypted = await decryptText(encrypted.data, testPassphrase);
      
      expect(decrypted).toBe(testText);
    });

    it('should encrypt and decrypt text with PBKDF2', async () => {
      // Encrypt
      const encrypted = await encryptText(testText, testPassphrase, { kdf: KdfType.PBKDF2 });
      
      expect(encrypted.metadata.kdf).toBe(KdfType.PBKDF2);

      // Decrypt
      const decrypted = await decryptText(encrypted.data, testPassphrase);
      
      expect(decrypted).toBe(testText);
    });

    it('should fail with wrong passphrase', async () => {
      const encrypted = await encryptText(testText, testPassphrase);
      
      await expect(decryptText(encrypted.data, 'wrong-passphrase')).rejects.toThrow();
    });

    it('should handle empty text', async () => {
      await expect(encryptText('', testPassphrase)).rejects.toThrow('Cannot encrypt empty data');
    });

    it('should handle empty passphrase', async () => {
      await expect(encryptText(testText, '')).rejects.toThrow('Passphrase is required');
    });
  });

  describe('file encryption/decryption', () => {
    it('should encrypt and decrypt file with Argon2id', async () => {
      const fileData = stringToUtf8Bytes(testText);
      
      // Encrypt
      const encrypted = await encryptFile(fileData, testFilename, testPassphrase, { kdf: KdfType.ARGON2ID });
      
      expect(encrypted.data).toBeInstanceOf(Uint8Array);
      expect(encrypted.metadata.kdf).toBe(KdfType.ARGON2ID);
      expect(encrypted.metadata.originalFilename).toBe(testFilename);

      // Decrypt
      const decrypted = await decryptFile(encrypted.data, testPassphrase);
      
      expect(decrypted.data).toEqual(fileData);
      expect(decrypted.filename).toBe(testFilename);
    });

    it('should encrypt and decrypt file with PBKDF2', async () => {
      const fileData = stringToUtf8Bytes(testText);
      
      // Encrypt
      const encrypted = await encryptFile(fileData, testFilename, testPassphrase, { kdf: KdfType.PBKDF2 });
      
      expect(encrypted.metadata.kdf).toBe(KdfType.PBKDF2);

      // Decrypt
      const decrypted = await decryptFile(encrypted.data, testPassphrase);
      
      expect(decrypted.data).toEqual(fileData);
      expect(decrypted.filename).toBe(testFilename);
    });

    it('should handle binary file data', async () => {
      const binaryData = new Uint8Array([0x00, 0x01, 0x02, 0xFF, 0xFE, 0xFD]);
      
      // Encrypt
      const encrypted = await encryptFile(binaryData, 'binary.bin', testPassphrase);
      
      // Decrypt
      const decrypted = await decryptFile(encrypted.data, testPassphrase);
      
      expect(decrypted.data).toEqual(binaryData);
      expect(decrypted.filename).toBe('binary.bin');
    });

    it('should preserve filename with special characters', async () => {
      const specialFilename = '测试文件_2023-12-25.txt';
      const fileData = stringToUtf8Bytes(testText);
      
      const encrypted = await encryptFile(fileData, specialFilename, testPassphrase);
      const decrypted = await decryptFile(encrypted.data, testPassphrase);
      
      expect(decrypted.filename).toBe(specialFilename);
    });
  });

  describe('base64 round-trip', () => {
    it('should work with base64 encoding/decoding', async () => {
      // Encrypt
      const encrypted = await encryptText(testText, testPassphrase);
      const base64 = uint8ArrayToBase64(encrypted.data);
      
      // Decode and decrypt
      const encryptedData = base64ToUint8Array(base64);
      const decrypted = await decryptText(encryptedData, testPassphrase);
      
      expect(decrypted).toBe(testText);
    });
  });

  describe('different data types', () => {
    it('should handle JSON data', async () => {
      const jsonData = JSON.stringify({ message: 'Hello', number: 42, array: [1, 2, 3] });
      
      const encrypted = await encryptText(jsonData, testPassphrase);
      const decrypted = await decryptText(encrypted.data, testPassphrase);
      
      expect(decrypted).toBe(jsonData);
      expect(JSON.parse(decrypted)).toEqual({ message: 'Hello', number: 42, array: [1, 2, 3] });
    });

    it('should handle multiline text', async () => {
      const multilineText = `Line 1
Line 2
Line 3 with 世界 characters`;

      const encrypted = await encryptText(multilineText, testPassphrase);
      const decrypted = await decryptText(encrypted.data, testPassphrase);
      
      expect(decrypted).toBe(multilineText);
    });

    it('should handle large text', async () => {
      const largeText = 'A'.repeat(10000) + '世界' + 'B'.repeat(10000);
      
      const encrypted = await encryptText(largeText, testPassphrase);
      const decrypted = await decryptText(encrypted.data, testPassphrase);
      
      expect(decrypted).toBe(largeText);
    });
  });

  describe('error handling', () => {
    it('should detect corrupted data', async () => {
      const encrypted = await encryptText(testText, testPassphrase);
      
      // Corrupt the data
      encrypted.data[0] = 0x00;
      
      await expect(decryptText(encrypted.data, testPassphrase)).rejects.toThrow();
    });

    it('should detect tampered authentication tag', async () => {
      const encrypted = await encryptText(testText, testPassphrase);
      
      // Modify the last byte (likely part of auth tag)
      encrypted.data[encrypted.data.length - 1] ^= 0xFF;
      
      await expect(decryptText(encrypted.data, testPassphrase)).rejects.toThrow();
    });
  });
});
