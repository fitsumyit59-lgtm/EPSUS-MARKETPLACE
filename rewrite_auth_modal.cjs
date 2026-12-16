const fs = require('fs');
const content = `import React, { useState, useEffect } from 'react';
import { UserRole, DormLocation, User } from '../types';
import { Logo } from './Logo';
import { useModalScrollLock } from '../hooks/useModalScrollLock';
import { api } from '../services/api';
import { auth, googleAuthProvider } from '../lib/firebase';
import { signInWithPopup } from 'firebase/auth';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'signin' | 'signup';
  onLogin: (email: string, password?: string) => Promise<void>;
  onGoogleLogin?: (user: User) => void;
  onRegister?: (data: any) => Promise<void>;
  onQuickLogin?: (role: UserRole) => Promise<void>;
  accentColor?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'signin',
  onLogin,
  onGoogleLogin,
  onRegister,
  onQuickLogin,
  accentColor = '#10b981',
}) => {
  const [activeTab, setActiveTab] = useState<'signin' | 'signup'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  
  // Registration additional fields
  const [phone, setPhone] = useState('+251 9');
  const [block, setBlock] = useState('Block B');
  const [building, setBuilding] = useState('Building 1');
  const [room, setRoom] = useState('Room 101');
  const [university, setUniversity] = useState('Addis Ababa University');
  const [role, setRole] = useState<UserRole>('student');
  const [dob, setDob] = useState('2002-07-30');
  const [payProvider, setPayProvider] = useState('CBE Bank');
  const [payAccount, setPayAccount] = useState('');
  const [customAvatar, setCustomAvatar] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Google completion state for new users
  const [googleCompletionData, setGoogleCompletionData] = useState<{ email: string; name: string; avatar?: string; uid: string } | null>(null);
  
  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setError(null);
      setGoogleCompletionData(null);
    }
  }, [isOpen, initialTab]);

  useModalScrollLock(isOpen);

  if (!isOpen) return null;

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const googleUser = result.user;
      const gEmail = googleUser.email || '';
      const gName = googleUser.displayName || gEmail.split('@')[0] || 'Google User';
      const gAvatar = googleUser.photoURL || undefined;
      const uid = googleUser.uid;

      const res = await api.authWithGoogle({ email: gEmail, name: gName, avatar: gAvatar, uid });
      if (!res.exists) {
        setGoogleCompletionData({ email: res.email || gEmail, name: res.name || gName, avatar: res.avatar || gAvatar, uid: res.uid || uid });
        setCustomAvatar(res.avatar || gAvatar || '');
        setLoading(false);
        return;
      }
      
      if (onGoogleLogin && res.user) {
        onGoogleLogin(res.user);
      } else {
        window.location.reload();
      }
      onClose();
    } catch (err: any) {
      console.error('Google Sign-In error:', err);
      setError(err.message || 'Google Sign-In failed or popup was closed. Please try again.');
      setLoading(false);
    }
  };

  const handleGoogleCompletionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!googleCompletionData) return;
    setError(null);
    setLoading(true);
    try {
      const res = await api.authWithGoogle({
        email: googleCompletionData.email,
        name: googleCompletionData.name,
        avatar: googleCompletionData.avatar,
        uid: googleCompletionData.uid,
        registrationData: {
          phone: phone,
          dormLocation: { block: block, building: building, room: room },
          university: university,
          role: role,
          customAvatar: customAvatar,
          dob: dob,
          paymentMethods: payAccount ? [{ id: 'pm-' + Date.now(), type: payProvider, accountNumber: payAccount, accountName: googleCompletionData.name, isDefault: true }] : undefined,
          sellerPaymentProfile: payAccount ? { bankName: payProvider, accountNumber: payAccount, accountHolderName: googleCompletionData.name, verified: true } : undefined,
        }
      });
      if (res.exists && res.user) {
        if (onGoogleLogin) {
          onGoogleLogin(res.user);
        } else {
          window.location.reload();
        }
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Google registration completion failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    
    if (!email || !password || (activeTab === 'signup' && !name)) {
      setError('Please fill in all required fields.');
      return;
    }
    
    setLoading(true);
    try {
      if (activeTab === 'signin') {
        await onLogin(email, password);
      } else {
        const registrationData = {
          email,
          password,
          name,
          username: email.split('@')[0] + Math.floor(Math.random() * 1000),
          role: role,
          phone: phone,
          dormLocation: { block, building, room },
          university: university,
          dob: dob,
          avatar: customAvatar,
          paymentMethods: payAccount ? [{ id: 'pm-' + Date.now(), type: payProvider, accountNumber: payAccount, accountName: name, isDefault: true }] : undefined,
          sellerPaymentProfile: payAccount ? { bankName: payProvider, accountNumber: payAccount, accountHolderName: name, verified: true } : undefined,
        };
        
        if (onRegister) {
          await onRegister(registrationData);
        } else {
          await api.registerUser(registrationData);
        }
        await onLogin(email, password);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || \`\${activeTab === 'signin' ? 'Sign in' : 'Registration'} failed.\`);
    } finally {
      setLoading(false);
    }
  };

  const renderRegistrationFields = () => (
    <div className="space-y-4">
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Phone Number</label>
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
        />
      </div>
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Birthday (Age)</label>
        <input
          type="date"
          value={dob}
          onChange={(e) => setDob(e.target.value)}
          required
          className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
        />
      </div>
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">University</label>
        <select
          value={university}
          onChange={(e) => setUniversity(e.target.value)}
          className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
        >
          <option value="Addis Ababa University">Addis Ababa University</option>
          <option value="Hawassa University">Hawassa University</option>
          <option value="Jimma University">Jimma University</option>
          <option value="Bahir Dar University">Bahir Dar University</option>
          <option value="Mekelle University">Mekelle University</option>
          <option value="Adama Science & Technology University">Adama Science & Technology University</option>
        </select>
      </div>
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Dorm Location</label>
        <div className="grid grid-cols-3 gap-2">
          <input
            type="text"
            value={block}
            onChange={(e) => setBlock(e.target.value)}
            placeholder="Block"
            className="px-3 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
          />
          <input
            type="text"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="Building"
            className="px-3 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
          />
          <input
            type="text"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="Room"
            className="px-3 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
          />
        </div>
      </div>
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Account Receiving (Payments)</label>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={payProvider}
            onChange={(e) => setPayProvider(e.target.value)}
            placeholder="Bank Name"
            className="px-3 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
          />
          <input
            type="text"
            value={payAccount}
            onChange={(e) => setPayAccount(e.target.value)}
            placeholder="Account Number"
            className="px-3 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
          />
        </div>
      </div>
      <div>
        <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Account Type</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setRole('student')}
            className={\`py-3 px-4 rounded-xl border text-[13px] font-bold transition-colors \${
              role === 'student' ? 'bg-accent-primary text-zinc-950 border-accent-primary' : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
            }\`}
          >
            Buyer / Student
          </button>
          <button
            type="button"
            onClick={() => setRole('seller')}
            className={\`py-3 px-4 rounded-xl border text-[13px] font-bold transition-colors \${
              role === 'seller' ? 'bg-accent-primary text-zinc-950 border-accent-primary' : 'bg-zinc-900 text-zinc-400 border-zinc-800 hover:border-zinc-700'
            }\`}
          >
            Seller / Trader
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-md bg-zinc-950 border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden animate-slide-up max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-zinc-800 shrink-0 bg-zinc-950/80 backdrop-blur-md">
          <Logo size="sm" showSubtitle={false} showSlogan={false} accentColor={accentColor} />
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-full bg-zinc-900 text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 no-scrollbar">
          {error && (
            <div className="mb-6 p-4 bg-rose-500/10 border border-rose-500/20 rounded-2xl flex gap-3">
              <span className="material-symbols-outlined text-rose-500 text-[20px] shrink-0">error</span>
              <p className="text-[13px] text-rose-400 font-medium leading-relaxed">{error}</p>
            </div>
          )}

          {googleCompletionData ? (
            <form onSubmit={handleGoogleCompletionSubmit} className="space-y-4">
              <div className="mb-6">
                <h2 className="text-xl font-black text-white mb-1">Complete Profile</h2>
                <p className="text-sm text-zinc-400">Just a few more details to set up your account.</p>
              </div>

              {renderRegistrationFields()}

              <div className="pt-4 flex flex-col gap-3">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-accent-primary hover:bg-emerald-400 text-zinc-950 font-black rounded-xl text-[14px] transition-all disabled:opacity-50 shadow-md"
                >
                  {loading ? 'Creating Account...' : 'Complete Setup'}
                </button>
                <button
                  type="button"
                  onClick={() => setGoogleCompletionData(null)}
                  className="w-full py-3 text-zinc-400 hover:text-white text-[13px] font-bold transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              <div className="flex bg-zinc-900 p-1 rounded-2xl mb-8">
                <button
                  onClick={() => setActiveTab('signin')}
                  className={\`flex-1 py-2.5 rounded-xl text-[13px] font-bold transition-colors \${
                    activeTab === 'signin' ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                  }\`}
                >
                  Sign In
                </button>
                <button
                  onClick={() => setActiveTab('signup')}
                  className={\`flex-1 py-2.5 rounded-xl text-[13px] font-bold transition-colors \${
                    activeTab === 'signup' ? 'bg-zinc-800 text-white shadow-sm border border-zinc-700' : 'text-zinc-500 hover:text-zinc-300 border border-transparent'
                  }\`}
                >
                  Register
                </button>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-3.5 bg-white hover:bg-zinc-200 text-zinc-950 font-black rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-3 disabled:opacity-50 mb-6"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.2v3.15C3.18 21.31 7.22 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.2C.44 8.14 0 9.99 0 12s.44 3.86 1.2 5.4l4.08-3.15z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.18 2.69 1.2 6.6l4.08 3.15c.95-2.84 3.6-4.95 6.72-4.95z"/>
                </svg>
                Continue with Google
              </button>

              <div className="flex items-center gap-4 mb-6">
                <div className="h-px bg-zinc-800 flex-1"></div>
                <span className="text-[11px] font-bold text-zinc-500 uppercase tracking-widest">Or with email</span>
                <div className="h-px bg-zinc-800 flex-1"></div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                {activeTab === 'signup' && (
                  <div>
                    <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g., Abebe Kebede"
                      className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                    className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">Password</label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-white focus:border-accent-primary outline-none transition-colors"
                  />
                </div>
                
                {activeTab === 'signup' && (
                  <>
                    <div className="py-2">
                      <div className="h-px bg-zinc-800 w-full mb-4"></div>
                      <h3 className="text-[14px] font-black text-white mb-4">Registration Details</h3>
                      {renderRegistrationFields()}
                    </div>
                  </>
                )}
                
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 mt-4 bg-accent-primary hover:bg-emerald-400 text-zinc-950 font-black rounded-xl text-[14px] transition-all shadow-md disabled:opacity-50"
                >
                  {loading ? 'Please wait...' : (activeTab === 'signin' ? 'Sign In' : 'Create Account')}
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
`
fs.writeFileSync('src/components/AuthModal.tsx', content, 'utf8');
