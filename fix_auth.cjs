const fs = require('fs');

let content = fs.readFileSync('src/components/AuthModal.tsx', 'utf8');

// Replace the tab selection UI
const tabSelectionRegex = /\{\/\* Tab Selection \*\/\}\s*\{!googleCompletionData && \(\s*<div className="flex border-b border-zinc-800 bg-zinc-950\/40">[\s\S]*?<\/div>\s*\)\}/;
content = content.replace(tabSelectionRegex, '{/* Removed Tab Selection */}');

// Replace the sign in / sign up forms with just Google login + Admin toggle
const formsRegex = /\) : tab === 'signin' \? \([\s\S]*?\) : \(\s*<form onSubmit=\{handleSignUpSubmit\} className="space-y-3">[\s\S]*?<\/form>\s*\)/;

const newForms = `) : (
            <div className="space-y-6 py-6 text-center">
              <div className="mb-4">
                <h2 className="text-xl font-bold text-white mb-2">Welcome to EUS Nexus</h2>
                <p className="text-sm text-zinc-400">Join your campus community. Sign in or register with your Google account.</p>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-4 bg-white hover:bg-zinc-100 text-zinc-900 font-bold rounded-2xl text-[15px] transition-all shadow-lg flex items-center justify-center gap-4 disabled:opacity-50"
              >
                <svg className="w-6 h-6" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.2v3.15C3.18 21.31 7.22 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.2C.44 8.14 0 9.99 0 12s.44 3.86 1.2 5.4l4.08-3.15z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.18 2.69 1.2 6.6l4.08 3.15c.95-2.84 3.6-4.95 6.72-4.95z"/>
                </svg>
                <span>Continue with Google</span>
              </button>
              
              <div className="mt-8 text-xs text-zinc-600 font-semibold uppercase tracking-widest flex items-center gap-4 before:h-px before:flex-1 before:bg-zinc-800 after:h-px after:flex-1 after:bg-zinc-800">
                Staff Only
              </div>
              
              <div className="text-left mt-4">
                 {isForgotPasswordMode ? (
                  <form onSubmit={handleAdminSignInSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-semibold text-zinc-400 mb-1">Admin Email</label>
                      <input
                        type="email"
                        value={adminEmail}
                        onChange={(e) => setAdminEmail(e.target.value)}
                        className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 outline-none focus:border-accent-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-[12px] font-semibold text-zinc-400 mb-1">Admin Password</label>
                      <input
                        type="password"
                        value={adminPassword}
                        onChange={(e) => setAdminPassword(e.target.value)}
                        className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 outline-none focus:border-accent-primary"
                      />
                    </div>
                    <div className="flex gap-2">
                       <button
                        type="button"
                        onClick={() => setIsForgotPasswordMode(false)}
                        className="flex-1 py-2 text-zinc-400 hover:text-white bg-zinc-800 rounded-xl text-[13px] font-semibold"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex-1 py-2 bg-accent-primary hover:bg-accent-primary text-white font-bold rounded-xl text-[13px] transition-all shadow-md"
                      >
                        {loading ? 'Authenticating...' : 'Login as Admin'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsForgotPasswordMode(true)}
                    className="w-full py-2 border border-zinc-800 text-zinc-400 hover:bg-zinc-900 rounded-xl text-[12px] font-semibold transition-all"
                  >
                    Admin / Staff Login
                  </button>
                )}
              </div>
            </div>
          )`;

content = content.replace(formsRegex, newForms);
fs.writeFileSync('src/components/AuthModal.tsx', content);
