import { useEffect, useState } from 'react';
import { X, ZoomIn, ImageOff } from 'lucide-react';
import { getSignedImageUrl } from '../utils/images';

interface SignedImageProps {
  path: string | null | undefined;
  alt: string;
  className?: string;
  enableFullscreen?: boolean;
}

export function SignedImage({
  path,
  alt,
  className = 'w-full h-48 object-cover rounded-2xl',
  enableFullscreen = true,
}: SignedImageProps) {
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!path) {
      setUrl(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    getSignedImageUrl(path)
      .then((signed) => {
        if (!active) return;
        setUrl(signed);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setUrl(null);
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [path]);

  if (!path) return null;

  if (loading) {
    return (
      <div
        className={`animate-pulse bg-stone-200 flex items-center justify-center ${className}`}
      />
    );
  }

  if (!url) {
    return (
      <div
        className={`bg-stone-100 border border-stone-200 flex flex-col items-center justify-center gap-1 text-stone-400 text-xs ${className}`}
      >
        <ImageOff className="w-5 h-5" />
        <span>No se pudo cargar la imagen</span>
      </div>
    );
  }

  return (
    <>
      <div className="relative group">
        <img
          src={url}
          alt={alt}
          onClick={() => enableFullscreen && setFullscreen(true)}
          className={`${className} ${enableFullscreen ? 'cursor-zoom-in' : ''}`}
        />
        {enableFullscreen && (
          <button
            type="button"
            onClick={() => setFullscreen(true)}
            aria-label="Ver imagen en pantalla completa"
            className="absolute bottom-2 right-2 min-h-9 px-2.5 rounded-full bg-stone-950/70 text-white text-xs font-medium flex items-center gap-1 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            Ampliar
          </button>
        )}
      </div>

      {fullscreen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setFullscreen(false)}
          className="fixed inset-0 z-[60] bg-black/95 flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setFullscreen(false)}
            aria-label="Cerrar visor"
            className="absolute top-4 right-4 w-12 h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={url}
            alt={alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85dvh] object-contain rounded-lg"
          />
          <p className="text-white/80 text-xs mt-3">{alt}</p>
        </div>
      )}
    </>
  );
}
