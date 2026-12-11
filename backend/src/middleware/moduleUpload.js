import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import multer from "multer";
import { hasAllowedImageSignature } from "../utils/imageSignatures.js";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const moduleUploadsDirectory = path.resolve(
  currentDirectory,
  "../../uploads/modules",
);
const allowedExtensions = new Set([".jpg", ".jpeg", ".png", ".webp", ".jfif"]);
const allowedMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jfif",
  "image/pjpeg",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    if (
      !allowedExtensions.has(extension)
      || !allowedMimeTypes.has(file.mimetype.toLowerCase())
    ) {
      const uploadError = new Error(
        "Format gambar harus JPG, JPEG, PNG, WEBP, atau JFIF.",
      );
      uploadError.status = 415;
      callback(uploadError);
      return;
    }
    callback(null, true);
  },
});

const parseModuleImage = upload.fields([
  { name: "cover_image", maxCount: 1 },
  { name: "image", maxCount: 1 },
]);

export const uploadModuleImage = (req, res, next) => {
  parseModuleImage(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      err.status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    }
    if (err) return next(err);

    persistValidatedUploads(req).then(
      () => next(),
      async (uploadError) => {
        try {
          await removeModuleUploads(req);
          next(uploadError);
        } catch (cleanupError) {
          next(new AggregateError(
            [uploadError, cleanupError],
            "Unggahan gagal divalidasi dan file sementara tidak dapat dibersihkan.",
          ));
        }
      },
    );
  });
};

export const getModuleImageUploads = (req) => [
  ...(req.files?.cover_image || []),
  ...(req.files?.image || []),
];

export const removeModuleUploads = async (req) => {
  const uploadedFiles = getModuleImageUploads(req).filter((file) => file.path);
  await Promise.all(
    uploadedFiles.map((file) => fs.promises.unlink(file.path)),
  );
};

const persistValidatedUploads = async (req) => {
  const files = getModuleImageUploads(req);
  await fs.promises.mkdir(moduleUploadsDirectory, { recursive: true });

  for (const file of files) {
    const extension = path.extname(file.originalname).toLowerCase();
    if (!hasAllowedImageSignature(extension, file.mimetype, file.buffer)) {
      const uploadError = new Error(
        "Isi file tidak sesuai dengan format gambar yang diizinkan.",
      );
      uploadError.status = 415;
      throw uploadError;
    }

    const filename = `${randomUUID()}${extension}`;
    const filePath = path.join(moduleUploadsDirectory, filename);
    await fs.promises.writeFile(filePath, file.buffer, { flag: "wx" });
    file.destination = moduleUploadsDirectory;
    file.filename = filename;
    file.path = filePath;
    delete file.buffer;
  }
};

export const deleteModuleImage = async (imageUrl) => {
  const prefix = "/uploads/modules/";
  if (!imageUrl?.startsWith(prefix)) return;

  const filename = imageUrl.slice(prefix.length);
  if (!filename || path.basename(filename) !== filename) return;

  try {
    await fs.promises.unlink(path.join(moduleUploadsDirectory, filename));
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
  }
};
