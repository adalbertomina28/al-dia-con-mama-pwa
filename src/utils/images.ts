import { STORAGE_BUCKET, supabase } from '../lib/supabase';

/**
 * Comprime una imagen en el navegador a JPEG (máximo 1280px de lado mayor, calidad 0.82)
 * para subir fotos rápidas desde el celular con pocos datos móviles.
 */
export async function compressImageToJpeg(
  file: File,
  maxDimension: number = 1280,
  quality: number = 0.82
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;

      if (width > maxDimension || height > maxDimension) {
        if (width >= height) {
          height = Math.round((height * maxDimension) / width);
          width = maxDimension;
        } else {
          width = Math.round((width * maxDimension) / height);
          height = maxDimension;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('No se pudo inicializar el procesador de imágenes.'));
        return;
      }

      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error('No se pudo comprimir la imagen.'));
            return;
          }
          resolve(blob);
        },
        'image/jpeg',
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Sube (con upsert) una imagen comprimida al bucket privado `med-files`.
 */
export async function uploadMedImage(path: string, file: File): Promise<string> {
  const compressed = await compressImageToJpeg(file);
  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, compressed, {
    contentType: 'image/jpeg',
    upsert: true,
  });

  if (error) {
    throw new Error(`Error al subir la imagen: ${error.message}`);
  }

  return path;
}

/**
 * Obtiene una URL firmada temporal (1 hora) para mostrar una imagen privada de `med-files`.
 */
export async function getSignedImageUrl(
  path: string | null | undefined,
  expiresInSeconds: number = 3600
): Promise<string | null> {
  if (!path) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .createSignedUrl(path, expiresInSeconds);

  if (error || !data?.signedUrl) {
    return null;
  }

  return data.signedUrl;
}

/**
 * Elimina una imagen del bucket privado `med-files`.
 */
export async function deleteMedImage(path: string | null | undefined): Promise<void> {
  if (!path || path.startsWith('http://') || path.startsWith('https://')) return;
  const { error } = await supabase.storage.from(STORAGE_BUCKET).remove([path]);
  if (error) {
    console.error('No se pudo eliminar la imagen anterior:', error.message);
  }
}
