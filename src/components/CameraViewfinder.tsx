import React, { useState, useRef } from 'react';
import {
  Upload,
  Camera,
  Image as ImageIcon,
  X,
  Plus,
  Trash2,
  Sparkles,
  Check,
  AlertCircle,
  HelpCircle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface CameraViewfinderProps {
  photos: string[];
  onAddPhoto: (photoUrl: string) => void;
  onRemovePhoto: (index: number) => void;
  maxPhotos?: number;
}

export const CameraViewfinder: React.FC<CameraViewfinderProps> = ({
  photos,
  onAddPhoto,
  onRemovePhoto,
  maxPhotos = 10,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showWebcam, setShowWebcam] = useState(false);
  const [webcamError, setWebcamError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // File upload processing
  const handleFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((file) => {
      if (!file.type.startsWith('image/')) return;
      if (photos.length >= maxPhotos) return;

      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result) {
          onAddPhoto(e.target.result as string);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    handleFiles(e.dataTransfer.files);
  };

  // Webcam live stream handler (optional desktop capture)
  const startWebcam = async () => {
    setWebcamError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setShowWebcam(true);
    } catch (err) {
      console.error('Webcam failed:', err);
      setWebcamError('Unable to access camera. Please choose photos from your device library instead.');
      setShowWebcam(false);
    }
  };

  const stopWebcam = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setShowWebcam(false);
  };

  const captureWebcamPhoto = () => {
    if (!videoRef.current || photos.length >= maxPhotos) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoRef.current.videoWidth || 1280;
    canvas.height = videoRef.current.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      onAddPhoto(dataUrl);
      stopWebcam();
    }
  };

  // Sample photos helper for quick demo testing
  const addSamplePhoto = () => {
    const samples = [
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1588872657578-7efd1f1555ed?auto=format&fit=crop&w=800&q=80',
    ];
    const randomSample = samples[Math.floor(Math.random() * samples.length)];
    onAddPhoto(randomSample);
  };

  return (
    <div className="space-y-4">
      {/* Hidden File Inputs */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={(e) => handleFiles(e.target.files)}
        accept="image/*"
        multiple
        className="hidden"
      />
      <input
        type="file"
        ref={cameraInputRef}
        onChange={(e) => handleFiles(e.target.files)}
        accept="image/*"
        capture="environment"
        className="hidden"
      />

      {/* Main Upload / Camera Box */}
      <div className="bg-zinc-950 border border-zinc-800/80 rounded-3xl p-4 sm:p-6 text-center transition-all">
        {showWebcam ? (
          /* Live Webcam Capture View */
          <div className="relative rounded-2xl overflow-hidden bg-black aspect-[4/3] sm:aspect-[16/9] flex flex-col items-center justify-center">
            <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
            <div className="absolute top-3 right-3 flex items-center gap-2">
              <button
                type="button"
                onClick={stopWebcam}
                className="p-2 bg-black/60 hover:bg-black text-white rounded-full backdrop-blur-md"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="absolute bottom-4 inset-x-0 flex items-center justify-center">
              <button
                type="button"
                onClick={captureWebcamPhoto}
                className="px-6 py-3 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black rounded-full shadow-lg flex items-center gap-2 uppercase text-[13px] tracking-wider transition-transform active:scale-95"
              >
                <Camera className="w-5 h-5" />
                <span>Snap Photo</span>
              </button>
            </div>
          </div>
        ) : (
          /* Standard Dropzone & Buttons */
          <div
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed rounded-2xl p-6 sm:p-8 cursor-pointer transition-all flex flex-col items-center justify-center gap-3 ${
              isDragging
                ? 'border-emerald-500 bg-emerald-500/10 scale-[1.01]'
                : 'border-zinc-800 hover:border-zinc-700 bg-zinc-900/40 hover:bg-zinc-900/60'
            }`}
          >
            <div className="w-14 h-14 rounded-2xl bg-zinc-900 border border-zinc-800 flex items-center justify-center text-emerald-400 shadow-md">
              <Upload className="w-7 h-7" />
            </div>

            <div className="space-y-1 max-w-sm">
              <p className="font-bold text-[15px] text-zinc-100">
                Click or drag & drop product photos
              </p>
              <p className="text-[12px] text-zinc-400">
                Supports JPG, PNG, WEBP. Add up to {maxPhotos} high quality photos.
              </p>
            </div>

            {/* Quick Action Buttons */}
            <div
              className="flex flex-wrap items-center justify-center gap-2.5 pt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-black rounded-xl text-[12px] uppercase tracking-wider flex items-center gap-1.5 transition-transform active:scale-95 shadow-md"
              >
                <ImageIcon className="w-4 h-4" />
                <span>Upload Photos</span>
              </button>

              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-[12px] uppercase tracking-wider flex items-center gap-1.5 transition-colors sm:hidden"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>Take Photo</span>
              </button>

              <button
                type="button"
                onClick={startWebcam}
                className="hidden sm:flex px-4 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-bold rounded-xl text-[12px] uppercase tracking-wider items-center gap-1.5 transition-colors"
              >
                <Camera className="w-4 h-4 text-emerald-400" />
                <span>Use Webcam</span>
              </button>

              {photos.length === 0 && (
                <button
                  type="button"
                  onClick={addSamplePhoto}
                  className="px-3 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 font-medium rounded-xl text-[11px] flex items-center gap-1 border border-zinc-800"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Use Sample Image</span>
                </button>
              )}
            </div>
          </div>
        )}

        {webcamError && (
          <div className="mt-3 p-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-300 text-[12px] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{webcamError}</span>
          </div>
        )}
      </div>

      {/* Batch Gallery Preview */}
      {photos.length > 0 && (
        <div className="bg-zinc-950 border border-zinc-800/80 rounded-3xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-[12px] font-black text-zinc-400 uppercase tracking-wider flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-emerald-400" />
              Product Photos ({photos.length}/{maxPhotos})
            </h4>
            <span className="text-[11px] text-zinc-500 font-semibold">
              First image is the cover photo
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-3">
            {photos.map((photo, index) => (
              <div
                key={index}
                className="relative aspect-square rounded-2xl overflow-hidden border-2 border-zinc-800 group bg-zinc-900 shadow-md"
              >
                <img src={photo} alt="" className="w-full h-full object-cover" />

                {index === 0 && (
                  <div className="absolute top-1.5 left-1.5 px-2 py-0.5 bg-emerald-500 text-zinc-950 text-[9px] font-black rounded-md uppercase tracking-wider shadow">
                    Cover
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => onRemovePhoto(index)}
                  className="absolute top-1.5 right-1.5 p-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg opacity-90 sm:opacity-0 group-hover:opacity-100 transition-opacity shadow-lg"
                  title="Remove photo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>

                <div className="absolute bottom-1 right-1 px-1.5 py-0.5 bg-black/70 text-zinc-300 text-[10px] font-bold rounded">
                  #{index + 1}
                </div>
              </div>
            ))}

            {photos.length < maxPhotos && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="aspect-square rounded-2xl border-2 border-dashed border-zinc-800 hover:border-emerald-500/50 hover:bg-zinc-900/50 flex flex-col items-center justify-center text-zinc-500 hover:text-emerald-400 transition-all gap-1"
              >
                <Plus className="w-6 h-6" />
                <span className="text-[10px] font-bold uppercase">Add More</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
