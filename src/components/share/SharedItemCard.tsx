import React from 'react';
import { ShareableItem, ShareableType } from '../../types';
import { 
  ShoppingBag, Video, MessageSquare, Wrench, User, 
  Megaphone, Calendar, FileText, ExternalLink, ChevronRight, Users
} from 'lucide-react';

interface SharedItemCardProps {
  item: ShareableItem;
  onClick?: (item: ShareableItem) => void;
  compact?: boolean;
}

export const SharedItemCard: React.FC<SharedItemCardProps> = ({ item, onClick, compact = false }) => {
  if (!item) return null;

  const getTypeDetails = (type: ShareableType) => {
    switch (type) {
      case 'product':
        return {
          label: 'Marketplace Product',
          icon: ShoppingBag,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
          actionText: 'View Product'
        };
      case 'clip':
      case 'reel':
        return {
          label: 'Short Clip',
          icon: Video,
          color: 'text-rose-400 bg-rose-500/10 border-rose-500/30',
          actionText: 'Watch Clip'
        };
      case 'post':
        return {
          label: 'Community Post',
          icon: MessageSquare,
          color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/30',
          actionText: 'View Post'
        };
      case 'service':
        return {
          label: 'Campus Service',
          icon: Wrench,
          color: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
          actionText: 'View Service'
        };
      case 'profile':
        return {
          label: 'Student Profile',
          icon: User,
          color: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
          actionText: 'View Profile'
        };
      case 'announcement':
        return {
          label: 'Announcement',
          icon: Megaphone,
          color: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
          actionText: 'Read Announcement'
        };
      case 'event':
        return {
          label: 'Campus Event',
          icon: Calendar,
          color: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
          actionText: 'View Event'
        };
      case 'file':
      case 'image':
        return {
          label: 'Shared Document',
          icon: FileText,
          color: 'text-zinc-400 bg-zinc-500/10 border-zinc-500/30',
          actionText: 'Open File'
        };
      case 'group':
        return {
          label: 'Community Group',
          icon: Users,
          color: 'text-pink-400 bg-pink-500/10 border-pink-500/30',
          actionText: 'View Group'
        };
      default:
        return {
          label: 'Shared Item',
          icon: ExternalLink,
          color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30',
          actionText: 'Open Item'
        };
    }
  };

  const typeConfig = getTypeDetails(item.type);
  const IconComponent = typeConfig.icon;
  const imagePreview = item.imageUrl || item.thumbnailUrl;

  return (
    <div 
      onClick={() => onClick && onClick(item)}
      className={`group relative overflow-hidden bg-zinc-900/90 border border-zinc-800 hover:border-emerald-500/40 rounded-2xl p-3 transition-all cursor-pointer shadow-lg hover:shadow-emerald-500/10 my-1.5 ${
        compact ? 'max-w-xs' : 'max-w-md w-full'
      }`}
    >
      {/* Type Tag Header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${typeConfig.color}`}>
          <IconComponent className="w-3.5 h-3.5" />
          <span>{typeConfig.label}</span>
        </div>
        {item.category && (
          <span className="text-[10px] font-medium text-zinc-500 truncate max-w-[100px]">
            {item.category}
          </span>
        )}
      </div>

      {/* Main Content Layout */}
      <div className="flex gap-3 items-start">
        {/* Preview Thumbnail */}
        {imagePreview ? (
          <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-zinc-950 shrink-0 border border-zinc-800/80">
            <img 
              src={imagePreview} 
              alt={item.title} 
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
            {(item.type === 'clip' || item.type === 'reel') && (
              <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                <Video className="w-5 h-5 text-white drop-shadow" />
              </div>
            )}
          </div>
        ) : (
          <div className={`w-14 h-14 rounded-xl flex items-center justify-center shrink-0 border ${typeConfig.color}`}>
            <IconComponent className="w-7 h-7" />
          </div>
        )}

        {/* Text Content */}
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-bold text-white line-clamp-1 group-hover:text-emerald-400 transition-colors">
            {item.title}
          </h4>

          {item.description && (
            <p className="text-xs text-zinc-400 line-clamp-2 mt-0.5 leading-relaxed">
              {item.description}
            </p>
          )}

          {/* Price or Author row */}
          <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-zinc-800/60">
            {item.price !== undefined && item.price !== null && (
              <span className="text-xs font-black text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                {typeof item.price === 'number' ? `$${item.price.toFixed(2)}` : item.price}
              </span>
            )}

            {item.authorName && (
              <div className="flex items-center gap-1.5 min-w-0">
                {item.authorAvatar && (
                  <img 
                    src={item.authorAvatar} 
                    alt={item.authorName} 
                    className="w-4 h-4 rounded-full object-cover shrink-0" 
                  />
                )}
                <span className="text-[11px] font-medium text-zinc-400 truncate">
                  {item.authorName}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tap to redirect action strip */}
      <div className="mt-2.5 pt-2 border-t border-zinc-800/50 flex items-center justify-between text-xs font-bold text-emerald-400 group-hover:translate-x-0.5 transition-transform">
        <span>{typeConfig.actionText}</span>
        <ChevronRight className="w-4 h-4 text-emerald-400" />
      </div>
    </div>
  );
};
