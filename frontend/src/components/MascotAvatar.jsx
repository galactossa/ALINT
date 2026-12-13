import { useEffect, useState } from "react";

const processedImages = new Map();
const BACKGROUND_CHANNEL_LIMIT = 48;
const variantClasses = {
  auth: "w-64 sm:w-72 h-auto mx-auto object-contain",
  "banner-hero": "h-24 sm:h-28 w-auto object-contain shrink-0 -my-3 sm:-my-4",
  "banner-feedback": "h-24 sm:h-28 w-auto object-contain shrink-0 -my-3 sm:-my-4",
  "banner-compact": "h-16 sm:h-20 w-auto object-contain shrink-0 -my-2.5 sm:-my-3",
  "banner-artwork": "h-full w-full object-contain shrink-0",
  result: "w-44 sm:w-52 h-auto mx-auto object-contain",
};

const animationClasses = {
  mahir: "animate-mascot-mahir",
  hebat: "animate-mascot-hebat",
  bagus: "animate-mascot-bagus",
  belajar: "animate-mascot-belajar",
  none: "",
};

function isJpegSource(src) {
  return /\.jpe?g(?:[?#]|$)/i.test(src);
}

function removeCornerBackground(image) {
  const { naturalWidth: width, naturalHeight: height } = image;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  context.drawImage(image, 0, 0);
  const imageData = context.getImageData(0, 0, width, height);
  const { data } = imageData;
  const queue = new Int32Array(width * height);
  let head = 0;
  let tail = 0;

  const enqueueIfBackground = (pixelIndex) => {
    const offset = pixelIndex * 4;
    if (
      data[offset + 3] === 0
      || data[offset] > BACKGROUND_CHANNEL_LIMIT
      || data[offset + 1] > BACKGROUND_CHANNEL_LIMIT
      || data[offset + 2] > BACKGROUND_CHANNEL_LIMIT
    ) {
      return;
    }

    data[offset + 3] = 0;
    queue[tail] = pixelIndex;
    tail += 1;
  };

  enqueueIfBackground(0);
  enqueueIfBackground(width - 1);
  enqueueIfBackground((height - 1) * width);
  enqueueIfBackground(height * width - 1);

  while (head < tail) {
    const pixelIndex = queue[head];
    head += 1;
    const x = pixelIndex % width;
    const y = Math.floor(pixelIndex / width);

    if (x > 0) enqueueIfBackground(pixelIndex - 1);
    if (x < width - 1) enqueueIfBackground(pixelIndex + 1);
    if (y > 0) enqueueIfBackground(pixelIndex - width);
    if (y < height - 1) enqueueIfBackground(pixelIndex + width);
  }

  context.putImageData(imageData, 0, 0);

  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] <= 25) continue;
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
  }

  if (maxX < minX || maxY < minY) {
    throw new Error("No non-transparent mascot pixels remain after background removal.");
  }

  const cropWidth = maxX - minX + 1;
  const cropHeight = maxY - minY + 1;
  const croppedCanvas = document.createElement("canvas");
  croppedCanvas.width = cropWidth;
  croppedCanvas.height = cropHeight;
  const croppedContext = croppedCanvas.getContext("2d");
  if (!croppedContext) {
    throw new Error("Canvas 2D context is unavailable for mascot cropping.");
  }

  croppedContext.putImageData(
    context.getImageData(minX, minY, cropWidth, cropHeight),
    0,
    0,
  );
  return croppedCanvas.toDataURL("image/png");
}

function getInitialImageSource(src) {
  if (!isJpegSource(src)) return src;
  return processedImages.get(src) || "";
}

export default function MascotAvatar({
  src,
  alt,
  variant = "banner-compact",
  className = "",
  animationType = "none",
}) {
  const [imageState, setImageState] = useState(() => ({
    src,
    imageSrc: getInitialImageSource(src),
  }));
  const imageSrc = imageState.src === src
    ? imageState.imageSrc
    : getInitialImageSource(src);

  useEffect(() => {
    const initialImage = getInitialImageSource(src);
    setImageState({ src, imageSrc: initialImage });
    if (!isJpegSource(src) || initialImage) return undefined;

    let active = true;
    const image = new Image();
    image.onload = () => {
      try {
        const processedImage = removeCornerBackground(image);
        processedImages.set(src, processedImage);
        if (active) setImageState({ src, imageSrc: processedImage });
      } catch (error) {
        console.error(`Unable to process mascot image ${src}.`, error);
        if (active) setImageState({ src, imageSrc: src });
      }
    };
    image.onerror = () => {
      console.error(`Unable to load mascot image ${src}.`);
      if (active) setImageState({ src, imageSrc: src });
    };
    image.src = src;

    return () => {
      active = false;
    };
  }, [src]);

  return (
    <img
      src={imageSrc || undefined}
      alt={alt}
      className={`${variantClasses[variant] || variantClasses["banner-compact"]} ${animationClasses[animationType] || ""} ${className} bg-transparent border-0 shadow-none p-0`.trim()}
      style={{ visibility: imageSrc ? "visible" : "hidden" }}
    />
  );
}
