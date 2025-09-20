import { useState, useCallback } from 'react';
import { PasswordField } from './PasswordField.js';
import { DropZone } from './DropZone.js';
import { decryptText, decryptFile, validateEncryptedData, getEncryptedDataMetadata } from '../crypto/decrypt.js';
import { base64ToUint8Array, downloadBytes } from '../crypto/bytes.js';
import { KdfType } from '../crypto/header.js';
import toast from 'react-hot-toast';

type DecryptMode = 'base64' | 'file';

export function DecryptCard() {
  const [mode, setMode] = useState<DecryptMode>('base64');
  const [base64Input, setBase64Input] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [passphrase, setPassphrase] = useState('');
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [decryptedResult, setDecryptedResult] = useState<{
    text?: string;
    file?: { data: Uint8Array; filename: string };
    isText: boolean;
  } | null>(null);
  const [fileMetadata, setFileMetadata] = useState<{
    kdf: KdfType;
    originalFilename?: string;
  } | null>(null);

  const handleFileDrop = useCallback((files: File[]) => {
    if (files.length > 0) {
      setSelectedFile(files[0]);
      setDecryptedResult(null);
      setFileMetadata(null);

      // Try to read metadata from the file
      if (files[0].name.endsWith('.lbx')) {
        files[0].arrayBuffer().then(buffer => {
          try {
            const data = new Uint8Array(buffer);
            const validation = validateEncryptedData(data);
            if (validation.valid) {
              const metadata = getEncryptedDataMetadata(data);
              setFileMetadata({
                kdf: metadata.kdf,
                originalFilename: metadata.originalFilename
              });
            }
          } catch (error) {
            // Ignore metadata reading errors
          }
        });
      }
    }
  }, []);

  const handleDecrypt = useCallback(async () => {
    if (!passphrase) {
      toast.error('Please enter a passphrase');
      return;
    }

    if (mode === 'base64' && !base64Input.trim()) {
      toast.error('Please enter encrypted text');
      return;
    }

    if (mode === 'file' && !selectedFile) {
      toast.error('Please select a file to decrypt');
      return;
    }

    setIsDecrypting(true);
    setDecryptedResult(null);

    try {
      let encryptedData: Uint8Array;

      if (mode === 'base64') {
        try {
          encryptedData = base64ToUint8Array(base64Input.trim());
        } catch (error) {
          throw new Error('Invalid base64 format');
        }
      } else if (selectedFile) {
        const arrayBuffer = await selectedFile.arrayBuffer();
        encryptedData = new Uint8Array(arrayBuffer);
      } else {
        throw new Error('No data to decrypt');
      }

      // Validate encrypted data
      const validation = validateEncryptedData(encryptedData);
      if (!validation.valid) {
        throw new Error(validation.error || 'Invalid encrypted data format');
      }

      // Try to decrypt as text first, then as file
      try {
        const textResult = await decryptText(encryptedData, passphrase);
        setDecryptedResult({ text: textResult, isText: true });
        toast.success('Text decrypted successfully');
      } catch (textError) {
        // If text decryption fails, try as file
        const fileResult = await decryptFile(encryptedData, passphrase);
        setDecryptedResult({ file: fileResult, isText: false });
        toast.success('File decrypted successfully');
      }
    } catch (error) {
      console.error('Decryption error:', error);
      toast.error(error instanceof Error ? error.message : 'Decryption failed');
    } finally {
      setIsDecrypting(false);
    }
  }, [mode, base64Input, selectedFile, passphrase]);

  const handleDownloadDecryptedFile = useCallback(() => {
    if (decryptedResult && !decryptedResult.isText && decryptedResult.file) {
      downloadBytes(decryptedResult.file.data, decryptedResult.file.filename);
      toast.success('File downloaded');
    }
  }, [decryptedResult]);

  const handleCopyDecryptedText = useCallback(async () => {
    if (decryptedResult && decryptedResult.isText && decryptedResult.text) {
      try {
        await navigator.clipboard.writeText(decryptedResult.text);
        toast.success('Text copied to clipboard');
      } catch (error) {
        toast.error('Failed to copy to clipboard');
      }
    }
  }, [decryptedResult]);

  const resetForm = useCallback(() => {
    setBase64Input('');
    setSelectedFile(null);
    setPassphrase('');
    setDecryptedResult(null);
    setFileMetadata(null);
  }, []);

  return (
    <div className="card p-6">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
          Decrypt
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
          onClick={() => setMode('base64')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            mode === 'base64'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          Base64 Text
        </button>
        <button
          onClick={() => setMode('file')}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-colors ${
            mode === 'file'
              ? 'bg-white dark:bg-gray-800 text-gray-900 dark:text-white shadow-sm'
              : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
          }`}
        >
          .lbx File
        </button>
      </div>

      {/* Input Section */}
      {mode === 'base64' ? (
        <div className="mb-6">
          <label htmlFor="base64-input" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Encrypted text (Base64)
          </label>
          <textarea
            id="base64-input"
            value={base64Input}
            onChange={(e) => setBase64Input(e.target.value)}
            placeholder="Paste the encrypted base64 text here..."
            className="w-full h-32 px-3 py-2 border border-gray-300 rounded-lg bg-white text-gray-900 placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 dark:placeholder-gray-400 resize-none font-mono text-sm"
          />
        </div>
      ) : (
        <div className="mb-6">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
            Encrypted file (.lbx)
          </label>
          <DropZone
            onDrop={handleFileDrop}
            accept=".lbx"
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
                {fileMetadata && (
                  <div className="text-xs text-gray-500 dark:text-gray-500">
                    <p>KDF: {fileMetadata.kdf === KdfType.ARGON2ID ? 'Argon2id' : 'PBKDF2'}</p>
                    {fileMetadata.originalFilename && (
                      <p>Original: {fileMetadata.originalFilename}</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div>
                <svg className="mx-auto h-8 w-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                  Select a .lbx file to decrypt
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
          showStrength={false}
        />
      </div>

      {/* Decrypt Button */}
      <button
        onClick={handleDecrypt}
        disabled={isDecrypting || !passphrase || (mode === 'base64' && !base64Input.trim()) || (mode === 'file' && !selectedFile)}
        className="btn-primary w-full disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDecrypting ? (
          <div className="flex items-center justify-center">
            <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Decrypting...
          </div>
        ) : (
          'Decrypt'
        )}
      </button>

      {/* Results */}
      {decryptedResult && (
        <div className="mt-6 p-4 bg-gray-50 dark:bg-gray-700 rounded-lg">
          {decryptedResult.isText ? (
            <>
              <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Decrypted Text
              </h3>
              <div className="space-y-3">
                <div className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-600">
                  <pre className="whitespace-pre-wrap text-sm text-gray-900 dark:text-gray-100 font-mono">
                    {decryptedResult.text}
                  </pre>
                </div>
                <button
                  onClick={handleCopyDecryptedText}
                  className="btn-secondary w-full"
                >
                  Copy Text
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="text-sm font-medium text-gray-900 dark:text-white mb-2">
                Decrypted File
              </h3>
              <div className="space-y-3">
                <div className="p-3 bg-white dark:bg-gray-800 rounded border border-gray-200 dark:border-gray-600">
                  <div className="flex items-center space-x-2">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    <span className="text-sm text-gray-900 dark:text-gray-100">
                      {decryptedResult.file?.filename}
                    </span>
                    <span className="text-xs text-gray-500 dark:text-gray-500">
                      ({(decryptedResult.file?.data.length || 0 / 1024).toFixed(1)} KB)
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleDownloadDecryptedFile}
                  className="btn-secondary w-full"
                >
                  Download File
                </button>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
