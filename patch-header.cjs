const fs = require('fs');
let code = fs.readFileSync('src/components/Header.tsx', 'utf8');

// interface
code = code.replace(/interface HeaderProps \{/, "interface HeaderProps {\n  cartCount: number;\n  onOpenCart: () => void;");

// parameters
code = code.replace(/const Header: React.FC<HeaderProps> = \(\{/, "const Header: React.FC<HeaderProps> = ({\n  cartCount,\n  onOpenCart,");

// Add button near notifications
const oldNotifBtn = `<button
            onClick={onToggleNotifs}
            className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">notifications</span>
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-zinc-950">
                {unreadNotifsCount}
              </span>
            )}
          </button>`;

const newBtns = `<button
            onClick={onOpenCart}
            className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">shopping_cart</span>
            {cartCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-zinc-950">
                {cartCount}
              </span>
            )}
          </button>
          <button
            onClick={onToggleNotifs}
            className="relative w-10 h-10 flex items-center justify-center rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-emerald-400 hover:border-emerald-500/50 transition-colors shadow-sm"
          >
            <span className="material-symbols-outlined text-[20px]">notifications</span>
            {unreadNotifsCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-emerald-500 text-white text-[9px] font-bold flex items-center justify-center rounded-full border-2 border-zinc-950">
                {unreadNotifsCount}
              </span>
            )}
          </button>`;

code = code.replace(oldNotifBtn, newBtns);
fs.writeFileSync('src/components/Header.tsx', code);
