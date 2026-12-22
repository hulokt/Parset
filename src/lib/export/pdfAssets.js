import { brand } from '../../branding/brand';

export async function fetchPdfData(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load ${url}`);
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function loadPdfWordmark() {
  try {
    const data = await fetchPdfData(brand.smallLogos.black);
    // A static host can return an HTML fallback with a successful status.
    const image = new Image();
    image.src = data;
    await image.decode();
    return data;
  } catch {
    // Headers fall back to the product name if the image is unavailable.
    return null;
  }
}
