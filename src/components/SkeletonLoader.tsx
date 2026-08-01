import React from 'react';

export const ProductCardSkeleton: React.FC = () => {
  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl overflow-hidden shadow-sm animate-pulse">
      <div className="aspect-square bg-zinc-800/60 skeleton-box" />
      <div className="p-3 space-y-2">
        <div className="h-4 bg-zinc-800 rounded-md w-3/4 skeleton-box" />
        <div className="h-3 bg-zinc-800/80 rounded-md w-1/2 skeleton-box" />
        <div className="flex justify-between items-center pt-2">
          <div className="h-5 bg-zinc-800 rounded-md w-1/3 skeleton-box" />
          <div className="h-6 bg-zinc-800/80 rounded-full w-12 skeleton-box" />
        </div>
      </div>
    </div>
  );
};

export const PostCardSkeleton: React.FC = () => {
  return (
    <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-4 space-y-3 animate-pulse">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-zinc-800 skeleton-box flex-shrink-0" />
        <div className="space-y-1.5 flex-1">
          <div className="h-4 bg-zinc-800 rounded-md w-1/3 skeleton-box" />
          <div className="h-3 bg-zinc-800/60 rounded-md w-1/4 skeleton-box" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="h-4 bg-zinc-800 rounded-md w-full skeleton-box" />
        <div className="h-4 bg-zinc-800/80 rounded-md w-4/5 skeleton-box" />
      </div>
      <div className="h-48 bg-zinc-800/60 rounded-xl skeleton-box" />
    </div>
  );
};

export const ChatThreadSkeleton: React.FC = () => {
  return (
    <div className="flex items-center gap-3 p-3 bg-zinc-900/40 border-b border-zinc-800/60 animate-pulse">
      <div className="w-12 h-12 rounded-full bg-zinc-800 skeleton-box flex-shrink-0" />
      <div className="flex-1 space-y-2">
        <div className="flex justify-between">
          <div className="h-4 bg-zinc-800 rounded-md w-1/3 skeleton-box" />
          <div className="h-3 bg-zinc-800/60 rounded-md w-12 skeleton-box" />
        </div>
        <div className="h-3 bg-zinc-800/80 rounded-md w-2/3 skeleton-box" />
      </div>
    </div>
  );
};
