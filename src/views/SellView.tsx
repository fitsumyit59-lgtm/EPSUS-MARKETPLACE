import React, { useState } from 'react';
import { ProductCategory, Product, User } from '../types';
import { CameraViewfinder } from '../components/CameraViewfinder';

interface SellViewProps {
  currentUser?: User | null;
  onClose: () => void;
  onSubmitListing: (listingData: Partial<Product>) => Promise<void>;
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

export const SellView: React.FC<SellViewProps> = ({ currentUser, onClose, onSubmitListing }) => {
  const [photos, setPhotos] = useState<string[]>([
    'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=800&q=80',
  ]);
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Electronics');
  const [price, setPrice] = useState('');
  const [dormLocation, setDormLocation] = useState('Block B, R-204');
  const [description, setDescription] = useState('');
  const [negotiable, setNegotiable] = useState(false);
  const [postAsAdminOfficial, setPostAsAdminOfficial] = useState(currentUser?.role === 'admin');
  const [officialBadgeText, setOfficialBadgeText] = useState('👑 EPSUS OFFICIAL ADMIN PROVIDER');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  const handleAddPhoto = (photoUrl: string) => {
    if (photos.length < 5) {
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

    setIsSubmitting(true);
    setUploadProgress(10);

    // Simulate realistic upload progress bar as requested by design
    const interval = setInterval(() => {
      setUploadProgress((prev) => {
        if (prev >= 90) {
          clearInterval(interval);
          return 90;
        }
        return prev + 25;
      });
    }, 200);

    try {
      await onSubmitListing({
        name: productName,
        category,
        price: Number(price),
        photos,
        dormLocation,
        description: description || `Fresh listing created on EPSU Marketplace. Location: ${dormLocation}.`,
        negotiable,
        isAdminOfficial: currentUser?.role === 'admin' ? postAsAdminOfficial : false,
        officialBadgeText: postAsAdminOfficial ? officialBadgeText : undefined,
      });

      setUploadProgress(100);
      setTimeout(() => {
        setIsSubmitting(false);
        onClose();
      }, 500);
    } catch (err) {
      console.error('Failed to submit listing:', err);
      setIsSubmitting(false);
      clearInterval(interval);
    }
  };

  return (
    <div className="pb-24 md:pb-8 animate-fade-in max-w-2xl mx-auto">
      {/* Header matching Google Stitch New Listing UI */}
      <div className="flex justify-between items-center py-4 border-b border-zinc-800 mb-4">
        <button
          onClick={onClose}
          aria-label="Close"
          className="text-zinc-400 hover:text-white p-2 rounded-full hover:bg-zinc-800 transition-colors"
        >
          <span className="material-symbols-outlined text-[24px]">close</span>
        </button>
        <h1 className="font-bold text-[20px] text-emerald-400">New Listing</h1>
        <button
          onClick={() => alert('Draft saved successfully!')}
          className="text-emerald-400 font-bold text-[14px] hover:underline transition-opacity"
        >
          Drafts
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Camera Feature Component */}
        <CameraViewfinder
          photos={photos}
          onAddPhoto={handleAddPhoto}
          onRemovePhoto={handleRemovePhoto}
          maxPhotos={5}
        />

        {/* Form Fields Card */}
        <section className="bg-zinc-950 rounded-2xl p-5 shadow-level-1 border border-zinc-800 space-y-4 text-zinc-100">
          <div>
            <label className="block text-[13px] font-semibold text-zinc-300 mb-1">
              Product Name
            </label>
            <input
              type="text"
              required
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g. Modern Desk Lamp"
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-zinc-300 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ProductCategory)}
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-[13px] font-semibold text-zinc-300 mb-1">
                Price (ETB)
              </label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-[14px]">
                  Br.
                </span>
                <input
                  type="number"
                  required
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 pl-12 pr-4 py-3 text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-semibold text-zinc-300 mb-1">
                Dorm / Location
              </label>
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-[20px]">
                  location_on
                </span>
                <input
                  type="text"
                  value={dormLocation}
                  onChange={(e) => setDormLocation(e.target.value)}
                  placeholder="e.g. Block B, R-204"
                  className="w-full rounded-xl bg-zinc-900 border border-zinc-800 pl-10 pr-4 py-3 text-[15px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[13px] font-semibold text-zinc-300 mb-1">
              Item Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe condition, features, reason for selling..."
              className="w-full rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-3 text-[14px] text-zinc-100 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="pt-1">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={negotiable}
                onChange={(e) => setNegotiable(e.target.checked)}
                className="w-5 h-5 rounded border-zinc-700 bg-zinc-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span className="text-[14px] text-zinc-300 font-medium">
                Price is negotiable
              </span>
            </label>
          </div>

          {/* Admin Official Option */}
          {currentUser?.role === 'admin' && (
            <div className="pt-4 border-t border-zinc-800 space-y-3 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4 rounded-xl border-amber-500/30 border">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={postAsAdminOfficial}
                  onChange={(e) => setPostAsAdminOfficial(e.target.checked)}
                  className="w-5 h-5 rounded border-amber-500 bg-zinc-900 text-amber-500 focus:ring-amber-500 mt-0.5"
                />
                <div>
                  <span className="text-[14px] text-amber-200 font-bold flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-amber-400">verified</span>
                    Post as EPSUS Official Admin Seller / Provider
                  </span>
                  <p className="text-[12px] text-zinc-400 mt-0.5">
                    This listing will be automatically approved, featured, and <strong className="text-amber-300">PINNED AT THE TOP</strong> of market feeds for all customers.
                  </p>
                </div>
              </label>

              {postAsAdminOfficial && (
                <div className="pt-2 pl-8 space-y-1.5">
                  <label className="block text-[12px] font-bold text-amber-300">
                    Custom Official Badge Text:
                  </label>
                  <input
                    type="text"
                    value={officialBadgeText}
                    onChange={(e) => setOfficialBadgeText(e.target.value)}
                    placeholder="e.g. 👑 EPSUS OFFICIAL PRINTING PROVIDER"
                    className="w-full rounded-xl bg-zinc-900 border border-amber-500/50 px-3.5 py-2 text-[13px] text-zinc-100 focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>
          )}
        </section>

        {/* Progress Container & Submit Area */}
        <section className="pt-2">
          {isSubmitting && (
            <div className="w-full mb-3">
              <div className="flex justify-between items-center mb-1 text-[12px]">
                <span className="text-zinc-400">Uploading product photos...</span>
                <span className="text-emerald-400 font-bold">{uploadProgress}%</span>
              </div>
              <div className="w-full h-2 bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300 ease-out"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[16px] flex items-center justify-center gap-2 transition-all active:scale-95 shadow-lg emerald-glow"
          >
            {isSubmitting ? (
              <>
                <span className="material-symbols-outlined animate-spin text-[20px]">sync</span>
                Processing Listing...
              </>
            ) : (
              <>
                <span
                  className="material-symbols-outlined text-[22px]"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  publish
                </span>
                List Product
              </>
            )}
          </button>
        </section>
      </form>
    </div>
  );
};
