const fs = require('fs');
let code = fs.readFileSync('src/views/ProfileView.tsx', 'utf8');

const targetStr = `Sign In / Register Now →
          </button>
        </div>
        <div className="flex-1 text-center md:text-left space-y-2">`;

const idx = code.indexOf('Sign In / Register Now →');
if (idx !== -1) {
    const endStr = '        <div className="flex-1 text-center md:text-left space-y-2">';
    const endIdx = code.indexOf(endStr, idx);
    
    if (endIdx !== -1) {
        const replacement = `Sign In / Register Now →
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 md:pb-8 animate-fade-in max-w-2xl mx-auto text-zinc-100">
      <div className="bg-zinc-950 rounded-2xl p-6 shadow-level-1 border border-zinc-800 flex flex-col md:flex-row gap-6 items-center md:items-start relative overflow-hidden">
        
        {/* Cover Photo Backdrop */}
        <div className="absolute top-0 left-0 right-0 h-24 bg-gradient-to-r from-emerald-950 via-zinc-900 to-emerald-950 opacity-40 z-0" />

        <div className="relative z-10">
          <button
            onClick={() => {
              setAvatarTab('preset');
              setIsAvatarModalOpen(true);
            }}
            className="relative w-24 h-24 rounded-full border-4 border-zinc-950 overflow-hidden group shadow-lg"
          >
            <img src={currentUser.avatar} alt={currentUser.name} className="w-full h-full object-cover transition-transform group-hover:scale-105" />
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <span className="material-symbols-outlined text-white text-[24px]">photo_camera</span>
            </div>
          </button>
        </div>

        <div className="flex-1 text-center md:text-left space-y-2 relative z-10">`;

        code = code.substring(0, idx) + replacement + code.substring(endIdx + endStr.length);
        fs.writeFileSync('src/views/ProfileView.tsx', code);
        console.log("Patched!");
    } else {
        console.log("endIdx not found");
    }
} else {
    console.log("idx not found");
}
