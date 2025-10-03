import fs from 'fs/promises';
import path from 'path';
import { Request } from 'express';
import { createReadStream, ReadStream } from 'fs';

export interface FileInfo {
  filename: string;
  originalName: string;
  mimetype: string;
  size: number;
  path: string;
}

export class FileService {
  private readonly uploadDir: string;
  private readonly imageExtensions = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.svg', '.bmp', '.tiff', '.avif']);

  constructor(uploadDir: string = 'public/uploads') {
    this.uploadDir = uploadDir;
    this.ensureUploadDirExists();
  }

  private async ensureUploadDirExists(): Promise<void> {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }
  }

  async saveFile(req: Request, subfolder: string = ''): Promise<FileInfo> {
    if (!req.file) {
      throw new Error('No file uploaded');
    }

    const uploadPath = path.join(this.uploadDir, subfolder);
    await this.ensureDirectoryExists(uploadPath);

    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1E9)}`;
    const fileExtension = path.extname(req.file.originalname);
    const baseName = path.basename(req.file.originalname, fileExtension)
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-');
    
    const filename = `${baseName}-${uniqueSuffix}${fileExtension}`;
    const filePath = path.join(uploadPath, filename);

    // Move the file from temp location to permanent location
    await fs.rename(req.file.path, filePath);

    return {
      filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size,
      path: filePath
    };
  }

  async deleteFile(filePath: string): Promise<void> {
    try {
      await fs.unlink(filePath);
    } catch (error) {
      console.warn(`Failed to delete file: ${filePath}`, error);
    }
  }

  getPublicUrl(filename: string, subfolder: string = ''): string {
    const folderPath = subfolder ? `/${subfolder}` : '';
    return `/public/uploads${folderPath}/${filename}`;
  }

  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch {
      await fs.mkdir(dirPath, { recursive: true });
    }
  }

  async getFileStream(filePath: string): Promise<ReadStream> {
    try {
      await fs.access(filePath);
      return createReadStream(filePath);
    } catch (error) {
      throw new Error('File not found');
    }
  }

  async getAllImages(baseFolder: string = '', recursive: boolean = false): Promise<string[]> {
    const imagesFolder = path.join(process.cwd(), 'public', baseFolder);
    
    try {
      await fs.access(imagesFolder);
    } catch (error) {
      throw new Error(`Images folder '${baseFolder}' not found`);
    }

    const scanDirectory = async (dir: string, relativePath: string = ''): Promise<string[]> => {
      let images: string[] = [];
      
      try {
        const items = await fs.readdir(dir);
        
        for (const item of items) {
          const fullPath = path.join(dir, item);
          const itemRelativePath = path.join(relativePath, item);
          
          try {
            const stat = await fs.stat(fullPath);
            
            if (stat.isDirectory() && recursive) {
              const subDirImages = await scanDirectory(fullPath, itemRelativePath);
              images = images.concat(subDirImages);
            } else if (stat.isFile()) {
              const ext = path.extname(item).toLowerCase();
              if (this.imageExtensions.has(ext)) {
                const finalPath = baseFolder ? 
                  path.join(baseFolder, itemRelativePath) : itemRelativePath;
                images.push(`/media/${finalPath.replace(/\\/g, '/')}`);
              }
            }
          } catch (error) {
            console.warn(`Cannot access ${fullPath}:`, error);
          }
        }
      } catch (error) {
        console.error(`Error reading directory ${dir}:`, error);
      }
      
      return images;
    };

    const images = await scanDirectory(imagesFolder);
    return images.sort();
  }

  getContentType(filename: string): string {
    const ext = path.extname(filename).toLowerCase();
    
    const contentTypes: { [key: string]: string } = {
      '.png': 'image/png',
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.gif': 'image/gif',
      '.svg': 'image/svg+xml',
      '.bmp': 'image/bmp',
      '.tiff': 'image/tiff',
      '.avif': 'image/avif'
    };

    return contentTypes[ext] || 'application/octet-stream';
  }
}
