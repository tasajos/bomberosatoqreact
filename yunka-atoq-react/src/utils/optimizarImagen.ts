// Reduce las fotos antes de subirlas (máx. 1600 px por lado, JPEG 85 %).
// Una portada de varios MB tarda segundos en cargar y Facebook/WhatsApp
// pueden dejar de mostrarla al compartir el enlace.
const MAX_LADO = 1600;
const CALIDAD = 0.85;
const LIGERA = 400 * 1024;

export async function optimizarImagen(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;

  const src = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = src;
    await img.decode();

    const escala = Math.min(1, MAX_LADO / Math.max(img.naturalWidth, img.naturalHeight));
    if (escala === 1 && file.size <= LIGERA) return file;

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * escala);
    canvas.height = Math.round(img.naturalHeight * escala);
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#fff'; // JPEG no tiene transparencia
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, 'image/jpeg', CALIDAD));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file; // si el navegador no puede procesarla, se sube la original
  } finally {
    URL.revokeObjectURL(src);
  }
}
