import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { config } from '../config.js';
import { HttpError } from './http.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// server/uploads  (files are served at  http://localhost:5000/uploads/...)
export const UPLOAD_ROOT = path.resolve(here, '../../uploads');

const MIME = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  psd: 'image/vnd.adobe.photoshop',
  ai: 'application/postscript',
  eps: 'application/postscript',
  cdr: 'application/vnd.corel-draw',
};
export const ALLOWED_EXT = new Set(Object.keys(MIME));
// Shown in the browser (everything else is offered as a download)
export const VIEWABLE = /\.(png|jpe?g|gif|webp|pdf)$/i;

export const mimeFromName = (name) => MIME[path.extname(String(name)).slice(1).toLowerCase()] || 'application/octet-stream';

// Files are kept in memory first, so a database error never leaves a half-saved upload behind.
export const uploadMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadMb * 1024 * 1024, files: 1 },
});

// Throws a friendly error if the upload is missing or not an allowed type
export function checkUpload(file, missingMessage) {
  if (!file) throw new HttpError(400, missingMessage);
  const ext = path.extname(file.originalname).slice(1).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    throw new HttpError(400, `That file type is not allowed. Use: ${[...ALLOWED_EXT].join(', ')}.`);
  }
  return file;
}

// "My Logo (final).PNG" -> "My-Logo-final.png"  (safe to use in a file name and URL)
export function safeFileName(original) {
  const ext = path.extname(original).toLowerCase();
  const base = path.basename(original, path.extname(original)).replace(/[^A-Za-z0-9_-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return `${base || 'file'}${ext}`;
}

export const randomTag = () => crypto.randomBytes(4).toString('hex');

// Saves a file under uploads/<subdir>/ and returns the path stored in the database ("uploads/designs/x.png")
export async function saveUpload(subdir, fileName, buffer) {
  const dir = path.join(UPLOAD_ROOT, subdir);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(path.join(dir, fileName), buffer);
  return `uploads/${subdir}/${fileName}`;
}

// Best-effort delete of a stored file (only inside the uploads folder)
export async function removeUpload(relPath) {
  if (!relPath) return;
  const full = path.resolve(UPLOAD_ROOT, String(relPath).replace(/^uploads[\\/]/, ''));
  if (!full.startsWith(UPLOAD_ROOT + path.sep)) return;
  try {
    await fs.unlink(full);
  } catch {
    /* already gone */
  }
}

export const baseUrl = (req) => `${req.protocol}://${req.get('host')}`;

// "order12_v2_ab12cd34_logo.png" -> "logo.png" ; names without our prefix are shown as they are
export const displayFileName = (relPath) =>
  path.basename(String(relPath || '')).replace(/^order\d+_(v\d+_)?[0-9a-f]{8}_/, '');
