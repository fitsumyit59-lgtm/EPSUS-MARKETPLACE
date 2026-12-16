const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

// I also want to make sure the inline "What's on your mind" create post button is perfect
const t = `              {(activeTab === 'foryou' || activeTab === 'feed') && (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mb-2 p-3 sm:p-4 bg-zinc-900 border border-zinc-800 rounded-2xl flex items-center gap-3 hover:border-zinc-700 transition-colors shadow-lg cursor-pointer group"
                  onClick={() => {
                    if (!currentUser) onOpenAuth();
                    else setIsCreatingPost(true);
                  }}
                >`;

if (code.includes(t)) {
  console.log("Inline post is present");
} else {
  console.log("Inline post missing");
}
