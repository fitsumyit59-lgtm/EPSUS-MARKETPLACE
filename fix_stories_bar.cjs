const fs = require('fs');

const content = `import React from 'react';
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
  const userStories = React.useMemo(() => {
    const validStories = (stories || []).filter(s => s && s.id && s.userId);
    const groups: Record<string, Story[]> = {};
    validStories.forEach(s => {
      if (!groups[s.userId]) groups[s.userId] = [];
      groups[s.userId].push(s);
    });
    return Object.values(groups).map(group => group[0]);
  }, [stories]);

  return (
    <div className="flex items-center gap-3 overflow-x-auto hide-scrollbar py-2 px-1">
      {/* Add Campus Broadcast Button */}
      <div 
        className="flex flex-col shrink-0 cursor-pointer group relative w-24 h-36 rounded-2xl border-2 border-dashed border-zinc-700 hover:border-accent-primary transition-all bg-zinc-900/50 overflow-hidden shadow-md"
        onClick={onAddStory}
      >
        <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center gap-2">
          <div className="w-8 h-8 rounded-full bg-accent-primary/20 text-accent-primary flex items-center justify-center group-hover:scale-110 transition-transform">
            <span className="material-symbols-outlined font-bold text-sm">add</span>
          </div>
          <span className="text-[10px] font-bold text-zinc-400 group-hover:text-accent-primary transition-colors">Broadcast</span>
        </div>
      </div>

      {/* Broadcast Posters */}
      {userStories.map((story) => (
        <motion.div
          key={story.id}
          whileTap={{ scale: 0.95 }}
          onClick={() => onSelectStory(story)}
          className="shrink-0 cursor-pointer group relative w-24 h-36 rounded-2xl overflow-hidden shadow-md border border-zinc-800/80 hover:border-accent-primary/50 transition-colors"
        >
          {/* Background image if it's a photo story */}
          {story.mediaType === 'image' && story.mediaUrl ? (
            <img src={story.mediaUrl} alt="" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-zinc-800 to-zinc-900" />
          )}
          
          <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
          
          {/* User Info overlay */}
          <div className="absolute inset-x-0 bottom-0 p-2 flex flex-col items-center text-center gap-1">
            <div className="w-8 h-8 rounded-full p-[2px] bg-accent-primary/50">
              <div className="w-full h-full rounded-full overflow-hidden border border-zinc-950 bg-zinc-900">
                <img src={story.userAvatar} alt={story.userName} className="w-full h-full object-cover" />
              </div>
            </div>
            <span className="text-[9px] font-bold text-white truncate w-full shadow-black drop-shadow-md">
              {story.userName.split(' ')[0]}
            </span>
          </div>
        </motion.div>
      ))}
    </div>
  );
};
`;

fs.writeFileSync('src/components/social/StoriesBar.tsx', content);
