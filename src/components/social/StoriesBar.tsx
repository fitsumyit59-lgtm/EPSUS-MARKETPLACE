import React from 'react';
import { motion } from 'motion/react';
import { Story, User } from '../../types';

interface StoriesBarProps {
  stories: Story[];
  onSelectStory: (story: Story) => void;
  currentUser: User | null;
  onAddStory: () => void;
}

export const StoriesBar: React.FC<StoriesBarProps> = ({
  stories,
  onSelectStory,
  currentUser,
  onAddStory,
}) => {
  // Group stories by user (showing only one circle per user)
  const userStories = React.useMemo(() => {
    const validStories = (stories || []).filter(s => s && s.id && s.userId);
    const groups: Record<string, Story[]> = {};
    validStories.forEach(s => {
      if (!groups[s.userId]) groups[s.userId] = [];
      groups[s.userId].push(s);
    });
    return Object.values(groups).map(group => group[0]); // Just take the first one for the circle
  }, [stories]);

  return (
    <div className="flex items-center gap-4 overflow-x-auto hide-scrollbar py-2 px-1">
      {/* Add Story Button */}
      <div className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group" onClick={onAddStory}>
        <div className="relative w-16 h-16 rounded-full p-0.5 border-2 border-dashed border-zinc-700 group-hover:border-emerald-500 transition-colors flex items-center justify-center bg-zinc-900 overflow-hidden">
          {currentUser ? (
            <img src={currentUser.avatar} alt="You" className="w-full h-full rounded-full object-cover opacity-50" />
          ) : (
            <div className="w-full h-full rounded-full bg-zinc-800" />
          )}
          <div className="absolute inset-0 flex items-center justify-center">
            <span className="material-symbols-outlined text-emerald-400 font-bold">add</span>
          </div>
        </div>
        <span className="text-[10px] font-bold text-zinc-400 group-hover:text-zinc-200">Your Story</span>
      </div>

      {/* User Stories */}
      {userStories.map((story) => (
        <motion.div
          key={story.id}
          whileTap={{ scale: 0.95 }}
          onClick={() => onSelectStory(story)}
          className="flex flex-col items-center gap-1.5 shrink-0 cursor-pointer group"
        >
          <div className="w-16 h-16 rounded-full p-[2px] bg-gradient-to-tr from-amber-400 via-emerald-500 to-cyan-500 shadow-lg group-active:scale-95 transition-transform">
            <div className="w-full h-full rounded-full border-2 border-zinc-950 overflow-hidden bg-zinc-900">
              <img src={story.userAvatar} alt={story.userName} className="w-full h-full object-cover" />
            </div>
          </div>
          <span className="text-[10px] font-bold text-zinc-300 truncate max-w-[64px] group-hover:text-white transition-colors">
            {story.userName.split(' ')[0]}
          </span>
        </motion.div>
      ))}
    </div>
  );
};
