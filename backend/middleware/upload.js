/**
 * middleware/upload.js — Multer configuration for Farmer profile picture uploads.
 */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const multer = require('multer');

const UPLOAD_ROOT = path.resolve(__dirname, '..', 'uploads');
const PROFILE_UPLOAD_DIR = path.join(UPLOAD_ROOT, 'profiles');

fs.mkdirSync(PROFILE_UPLOAD_DIR, { recursive: true });

const ALLOWED_MIME_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
]);

const MAX_FILE_SIZE_BYTES = 3 * 1024 * 1024; // 3 MB

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, PROFILE_UPLOAD_DIR);
  },
  filename(req, file, cb) {
    const ext = ALLOWED_MIME_TYPES.get(file.mimetype) || '.jpg';
    const userPart = req.user?._id ? req.user._id.toString() : 'farmer';
    const randomPart = crypto.randomBytes(6).toString('hex');
    cb(null, `farmer-${userPart}-${Date.now()}-${randomPart}${ext}`);
  },
});

function fileFilter(_req, file, cb) {
  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    const err = new Error('Only JPG, PNG, WEBP, or GIF image files are allowed.');
    err.status = 400;
    return cb(err, false);
  }
  return cb(null, true);
}

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
  },
});

function handleSingleProfilePicture(req, res, next) {
  const uploader = upload.single('profilePicture');
  uploader(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({
          message: 'Profile picture must be 3 MB or smaller.',
        });
      }
      return res.status(400).json({
        message: err.message || 'Invalid file upload.',
      });
    }
    return res.status(err.status || 400).json({
      message: err.message || 'Unable to process uploaded image.',
    });
  });
}

function handleOptionalProfilePicture(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }
  return handleSingleProfilePicture(req, res, next);
}

function removeUploadedProfileFile(profilePictureUrl) {
  if (!profilePictureUrl || typeof profilePictureUrl !== 'string') return;
  if (!profilePictureUrl.startsWith('/uploads/profiles/')) return;

  const filename = path.basename(profilePictureUrl);
  if (!filename) return;

  const targetPath = path.resolve(PROFILE_UPLOAD_DIR, filename);
  if (!targetPath.startsWith(PROFILE_UPLOAD_DIR + path.sep)) return;

  fs.unlink(targetPath, () => {});
}

module.exports = {
  PROFILE_UPLOAD_DIR,
  handleSingleProfilePicture,
  handleOptionalProfilePicture,
  removeUploadedProfileFile,
};
