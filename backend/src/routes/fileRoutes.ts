import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import { FileController } from '../controllers/fileController';

const router = Router();
const fileController = new FileController();

// Configure multer for memory storage (or use disk storage if preferred)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = /jpeg|jpg|png|gif|svg|webp/;
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = allowedTypes.test(file.mimetype);

    if (mimetype && extname) {
      cb(null, true);
    } else {
      cb(new Error('Error: Only image files are allowed!'));
    }
  }
});

// Upload file to specific folder
router.post('/upload/:folder?', upload.single('file'), (req, res) => {
  fileController.uploadFile(req, res);
});

// Delete file
router.delete('/:folder?/:filename', fileController.deleteFile.bind(fileController))

// GET /api/media/:folder?/:filename - Serve file through API
router.get('/media/:folder*/:filename', fileController.serveFile.bind(fileController));

// Get all images API endpoint
router.get('/images', fileController.getImages.bind(fileController));


export default router;