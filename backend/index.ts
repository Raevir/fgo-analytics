import cors from 'cors';
import express from 'express';
import fs from 'fs';
import helmet from 'helmet';
import path from 'path';
import compression from 'compression';
import routes from './src/routes'
import { Request, Response } from 'express';

const app = express();
const PORT = process.env.PORT || 40000;

// Middleware
app.use(helmet()); // Security headers
app.use(compression()); // Enable gzip compression - add this line
app.use(cors()); // Enable CORS
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Request logging middleware
app.use((req, _res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({
    status: 'OK',
    timestamp: new Date().toISOString(),
    uptime: process.uptime()
  });
});

// Static 
app.use('/media', express.static(path.join('public'), {
  dotfiles: 'deny',
  index: false,
  maxAge: '7d',
  etag: true,
  lastModified: true,
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (filePath.endsWith('.webp')) {
      res.setHeader('Content-Type', 'image/webp');
    } else if (filePath.endsWith('.gif')) {
      res.setHeader('Content-Type', 'image/gif');
    } else if (filePath.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml');
    } else if (filePath.endsWith('.json')) {
      res.setHeader('Content-Type', 'application/json');
    }
    
    // More aggressive caching for static assets
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
  }
}));

app.get('/media/images', (req: Request, res: Response) => {
  try {
    const folderParam = req.query.folder;
    const imagesSubfolder = typeof folderParam === 'string' ? folderParam : '';

    const imagesFolder = path.join(process.cwd(), 'public', imagesSubfolder);

    if (!fs.existsSync(imagesFolder)) {
      return res.status(404).json({
        success: false,
        message: `Images folder '${imagesSubfolder}' not found`
      });
    }

    const stat = fs.statSync(imagesFolder);
    if (!stat.isDirectory()) {
      return res.status(400).json({
        success: false,
        message: `Path '${imagesSubfolder}' is not a directory`
      });
    }

    const imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.tiff', '.avif']);

    const items = fs.readdirSync(imagesFolder);
    const images: string[] = [];

    for (const item of items) {
      const filePath = path.join(imagesFolder, item);

      try {
        const fileStat = fs.statSync(filePath);

        if (fileStat.isDirectory()) {
          continue;
        }

        const ext = path.extname(item).toLowerCase();
        if (imageExtensions.has(ext)) {
          const relativePath = imagesSubfolder ? path.join(imagesSubfolder, item) : item;
          images.push(`/media/${relativePath.replace(/\\/g, '/')}`);
        }
      } catch (error) {
        console.warn(`Cannot access ${filePath}:`, (error as Error).message);
        continue;
      }
    }

    images.sort();

    return res.json({
      success: true,
      data: images
    });

  } catch (error) {
    console.error('Error in /media/images:', error);
    return res.status(500).json({
      success: false,
      message: 'Error reading images directory',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// API routes
app.use('/api', routes);

// 404 handler
app.use('*', (_req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found'
  });
});

// Error handling middleware
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Unhandled error:', err);

  res.status(500).json({
    success: false,
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`🚀 FGO Analytics Backend Server running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(`🔗 API Base:     http://localhost:${PORT}/api`);
  console.log(`🖼️  Image Server: http://localhost:${PORT}/public`);
});

export default app;
