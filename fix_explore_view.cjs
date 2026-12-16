const fs = require('fs');
let content = fs.readFileSync('src/views/ExploreView.tsx', 'utf8');

// Replace FLAGSHIP HERO BANNER
const heroRegex = /\{\/\* FLAGSHIP HERO BANNER \*\/\}[\s\S]*?(?=\{\/\* SMART SEARCH)/;
const newHero = `{/* MARKETPLACE HEADER */}
      <div className="bg-zinc-950 rounded-3xl p-6 sm:p-8 border border-zinc-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="max-w-2xl">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 text-[11px] font-bold uppercase tracking-wider mb-4">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Campus Marketplace</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight mb-2">
            Buy, Sell & Trade
          </h1>
          <p className="text-[14px] text-zinc-400 leading-relaxed font-medium">
            Discover dorm items, textbooks, gadgets, services, and student deals with instant campus delivery and escrow verification.
          </p>
        </div>
        <div className="shrink-0">
          <button
            onClick={() => onNavigate('sell')}
            className="px-6 py-3 bg-white hover:bg-zinc-200 text-zinc-950 font-extrabold rounded-2xl text-[14px] transition-colors flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[20px]">add</span>
            <span>Post Listing</span>
          </button>
        </div>
      </div>
      
      `;
content = content.replace(heroRegex, newHero);

// Clean up CATEGORY SELECTOR
content = content.replace(/shadow-md emerald-glow/g, '');
content = content.replace(/hover:border-zinc-700/g, 'hover:bg-zinc-900');

fs.writeFileSync('src/views/ExploreView.tsx', content, 'utf8');
