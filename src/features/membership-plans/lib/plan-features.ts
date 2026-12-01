export const splitFeatures = (text: string | undefined) =>
  (text ?? "")
    .split(/[,\n]/)
    .map((item) => item.trim())
    .filter(Boolean);
