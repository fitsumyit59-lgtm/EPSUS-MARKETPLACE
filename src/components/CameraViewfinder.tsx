import React, { useState, useRef, useEffect } from 'react';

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
  maxPhotos = 5,
}) => {
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [flashEnabled, setFlashEnabled] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [shutterEffect, setShutterEffect] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const startCamera = async () => {
    try {
      setCameraError(null);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
        setIsCameraActive(true);
      }
    } catch (err) {
      console.warn('Camera access error:', err);
      setCameraError('Unable to open webcam stream. Use file picker or demo capture.');
      setIsCameraActive(false);
    }
  };

  const stopCamera = () => {
    if (videoRef.current && videoRef.current.srcObject) {
      const stream = videoRef.current.srcObject as MediaStream;
      stream.getTracks().forEach((track) => track.stop());
      videoRef.current.srcObject = null;
    }
    setIsCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const capturePhoto = () => {
    if (photos.length >= maxPhotos) return;

    setShutterEffect(true);
    setTimeout(() => setShutterEffect(false), 200);

    if (isCameraActive && videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 800;
      canvas.height = video.videoHeight || 600;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        onAddPhoto(dataUrl);
        return;
      }
    }

    // High quality student product sample fallback if webcam not active or restricted
    const samplePhotos = [
      'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1559056199-641a0ac8b55e?auto=format&fit=crop&w=800&q=80',
      'https://images.unsplash.com/photo-1576995853123-5a10305d93c0?auto=format&fit=crop&w=800&q=80',
    ];
    const picked = samplePhotos[photos.length % samplePhotos.length];
    onAddPhoto(picked);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    for (let i = 0; i < files.length; i++) {
      const file = files.item(i);
      if (file && photos.length < maxPhotos) {
        const reader = new FileReader();
        reader.onload = (event) => {
          if (event.target?.result) {
            onAddPhoto(event.target.result as string);
          }
        };
        reader.readAsDataURL(file);
      }
    }
  };

  return (
    <div className="w-full flex flex-col gap-4">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileUpload}
        accept="image/*"
        multiple
        className="hidden"
      />

      {/* Viewfinder Container */}
      <div className="relative w-full aspect-[3/4] md:aspect-video bg-[#e9e7f4] rounded-xl overflow-hidden shadow-sm flex flex-col justify-end group">
        {/* Shutter Animation Overlay */}
        {shutterEffect && (
          <div className="absolute inset-0 bg-white z-30 transition-opacity duration-150 opacity-90 pointer-events-none" />
        )}

        {/* Video Element */}
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover ${
            isCameraActive ? 'block' : 'hidden'
          }`}
          playsInline
          muted
        />

        {/* Static Background / Placeholder when camera is idle */}
        {!isCameraActive && (
          <div
            className="absolute inset-0 bg-cover bg-center transition-all duration-300"
            style={{
              backgroundImage:
                photos.length > 0
                  ? `url('${photos[photos.length - 1]}')`
                  : `url('https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80')`,
            }}
          />
        )}

        {/* Viewfinder Grid Overlay matching Google Stitch Camera View */}
        <div className="absolute inset-0 border border-white/20 m-4 grid grid-cols-3 grid-rows-3 pointer-events-none z-10">
          <div className="border-b border-r border-white/20" />
          <div className="border-b border-r border-white/20" />
          <div className="border-b border-white/20" />
          <div className="border-b border-r border-white/20" />
          {/* Center Focus Box */}
          <div className="border-b border-r border-white/20 flex items-center justify-center">
            <div className="w-10 h-10 border-2 border-emerald-400 opacity-90 animate-pulse" />
          </div>
          <div className="border-b border-white/20" />
          <div className="border-r border-white/20" />
          <div className="border-r border-white/20" />
          <div />
        </div>

        {/* Top Control Overlay */}
        <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-center text-white">
          <button
            type="button"
            onClick={() => (isCameraActive ? stopCamera() : startCamera())}
            className="px-3 py-1.5 bg-black/60 backdrop-blur-md rounded-full text-[12px] font-semibold flex items-center gap-1 hover:bg-black/80 transition-colors border border-white/10"
          >
            <span className="material-symbols-outlined text-[16px]">
              {isCameraActive ? 'videocam_off' : 'photo_camera'}
            </span>
            {isCameraActive ? 'Close Camera' : 'Open Live Camera'}
          </button>

          <button
            type="button"
            onClick={() => setFlashEnabled(!flashEnabled)}
            className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center transition-colors ${
              flashEnabled ? 'bg-emerald-500 text-zinc-950 font-bold' : 'bg-black/60 text-white hover:bg-black/80 border border-white/10'
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              {flashEnabled ? 'flash_on' : 'flash_off'}
            </span>
          </button>
        </div>

        {/* Camera Controls Bar */}
        <div className="relative z-20 w-full p-4 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex items-center justify-between">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/40 transition-colors"
            title="Upload from Gallery"
          >
            <span className="material-symbols-outlined text-[22px]">photo_library</span>
          </button>

          {/* Capture Shutter Button */}
          <button
            type="button"
            onClick={capturePhoto}
            disabled={photos.length >= maxPhotos}
            className={`w-16 h-16 rounded-full border-4 border-white flex items-center justify-center transition-transform ${
              photos.length >= maxPhotos
                ? 'opacity-50 cursor-not-allowed'
                : 'hover:scale-95 active:scale-90'
            }`}
            title="Snap Photo"
          >
            <div className="w-12 h-12 rounded-full bg-white" />
          </button>

          <button
            type="button"
            onClick={capturePhoto}
            className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white hover:bg-white/40 transition-colors"
            title="Quick Snap"
          >
            <span className="material-symbols-outlined text-[22px]">add_a_photo</span>
          </button>
        </div>
      </div>

      {cameraError && (
        <p className="text-[12px] text-zinc-400 bg-zinc-900 border border-zinc-800 px-3 py-2 rounded-lg flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-emerald-400">info</span>
          {cameraError}
        </p>
      )}

      {/* Hidden canvas for image rendering */}
      <canvas ref={canvasRef} className="hidden" />

      {/* Multi-Photo Thumbnails Row matching Google Stitch "Photos (1/5)" */}
      <div>
        <div className="flex justify-between items-center mb-2">
          <h3 className="font-semibold text-[14px] text-zinc-300">
            Photos ({photos.length}/{maxPhotos})
          </h3>
          <span className="text-[12px] text-emerald-400">Tap snap or + to add more</span>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-2 hide-scrollbar">
          {/* Add New Thumbnail Button */}
          {photos.length < maxPhotos && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-w-[80px] h-[80px] rounded-lg border-2 border-dashed border-zinc-700 flex flex-col items-center justify-center text-zinc-400 hover:bg-zinc-800/80 transition-colors shrink-0"
            >
              <span className="material-symbols-outlined mb-0.5">add_a_photo</span>
              <span className="text-[10px] font-medium">Add Photo</span>
            </button>
          )}

          {/* Photo Thumbnails */}
          {photos.map((photo, index) => (
            <div
              key={index}
              className="relative min-w-[80px] h-[80px] rounded-lg overflow-hidden border border-zinc-800 shrink-0 shadow-sm group"
            >
              <img
                src={photo}
                alt={`Product snap ${index + 1}`}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => onRemovePhoto(index)}
                className="absolute top-1 right-1 w-6 h-6 bg-black/60 rounded-full flex items-center justify-center text-white hover:bg-black/90 transition-colors shadow"
                title="Remove photo"
              >
                <span className="material-symbols-outlined text-[14px]">close</span>
              </button>
              <span className="absolute bottom-1 left-1 bg-black/60 text-white text-[9px] px-1.5 rounded font-mono">
                #{index + 1}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
