import path from 'path';
import { Request, Response } from 'express';
import { FileService } from '../services/fileService';

export class FileController {
  private fileService: FileService;

  constructor() {
    this.fileService = new FileService();
  }

  async uploadFile(req: Request, res: Response): Promise<void> {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          message: 'No file provided'
        });
        return;
      }

      const subfolder = req.params.folder || '';
      const fileInfo = await this.fileService.saveFile(req, subfolder);
      const publicUrl = this.fileService.getPublicUrl(fileInfo.filename, subfolder);

      res.json({
        success: true,
        message: 'File uploaded successfully',
        data: {
          filename: fileInfo.filename,
          originalName: fileInfo.originalName,
          mimetype: fileInfo.mimetype,
          size: fileInfo.size,
          url: publicUrl
        }
      });
    } catch (error) {
      console.error('Upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to upload file'
      });
    }
  }

  async deleteFile(req: Request, res: Response): Promise<void> {
    try {
      const { filename, folder } = req.params;
      const filePath = path.join(
        this.fileService['uploadDir'], 
        folder || '', 
        filename
      );

      await this.fileService.deleteFile(filePath);

      res.json({
        success: true,
        message: 'File deleted successfully'
      });
    } catch (error) {
      console.error('Delete error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to delete file'
      });
    }
  }

  async serveFile(req: Request, res: Response): Promise<void> {
    try {
      const { filename, folder } = req.params;
      console.log('Serving file:', { filename, folder });
      
      const filePath = path.join(
        "public", 
        folder || '', 
        filename
      );

      const stream = await this.fileService.getFileStream(filePath);
      
      // Set appropriate headers based on file extension
      this.setFileHeaders(res, filename);
      
      stream.pipe(res);
    } catch (error) {
      console.error('Serve file error:', error);
      res.status(404).json({
        success: false,
        message: 'File not found'
      });
    }
  }

  async getImages(req: Request, res: Response): Promise<void> {
    try {
      const folderParam = req.query.folder;
      const recursiveParam = req.query.recursive;
      
      const folder = typeof folderParam === 'string' ? folderParam : '';
      const recursive = recursiveParam === 'false';

      const images = await this.fileService.getAllImages(folder, recursive);
      
      res.json({
        success: true,
        data: images
      });
      
    } catch (error) {
      console.error('Get images error:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      
      if (errorMessage.includes('not found')) {
        res.status(404).json({
          success: false,
          message: errorMessage
        });
      } else {
        res.status(500).json({
          success: false,
          message: 'Error reading images directory',
          error: errorMessage
        });
      }
    }
  }

  private setFileHeaders(res: Response, filename: string): void {
    if (filename.endsWith('.png')) {
      res.setHeader('Content-Type', 'image/png');
    } else if (filename.endsWith('.jpg') || filename.endsWith('.jpeg')) {
      res.setHeader('Content-Type', 'image/jpeg');
    } else if (filename.endsWith('.webp')) {
      res.setHeader('Content-Type', 'image/webp');
    } else if (filename.endsWith('.gif')) {
      res.setHeader('Content-Type', 'image/gif');
    } else if (filename.endsWith('.svg')) {
      res.setHeader('Content-Type', 'image/svg+xml');
    }
    
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.setHeader('X-Content-Type-Options', 'nosniff');
  }
}