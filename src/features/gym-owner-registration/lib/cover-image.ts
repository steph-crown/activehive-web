/**
 * Step 4 takes cover images as base64 data URLs inside a JSON body that the API
 * limits to about 100 KB, so images are shrunk to share that budget.
 */
const TOTAL_IMAGE_CHARS = 80_000;
const MAX_WIDTHS = [1280, 960, 720, 540, 400, 300, 220];
const QUALITIES = [0.8, 0.65, 0.5];

const loadImage = (file: File) =>
  new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Couldn't read the image "${file.name}".`));
    };
    image.src = url;
  });

export async function toCoverImageDataUrl(
  file: File,
  imageCount: number,
): Promise<string> {
  const budget = Math.floor(TOTAL_IMAGE_CHARS / Math.max(1, imageCount));
  const image = await loadImage(file);
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Your browser couldn't process the image.");

  for (const maxWidth of MAX_WIDTHS) {
    const scale = Math.min(1, maxWidth / image.naturalWidth);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    // JPEG has no transparency, so paint a background first.
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of QUALITIES) {
      const dataUrl = canvas.toDataURL("image/jpeg", quality);
      if (dataUrl.length <= budget) return dataUrl;
    }
  }

  throw new Error(
    "There are too many cover images to send together. Remove some; you can add them after approval.",
  );
}
