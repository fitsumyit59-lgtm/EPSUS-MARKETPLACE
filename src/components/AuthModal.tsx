import React, { useState } from 'react';
import { UserRole, DormLocation, User } from '../types';
import { Logo } from './Logo';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLogin: (email: string, pass: string) => Promise<void>;
  onRegister: (data: {
    name: string;
    email: string;
    password: string;
    phone: string;
    dormLocation: DormLocation;
    role: UserRole;
  }) => Promise<void>;
  onQuickLogin: (role: UserRole) => Promise<void>;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onLogin,
  onRegister,
  onQuickLogin,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup' | 'admin'>('signin');

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Admin sign in state
  const [adminEmail, setAdminEmail] = useState('admin@gmail.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Sign up state
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [phone, setPhone] = useState('+251 9');
  const [block, setBlock] = useState('Block B');
  const [building, setBuilding] = useState('Building 1');
  const [room, setRoom] = useState('Room 101');
  const [role, setRole] = useState<UserRole>('student');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleAdminSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!adminEmail || !adminPassword) {
      setError('Please enter Admin Email and Admin Password.');
      return;
    }
    setLoading(true);
    try {
      await onLogin(adminEmail, adminPassword);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Admin authentication failed. Please verify admin credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please enter both email and password.');
      return;
    }
    setLoading(true);
    try {
      await onLogin(email, password);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Invalid credentials. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name || !regEmail || !regPassword || !phone) {
      setError('Please fill out all required fields.');
      return;
    }

    if (regPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    if (regPassword !== regPasswordConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      await onRegister({
        name,
        email: regEmail,
        password: regPassword,
        phone,
        dormLocation: { block, building, room },
        role,
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Registration failed. Email may already be in use.');
    } finally {
      setLoading(false);
    }
  };

  const handleQuick = async (selectedRole: UserRole) => {
    setLoading(true);
    setError(null);
    try {
      await onQuickLogin(selectedRole);
      onClose();
    } catch (err: any) {
      setError('Quick login failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-zinc-100 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <div>
            <Logo size="md" showSlogan={true} />
            <p className="text-[11px] text-zinc-400 mt-1">Official Student & Staff Authentication</p>
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-800/80 hover:bg-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Tab Selection */}
        <div className="flex border-b border-zinc-800 bg-zinc-950/40">
          <button
            onClick={() => {
              setTab('signin');
              setError(null);
            }}
            className={`flex-1 py-3 text-[13px] font-bold text-center border-b-2 transition-all ${
              tab === 'signin'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            User Sign In
          </button>
          <button
            onClick={() => {
              setTab('signup');
              setError(null);
            }}
            className={`flex-1 py-3 text-[13px] font-bold text-center border-b-2 transition-all ${
              tab === 'signup'
                ? 'border-emerald-500 text-emerald-400 bg-emerald-500/5'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Register
          </button>
          <button
            onClick={() => {
              setTab('admin');
              setError(null);
            }}
            className={`flex-1 py-3 text-[13px] font-bold text-center border-b-2 transition-all flex items-center justify-center gap-1 ${
              tab === 'admin'
                ? 'border-amber-500 text-amber-400 bg-amber-500/10'
                : 'border-transparent text-zinc-400 hover:text-amber-300'
            }`}
          >
            <span className="material-symbols-outlined text-[16px]">admin_panel_settings</span>
            <span>Admin Login</span>
          </button>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-950/80 border border-rose-800/80 text-rose-300 rounded-xl text-[13px] flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {tab === 'admin' ? (
            <form onSubmit={handleAdminSignInSubmit} className="space-y-4">
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 text-[12px] text-amber-200 space-y-1">
                <div className="font-bold flex items-center gap-1.5 text-[13px] text-amber-400">
                  <span className="material-symbols-outlined text-[18px]">shield</span>
                  <span>Campus Admin Portal Security</span>
                </div>
                <p className="text-zinc-300">
                  Password authentication required. Multiple admin accounts are configured for EPSU management (e.g. Chief Admin, Super Admin, Moderator).
                </p>
                <div className="pt-1 text-[11px] text-zinc-400">
                  <span className="font-semibold text-amber-300">Default Passwords:</span> adminpassword123
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Select or Enter Admin Email
                </label>
                <div className="space-y-2">
                  <select
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-700 rounded-xl text-[13px] text-zinc-100 font-semibold focus:outline-none focus:border-amber-500"
                  >
                    <option value="admin@gmail.com">admin@gmail.com (EPSU Chief Admin)</option>
                    <option value="superadmin@gmail.com">superadmin@gmail.com (Super Admin HQ)</option>
                    <option value="moderator.alex@gmail.com">moderator.alex@gmail.com (Alex T. Moderator)</option>
                  </select>

                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    placeholder="custom.admin@gmail.com"
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[13px] text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Admin Master Password
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-3 text-[18px] text-amber-500">
                    key
                  </span>
                  <input
                    type={showAdminPassword ? 'text' : 'password'}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter admin password (e.g. adminpassword123)"
                    required
                    className="w-full pl-10 pr-10 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminPassword(!showAdminPassword)}
                    className="absolute right-3 top-3 text-zinc-400 hover:text-white"
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      {showAdminPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-amber-600 hover:bg-amber-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      sync
                    </span>
                    Verifying Admin Password...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">admin_panel_settings</span>
                    Authenticate & Access Admin Console
                  </>
                )}
              </button>
            </form>
          ) : tab === 'signin' ? (
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Email Address
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-3 text-[18px] text-zinc-500">
                    mail
                  </span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@gmail.com"
                    required
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Password
                </label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3 top-3 text-[18px] text-zinc-500">
                    lock
                  </span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md emerald-glow flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      sync
                    </span>
                    Authenticating...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">login</span>
                    Sign In to Account
                  </>
                )}
              </button>


            </form>
          ) : (
            <form onSubmit={handleSignUpSubmit} className="space-y-3">
              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kirubel Tadesse"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Email
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="your.name@gmail.com"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                    Password
                  </label>
                  <input
                    type="password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                    placeholder="Min 6 chars"
                    required
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                    Confirm Password
                  </label>
                  <input
                    type="password"
                    value={regPasswordConfirm}
                    onChange={(e) => setRegPasswordConfirm(e.target.value)}
                    placeholder="Confirm"
                    required
                    className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Phone Number (ET)
                </label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+251 91 123 4567"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Dorm Location (For Campus Deliveries)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <select
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl p-2 text-[12px]"
                  >
                    <option value="Block A">Block A</option>
                    <option value="Block B">Block B</option>
                    <option value="Block C">Block C</option>
                    <option value="Block D">Block D</option>
                  </select>

                  <input
                    type="text"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Building"
                    className="px-2 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />

                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Room"
                    className="px-2 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Account Purpose
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`py-2 px-3 rounded-xl border text-[12px] font-bold transition-all ${
                      role === 'student'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                    }`}
                  >
                    Student Buyer
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('seller')}
                    className={`py-2 px-3 rounded-xl border text-[12px] font-bold transition-all ${
                      role === 'seller'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                    }`}
                  >
                    Campus Seller
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md emerald-glow flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">
                      sync
                    </span>
                    Creating Account...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">
                      person_add
                    </span>
                    Register & Sign In
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
