import { describe, it, expect } from 'vitest';
import {
  arrayBufferToUint8Array,
  stringToUtf8Bytes,
  utf8BytesToString,
  uint8ArrayToBase64,
  base64ToUint8Array,
  constantTimeEquals,
  randomBytes,
  concatUint8Arrays
} from '../bytes.js';

describe('bytes utilities', () => {
  describe('arrayBufferToUint8Array', () => {
    it('should convert ArrayBuffer to Uint8Array', () => {
      const buffer = new ArrayBuffer(4);
      const view = new Uint8Array(buffer);
      view[0] = 1;
      view[1] = 2;
      view[2] = 3;
      view[3] = 4;

      const result = arrayBufferToUint8Array(buffer);
      expect(result).toBeInstanceOf(Uint8Array);
      expect(result.length).toBe(4);
      expect(result[0]).toBe(1);
      expect(result[1]).toBe(2);
      expect(result[2]).toBe(3);
      expect(result[3]).toBe(4);
    });
  });

  describe('stringToUtf8Bytes', () => {
    it('should convert string to UTF-8 bytes', () => {
      const str = 'Hello, 世界!';
      const bytes = stringToUtf8Bytes(str);
      
      expect(bytes).toBeInstanceOf(Uint8Array);
      expect(bytes.length).toBeGreaterThan(str.length); // UTF-8 encoding can be longer
    });

    it('should handle empty string', () => {
      const bytes = stringToUtf8Bytes('');
      expect(bytes.length).toBe(0);
    });
  });

  describe('utf8BytesToString', () => {
    it('should convert UTF-8 bytes to string', () => {
      const str = 'Hello, 世界!';
      const bytes = stringToUtf8Bytes(str);
      const result = utf8BytesToString(bytes);
      
      expect(result).toBe(str);
    });

    it('should handle empty bytes', () => {
      const bytes = new Uint8Array(0);
      const result = utf8BytesToString(bytes);
      expect(result).toBe('');
    });
  });

  describe('uint8ArrayToBase64', () => {
    it('should convert Uint8Array to base64', () => {
      const bytes = new Uint8Array([72, 101, 108, 108, 111]); // "Hello"
      const base64 = uint8ArrayToBase64(bytes);
      
      expect(base64).toBe('SGVsbG8=');
    });

    it('should handle empty array', () => {
      const bytes = new Uint8Array(0);
      const base64 = uint8ArrayToBase64(bytes);
      expect(base64).toBe('');
    });
  });

  describe('base64ToUint8Array', () => {
    it('should convert base64 to Uint8Array', () => {
      const base64 = 'SGVsbG8='; // "Hello"
      const bytes = base64ToUint8Array(base64);
      
      expect(bytes).toBeInstanceOf(Uint8Array);
      expect(bytes.length).toBe(5);
      expect(bytes[0]).toBe(72);
      expect(bytes[1]).toBe(101);
      expect(bytes[2]).toBe(108);
      expect(bytes[3]).toBe(108);
      expect(bytes[4]).toBe(111);
    });

    it('should handle empty base64', () => {
      const bytes = base64ToUint8Array('');
      expect(bytes.length).toBe(0);
    });
  });

  describe('constantTimeEquals', () => {
    it('should return true for equal arrays', () => {
      const a = new Uint8Array([1, 2, 3, 4]);
      const b = new Uint8Array([1, 2, 3, 4]);
      
      expect(constantTimeEquals(a, b)).toBe(true);
    });

    it('should return false for different arrays', () => {
      const a = new Uint8Array([1, 2, 3, 4]);
      const b = new Uint8Array([1, 2, 3, 5]);
      
      expect(constantTimeEquals(a, b)).toBe(false);
    });

    it('should return false for arrays of different lengths', () => {
      const a = new Uint8Array([1, 2, 3]);
      const b = new Uint8Array([1, 2, 3, 4]);
      
      expect(constantTimeEquals(a, b)).toBe(false);
    });
  });

  describe('randomBytes', () => {
    it('should generate random bytes of specified length', () => {
      const bytes = randomBytes(16);
      
      expect(bytes).toBeInstanceOf(Uint8Array);
      expect(bytes.length).toBe(16);
    });

    it('should generate different bytes on multiple calls', () => {
      const bytes1 = randomBytes(16);
      const bytes2 = randomBytes(16);
      
      expect(constantTimeEquals(bytes1, bytes2)).toBe(false);
    });
  });

  describe('concatUint8Arrays', () => {
    it('should concatenate multiple arrays', () => {
      const a = new Uint8Array([1, 2]);
      const b = new Uint8Array([3, 4]);
      const c = new Uint8Array([5]);
      
      const result = concatUint8Arrays(a, b, c);
      
      expect(result.length).toBe(5);
      expect(result[0]).toBe(1);
      expect(result[1]).toBe(2);
      expect(result[2]).toBe(3);
      expect(result[3]).toBe(4);
      expect(result[4]).toBe(5);
    });

    it('should handle empty arrays', () => {
      const a = new Uint8Array([1, 2]);
      const b = new Uint8Array(0);
      const c = new Uint8Array([3]);
      
      const result = concatUint8Arrays(a, b, c);
      
      expect(result.length).toBe(3);
      expect(result[0]).toBe(1);
      expect(result[1]).toBe(2);
      expect(result[2]).toBe(3);
    });
  });
});
