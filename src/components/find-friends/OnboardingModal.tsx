import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  User,
  Sparkles,
  GraduationCap,
  MapPin,
  Mic,
  Camera,
  Check,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Heart,
  Target,
  Smile,
  Globe,
  Lock,
  Zap,
  CheckCircle2,
  Sliders,
  Play,
  Square,
  Upload,
  Volume2
} from 'lucide-react';
import { FindFriendsProfile, FindFriendsGoal } from '../../types';

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialProfile: FindFriendsProfile;
  onSave: (updated: Partial<FindFriendsProfile>) => Promise<void>;
  isEditing?: boolean;
}

const AVAILABLE_GOALS: FindFriendsGoal[] = [
  'New Friends',
  'Study Partner',
  'Gym Partner',
  'Business Partner',
  'Coding Partner',
  'Startup Co-founder',
  'Music Producer',
  'DJ Partner',
  'Sports Partner',
  'Gaming Friend',
  'Travel Buddy',
  'Creative Collaborator',
  'Networking',
  'Mentor',
  'Mentor Wanted',
  'Language Exchange',
  'Event Companion',
  'Project Team',
  'Club Members',
  'General Chat',
];

const AVAILABLE_INTERESTS = [
  'Technology', 'Artificial Intelligence', 'Programming', 'Business', 'Finance',
  'Investing', 'Music', 'DJing', 'Photography', 'Videography', 'Fitness',
  'Bodybuilding', 'Football', 'Basketball', 'Anime', 'Movies', 'Reading',
  'Art', 'Fashion', 'Design', 'Gaming', 'Travel', 'Food', 'Entrepreneurship',
  'Content Creation', 'Marketing', 'Psychology', 'Science', 'Politics', 'Nature', 'Volunteering'
];

const AVAILABLE_PERSONALITY = [
  'Introvert', 'Extrovert', 'Ambivert', 'Funny', 'Calm', 'Adventurous',
  'Creative', 'Competitive', 'Disciplined', 'Leader', 'Listener', 'Curious',
  'Optimistic', 'Deep Thinker'
];

const AVAILABLE_PERSONAL_GOALS = [
  'Improve Grades', 'Build a Startup', 'Learn Coding', 'Become Fit',
  'Make Friends', 'Travel More', 'Find Accountability Partners',
  'Launch a Business', 'Music Collaboration', 'Research Projects'
];

const UNIVERSITIES = [
  'Addis Ababa University',
  'Adama Science & Technology University',
  'Hawassa University',
  'Bahir Dar University',
  'Jimma University',
  'Mekelle University',
  'Gondar University',
  'Haramaya University',
  'Arba Minch University',
  'Other University / College'
];

