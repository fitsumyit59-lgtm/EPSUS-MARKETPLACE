import React, { useState, useEffect } from 'react';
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
  onLogin: (email: string, pass: string, isAnonymous?: boolean) => Promise<void>;
  onRegister: (data: {
    name: string;
    email: string;
    username?: string;
    password: string;
    phone: string;
    dormLocation: DormLocation;
    role: UserRole;
    university: string;
    paymentMethods?: any[];
    sellerPaymentProfile?: any;
    dob?: string;
    showBirthYear?: boolean;
    birthdayVisibility?: 'public' | 'friends' | 'private';
    birthdayPrivacySettings?: any;
  }) => Promise<void>;
  onQuickLogin: (role: UserRole) => Promise<void>;
  onGoogleLogin?: (user: User) => void;
  accentColor?: string;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'signin',
  onLogin,
  onRegister,
  onQuickLogin,
  onGoogleLogin,
  accentColor,
}) => {
  const [tab, setTab] = useState<'signin' | 'signup'>(initialTab === 'signup' ? 'signup' : 'signin');

  React.useEffect(() => {
    if (isOpen) {
      setTab(initialTab === 'signup' ? 'signup' : 'signin');
    }
  }, [isOpen, initialTab]);

  // Sign in state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [anonymousAdminChecked, setAnonymousAdminChecked] = useState(false);

  // Admin sign in state
  const [adminEmail, setAdminEmail] = useState('admin@eusnexus.com');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);

  // Sign up state
  const [name, setName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [phone, setPhone] = useState('+251 9');
  const [block, setBlock] = useState('Block B');
  const [building, setBuilding] = useState('Building 1');
  const [room, setRoom] = useState('Room 101');
  const [university, setUniversity] = useState('');
  const [universities, setUniversities] = useState<{ id: string; name: string }[]>([]);
  const [role, setRole] = useState<UserRole>('student');
  const [payProvider, setPayProvider] = useState('CBE Bank');
  const [payAccountNumber, setPayAccountNumber] = useState('');

  // Birthday state
  const [dob, setDob] = useState('2002-07-30');
  const [showBirthYear, setShowBirthYear] = useState(false);
  const [birthdayVisibility, setBirthdayVisibility] = useState<'public' | 'friends' | 'private'>('public');

  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Google completion state for new users
  const [googleCompletionData, setGoogleCompletionData] = useState<{ email: string; name: string; avatar?: string; uid: string } | null>(null);
  const [googleAvatar, setGoogleAvatar] = useState('');
  const [googlePhone, setGooglePhone] = useState('+251 9');
  const [googleBlock, setGoogleBlock] = useState('Block B');
  const [googleBuilding, setGoogleBuilding] = useState('Building 1');
  const [googleRoom, setGoogleRoom] = useState('Room 101');
  const [googleUniversity, setGoogleUniversity] = useState('Addis Ababa University');
  const [googleRole, setGoogleRole] = useState<UserRole>('student');
  const [googleDob, setGoogleDob] = useState('2002-07-30');
  const [googlePayProvider, setGooglePayProvider] = useState('CBE Bank');
  const [googlePayAccount, setGooglePayAccount] = useState('');

  // Forgot password state
  const [isForgotPasswordMode, setIsForgotPasswordMode] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotRequested, setForgotRequested] = useState(false);
  const [resetStatus, setResetStatus] = useState<'none' | 'pending' | 'fulfilled'>('none');
  const [newPasswordReceived, setNewPasswordReceived] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && tab === 'signup') {
      const fetchUniversities = async () => {
        try {
          const data = await api.getUniversities();
          setUniversities(data);
          if (data.length > 0 && !university) {
            setUniversity(data[0].name);
          }
        } catch (err) {
          console.error('Failed to fetch universities:', err);
        }
      };
      fetchUniversities();
    }
  }, [isOpen, tab]);

  useEffect(() => {
    let timer: any;
    if (isForgotPasswordMode && forgotRequested && resetStatus === 'pending') {
      timer = setInterval(async () => {
        try {
          const res = await api.checkPasswordResetStatus(forgotEmail);
          if (res.status === 'fulfilled' && res.newPassword) {
            setResetStatus('fulfilled');
            setNewPasswordReceived(res.newPassword);
          }
        } catch {
          // ignore
        }
      }, 3000);
    }
    return () => clearInterval(timer);
  }, [isForgotPasswordMode, forgotRequested, resetStatus, forgotEmail]);

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await api.requestPasswordReset(forgotEmail);
      setForgotRequested(true);
      setResetStatus('pending');
    } catch (err: any) {
      setError(err.message || 'Failed to submit password reset request.');
    } finally {
      setLoading(false);
    }
  };

  useModalScrollLock(isOpen);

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

  const handleGoogleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      const result = await signInWithPopup(auth, googleAuthProvider);
      const googleUser = result.user;
      const email = googleUser.email || '';
      const name = googleUser.displayName || email.split('@')[0] || 'Google User';
      const avatar = googleUser.photoURL || undefined;
      const uid = googleUser.uid;

      const res = await api.authWithGoogle({ email, name, avatar, uid });
      if (!res.exists) {
        setGoogleCompletionData({ email: res.email || email, name: res.name || name, avatar: res.avatar || avatar, uid: res.uid || uid });
        setGoogleAvatar(res.avatar || avatar || '');
        setLoading(false);
        return;
      }

      if (onGoogleLogin) {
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
          phone: googlePhone,
          dormLocation: { block: googleBlock, building: googleBuilding, room: googleRoom },
          university: googleUniversity,
          role: googleRole,
          customAvatar: googleAvatar,
          dob: googleDob,
          paymentMethods: googlePayAccount ? [{ id: 'pm-' + Date.now(), type: googlePayProvider, accountNumber: googlePayAccount, accountName: googleCompletionData.name, isDefault: true }] : undefined,
          sellerPaymentProfile: googlePayAccount ? { bankName: googlePayProvider, accountNumber: googlePayAccount, accountHolderName: googleCompletionData.name, verified: true } : undefined,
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

  const handleSignInSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email || !password) {
      setError('Please enter your username (or email) and password.');
      return;
    }
    setLoading(true);
    try {
      await onLogin(email, password, anonymousAdminChecked);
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

    const cleanUsername = regEmail.trim();

    if (!name || !cleanUsername || !regPassword || !phone || !university) {
      setError('Please fill out all required fields.');
      return;
    }

    if (cleanUsername.length < 3) {
      setError('Username must be at least 3 characters long.');
      return;
    }

    // Phone validation (No letters, correct format for Ethiopia)
    const phoneDigitsOnly = phone.replace(/\D/g, '');
    if (/[a-zA-Z]/.test(phone) || phoneDigitsOnly.length !== 12 || !phone.startsWith('+251')) {
      setError('Invalid phone number. Use +251 followed by 9 digits (e.g., +251 911234567).');
      return;
    }

    // Password strength validation
    if (regPassword.length < 6) {
      setError('Weak password! Must be at least 6 characters long.');
      return;
    }

    if (regPassword !== regPasswordConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const isEmail = cleanUsername.includes('@');
      const formattedEmail = isEmail ? cleanUsername : `${cleanUsername.toLowerCase().replace(/[^a-z0-9_]/g, '')}@eus.edu.et`;
      const formattedUsername = isEmail ? cleanUsername.split('@')[0] : cleanUsername;

      await onRegister({
        name,
        email: formattedEmail,
        username: formattedUsername,
        password: regPassword,
        phone,
        dormLocation: { block, building, room },
        university,
        role,
        paymentMethods: [
          {
            id: 'pm-' + Date.now(),
            type: role === 'seller' ? 'bank' : 'mobile_money',
            providerName: payProvider || 'CBE Bank',
            accountHolder: name,
            accountNumber: payAccountNumber || phone,
            isDefault: true,
            enabled: true
          }
        ],
        sellerPaymentProfile: role === 'seller' ? {
          bankName: payProvider || 'Commercial Bank of Ethiopia (CBE)',
          accountHolder: name,
          accountNumber: payAccountNumber || '1000' + Math.floor(100000 + Math.random() * 900000),
          mobileMoney: phone,
          preferredMethod: 'bank',
          updatedAt: new Date().toISOString()
        } : undefined,
        dob,
        showBirthYear,
        birthdayVisibility,
        birthdayPrivacySettings: {
          showBirthYear,
          visibility: birthdayVisibility,
          allowWishes: true,
          allowComments: true,
          notifyFriends: true,
          autoPostBirthday: true,
        }
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Registration failed. Username may already be taken.');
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
    <div className="fixed inset-0 z-[100] overflow-y-auto overscroll-contain flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-sm animate-fade-in" onClick={onClose}>
      <div className="bg-zinc-950 border border-zinc-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl text-zinc-100 flex flex-col my-auto max-h-[85dvh] sm:max-h-[90vh]" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="p-6 pb-4 border-b border-zinc-800 flex justify-between items-center bg-zinc-900/50">
          <div>
            <Logo size="md" showSlogan={true} accentColor={accentColor} />
          </div>

          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-zinc-800/80 hover:bg-zinc-700 flex items-center justify-center text-zinc-400 hover:text-white transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {/* Tab Selection */}
        {!googleCompletionData && (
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
              Sign In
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
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="mx-6 mt-4 p-3 bg-rose-950/80 border border-rose-800/80 text-rose-300 rounded-xl text-[13px] flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{error}</span>
          </div>
        )}

        {/* Form Body */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {googleCompletionData ? (
            <form onSubmit={handleGoogleCompletionSubmit} className="space-y-4">
              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-[13px] text-emerald-200 space-y-1">
                <div className="font-bold text-emerald-400">Complete Your Google Registration</div>
                <p className="text-zinc-300 text-[12px]">
                  Welcome, {googleCompletionData.name}! Please fill out your campus requirements and customize your profile picture (pp) below.
                </p>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Profile Picture (PP) URL</label>
                <div className="flex items-center gap-3">
                  <img
                    src={googleAvatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=200'}
                    alt="Avatar"
                    className="w-12 h-12 rounded-full object-cover border-2 border-emerald-500/50 shadow-md"
                    referrerPolicy="no-referrer"
                  />
                  <input
                    type="url"
                    value={googleAvatar}
                    onChange={(e) => setGoogleAvatar(e.target.value)}
                    placeholder="Profile picture image URL"
                    className="flex-1 px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Google Email</label>
                <input
                  type="email"
                  value={googleCompletionData.email}
                  disabled
                  className="w-full px-3 py-2 bg-zinc-900/50 border border-zinc-800 rounded-xl text-[12px] text-zinc-400 cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Phone Number (+251)</label>
                <input
                  type="text"
                  value={googlePhone}
                  onChange={(e) => setGooglePhone(e.target.value)}
                  placeholder="+251 911234567"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">University</label>
                <select
                  value={googleUniversity}
                  onChange={(e) => setGoogleUniversity(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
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
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Dorm Location</label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={googleBlock}
                    onChange={(e) => setGoogleBlock(e.target.value)}
                    placeholder="Block"
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                  <input
                    type="text"
                    value={googleBuilding}
                    onChange={(e) => setGoogleBuilding(e.target.value)}
                    placeholder="Building"
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                  <input
                    type="text"
                    value={googleRoom}
                    onChange={(e) => setGoogleRoom(e.target.value)}
                    placeholder="Room"
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Birthday</label>
                <input
                  type="date"
                  value={googleDob}
                  onChange={(e) => setGoogleDob(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Account Role</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setGoogleRole('student')}
                    className={`py-2 px-3 rounded-xl border text-[12px] font-bold transition-all ${
                      googleRole === 'student'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                    }`}
                  >
                    Student / Buyer
                  </button>
                  <button
                    type="button"
                    onClick={() => setGoogleRole('seller')}
                    className={`py-2 px-3 rounded-xl border text-[12px] font-bold transition-all ${
                      googleRole === 'seller'
                        ? 'bg-emerald-600 text-white border-emerald-500'
                        : 'bg-zinc-900 text-zinc-400 border-zinc-800'
                    }`}
                  >
                    Seller / Provider
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  {googleRole === 'seller' ? 'Seller Payout Bank / Mobile Money' : 'Preferred Payment Method'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={googlePayProvider}
                    onChange={(e) => setGooglePayProvider(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl p-2 text-[12px]"
                  >
                    <option value="CBE Bank">CBE Bank</option>
                    <option value="Telebirr">Telebirr</option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="CBE Birr">CBE Birr</option>
                    <option value="Abyssinia Bank">Abyssinia Bank</option>
                  </select>
                  <input
                    type="text"
                    value={googlePayAccount}
                    onChange={(e) => setGooglePayAccount(e.target.value)}
                    placeholder="Account / Phone #"
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 mt-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md emerald-glow flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <span className="material-symbols-outlined text-[18px] animate-spin">sync</span>
                    Completing Registration...
                  </>
                ) : (
                  <>
                    <span className="material-symbols-outlined text-[18px]">verified</span>
                    Complete & Start App
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setGoogleCompletionData(null)}
                className="w-full py-2 bg-transparent text-zinc-400 hover:text-white text-[12px] font-semibold transition-colors"
              >
                Cancel / Back to Sign In
              </button>
            </form>
          ) : tab === 'signin' ? (
            isForgotPasswordMode ? (
              <div className="space-y-4">
                <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-4 text-[13px] text-emerald-200 space-y-1">
                  <div className="font-bold text-emerald-400">Forgot Password Recovery</div>
                  <p className="text-zinc-300 text-[12px]">
                    Enter your registered email. An admin will be notified professionally to review and fix your password.
                  </p>
                </div>

                {!forgotRequested ? (
                  <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
                    <div>
                      <label className="block text-[12px] font-semibold text-zinc-300 mb-1">Email Address</label>
                      <input
                        type="email"
                        value={forgotEmail}
                        onChange={(e) => setForgotEmail(e.target.value)}
                        placeholder="someone@eusnexus.com"
                        required
                        className="w-full px-3 py-2.5 bg-zinc-900 border border-zinc-700 rounded-xl text-[14px] text-zinc-100 outline-none focus:border-emerald-500"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-2"
                    >
                      {loading ? 'Submitting Request...' : 'Request Password Reset from Admin'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsForgotPasswordMode(false)}
                      className="w-full py-2 text-zinc-400 hover:text-zinc-200 text-[13px] font-semibold"
                    >
                      Back to Sign In
                    </button>
                  </form>
                ) : (
                  <div className="space-y-4 text-center py-4">
                    {resetStatus === 'pending' ? (
                      <div className="bg-zinc-900/80 border border-amber-500/40 rounded-2xl p-6 space-y-4">
                        <div className="w-12 h-12 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center mx-auto animate-pulse">
                          <span className="material-symbols-outlined text-[28px]">hourglass_top</span>
                        </div>
                        <h4 className="font-bold text-[16px] text-amber-300">Please Wait Until Admin Fixes Your Password</h4>
                        <p className="text-[13px] text-zinc-300">
                          Your password reset request has been sent to campus admins professionally. Waiting on screen for admin review...
                        </p>
                        <div className="flex items-center justify-center gap-2 text-[12px] text-emerald-400">
                          <span className="w-3 h-3 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin" />
                          <span>Live checking status from server...</span>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-emerald-950/40 border border-emerald-500/50 rounded-2xl p-6 space-y-4">
                        <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                          <span className="material-symbols-outlined text-[28px]">check_circle</span>
                        </div>
                        <h4 className="font-bold text-[18px] text-emerald-300">Admin Has Reset Your Password!</h4>
                        <p className="text-[13px] text-zinc-300">
                          Your new secure password is:
                        </p>
                        <div className="bg-zinc-900 border border-emerald-500/40 rounded-xl py-3 px-4 font-mono text-[18px] text-emerald-400 tracking-wider select-all">
                          {newPasswordReceived}
                        </div>
                        <p className="text-[12px] text-zinc-400">
                          Please copy your new password and sign in securely.
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setIsForgotPasswordMode(false);
                            setForgotRequested(false);
                            setResetStatus('none');
                            setEmail(forgotEmail);
                            setPassword(newPasswordReceived || '');
                          }}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl text-[14px] transition-all shadow-lg"
                        >
                          Sign In with New Password Now
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSignInSubmit} className="space-y-4">
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                    Username or Email
                  </label>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-3 text-[18px] text-zinc-500">
                      person
                    </span>
                    <input
                      type="text"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter username or email"
                      required
                      className="w-full pl-10 pr-3 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[12px] font-semibold text-zinc-300">
                      Password
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsForgotPasswordMode(true)}
                      className="text-[12px] font-bold text-emerald-400 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <span className="material-symbols-outlined absolute left-3 top-3 text-[18px] text-zinc-500">
                      lock
                    </span>
                    <input
                      type={showPassword ? "text" : "password"}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      required
                      className="w-full pl-10 pr-10 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-3 text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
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

                <div className="relative my-3">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-zinc-800" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-zinc-950 px-2 text-zinc-500 font-bold">Or</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full py-3 bg-white hover:bg-zinc-100 text-zinc-900 font-bold rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                    <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.2v3.15C3.18 21.31 7.22 24 12 24z"/>
                    <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.2C.44 8.14 0 9.99 0 12s.44 3.86 1.2 5.4l4.08-3.15z"/>
                    <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.18 2.69 1.2 6.6l4.08 3.15c.95-2.84 3.6-4.95 6.72-4.95z"/>
                  </svg>
                  <span>Continue with Google</span>
                </button>
              </form>
            )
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
                  Username
                </label>
                <input
                  type="text"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="e.g. kirubel_t"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? "text" : "password"}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Min 6 chars"
                      required
                      className="w-full px-3 pr-10 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-2 top-2 text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showRegPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <input
                      type={showRegPassword ? "text" : "password"}
                      value={regPasswordConfirm}
                      onChange={(e) => setRegPasswordConfirm(e.target.value)}
                      placeholder="Confirm"
                      required
                      className="w-full px-3 pr-10 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-2 top-2 text-zinc-500 hover:text-zinc-300 transition-colors"
                    >
                      <span className="material-symbols-outlined text-[18px]">
                        {showRegPassword ? 'visibility_off' : 'visibility'}
                      </span>
                    </button>
                  </div>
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
                  placeholder="+251 911 223344"
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  University
                </label>
                <select
                  value={university}
                  onChange={(e) => setUniversity(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 outline-none focus:border-emerald-500"
                >
                  <option value="" disabled>Select your university</option>
                  {universities.map((u) => (
                    <option key={u.id} value={u.name}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <p className="text-[10px] text-zinc-500 mt-1">
                  If your university is not listed, contact admin.
                </p>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  Dorm Location (For Campus Deliveries)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={block}
                    onChange={(e) => setBlock(e.target.value)}
                    placeholder="Block (e.g. Block A)"
                    required
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />

                  <input
                    type="text"
                    value={building}
                    onChange={(e) => setBuilding(e.target.value)}
                    placeholder="Building (e.g. Bldg 3)"
                    required
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />

                  <input
                    type="text"
                    value={room}
                    onChange={(e) => setRoom(e.target.value)}
                    placeholder="Room (e.g. 204)"
                    required
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* BIRTHDAY REGISTRATION */}
              <div className="space-y-2">
                <label className="block text-[12px] font-bold text-zinc-300 uppercase tracking-wide">
                  Birthday
                </label>
                <input
                  type="date"
                  value={dob}
                  onChange={(e) => setDob(e.target.value)}
                  required
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[14px] text-zinc-100 focus:outline-none focus:border-emerald-500"
                />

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
                    Buyer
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
                    Seller
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-zinc-300 mb-1">
                  {role === 'seller' ? 'Seller Payout Bank / Mobile Money' : 'Preferred Payment Method'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={payProvider}
                    onChange={(e) => setPayProvider(e.target.value)}
                    className="bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-xl p-2 text-[12px]"
                  >
                    <option value="CBE Bank">CBE Bank</option>
                    <option value="Telebirr">Telebirr</option>
                    <option value="Awash Bank">Awash Bank</option>
                    <option value="CBE Birr">CBE Birr</option>
                    <option value="Abyssinia Bank">Abyssinia Bank</option>
                  </select>
                  <input
                    type="text"
                    value={payAccountNumber}
                    onChange={(e) => setPayAccountNumber(e.target.value)}
                    placeholder="Account / Phone #"
                    required
                    className="px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-xl text-[12px] text-zinc-100"
                  />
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

              <div className="relative my-3">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-zinc-800" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-zinc-950 px-2 text-zinc-500 font-bold">Or</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-3 bg-white hover:bg-zinc-100 text-zinc-900 font-bold rounded-xl text-[14px] transition-all shadow-md flex items-center justify-center gap-3 disabled:opacity-50"
              >
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.95H1.2v3.15C3.18 21.31 7.22 24 12 24z"/>
                  <path fill="#FBBC05" d="M5.28 14.25c-.25-.72-.38-1.5-.38-2.25s.13-1.53.38-2.25V6.6H1.2C.44 8.14 0 9.99 0 12s.44 3.86 1.2 5.4l4.08-3.15z"/>
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.22 0 3.18 2.69 1.2 6.6l4.08 3.15c.95-2.84 3.6-4.95 6.72-4.95z"/>
                </svg>
                <span>Continue with Google</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
