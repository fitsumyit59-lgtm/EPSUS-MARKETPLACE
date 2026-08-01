import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Clip } from '../../types';
import { RobustVideoPlayer } from './RobustVideoPlayer';
import { api } from '../../services/api';

interface ClipUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newClip: Clip) => void;
  onClipCreated?: (newClip: Clip) => void;
  onReelCreated?: (newClip: Clip) => void;
}

const CATEGORIES = [
  'Entertainment',
  'Tech & AI',
  'Education',
  'Campus Life',
  'Business',
  'Music & Audio',
  'Fashion & Art',
  'Sports & Fitness',
  'Gaming',
  'Lifestyle'
];

export const ClipUploadModal: React.FC<ClipUploadModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  onClipCreated,
  onReelCreated,
}) => {
  const [mode, setMode] = useState<'upload' | 'camera'>('upload');
  const [step, setStep] = useState<'select' | 'processing' | 'metadata' | 'publishing'>('select');

  // Video File & Data
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUrl, setVideoUrl] = useState<string>('');
  const [videoMetadata, setVideoMetadata] = useState<{
    duration: number;
    width: number;
    height: number;
    resolution: string;
    aspectRatio: '9:16' | '4:5' | '16:9' | '1:1' | '4:3';
    size: number;
    codec: string;
    bitrate: number;
  }>({
    duration: 15,
    width: 1080,
    height: 1920,
    resolution: '1080x1920',
    aspectRatio: '9:16',
    size: 0,
    codec: 'H.264',
    bitrate: 4500000,
  });

  // Frames / Cover Thumbnails
  const [extractedFrames, setExtractedFrames] = useState<string[]>([]);
  const [selectedThumbUrl, setSelectedThumbUrl] = useState<string>('');

  // Recording State (Webcam)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const liveVideoPreviewRef = useRef<HTMLVideoElement | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  // Metadata Form
  const [caption, setCaption] = useState('');
  const [soundTitle, setSoundTitle] = useState('');
  const [soundAuthor, setSoundAuthor] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState('Entertainment');
  const [visibility, setVisibility] = useState<'public' | 'followers' | 'private'>('public');
  const [allowComments, setAllowComments] = useState(true);
  const [allowDuet, setAllowDuet] = useState(true);
  const [allowDownloads, setAllowDownloads] = useState(true);

  // Hashtags & Mentions
  const [hashtagInput, setHashtagInput] = useState('');
  const [hashtags, setHashtags] = useState<string[]>(['Clips', 'Viral']);
  const [mentionInput, setMentionInput] = useState('');
  const [mentions, setMentions] = useState<string[]>([]);

  // Upload Progress & Resilience
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadSpeedMbps, setUploadSpeedMbps] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const hiddenVideoRef = useRef<HTMLVideoElement>(null);
  const hiddenCanvasRef = useRef<HTMLCanvasElement>(null);
  const dropZoneRef = useRef<HTMLDivElement>(null);

  // Reset state when opening/closing
  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setStep('select');
      setVideoFile(null);
      setVideoUrl('');
      setExtractedFrames([]);
      setSelectedThumbUrl('');
      setUploadProgress(0);
      setErrorMsg('');
      setIsRecording(false);
    }
  }, [isOpen]);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, []);

  // Live Camera Streaming Setup
  const startCameraStream = async () => {
    try {
      setErrorMsg('');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 1080 }, height: { ideal: 1920 } },
        audio: true
      });
      cameraStreamRef.current = stream;
      if (liveVideoPreviewRef.current) {
        liveVideoPreviewRef.current.srcObject = stream;
      }
      setMode('camera');
    } catch (err: any) {
      console.error('Camera access error:', err);
      setErrorMsg('Could not access camera/microphone. Please check browser permissions.');
    }
  };

  const stopCameraStream = () => {
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach(track => track.stop());
      cameraStreamRef.current = null;
    }
    if (liveVideoPreviewRef.current) {
      liveVideoPreviewRef.current.srcObject = null;
    }
    setIsRecording(false);
  };

  const startRecording = () => {
    if (!cameraStreamRef.current) return;
    recordedChunksRef.current = [];
    try {
      const recorder = new MediaRecorder(cameraStreamRef.current, { mimeType: 'video/webm;codecs=vp9,opus' });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
        const recordedFile = new File([blob], `recorded_clip_${Date.now()}.webm`, { type: 'video/webm' });
        stopCameraStream();
        setMode('upload');
        handleVideoSelected(recordedFile);
      };

      recorder.start(100);
      setIsRecording(true);
      setRecordingSeconds(0);
    } catch (e: any) {
      setErrorMsg('Recording failed: ' + e.message);
    }
  };

  // Recording Timer
  useEffect(() => {
    let interval: any = null;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingSeconds(s => s + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
    }
  };

  // File Validation & Metadata Extraction
  const handleVideoSelected = async (file: File) => {
    setErrorMsg('');
    if (!file.type.startsWith('video/') && !['.mp4', '.mov', '.webm', '.avi', '.mkv'].some(ext => file.name.endsWith(ext))) {
      setErrorMsg('Unsupported file format. Please upload an MP4, MOV, WebM, or AVI video.');
      return;
    }

    if (file.size > 500 * 1024 * 1024) {
      setErrorMsg('Video file exceeds maximum allowed limit of 500MB.');
      return;
    }

    setVideoFile(file);
    const objectUrl = URL.createObjectURL(file);
    setVideoUrl(objectUrl);
    setStep('processing');

    // Load video element to inspect resolution, duration, and extract cover frames
    const tempVideo = hiddenVideoRef.current || document.createElement('video');
    tempVideo.preload = 'metadata';
    tempVideo.src = objectUrl;

    tempVideo.onloadedmetadata = async () => {
      const dur = tempVideo.duration || 15;
      const w = tempVideo.videoWidth || 1080;
      const h = tempVideo.videoHeight || 1920;
      let ratio: '9:16' | '4:5' | '16:9' | '1:1' | '4:3' = '9:16';

      const aspect = w / h;
      if (aspect < 0.65) ratio = '9:16';
      else if (aspect >= 0.65 && aspect < 0.95) ratio = '4:5';
      else if (aspect >= 0.95 && aspect <= 1.05) ratio = '1:1';
      else if (aspect > 1.05 && aspect <= 1.4) ratio = '4:3';
      else ratio = '16:9';

      setVideoMetadata({
        duration: Math.round(dur * 10) / 10,
        width: w,
        height: h,
        resolution: `${w}x${h}`,
        aspectRatio: ratio,
        size: file.size,
        codec: 'H.264 / AAC',
        bitrate: Math.round((file.size * 8) / dur),
      });

      // Extract 3 snapshot frames for thumbnail selection
      const frames: string[] = [];
      const canvas = hiddenCanvasRef.current || document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');

      const times = [0.1, dur * 0.3, dur * 0.6, dur * 0.9];
      for (const time of times) {
        tempVideo.currentTime = time;
        await new Promise((r) => {
          tempVideo.onseeked = r;
        });
        if (ctx) {
          ctx.drawImage(tempVideo, 0, 0, w, h);
          const dataUri = canvas.toDataURL('image/jpeg', 0.85);
          frames.push(dataUri);
        }
      }

      setExtractedFrames(frames);
      setSelectedThumbUrl(frames[0] || '');
      setStep('metadata');
    };

    tempVideo.onerror = () => {
      setErrorMsg('Could not read video metadata. The file may be corrupted.');
      setStep('select');
    };
  };

  // Drag & drop handlers
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleVideoSelected(e.dataTransfer.files[0]);
    }
  };

  const addHashtag = () => {
    if (!hashtagInput.trim()) return;
    const tag = hashtagInput.trim().replace(/^#/, '');
    if (!hashtags.includes(tag)) {
      setHashtags([...hashtags, tag]);
    }
    setHashtagInput('');
  };

  const removeHashtag = (tag: string) => {
    setHashtags(hashtags.filter(h => h !== tag));
  };

  const addMention = () => {
    if (!mentionInput.trim()) return;
    const m = mentionInput.trim().replace(/^@/, '');
    if (!mentions.includes(m)) {
      setMentions([...mentions, m]);
    }
    setMentionInput('');
  };

  const removeMention = (m: string) => {
    setMentions(mentions.filter(item => item !== m));
  };

  // Publish / Upload Execution
  const handlePublish = async () => {
    if (!videoFile && !videoUrl) {
      setErrorMsg('No video file selected.');
      return;
    }

    setStep('publishing');
    setUploadProgress(10);
    setErrorMsg('');

    try {
      let finalVideoUrl = videoUrl;
      let finalThumbUrl = selectedThumbUrl;

      // 1. Upload Video File
      if (videoFile) {
        const startTime = Date.now();
        const uploadRes = await api.uploadMedia(videoFile, (percent) => {
          setUploadProgress(percent);
          const elapsedSec = (Date.now() - startTime) / 1000;
          if (elapsedSec > 0) {
            const bytesSent = (videoFile.size * percent) / 100;
            const mbps = (bytesSent / (1024 * 1024)) / elapsedSec;
            setUploadSpeedMbps(Math.round(mbps * 10) / 10);
          }
        });
        finalVideoUrl = uploadRes.url;
      }

      // 2. Upload Selected Thumbnail if dataUri
      if (selectedThumbUrl && selectedThumbUrl.startsWith('data:')) {
        const thumbRes = await api.uploadMedia(selectedThumbUrl);
        finalThumbUrl = thumbRes.url;
      }

      // 3. Create Clip Record in Permanent DB
      const newClip = await api.createClip({
        videoUrl: finalVideoUrl,
        thumbnailUrl: finalThumbUrl || 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&q=80&w=400',
        previewUrl: finalThumbUrl || finalVideoUrl,
        caption: caption.trim(),
        hashtags,
        mentions,
        soundTitle: soundTitle.trim() || undefined,
        soundAuthor: soundAuthor.trim() || undefined,
        location: location.trim() || undefined,
        category,
        visibility,
        allowComments,
        allowDuet,
        allowDownloads,
        duration: videoMetadata.duration,
        width: videoMetadata.width,
        height: videoMetadata.height,
        resolution: videoMetadata.resolution,
        aspectRatio: videoMetadata.aspectRatio,
        size: videoMetadata.size,
        codec: videoMetadata.codec,
      });

      setUploadProgress(100);

      if (onSuccess) onSuccess(newClip);
      if (onClipCreated) onClipCreated(newClip);
      if (onReelCreated) onReelCreated(newClip);

      setTimeout(() => {
        onClose();
      }, 500);

    } catch (err: any) {
      console.error('Publish clip error:', err);
      setErrorMsg(err.message || 'Failed to publish clip. Please check your internet connection and retry.');
      setStep('metadata');
    }
  };

  console.log('Rendering ClipUploadModal, isOpen:', isOpen);
  if (!isOpen) return null;

  return (
    <div 
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in overflow-y-auto"
      onClick={onClose}
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl text-zinc-100 flex flex-col max-h-[92vh] my-auto"
      >
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <span className="material-symbols-outlined text-xl">movie_filter</span>
            </span>
            <div>
              <h2 className="text-lg font-black text-white tracking-tight">Create & Publish Clip</h2>
              <p className="text-zinc-400 text-xs">Upload short video with production quality</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-white hover:bg-zinc-800 rounded-xl transition-colors"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        {/* Modal Content Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-6">
          {errorMsg && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/30 rounded-2xl flex items-center gap-2 text-rose-400 text-xs font-semibold">
              <span className="material-symbols-outlined text-base">warning</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Hidden metadata extraction elements */}
          <video ref={hiddenVideoRef} className="hidden" crossOrigin="anonymous" />
          <canvas ref={hiddenCanvasRef} className="hidden" />

          {/* STEP 1: Select File or Camera Mode */}
          {step === 'select' && mode === 'upload' && (
            <div className="space-y-4">
              <div 
                ref={dropZoneRef}
                onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                onDrop={handleDrop}
                className="border-2 border-dashed border-zinc-700 hover:border-emerald-500 rounded-3xl p-8 sm:p-12 text-center bg-zinc-900/30 hover:bg-zinc-900/60 transition-all flex flex-col items-center justify-center gap-4 cursor-pointer group"
                onClick={() => {
                  const input = document.createElement('input');
                  input.type = 'file';
                  input.accept = 'video/*';
                  input.onchange = (e: any) => {
                    if (e.target.files?.[0]) handleVideoSelected(e.target.files[0]);
                  };
                  input.click();
                }}
              >
                <div className="w-16 h-16 rounded-full bg-emerald-500/10 text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-inner">
                  <span className="material-symbols-outlined text-3xl">upload_file</span>
                </div>
                <div>
                  <h3 className="text-white text-base font-bold">Select video file to upload</h3>
                  <p className="text-zinc-400 text-xs mt-1">Drag & drop video here or click to browse</p>
                  <p className="text-zinc-500 text-[11px] mt-2">MP4, WebM, MOV or AVI up to 500MB • 9:16 vertical recommended</p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={startCameraStream}
                  className="w-full py-3 px-4 bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 rounded-2xl text-xs font-bold text-white flex items-center justify-center gap-2 transition-colors"
                >
                  <span className="material-symbols-outlined text-rose-400">videocam</span>
                  Record with Camera
                </button>
              </div>
            </div>
          )}

          {/* STEP 1 CAMERA MODE */}
          {step === 'select' && mode === 'camera' && (
            <div className="space-y-4 text-center">
              <div className="relative aspect-[9/16] max-w-xs mx-auto bg-black rounded-3xl overflow-hidden border border-zinc-800 shadow-2xl">
                <video 
                  ref={liveVideoPreviewRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover"
                />
                <div className="absolute top-4 left-4 px-3 py-1 bg-black/60 backdrop-blur text-white text-xs font-mono font-bold rounded-full flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${isRecording ? 'bg-rose-500 animate-ping' : 'bg-emerald-400'}`} />
                  <span>{Math.floor(recordingSeconds / 60).toString().padStart(2, '0')}:{(recordingSeconds % 60).toString().padStart(2, '0')}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-4">
                {!isRecording ? (
                  <button
                    type="button"
                    onClick={startRecording}
                    className="px-6 py-3 bg-rose-500 hover:bg-rose-600 text-white font-bold text-xs rounded-2xl shadow-lg flex items-center gap-2 transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm">fiber_manual_record</span>
                    Start Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={stopRecording}
                    className="px-6 py-3 bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs rounded-2xl border border-zinc-700 shadow-lg flex items-center gap-2 transition-colors"
                  >
                    <span className="material-symbols-outlined text-sm text-rose-400">stop</span>
                    Stop & Process
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setMode('upload');
                  }}
                  className="px-4 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-xs font-bold rounded-2xl transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* STEP 2: PROCESSING & METADATA EXTRACTION */}
          {step === 'processing' && (
            <div className="py-12 text-center space-y-4">
              <div className="w-12 h-12 border-3 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto shadow-lg" />
              <h3 className="text-white text-base font-bold">Analyzing Video & Extracting Covers...</h3>
              <p className="text-zinc-400 text-xs">Generating video thumbnails, checking resolution, and preparing upload stream</p>
            </div>
          )}

          {/* STEP 3: METADATA & COVER SELECTION FORM */}
          {step === 'metadata' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Video Preview & Cover Pick */}
              <div className="space-y-4">
                <div className="aspect-[9/16] max-h-[360px] mx-auto rounded-2xl overflow-hidden shadow-2xl border border-zinc-800">
                  <RobustVideoPlayer 
                    src={videoUrl} 
                    poster={selectedThumbUrl}
                    autoPlay={false}
                    muted={true}
                    aspectRatio={videoMetadata.aspectRatio}
                  />
                </div>

                {/* Cover Frame Chooser */}
                {extractedFrames.length > 0 && (
                  <div>
                    <label className="text-xs font-bold text-zinc-300 block mb-2">Select Video Cover Thumbnail</label>
                    <div className="grid grid-cols-4 gap-2">
                      {extractedFrames.map((frame, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedThumbUrl(frame)}
                          className={`aspect-[9/16] rounded-xl overflow-hidden border-2 transition-all ${selectedThumbUrl === frame ? 'border-emerald-400 ring-2 ring-emerald-500/50 scale-105' : 'border-zinc-800 opacity-70 hover:opacity-100'}`}
                        >
                          <img src={frame} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Right Column: Form Fields */}
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Caption</label>
                  <textarea
                    rows={3}
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="Write a captivating title or story..."
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-2xl p-3 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-colors"
                  />
                </div>

                {/* Hashtags */}
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Hashtags</label>
                  <div className="flex gap-2 mb-2">
                    <input
                      type="text"
                      value={hashtagInput}
                      onChange={(e) => setHashtagInput(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addHashtag(); } }}
                      placeholder="Add tag (e.g. #campus)"
                      className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={addHashtag}
                      className="px-3 py-1.5 bg-zinc-800 hover:bg-zinc-700 text-xs font-bold rounded-xl text-white"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {hashtags.map(h => (
                      <span key={h} className="px-2.5 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full text-[11px] font-bold flex items-center gap-1">
                        #{h}
                        <button type="button" onClick={() => removeHashtag(h)} className="hover:text-white">×</button>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Sound Info */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-xs font-bold text-zinc-300 block mb-1">Sound Track Title</label>
                    <input
                      type="text"
                      value={soundTitle}
                      onChange={(e) => setSoundTitle(e.target.value)}
                      placeholder="Original Audio"
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-zinc-300 block mb-1">Category</label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                    >
                      {CATEGORIES.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Privacy & Toggles */}
                <div>
                  <label className="text-xs font-bold text-zinc-300 block mb-1">Visibility</label>
                  <select
                    value={visibility}
                    onChange={(e) => setVisibility(e.target.value as any)}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl p-2.5 text-xs text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="public">Public (Everyone can discover)</option>
                    <option value="followers">Followers Only</option>
                    <option value="private">Private (Only Me)</option>
                  </select>
                </div>

                {/* Toggle Controls */}
                <div className="pt-2 space-y-2 text-xs">
                  <label className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl cursor-pointer">
                    <span className="text-zinc-300 font-medium">Allow Comments</span>
                    <input
                      type="checkbox"
                      checked={allowComments}
                      onChange={(e) => setAllowComments(e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl cursor-pointer">
                    <span className="text-zinc-300 font-medium">Allow Duet & Remix</span>
                    <input
                      type="checkbox"
                      checked={allowDuet}
                      onChange={(e) => setAllowDuet(e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </label>
                  <label className="flex items-center justify-between p-2 bg-zinc-900/40 rounded-xl cursor-pointer">
                    <span className="text-zinc-300 font-medium">Allow Video Downloads</span>
                    <input
                      type="checkbox"
                      checked={allowDownloads}
                      onChange={(e) => setAllowDownloads(e.target.checked)}
                      className="accent-emerald-500 w-4 h-4"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: PUBLISHING PROGRESS */}
          {step === 'publishing' && (
            <div className="py-10 text-center space-y-6">
              <div className="relative w-24 h-24 mx-auto flex items-center justify-center">
                <div className="absolute inset-0 border-4 border-zinc-800 rounded-full" />
                <div 
                  className="absolute inset-0 border-4 border-emerald-400 rounded-full animate-spin border-t-transparent" 
                />
                <span className="text-lg font-black text-white font-mono">{uploadProgress}%</span>
              </div>

              <div>
                <h3 className="text-white text-base font-bold">Uploading & Registering Clip...</h3>
                <p className="text-zinc-400 text-xs mt-1">
                  {uploadSpeedMbps > 0 ? `Speed: ${uploadSpeedMbps} MB/s • Permanent Storage` : 'Optimizing video stream'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="p-4 border-t border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <button
            type="button"
            onClick={onClose}
            disabled={step === 'publishing'}
            className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 text-xs font-bold rounded-xl transition-colors disabled:opacity-50"
          >
            Cancel
          </button>

          {step === 'metadata' && (
            <button
              type="button"
              onClick={handlePublish}
              className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold rounded-xl shadow-lg transition-all flex items-center gap-2"
            >
              <span className="material-symbols-outlined text-sm">send</span>
              Publish Clip
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const ReelUploadModal = ClipUploadModal;