const ACADEMIC_YEARS = ['Freshman', 'Sophomore', 'Junior', 'Senior', 'Masters', 'PhD', 'Alumni'];

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  isOpen,
  onClose,
  initialProfile,
  onSave,
  isEditing = false
}) => {
  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Form state
  const [displayName, setDisplayName] = useState(initialProfile.displayName || '');
  const [age, setAge] = useState<number>(initialProfile.age || 21);
  const [gender, setGender] = useState(initialProfile.gender || 'Female');
  const [university, setUniversity] = useState(initialProfile.university || 'Addis Ababa University');
  const [campus, setCampus] = useState(initialProfile.campus || 'Main 6 Kilo Campus');
  const [department, setDepartment] = useState(initialProfile.department || 'Computer Science');
  const [academicYear, setAcademicYear] = useState(initialProfile.academicYear || 'Junior');
  const [languages, setLanguages] = useState<string[]>(initialProfile.languages || ['English', 'Amharic']);
  const [location, setLocation] = useState(initialProfile.location || '');
  const [bio, setBio] = useState(initialProfile.bio || '');
  const [avatar, setAvatar] = useState(initialProfile.avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=300');
  const [photos, setPhotos] = useState<string[]>(initialProfile.photos || [avatar]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  
  // Goals & Interests
  const [lookingFor, setLookingFor] = useState<FindFriendsGoal[]>(initialProfile.lookingFor || ['New Friends']);
  const [interests, setInterests] = useState<string[]>(initialProfile.interests || ['Technology', 'Music']);
  const [personality, setPersonality] = useState<string[]>(initialProfile.personality || ['Ambivert']);
  const [personalGoals, setPersonalGoals] = useState<string[]>(initialProfile.personalGoals || ['Make Friends']);

  // Preferences
  const [preferredGenders, setPreferredGenders] = useState<string[]>(initialProfile.preferences?.preferredGenders || ['Any']);
  const [ageMin, setAgeMin] = useState<number>(initialProfile.preferences?.ageMin || 18);
  const [ageMax, setAgeMax] = useState<number>(initialProfile.preferences?.ageMax || 30);
  const [universityPref, setUniversityPref] = useState<'any' | 'same' | 'nearby'>(initialProfile.preferences?.universityPref || 'any');
  const [departmentPref, setDepartmentPref] = useState<'any' | 'same' | 'different'>(initialProfile.preferences?.departmentPref || 'any');
  const [availability, setAvailability] = useState<'any' | 'evenings' | 'weekends' | 'mornings' | 'online_now'>(initialProfile.preferences?.availability || 'any');
  const [onlineOnly, setOnlineOnly] = useState(initialProfile.preferences?.onlineOnly || false);
  const [verifiedOnly, setVerifiedOnly] = useState(initialProfile.preferences?.verifiedOnly || false);
  const [withPhotoOnly, setWithPhotoOnly] = useState(initialProfile.preferences?.withPhotoOnly || false);

  // Privacy Settings
  const [whoCanMessage, setWhoCanMessage] = useState<'everyone' | 'friends' | 'matches'>(initialProfile.privacy?.whoCanMessage || 'everyone');
  const [whoCanFindMe, setWhoCanFindMe] = useState<'everyone' | 'campus' | 'nobody'>(initialProfile.privacy?.whoCanFindMe || 'everyone');
  const [hideAge, setHideAge] = useState(initialProfile.privacy?.hideAge || false);
  const [hideUniversity, setHideUniversity] = useState(initialProfile.privacy?.hideUniversity || false);
  const [hideLocation, setHideLocation] = useState(initialProfile.privacy?.hideLocation || false);
  const [hideOnlineStatus, setHideOnlineStatus] = useState(initialProfile.privacy?.hideOnlineStatus || false);

  const toggleArrayItem = <T,>(arr: T[], item: T, setter: (val: T[]) => void) => {
    if (arr.includes(item)) {
      setter(arr.filter(i => i !== item));
    } else {
      setter([...arr, item]);
    }
  };

  // Voice Recording State & Refs
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [recordingError, setRecordingError] = useState<string>('');
  const [voiceIntroUrl, setVoiceIntroUrl] = useState(initialProfile.voiceIntroUrl || '');
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);

  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    
    Array.from(files).forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target?.result) {
          setPhotos(prev => [...prev, event.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
    
    if (e.target) e.target.value = '';
  };

  const handleRemovePhoto = (idx: number) => {
    setPhotos(photos.filter((_, i) => i !== idx));
  };

  const startVoiceRecording = async () => {
    setRecordingError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setRecordingError('Microphone recording is not supported in this browser environment.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioChunksRef.current = [];
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = () => {
        stream.getTracks().forEach(track => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        reader.onloadend = () => {
          setVoiceIntroUrl(reader.result as string);
        };
        reader.readAsDataURL(audioBlob);
        setIsRecording(false);
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
      };

      mediaRecorder.start(200);
      setIsRecording(true);
      setRecordingSeconds(0);

      // Timer up to 120 seconds (2 minutes max)
      timerIntervalRef.current = setInterval(() => {
        setRecordingSeconds(prev => {
          if (prev >= 119) {
            stopVoiceRecording();
            return 120;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err: any) {
      console.error('Microphone permission or recording error:', err);
      setRecordingError(err.message || 'Microphone access was denied. Please allow microphone access in browser permissions.');
      setIsRecording(false);
    }
  };

  const stopVoiceRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    setIsRecording(false);
  };

  const handleToggleRecordVoice = () => {
    if (isRecording) {
      stopVoiceRecording();
    } else {
      startVoiceRecording();
    }
  };

  const handleSubmit = async () => {
    setSaving(true);
    try {
      await onSave({
        displayName,
        age,
        gender,
        university,
        campus,
        department,
        academicYear,
        languages,
        location,
        bio,
        avatar: photos[0] || avatar,
        photos,
        voiceIntroUrl,
        lookingFor,
        interests,
        personality,
        personalGoals,
        preferences: {
          preferredGenders,
          ageMin,
          ageMax,
          universityPref,
          departmentPref,
          languages,
          availability,
          onlineOnly,
          verifiedOnly,
          withPhotoOnly,
        },
        privacy: {
          whoCanMessage,
          whoCanFindMe,
          hideAge,
          hideUniversity,
          hideLocation,
          hideOnlineStatus,
          privateProfile: false,
          limitMessagesToFriends: whoCanMessage === 'friends',
        },
        completedOnboarding: true,
      });
      setStep(6);
      setTimeout(() => {
        onClose();
      }, 600);
    } catch (err) {
      console.error('Error updating profile:', err);
      // Even if background feed refresh takes time, complete modal so user is never stuck
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="relative w-full max-w-3xl bg-neutral-900 border border-neutral-800 rounded-3xl shadow-2xl overflow-hidden my-8">
        {/* Header gradient bar */}
        <div className="h-2 bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500" />

        {/* Modal Top Bar */}
        <div className="flex items-center justify-between p-6 border-b border-neutral-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">
                {isEditing ? 'Edit Your Match Profile' : 'Find Friends Profile Setup'}
              </h2>
              <p className="text-xs text-neutral-400">
                Step {step} of 5 — {step === 1 ? 'Basic Info' : step === 2 ? 'Goals' : step === 3 ? 'Interests & Vibe' : step === 4 ? 'Aspirations' : 'Matching & Privacy'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress Dots */}
        <div className="px-6 pt-4 flex items-center justify-between gap-2">
          {[1, 2, 3, 4, 5].map((s) => (
            <button
              key={s}
              onClick={() => setStep(s)}
              className={`h-1.5 flex-1 rounded-full transition-all ${
                step === s
                  ? 'bg-emerald-500'
                  : step > s
                  ? 'bg-emerald-500/40'
                  : 'bg-neutral-800'
              }`}
            />
          ))}
        </div>

        {/* Content Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-6">
          {/* STEP 1: Basic Profile */}
          {step === 1 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="text-center max-w-md mx-auto mb-4">
                <h3 className="text-lg font-bold text-white">Introduce Yourself</h3>
                <p className="text-sm text-neutral-400 mt-1">
                  Share basic details so fellow students can discover you and relate to your academic background.
                </p>
              </div>

              {/* Photos Gallery Input */}
              <div>
                <input
                  type="file"
                  ref={photoInputRef}
                  accept="image/*"
                  multiple
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <label className="block text-xs font-semibold text-neutral-300 uppercase tracking-wider mb-2">
                  Profile Photos
                </label>
                <div className="grid grid-cols-4 gap-3">
                  {photos.map((pUrl, idx) => (
                    <div key={idx} className="relative aspect-square rounded-2xl overflow-hidden border border-neutral-700 group">
                      <img src={pUrl} alt="Preview" className="w-full h-full object-cover" />
                      {idx === 0 && (
                        <span className="absolute top-1 left-1 bg-emerald-500 text-black font-bold text-[10px] px-1.5 py-0.5 rounded-full">
                          Main
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemovePhoto(idx)}
                        className="absolute top-1 right-1 w-6 h-6 bg-red-600/80 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {photos.length < 4 && (
                    <button
                      type="button"
                      onClick={() => photoInputRef.current?.click()}
                      className="aspect-square rounded-2xl border-2 border-dashed border-neutral-700 hover:border-emerald-500/50 p-2 flex flex-col items-center justify-center text-neutral-400 hover:text-emerald-400 transition-colors bg-neutral-800/40 cursor-pointer"
                    >
                      <Upload className="w-6 h-6 mb-1 text-emerald-400" />
                      <span className="text-[10px] text-center font-medium">Upload File</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Grid Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Display Name</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Age</label>
                  <input
                    type="number"
                    value={age}
                    onChange={(e) => setAge(parseInt(e.target.value) || 20)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Gender</label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Non-binary">Non-binary</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">University</label>
                  <input
                    type="text"
                    placeholder="e.g. Addis Ababa University (Admins add presets later)"
                    value={university}
                    onChange={(e) => setUniversity(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Campus / Building</label>
                  <input
                    type="text"
                    placeholder="e.g., 6 Kilo Campus, CNCS 4 Kilo"
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Department / Field</label>
                  <input
                    type="text"
                    placeholder="e.g., Computer Science, Medicine"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Academic Year</label>
                  <select
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full bg-neutral-800 border border-neutral-700 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-emerald-500"
                  >
                    {ACADEMIC_YEARS.map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>

                {/* Dorm location input removed based on user request ("Dorm location on registration is not putable reverse its health") */}
              </div>

              {/* Bio */}
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1">Short Introduction / Bio</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a short intro about your background, hobbies, or what kind of friends you are looking for..."
                  className="w-full bg-neutral-800 border border-neutral-700 rounded-xl p-3 text-sm text-white placeholder-neutral-500 focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Voice Introduction */}
              <div className="bg-neutral-800/60 border border-neutral-700/80 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400">
                      <Mic className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-semibold text-white">Voice Introduction (Optional)</h4>
                      <p className="text-xs text-neutral-400">Record up to 2 minutes audio greeting for your profile.</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {isRecording && (
                      <span className="text-xs text-red-400 font-mono font-bold bg-red-500/10 px-2.5 py-1 rounded-full border border-red-500/20">
                        {Math.floor(recordingSeconds / 60).toString().padStart(2, '0')}:{(recordingSeconds % 60).toString().padStart(2, '0')} / 02:00
                      </span>
                    )}
                    
                    <button
                      type="button"
                      onClick={handleToggleRecordVoice}
                      className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
                        isRecording
                          ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
                          : 'bg-purple-600 hover:bg-purple-500 text-white shadow-lg shadow-purple-600/20'
                      }`}
                    >
                      {isRecording ? (
                        <>
                          <Square className="w-4 h-4" /> Stop Recording
                        </>
                      ) : (
                        <>
                          <Mic className="w-4 h-4" /> {voiceIntroUrl ? 'Re-record (2 min)' : 'Record Intro (2 min)'}
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {recordingError && (
                  <p className="text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl p-2.5">
                    ⚠️ {recordingError}
                  </p>
                )}

                {voiceIntroUrl && !isRecording && (
                  <div className="flex items-center justify-between bg-neutral-900 border border-neutral-700/60 rounded-xl p-2 px-3">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs text-neutral-300 font-medium">Recorded Voice Greeting</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <audio controls src={voiceIntroUrl} className="h-7 max-w-[210px]" />
                      <button
                        type="button"
                        onClick={() => setVoiceIntroUrl('')}
                        className="text-xs text-rose-400 hover:text-rose-300 font-medium"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 2: Goals - What are you looking for? */}
          {step === 2 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="text-center max-w-md mx-auto">
                <h3 className="text-lg font-bold text-white">What are you looking for?</h3>
                <p className="text-sm text-neutral-400 mt-1">
                  Select one or more goals to help our smart algorithm connect you with compatible peers.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {AVAILABLE_GOALS.map((g) => {
                  const selected = lookingFor.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => toggleArrayItem(lookingFor, g, setLookingFor)}
                      className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-500 text-white font-semibold shadow-md shadow-emerald-500/10'
                          : 'bg-neutral-800/40 border-neutral-700/70 text-neutral-300 hover:border-neutral-600 hover:bg-neutral-800'
                      }`}
                    >
                      <span className="text-sm">{g}</span>
                      {selected && (
                        <div className="w-5 h-5 rounded-full bg-emerald-500 text-black flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Interests & Personality */}
          {step === 3 && (
            <div className="space-y-6 animate-fadeIn">
              {/* Interests */}
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
                  <Sparkles className="w-4 h-4 text-emerald-400" /> Choose Your Interests
                </h3>
                <p className="text-xs text-neutral-400 mb-3">
                  Select topics you love to get high compatibility match scores.
                </p>
                <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto p-1">
                  {AVAILABLE_INTERESTS.map((item) => {
                    const sel = interests.includes(item);
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => toggleArrayItem(interests, item, setInterests)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                          sel
                            ? 'bg-emerald-500 text-black font-semibold shadow-sm'
                            : 'bg-neutral-800 text-neutral-300 border border-neutral-700 hover:bg-neutral-700'
                        }`}
                      >
                        {item} {sel && '✓'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Personality */}
              <div className="pt-4 border-t border-neutral-800">
                <h3 className="text-base font-bold text-white flex items-center gap-2 mb-1">
                  <Smile className="w-4 h-4 text-purple-400" /> Personality & Vibe
                </h3>
                <p className="text-xs text-neutral-400 mb-3">
                  How would your friends describe your personality?
                </p>
                <div className="flex flex-wrap gap-2">
                  {AVAILABLE_PERSONALITY.map((p) => {
                    const sel = personality.includes(p);
                    return (
                      <button
                        key={p}
                        type="button"
                        onClick={() => toggleArrayItem(personality, p, setPersonality)}
                        className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all ${
                          sel
                            ? 'bg-purple-600 text-white font-semibold shadow-sm shadow-purple-600/20'
                            : 'bg-neutral-800 text-neutral-300 border border-neutral-700 hover:bg-neutral-700'
                        }`}
                      >
                        {p} {sel && '✓'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: Personal Aspirations & Goals */}
          {step === 4 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="text-center max-w-md mx-auto">
                <h3 className="text-lg font-bold text-white flex items-center justify-center gap-2">
                  <Target className="w-5 h-5 text-indigo-400" /> What are your personal aspirations?
                </h3>
                <p className="text-sm text-neutral-400 mt-1">
                  Matching with peers who share your goals creates stronger accountability and long-term friendships.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {AVAILABLE_PERSONAL_GOALS.map((pg) => {
                  const sel = personalGoals.includes(pg);
                  return (
                    <button
                      key={pg}
                      type="button"
                      onClick={() => toggleArrayItem(personalGoals, pg, setPersonalGoals)}
                      className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                        sel
                          ? 'bg-indigo-500/15 border-indigo-500 text-white font-semibold shadow-md shadow-indigo-500/10'
                          : 'bg-neutral-800/40 border-neutral-700/70 text-neutral-300 hover:border-neutral-600 hover:bg-neutral-800'
                      }`}
                    >
                      <span className="text-sm">{pg}</span>
                      {sel && (
                        <div className="w-5 h-5 rounded-full bg-indigo-500 text-white flex items-center justify-center">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 5: Matching Preferences & Privacy */}
          {step === 5 && (
            <div className="space-y-6 animate-fadeIn">
              <div className="text-center max-w-md mx-auto">
                <h3 className="text-lg font-bold text-white flex items-center justify-center gap-2">
                  <Sliders className="w-5 h-5 text-emerald-400" /> Matching & Privacy Controls
                </h3>
                <p className="text-sm text-neutral-400 mt-1">
                  Customize discovery criteria and keep full control over your privacy.
                </p>
              </div>

              {/* Match Criteria */}
              <div className="bg-neutral-800/40 border border-neutral-700/70 rounded-2xl p-4 space-y-4">
                <h4 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400" /> Preference Filters
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">University Preference</label>
                    <select
                      value={universityPref}
                      onChange={(e) => setUniversityPref(e.target.value as any)}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="any">Any University</option>
                      <option value="same">Same University Only</option>
                      <option value="nearby">Nearby Campuses</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Department Preference</label>
                    <select
                      value={departmentPref}
                      onChange={(e) => setDepartmentPref(e.target.value as any)}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="any">Any Department</option>
                      <option value="same">Same Department Only</option>
                      <option value="different">Different Department</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Preferred Gender</label>
                    <select
                      value={preferredGenders[0] || 'Any'}
                      onChange={(e) => setPreferredGenders([e.target.value])}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="Any">Any Gender</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-neutral-400 mb-1">Availability</label>
                    <select
                      value={availability}
                      onChange={(e) => setAvailability(e.target.value as any)}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="any">Anytime</option>
                      <option value="evenings">Evenings</option>
                      <option value="weekends">Weekends</option>
                      <option value="mornings">Mornings</option>
                      <option value="online_now">Online Now Only</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-300">
                    <input
                      type="checkbox"
                      checked={verifiedOnly}
                      onChange={(e) => setVerifiedOnly(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 focus:ring-emerald-500 bg-neutral-900"
                    />
                    Verified Students Only
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-xs text-neutral-300">
                    <input
                      type="checkbox"
                      checked={withPhotoOnly}
                      onChange={(e) => setWithPhotoOnly(e.target.checked)}
                      className="rounded border-neutral-700 text-emerald-500 focus:ring-emerald-500 bg-neutral-900"
                    />
                    Only Profiles with Photos
                  </label>
                </div>
              </div>

              {/* Privacy Toggles */}
              <div className="bg-neutral-800/40 border border-neutral-700/70 rounded-2xl p-4 space-y-3">
                <h4 className="text-xs font-semibold text-neutral-300 uppercase tracking-wider flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-indigo-400" /> Privacy & Visibility
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 cursor-pointer">
                    <span className="text-xs text-neutral-300">Hide my Age</span>
                    <input
                      type="checkbox"
                      checked={hideAge}
                      onChange={(e) => setHideAge(e.target.checked)}
                      className="rounded text-emerald-500 focus:ring-emerald-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 cursor-pointer">
                    <span className="text-xs text-neutral-300">Hide my Location</span>
                    <input
                      type="checkbox"
                      checked={hideLocation}
                      onChange={(e) => setHideLocation(e.target.checked)}
                      className="rounded text-emerald-500 focus:ring-emerald-500"
                    />
                  </label>

                  <label className="flex items-center justify-between p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 cursor-pointer">
                    <span className="text-xs text-neutral-300">Hide Online Status</span>
                    <input
                      type="checkbox"
                      checked={hideOnlineStatus}
                      onChange={(e) => setHideOnlineStatus(e.target.checked)}
                      className="rounded text-emerald-500 focus:ring-emerald-500"
                    />
                  </label>

                  <div className="p-2.5 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-between">
                    <span className="text-xs text-neutral-300">Who can message me</span>
                    <select
                      value={whoCanMessage}
                      onChange={(e) => setWhoCanMessage(e.target.value as any)}
                      className="bg-neutral-800 border border-neutral-700 rounded-lg text-xs text-white px-2 py-1"
                    >
                      <option value="everyone">Everyone</option>
                      <option value="friends">Friends Only</option>
                      <option value="matches">High Matches Only</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Success State */}
          {step === 6 && (
            <div className="flex flex-col items-center justify-center py-16 space-y-6 animate-fadeIn">
              <div className="w-24 h-24 rounded-full bg-emerald-500/20 flex items-center justify-center">
                <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center animate-bounce">
                  <Check className="w-8 h-8 text-black stroke-[3]" />
                </div>
              </div>
              <div className="text-center space-y-3">
                <h3 className="text-2xl font-bold text-white">Profile Completed!</h3>
                <p className="text-neutral-400 text-sm">Your personalized campus matches are ready.</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-2 px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-bold text-sm shadow-lg shadow-emerald-500/20 transition-all inline-flex items-center gap-2"
                >
                  Explore Campus Matches Now <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer Controls */}
        {step < 6 && (
          <div className="flex items-center justify-between p-6 border-t border-neutral-800 bg-neutral-900/90">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep(step - 1)}
                className="px-4 py-2.5 rounded-xl border border-neutral-700 text-neutral-300 hover:bg-neutral-800 text-sm font-medium flex items-center gap-2 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" /> Back
              </button>
            ) : (
              <div />
            )}

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-semibold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all"
              >
                Next Step <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={handleSubmit}
                className="px-7 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-black font-bold text-sm flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
              >
                {saving ? 'Saving Profile...' : 'Complete & Start Matching'} <Check className="w-4 h-4 stroke-[3]" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
