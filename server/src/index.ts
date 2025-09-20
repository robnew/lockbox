import express from 'express';
import multer from 'multer';
import cors from 'cors';
import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

const app = express();
const PORT = process.env.PORT || 3001;
const STORAGE_DIR = process.env.STORAGE_DIR || './storage';

// Ensure storage directory exists
async function ensureStorageDir() {
  try {
    await fs.mkdir(STORAGE_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create storage directory:', error);
    process.exit(1);
  }
}

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 500 * 1024 * 1024, // 500MB limit
  },
  fileFilter: (req, file, cb) => {
    // Only allow .lbx files
    if (file.originalname.endsWith('.lbx')) {
      cb(null, true);
    } else {
      cb(new Error('Only .lbx files are allowed'));
    }
  }
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '500mb' }));

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Upload encrypted file
app.post('/files', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' });
    }

    // Generate unique ID for the file
    const fileId = crypto.randomUUID();
    
    // Save file to storage
    const filePath = path.join(STORAGE_DIR, `${fileId}.lbx`);
    await fs.writeFile(filePath, req.file.buffer);

    res.json({ 
      id: fileId,
      message: 'File uploaded successfully'
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Download encrypted file
app.get('/files/:id', async (req, res) => {
  try {
    const fileId = req.params.id;
    
    // Validate file ID format
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(fileId)) {
      return res.status(400).json({ error: 'Invalid file ID format' });
    }

    const filePath = path.join(STORAGE_DIR, `${fileId}.lbx`);
    
    try {
      const fileBuffer = await fs.readFile(filePath);
      
      res.set({
        'Content-Type': 'application/octet-stream',
        'Content-Disposition': `attachment; filename="${fileId}.lbx"`,
        'Content-Length': fileBuffer.length.toString()
      });
      
      res.send(fileBuffer);
    } catch (fileError) {
      res.status(404).json({ error: 'File not found' });
    }
  } catch (error) {
    console.error('Download error:', error);
    res.status(500).json({ error: 'Download failed' });
  }
});

// List files (for debugging - remove in production)
app.get('/files', async (req, res) => {
  try {
    const files = await fs.readdir(STORAGE_DIR);
    const fileList = files
      .filter(file => file.endsWith('.lbx'))
      .map(file => ({
        id: file.replace('.lbx', ''),
        filename: file
      }));
    
    res.json({ files: fileList });
  } catch (error) {
    console.error('List files error:', error);
    res.status(500).json({ error: 'Failed to list files' });
  }
});

// Error handling middleware
app.use((error: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Server error:', error);
  
  if (error instanceof multer.MulterError) {
    if (error.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File too large. Maximum size is 500MB.' });
    }
  }
  
  res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// Start server
async function startServer() {
  await ensureStorageDir();
  
  app.listen(PORT, () => {
    console.log(`Lockbox server running on port ${PORT}`);
    console.log(`Storage directory: ${STORAGE_DIR}`);
    console.log(`Health check: http://localhost:${PORT}/health`);
  });
}

startServer().catch(error => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
