import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { proxyAssetUrl } from '../lib/constants';
import type { PageImage } from '../types/browser';

interface ImageViewerModalProps {
  images: PageImage[];
  initialIndex: number | null;
  onClose: () => void;
  onDownloadUrl: (url: string) => void;
  onToast: (msg: string) => void;
}

export function ImageViewerModal({
  images,
  initialIndex,
  onClose,
  onDownloadUrl,
  onToast,
}: ImageViewerModalProps) {
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [fallbackSet, setFallbackSet] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (initialIndex !== null) {
      setIndex(Math.max(0, Math.min(images.length - 1, initialIndex)));
      setZoom(1);
      setRotation(0);
    }
  }, [initialIndex, images.length]);

  useEffect(() => {
    if (initialIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && images.length > 1) {
        setIndex((i) => (i + 1) % images.length);
        setZoom(1);
        setRotation(0);
      }
      if (e.key === 'ArrowLeft' && images.length > 1) {
        setIndex((i) => (i - 1 + images.length) % images.length);
        setZoom(1);
        setRotation(0);
      }
      if (e.key === '+') setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)));
      if (e.key === '-') setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [initialIndex, images.length, onClose]);

  if (initialIndex === null || !images[index]) return null;

  const current = images[index];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(current.src);
      onToast('Image URL copied');
    } catch {
      onToast('Could not copy URL');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col"
      onClick={onClose}
    >
      {/* Top Bar */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3 border-b border-white/10 text-white shrink-0"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="min-w-0">
          <p className="text-xs font-mono text-slate-400 tabular-nums">
            Image {index + 1} of {images.length}
          </p>
          <p className="text-sm font-medium truncate">
            {current.alt || current.src}
          </p>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.5, +(z - 0.25).toFixed(2)))}
            aria-label="Zoom out image"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom(1)}
            className="text-xs font-mono tabular-nums px-1.5 text-slate-300 cursor-pointer"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(3, +(z + 0.25).toFixed(2)))}
            aria-label="Zoom in image"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setRotation((r) => (r + 90) % 360)}
            aria-label="Rotate image"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={handleCopy}
            aria-label="Copy image URL"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <Copy className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onDownloadUrl(current.src)}
            aria-label="Download image"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
          >
            <Download className="w-4 h-4" />
          </button>
          <a
            href={current.src}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open original image"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10"
          >
            <ExternalLink className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image viewer"
            className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/15 ml-1 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Main Canvas */}
      <div
        className="relative flex-1 flex items-center justify-center overflow-auto p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={fallbackSet[current.src] ? current.src : proxyAssetUrl(current.src)}
          alt={current.alt || 'Viewed image'}
          referrerPolicy="no-referrer"
          onError={() => {
            if (!fallbackSet[current.src]) {
              setFallbackSet((prev) => ({ ...prev, [current.src]: true }));
            }
          }}
          className="max-h-full max-w-full object-contain rounded-lg transition-transform duration-150 select-none"
          style={{
            transform: `scale(${zoom}) rotate(${rotation}deg)`,
          }}
        />

        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => {
                setIndex((i) => (i - 1 + images.length) % images.length);
                setZoom(1);
                setRotation(0);
              }}
              aria-label="Previous image"
              className="fixed left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-900/80 border border-white/15 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setIndex((i) => (i + 1) % images.length);
                setZoom(1);
                setRotation(0);
              }}
              aria-label="Next image"
              className="fixed right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-slate-900/80 border border-white/15 text-white flex items-center justify-center hover:bg-slate-800 cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnail Strip */}
      {images.length > 1 && (
        <div
          className="flex items-center gap-2 overflow-x-auto px-4 py-3 border-t border-white/10 kestrel-scroll shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          {images.map((img, i) => (
            <button
              key={img.src}
              type="button"
              onClick={() => {
                setIndex(i);
                setZoom(1);
                setRotation(0);
              }}
              className={`w-14 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer ${
                i === index ? 'border-sky-400' : 'border-transparent opacity-60 hover:opacity-100'
              }`}
            >
              <img
                src={fallbackSet[img.src] ? img.src : proxyAssetUrl(img.src)}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!fallbackSet[img.src]) {
                    setFallbackSet((prev) => ({ ...prev, [img.src]: true }));
                  }
                }}
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
