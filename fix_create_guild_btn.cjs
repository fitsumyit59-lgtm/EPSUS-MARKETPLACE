const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const t1 = `              <button
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setIsCreatingCommunity(true);
                }}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-200 text-sm font-semibold transition-all"
              >
                <span className="material-symbols-outlined text-lg">group_add</span>
                Create Guild
              </button>`;

const r1 = `              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => {
                  if (!currentUser) onOpenAuth();
                  else setIsCreatingCommunity(true);
                }}
                className="relative overflow-hidden flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-500 to-indigo-500 text-white font-bold text-sm shadow-[0_0_20px_rgba(59,130,246,0.3)] transition-all group"
              >
                <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                <span className="material-symbols-outlined text-lg relative z-10 group-hover:rotate-12 transition-transform duration-300">group_add</span>
                <span className="relative z-10">Create Guild</span>
              </motion.button>`;

if (code.includes(t1)) {
  fs.writeFileSync('src/views/CommunityView.tsx', code.replace(t1, r1));
  console.log("Success");
} else {
  console.log("Not found");
}
