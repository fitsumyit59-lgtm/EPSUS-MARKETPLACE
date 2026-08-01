import React, { useState, useEffect } from 'react';
import { ProductCategory, Product, User } from '../types';
import { CameraViewfinder } from '../components/CameraViewfinder';
import { api } from '../services/api';
import { 
  X, 
  Save, 
  CheckCircle2, 
  Loader2, 
  CloudUpload, 
  Sparkles, 
  Zap,
  MapPin,
  Tag,
  DollarSign,
  FileText,
  BadgeCheck,
  LayoutGrid,
  Store,
  Wand2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SellViewProps {
  currentUser?: User | null;
  onClose: () => void;
  onSubmitListing: (listingData: Partial<Product>) => Promise<void>;
  anonymousAdmin?: boolean;
}

const CATEGORIES: ProductCategory[] = [
  'Electronics',
  'Education',
  'Fashion',
  'Food & Drinks',
  'Services',
  'Books',
  'Stationery',
  'Other',
];

export const SellView: React.FC<SellViewProps> = ({ currentUser, onClose, onSubmitListing, anonymousAdmin = false }) => {
  const [photos, setPhotos] = useState<string[]>([]);
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Electronics');
  const [condition, setCondition] = useState<'Brand New' | 'Like New' | 'Good' | 'Fair' | 'Refurbished'>('Like New');
  const [price, setPrice] = useState('');
  const [dormLocation, setDormLocation] = useState('Block B, R-204');
  const [description, setDescription] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [postAsAdminOfficial, setPostAsAdminOfficial] = useState((currentUser?.role === 'admin' || currentUser?.role === 'owner') && !anonymousAdmin);
  const [officialBadgeText, setOfficialBadgeText] = useState('👑 EUS OFFICIAL ADMIN PROVIDER');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'processing' | 'uploading' | 'finalizing' | 'success'>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [draftBanner, setDraftBanner] = useState(false);

  // Restore draft on initial load
  useEffect(() => {
    try {
      const saved = localStorage.getItem('euss_sell_draft');
      if (saved) {
        const draft = JSON.parse(saved);
        if (draft.productName) setProductName(draft.productName);
        if (draft.category) setCategory(draft.category);
        if (draft.price) setPrice(draft.price);
        if (draft.dormLocation) setDormLocation(draft.dormLocation);
        if (draft.description) setDescription(draft.description);
        if (draft.negotiable !== undefined) setNegotiable(draft.negotiable);
        if (Array.isArray(draft.photos) && draft.photos.length > 0) setPhotos(draft.photos);
      }
    } catch {}
  }, []);

  // Auto-save draft on changes
  useEffect(() => {
    if (productName || price || description || photos.length > 0) {
      const draftData = {
        productName,
        category,
        price,
        dormLocation,
        description,
        negotiable,
        photos
      };
      localStorage.setItem('euss_sell_draft', JSON.stringify(draftData));
    }
  }, [productName, category, price, dormLocation, description, negotiable, photos]);

  const [aiEnhancing, setAiEnhancing] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<string | null>(null);

  const handleAiEnhance = async () => {
    if (!productName && !description) {
      alert('Please enter at least an item title or description draft first!');
      return;
    }
    setAiEnhancing(true);
    try {
      const res = await api.aiEnhanceListing({
        title: productName,
        category,
        description,
        price: Number(price) || 0
      });

      if (res.enhancedTitle) setProductName(res.enhancedTitle);
      if (res.suggestedCategory && CATEGORIES.includes(res.suggestedCategory as any)) {
        setCategory(res.suggestedCategory as ProductCategory);
      }
      if (res.enhancedDescription) setDescription(res.enhancedDescription);
      if (res.pricingAdvice) setAiAdvice(res.pricingAdvice);
      if (res.suggestedPrice && (!price || Number(price) === 0)) {
        setPrice(String(res.suggestedPrice));
      }
    } catch (e) {
      console.error('AI Enhance error:', e);
    } finally {
      setAiEnhancing(false);
    }
  };

  const handleSaveDraft = () => {
    const draftData = {
      productName,
      category,
      price,
      dormLocation,
      description,
      negotiable,
      photos
    };
    localStorage.setItem('euss_sell_draft', JSON.stringify(draftData));
    setDraftBanner(true);
    setTimeout(() => setDraftBanner(false), 3000);
  };

  const handleAddPhoto = (photoUrl: string) => {
    if (photos.length < 10) {
      setPhotos((prev) => [...prev, photoUrl]);
    }
  };

  const handleRemovePhoto = (index: number) => {
    setPhotos((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!productName || !price) {
      alert('Please fill in product name and price.');
      return;
    }

    if (photos.length === 0) {
      alert('Please add at least one product photo before submitting.');
      return;
    }

    setIsSubmitting(true);
    setUploadStatus('processing');
    setUploadProgress(15);

    setTimeout(() => {
      setUploadStatus('uploading');
      setUploadProgress(40);
    }, 800);

    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          if (uploadStatus === 'uploading') setUploadStatus('finalizing');
          return 90;
        }
        return prev + 10;
      });
    }, 300);

    try {
      await onSubmitListing({
        name: productName,
        category,
        condition,
        price: Number(price),
        photos,
        dormLocation,
        description: description || `Fresh listing created on EUS Marketplace. Location: ${dormLocation}.`,
        negotiable,
        isAdminOfficial: (currentUser?.role === 'admin' || currentUser?.role === 'owner') ? postAsAdminOfficial : false,
        officialBadgeText: postAsAdminOfficial ? officialBadgeText : undefined,
      });

      clearInterval(interval);
      setUploadStatus('success');
      setUploadProgress(100);
      
      setTimeout(() => {
        setIsSubmitting(false);
        onClose();
      }, 1200);
    } catch (err) {
      console.error('Failed to submit listing:', err);
      setIsSubmitting(false);
      setUploadStatus('idle');
      clearInterval(interval);
    }
  };

  return (
    <div className="pb-28 md:pb-12 animate-fade-in max-w-3xl mx-auto px-3 sm:px-6">
      {draftBanner && (
        <div className="p-4 bg-emerald-950/90 border border-emerald-500/50 rounded-2xl text-emerald-300 font-bold text-sm flex items-center justify-between gap-2 my-4 shadow-xl animate-fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 size={18} className="text-emerald-400" />
            <span>Listing draft saved safely to local storage!</span>
          </div>
          <button onClick={() => setDraftBanner(false)} className="text-xs underline text-emerald-400 font-bold">Dismiss</button>
        </div>
      )}

      {/* Header Bar */}
      <div className="flex items-center justify-between py-4 sm:py-6 border-b border-zinc-800/80 mb-6 bg-zinc-950/80 sticky top-0 z-30 backdrop-blur-md">
        <button
          onClick={onClose}
          type="button"
          className="w-10 h-10 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-400 hover:text-white hover:border-zinc-700 transition-all active:scale-95"
        >
          <X size={20} />
        </button>

        <div className="text-center">
          <h1 className="font-extrabold text-[18px] sm:text-[22px] text-zinc-100 tracking-tight flex items-center gap-2 justify-center">
            <Store className="w-5 h-5 text-emerald-400" />
            <span>Create Listing</span>
          </h1>
          <p className="text-[11px] text-zinc-400 font-medium">Post your item on EUS Campus Market</p>
        </div>

        <button
          onClick={handleSaveDraft}
          type="button"
          className="flex items-center gap-1.5 text-emerald-400 font-bold text-[12px] uppercase tracking-wider hover:text-emerald-300 transition-colors p-2"
        >
          <Save size={16} />
          <span className="hidden sm:inline">Draft</span>
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6 sm:space-y-8">
        {/* Photos Showcase Section */}
        <div className="space-y-2">
          <label className="flex items-center gap-2 text-[12px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
            <Sparkles size={14} className="text-emerald-400" />
            <span>Product Photos</span>
          </label>
          <CameraViewfinder
            photos={photos}
            onAddPhoto={handleAddPhoto}
            onRemovePhoto={handleRemovePhoto}
            maxPhotos={10}
          />
        </div>

        {/* Details Form Card */}
        <div className="bg-zinc-950 rounded-3xl p-4 sm:p-6 border border-zinc-800/80 space-y-5 shadow-xl">
          {/* Title & Category Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <Tag size={13} className="text-emerald-400" /> Item Title
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="e.g., iPhone 13, Scientific Calculator, Jacket..."
                className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3.5 text-[16px] sm:text-[15px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>

          {/* Category & Condition Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <LayoutGrid size={13} className="text-emerald-400" /> Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3.5 text-[16px] sm:text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat} className="bg-zinc-900 text-zinc-100">
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <Sparkles size={13} className="text-emerald-400" /> Item Condition
              </label>
              <select
                value={condition}
                onChange={(e) => setCondition(e.target.value as any)}
                className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3.5 text-[16px] sm:text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500 transition-all cursor-pointer"
              >
                <option value="Brand New" className="bg-zinc-900 text-zinc-100">Brand New (Unopened)</option>
                <option value="Like New" className="bg-zinc-900 text-zinc-100">Like New (Light usage)</option>
                <option value="Good" className="bg-zinc-900 text-zinc-100">Good (Normal wear)</option>
                <option value="Fair" className="bg-zinc-900 text-zinc-100">Fair (Functional with marks)</option>
                <option value="Refurbished" className="bg-zinc-900 text-zinc-100">Refurbished / Repaired</option>
              </select>
            </div>
          </div>
          </div>

          {/* Price & Pickup Location */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <DollarSign size={13} className="text-emerald-400" /> Price (ETB)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-[14px]">ETB</span>
                <input
                  type="number"
                  required
                  min="0"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 pl-14 pr-4 py-3.5 text-[16px] sm:text-[15px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <MapPin size={13} className="text-emerald-400" /> Pickup Location
              </label>
              <input
                type="text"
                value={dormLocation}
                onChange={(e) => setDormLocation(e.target.value)}
                placeholder="Block, Room, or Campus spot..."
                className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3.5 text-[16px] sm:text-[15px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-all"
              />
            </div>
          </div>

          {/* Item Description */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-[11px] font-bold text-zinc-400 uppercase tracking-wider ml-1">
                <FileText size={13} className="text-emerald-400" /> Description
              </label>

              <button
                type="button"
                onClick={handleAiEnhance}
                disabled={aiEnhancing}
                className="px-3 py-1 bg-gradient-to-r from-emerald-600/20 via-teal-600/20 to-cyan-600/20 hover:from-emerald-600/30 hover:to-cyan-600/30 border border-emerald-500/40 text-emerald-400 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm active:scale-95 disabled:opacity-50"
              >
                {aiEnhancing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>AI Enhancing...</span>
                  </>
                ) : (
                  <>
                    <Wand2 className="w-3.5 h-3.5 text-emerald-300" />
                    <span>✨ EUS AI Copywriter</span>
                  </>
                )}
              </button>
            </div>

            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe condition, specifications, warranty, or reasons for selling..."
              className="w-full rounded-2xl bg-zinc-900/60 border border-zinc-800 px-4 py-3.5 text-[16px] sm:text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition-all resize-none"
            />

            {aiAdvice && (
              <div className="p-3 bg-emerald-950/40 border border-emerald-500/30 rounded-xl text-xs text-emerald-300 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                <span><strong>AI Pricing & Listing Insight:</strong> {aiAdvice}</span>
              </div>
            )}
          </div>

          {/* Negotiable Checkbox */}
          <label className="flex items-center gap-3 cursor-pointer p-3.5 rounded-2xl bg-zinc-900/40 border border-zinc-800/80 hover:bg-zinc-900/70 transition-all">
            <input
              type="checkbox"
              checked={negotiable}
              onChange={(e) => setNegotiable(e.target.checked)}
              className="w-5 h-5 rounded-lg border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500"
            />
            <div className="flex flex-col">
              <span className="text-[13px] text-zinc-200 font-bold">Open to Negotiation</span>
              <span className="text-[11px] text-zinc-400">Buyers can send offer requests</span>
            </div>
          </label>

          {/* Admin Official Toggle */}
          {(currentUser?.role === 'admin' || currentUser?.role === 'owner') && !anonymousAdmin && (
            <div className="p-4 rounded-2xl bg-gradient-to-br from-amber-500/10 to-transparent border border-amber-500/30 space-y-3">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postAsAdminOfficial}
                  onChange={(e) => setPostAsAdminOfficial(e.target.checked)}
                  className="w-5 h-5 rounded-lg border-amber-500 bg-zinc-950 text-amber-500 focus:ring-amber-500 mt-0.5"
                />
                <div className="flex-1">
                  <span className="text-[13px] text-amber-200 font-bold flex items-center gap-1.5">
                    <BadgeCheck size={16} className="text-amber-400" /> Official Admin Listing
                  </span>
                  <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                    This listing will be pinned to the top of student marketplace feeds.
                  </p>
                </div>
              </label>

              {postAsAdminOfficial && (
                <div className="space-y-1.5 pt-2 border-t border-amber-500/20">
                  <label className="text-[10px] font-bold text-amber-400 uppercase tracking-wider ml-1">Custom Badge Label</label>
                  <input
                    type="text"
                    value={officialBadgeText}
                    onChange={(e) => setOfficialBadgeText(e.target.value)}
                    className="w-full rounded-xl bg-zinc-950 border border-amber-500/40 px-3.5 py-2 text-[12px] text-zinc-100 focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* Submit Progress & Button */}
        <div className="space-y-3 pt-2">
          <AnimatePresence>
            {isSubmitting && (
              <motion.div 
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-2.5"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-full bg-emerald-500/20 flex items-center justify-center text-emerald-400">
                      {uploadStatus === 'processing' && <Sparkles size={15} className="animate-pulse" />}
                      {uploadStatus === 'uploading' && <CloudUpload size={15} className="animate-bounce" />}
                      {uploadStatus === 'finalizing' && <Loader2 size={15} className="animate-spin" />}
                      {uploadStatus === 'success' && <CheckCircle2 size={15} />}
                    </div>
                    <div>
                      <p className="text-[12px] font-bold text-zinc-100">
                        {uploadStatus === 'processing' && 'Optimizing listing photos...'}
                        {uploadStatus === 'uploading' && 'Publishing to marketplace...'}
                        {uploadStatus === 'finalizing' && 'Saving product info...'}
                        {uploadStatus === 'success' && 'Product Listed Successfully!'}
                      </p>
                    </div>
                  </div>
                  <span className="text-[14px] font-extrabold text-emerald-400 tabular-nums">{uploadProgress}%</span>
                </div>

                <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full bg-emerald-500"
                    animate={{ width: `${uploadProgress}%` }}
                    transition={{ type: 'spring', damping: 20, stiffness: 100 }}
                  />
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={isSubmitting || photos.length === 0}
            className={`w-full py-4 rounded-2xl font-black text-[15px] uppercase tracking-wider flex items-center justify-center gap-2 transition-transform active:scale-95 shadow-xl ${
              isSubmitting || photos.length === 0
                ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-60'
                : 'bg-emerald-500 hover:bg-emerald-400 text-zinc-950 shadow-emerald-500/20'
            }`}
          >
            {isSubmitting ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                <span>Publishing...</span>
              </>
            ) : (
              <>
                <Zap size={20} fill="currentColor" />
                <span>Publish Listing Now</span>
              </>
            )}
          </button>
          
          {photos.length === 0 && !isSubmitting && (
            <p className="text-center text-[12px] text-zinc-400 font-medium">
              Please add at least 1 photo of your item to post
            </p>
          )}
        </div>
      </form>
    </div>
  );
};
