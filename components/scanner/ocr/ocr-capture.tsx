'use client';

import { useRef, type ChangeEvent } from 'react';
import { Camera, ImagePlus } from 'lucide-react';
import OcrCamera from './ocr-camera';

type Props = { disabled?: boolean; onImage: (file: File) => void };

export default function OcrCapture({ disabled = false, onImage }: Props) {
  const nativeCameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);

  function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) onImage(file);
    event.target.value = '';
  }

  return <div className="space-y-3">
    <div className="grid gap-3 sm:grid-cols-2">
      <input ref={nativeCameraRef} type="file" accept="image/*" capture="environment" className="sr-only" disabled={disabled} onChange={handleFile} aria-label="Tomar fotografía nativa" />
      <input ref={galleryRef} type="file" accept="image/*" className="sr-only" disabled={disabled} onChange={handleFile} aria-label="Elegir fotografía" />
      <button type="button" disabled={disabled} onClick={() => nativeCameraRef.current?.click()} className="app-primary w-full"><Camera size={18} aria-hidden="true"/><span>Tomar fotografía</span></button>
      <button type="button" disabled={disabled} onClick={() => galleryRef.current?.click()} className="app-outline-accent w-full"><ImagePlus size={18} aria-hidden="true"/><span>Subir desde galería</span></button>
    </div>
    <OcrCamera disabled={disabled} onImage={onImage} />
  </div>;
}
