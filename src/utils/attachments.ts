export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const header = parts[0];
    const base64 = parts[1];
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    const mime = mimeMatch ? mimeMatch[1] : 'application/octet-stream';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function getViewableAttachmentUrl(url: string): {
  href: string;
  revokeLater: boolean;
} {
  if (url.startsWith('data:')) {
    const blob = dataUrlToBlob(url);
    if (blob) {
      return { href: URL.createObjectURL(blob), revokeLater: true };
    }
  }
  return { href: url, revokeLater: false };
}

export function isImageAttachment(url: string, fileName?: string | null): boolean {
  if (url.startsWith('data:image/')) return true;
  if (fileName && /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(fileName)) return true;
  return /\.(png|jpe?g|gif|webp|bmp|svg)(\?|$)/i.test(url);
}
