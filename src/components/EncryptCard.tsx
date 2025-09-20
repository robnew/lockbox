import { useState, useCallback } from 'react';
import { PasswordField } from './PasswordField.js';
import { DropZone } from './DropZone.js';
import { encryptText, encryptFile } from '../crypto/encrypt.js';
import { uint8ArrayToBase64, downloadBytes, copyToClipboard, fileToUint8Array } from '../crypto/bytes.js';
import { KdfType } from '../crypto/header.js';
import toast from 'react-hot-toast';

type EncryptMode = 'text' | 'file';

export function EncryptCard() {
  const [mode, setMode] = useState<EncryptMode>('text');
  const [text, setText] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [kdfType, setKdfType] = useState<KdfType>(KdfType.ARGON2ID);
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [encryptedResult, setEncryptedResult] = useState<string | null>(null);

  const handleFileDrop = useCallback((files: File[]) => {
    if (files.length > 0) {
      setSelectedFile(files[0]);
      setEncryptedResult(null);
    }
  }, []);

  const handleEncrypt = useCallback(async () => {
    if (!passphrase) {
      toast.error('Please enter a passphrase');
      return;
    }

    if (mode === 'text' && !text.trim()) {
      toast.error('Please enter text to encrypt');
      return;
    }

    if (mode === 'file' && !selectedFile) {
      toast.error('Please select a file to encrypt');
      return;
    }

    setIsEncrypting(true);
    setEncryptedResult(null);

    try {
      if (mode === 'text') {
        const result = await encryptText(text, passphrase, { kdf: kdfType });
        const base64 = uint8ArrayToBase64(result.data);
        setEncryptedResult(base64);
        toast.success('Text encrypted successfully');
      } else if (selectedFile) {
        const fileData = await fileToUint8Array(selectedFile);
        const result = await encryptFile(fileData, selectedFile.name, passphrase, { kdf: kdfType });
        
        // Download the encrypted file
        downloadBytes(result.data, `${selectedFile.name}.lbx`);
        toast.success('File encrypted and downloaded');
      }
    } catch (error) {
      console.error('Encryption error:', error);
      toast.error(error instanceof Error ? error.message : 'Encryption failed');
    } finally {
      setIsEncrypting(false);
    }
  }, [mode, text, selectedFile, passphrase, kdfType]);

  const handleCopyResult = useCallback(async () => {
    if (encryptedResult) {
      try {
        await copyToClipboard(encryptedResult);
        toast.success('Copied to clipboard');
      } catch (error) {
        toast.error('Failed to copy to clipboard');
      }
    }
  }, [encryptedResult]);

  const handleDownloadResult = useCallback(() => {
    if (encryptedResult) {
      const bytes = new TextEncoder().encode(encryptedResult);
      const blob = new Blob([bytes], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'encrypted.txt';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Encrypted text downloaded');
    }
  }, [encryptedResult]);

  const resetForm = useCallback(() => {
    setText('');
    setSelectedFile(null);
    setPassphrase('');
    setEncryptedResult(null);
  }, []);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Encrypt
        </h2>
        <button
          onClick={resetForm}
          className="text-sm text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
        >
          Clear
        </button>
      </div>

      {/* Mode Selection */}
      <div className="flex space-x-1 mb-6 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
        <button
          onClick={() => setMode('text')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            mode === 'text'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Text
        </button>
        <button
          onClick={() => setMode('file')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            mode === 'file'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          File
        </button>
      </div>

      {/* Input Section */}
      {mode === 'text' ? (
        <div className="mb-6">
          <label htmlFor="text-input" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Text to encrypt
          </label>
          <textarea
            id="text-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Enter the text you want to encrypt..."
            className="w-full h-32 px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-400 resize-none"
          />
        </div>
      ) : (
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            File to encrypt
          </label>
          <DropZone
            onDrop={handleFileDrop}
            accept="*/*"
            multiple={false}
            className="min-h-[120px]"
          >
            {selectedFile ? (
              <div className="space-y-2">
                <svg className="mx-auto h-8 w-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  <span className="font-medium">{selectedFile.name}</span>
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-500">
                  {(selectedFile.size / 1024).toFixed(1)} KB
                </p>
              </div>
            ) : (
              <div>
                <svg className="mx-auto h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Select a file to encrypt
                </p>
              </div>
            )}
          </DropZone>
        </div>
      )}

      {/* Passphrase */}
      <div className="mb-6">
        <PasswordField
          value={passphrase}
          onChange={setPassphrase}
          placeholder="Enter your passphrase"
          required
        />
      </div>

      {/* KDF Selection */}
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
          Key Derivation
        </label>
        <div className="flex space-x-1 bg-gray-100 dark:bg-gray-700 rounded-lg p-1">
          <button
            onClick={() => setKdfType(KdfType.ARGON2ID)}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              kdfType === KdfType.ARGON2ID
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            Argon2id (Recommended)
          </button>
          <button
            onClick={() => setKdfType(KdfType.PBKDF2)}
            className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
              kdfType === KdfType.PBKDF2
                ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            PBKDF2
          </button>
        </div>
        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
          Argon2id is more secure against side-channel attacks
        </p>
      </div>

      {/* Encrypt Button */}
      <button
        onClick={handleEncrypt}
        disabled={isEncrypting || !passphrase || (mode === 'text' && !text.trim()) || (mode === 'file' && !selectedFile)}
        className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isEncrypting ? (
          <div className="flex items-center justify-center">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Encrypting...
          </div>
        ) : (
          `Encrypt ${mode === 'text' ? 'Text' : 'File'}`
        )}
      </button>

      {/* Results */}
      {encryptedResult && (
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
            Encrypted Text (Base64)
          </h3>
          <div className="space-y-3">
            <textarea
              value={encryptedResult}
              readOnly
              className="w-full h-32 px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 resize-none"
            />
            <div className="flex space-x-2">
              <button
                onClick={handleCopyResult}
                className="btn-secondary flex-1"
              >
                Copy
              </button>
              <button
                onClick={handleDownloadResult}
                className="btn-secondary flex-1"
              >
                Download .txt
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
