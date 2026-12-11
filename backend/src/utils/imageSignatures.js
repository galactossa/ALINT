const formatRules = {
  ".jpg": {
    mimeTypes: ["image/jpeg", "image/pjpeg", "image/jfif"],
    matches: (buffer) => buffer.length >= 3
      && buffer[0] === 0xff
      && buffer[1] === 0xd8
      && buffer[2] === 0xff,
  },
  ".jpeg": {
    mimeTypes: ["image/jpeg", "image/pjpeg", "image/jfif"],
    matches: (buffer) => buffer.length >= 3
      && buffer[0] === 0xff
      && buffer[1] === 0xd8
      && buffer[2] === 0xff,
  },
  ".jfif": {
    mimeTypes: ["image/jpeg", "image/pjpeg", "image/jfif"],
    matches: (buffer) => buffer.length >= 3
      && buffer[0] === 0xff
      && buffer[1] === 0xd8
      && buffer[2] === 0xff,
  },
  ".png": {
    mimeTypes: ["image/png"],
    matches: (buffer) => buffer.length >= 8
      && buffer.subarray(0, 8).equals(
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      ),
  },
  ".webp": {
    mimeTypes: ["image/webp"],
    matches: (buffer) => buffer.length >= 12
      && buffer.toString("ascii", 0, 4) === "RIFF"
      && buffer.toString("ascii", 8, 12) === "WEBP",
  },
};

export const hasAllowedImageSignature = (extension, mimeType, buffer) => {
  const rule = formatRules[extension.toLowerCase()];
  return Boolean(
    rule
    && Buffer.isBuffer(buffer)
    && rule.mimeTypes.includes(mimeType.toLowerCase())
    && rule.matches(buffer),
  );
};
