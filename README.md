# Lockbox 🔐

A client-first encrypt/decrypt web application built with React, TypeScript, and Web Crypto API. Lockbox provides secure encryption for both text and files with zero-knowledge architecture - your data and passphrases never leave your browser.

## ✨ Features

- **Client-side encryption**: All encryption/decryption happens in your browser
- **Zero-knowledge**: Passphrases and data never transmitted to servers
- **Strong cryptography**: AES-GCM 256-bit encryption with Argon2id key derivation
- **File support**: Encrypt any file type up to 500MB
- **Modern UI**: Clean, responsive interface with dark mode
- **Drag & drop**: Easy file upload with drag and drop support
- **Base64 export**: Share encrypted data as base64 text
- **Cross-platform**: Works on desktop and mobile browsers

## 🔒 Security Features

- **AES-GCM 256**: Industry-standard authenticated encryption
- **Argon2id**: Memory-hard key derivation function (recommended)
- **PBKDF2**: Alternative key derivation with 310,000 iterations
- **Random salts**: Unique salt per encryption (16 bytes)
- **Random IVs**: Unique initialization vector per encryption (12 bytes)
- **Authentication tags**: Built-in tamper detection
- **Constant-time comparisons**: Side-channel attack protection
- **CSP headers**: Content Security Policy protection

## 🚀 Quick Start

### Development

```bash
# Clone the repository
git clone <repository-url>
cd lockbox

# Install dependencies
npm install

# Start development server
npm run dev

# Open http://localhost:5173 in your browser
```

### Production with Docker

```bash
# Build and run with Docker Compose
docker-compose up --build

# Access the application at http://localhost:3000
```

### Manual Production Build

```bash
# Build the application
npm run build

# Preview the build
npm run preview
```

## 📁 Project Structure

```
lockbox/
├── src/
│   ├── crypto/           # Core encryption modules
│   │   ├── bytes.ts      # Binary data utilities
│   │   ├── header.ts     # File format header handling
│   │   ├── deriveKey.ts  # Key derivation (Argon2id/PBKDF2)
│   │   ├── encrypt.ts    # Encryption functions
│   │   └── decrypt.ts    # Decryption functions
│   ├── components/       # React components
│   │   ├── EncryptCard.tsx
│   │   ├── DecryptCard.tsx
│   │   ├── DropZone.tsx
│   │   └── PasswordField.tsx
│   ├── pages/
│   │   └── Home.tsx      # Main application page
│   ├── App.tsx           # Root component
│   └── main.tsx          # Application entry point
├── tests/                # End-to-end tests
├── Dockerfile.client     # Client Docker configuration
├── docker-compose.yml    # Multi-service setup
└── README.md
```

## 🔧 API Reference

### Core Crypto Functions

#### `encryptText(text: string, passphrase: string, options?: EncryptionOptions)`
Encrypts a text string using AES-GCM encryption.

#### `encryptFile(data: Uint8Array, filename: string, passphrase: string, options?: EncryptionOptions)`
Encrypts file data with metadata preservation.

#### `decryptText(encryptedData: Uint8Array, passphrase: string)`
Decrypts encrypted data back to text string.

#### `decryptFile(encryptedData: Uint8Array, passphrase: string)`
Decrypts encrypted data back to file with original filename.

### File Format

Lockbox uses a custom binary format with the following structure:

```
Header (40+ bytes):
- 4B magic: "LOCK" (0x4C4F434B)
- 1B version: 0x01
- 1B KDF type: 0x01 (Argon2id) | 0x02 (PBKDF2)
- 2B reserved: 0x0000
- 16B salt
- 12B IV/nonce
- 4B filename length (big-endian)
- N bytes filename (UTF-8, optional)
- N bytes ciphertext (includes GCM auth tag)
```

## 🧪 Testing

```bash
# Run unit tests
npm test

# Run tests with UI
npm run test:ui

# Run end-to-end tests
npm run test:e2e

# Run all tests
npm run test && npm run test:e2e
```

## 🔐 Threat Model

### ✅ Protected Against

- **Data interception**: All encryption happens client-side
- **Server compromise**: No sensitive data stored server-side
- **Timing attacks**: Constant-time comparisons for sensitive operations
- **Tampering**: Authentication tags detect data modification
- **Key reuse**: Unique salt and IV per encryption
- **Side-channel attacks**: Argon2id provides memory-hard protection

### ⚠️ User Responsibilities

- **Passphrase security**: Use strong, unique passphrases
- **Device security**: Ensure your device is not compromised
- **File backup**: Keep encrypted files in multiple secure locations
- **Browser security**: Use up-to-date, secure browsers only

### 🚫 Not Protected Against

- **Keyloggers**: Malware that captures keystrokes
- **Screen recording**: Malware that captures screen content
- **Memory dumps**: Post-encryption memory analysis
- **Social engineering**: Tricking users into revealing passphrases

## 🌐 Browser Compatibility

- **Chrome**: 60+ (Web Crypto API support)
- **Firefox**: 55+ (Web Crypto API support)
- **Safari**: 11+ (Web Crypto API support)
- **Edge**: 79+ (Web Crypto API support)

### Required Features

- Web Crypto API (`crypto.subtle`)
- ES2020 features (BigInt, optional chaining)
- File API
- Clipboard API (optional)

## 📊 Performance

- **Text encryption**: < 100ms for typical messages
- **File encryption**: ~10MB/s for large files
- **Memory usage**: Scales with file size (up to 500MB limit)
- **Bundle size**: ~200KB gzipped

## 🔧 Configuration

### Argon2id Parameters (Default)

```typescript
{
  memory: 64 * 1024 * 1024,  // 64 MB
  iterations: 3,
  parallelism: 1,
  hashLength: 32              // 256 bits
}
```

### PBKDF2 Parameters (Default)

```typescript
{
  iterations: 310000,
  hashLength: 32              // 256 bits
}
```

## 🛠️ Development

### Prerequisites

- Node.js 18+
- npm or yarn
- Modern browser with Web Crypto API

### Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint
- `npm run test` - Run unit tests
- `npm run test:e2e` - Run E2E tests

### Adding New Features

1. **Crypto modules**: Add new functions to `src/crypto/`
2. **Components**: Add React components to `src/components/`
3. **Tests**: Add tests to `src/crypto/__tests__/` or `tests/`
4. **Documentation**: Update this README

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## ⚠️ Disclaimer

This software is provided "as is" without warranty. While we strive for security, cryptography is complex and this tool should be evaluated for your specific use case. Always keep backups of important data and use strong passphrases.

## 🔗 Links

- [Web Crypto API Documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API)
- [Argon2 Specification](https://github.com/P-H-C/phc-winner-argon2)
- [AES-GCM Specification](https://tools.ietf.org/html/rfc5288)
- [Security Best Practices](https://cheatsheetseries.owasp.org/)

---

**Remember**: Your security is only as strong as your passphrase. Choose wisely! 🔐
