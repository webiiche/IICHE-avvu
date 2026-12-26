'use client';

import { refreshWebsite } from '@/lib/refresh-website';
import { PHOTO_TYPES, saveProfilePhoto } from '@/lib/save-profile-photo';
import { memberAvatarSrc } from '@/lib/member-profile-edit';
import PortalLoadingScreen from '@/components/PortalLoadingScreen';
import ProfileAppSettings from '@/components/ProfileAppSettings';
import PageHeader from '@/components/PageHeader';
import DashboardAtmosphere from '@/components/react-bits/DashboardAtmosphere';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import { clearPortalShell, loadPortalShell } from '@/lib/portal-shell';
import toast from 'react-hot-toast';
import { Camera, Save } from 'lucide-react';
import { EARLIEST_BIRTH_DATE, birthDateError, latestBirthDate, saveBirthDate } from '@/lib/birth-date';

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [description, setDescription] = useState('');
  const [birthDate, setBirthDate] = useState('');
  // null until loaded, so a failed load can never overwrite a saved date.
  const [savedBirthDate, setSavedBirthDate] = useState<string | null>(null);
  const [birthDateFailed, setBirthDateFailed] = useState(false);
  const [password, setPassword] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);
  const [portalTheme, setPortalTheme] = useState<'dark-gradient' | 'light-gradient'>('dark-gradient');
  const [loading, setLoading] = useState(false);
  const supabase = createClient();
  const router = useRouter();

  useEffect(() => {
    loadProfile();
    try {
      const saved = localStorage.getItem('portal-theme');
      if (saved === 'light-gradient') setPortalTheme('light-gradient');
    } catch { }
  }, []);

  // The photo may have been changed on another device while this page stayed open.
  const userId = profile?.id;
  useEffect(() => {
    if (!userId) return;
    const check = async () => {
      if (document.hidden) return;
      const { data } = await (supabase as any).from('profiles').select('avatar_url').eq('id', userId).maybeSingle();
      if (data) setPhotoUrl(data.avatar_url || '');
    };
    void check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [userId]);

  const applyPortalTheme = (theme: 'dark-gradient' | 'light-gradient') => {
    setPortalTheme(theme);
    try {
      localStorage.setItem('portal-theme', theme);
      document.documentElement.setAttribute('data-portal-theme', theme === 'light-gradient' ? 'light' : 'dark');
    } catch { }
  };

  const loadProfile = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      router.push('/login');
      return;
    }

    // The sidebar has usually loaded this already, so the page opens without waiting.
    const birthRequest = supabase.from('member_birth_dates').select('date_of_birth').eq('user_id', user.id).maybeSingle().then((r) => r);
    const data = (await loadPortalShell())?.profile;
    if (data) {
      setProfile(data);
      setName((data as any).name);
      setUsername((data as any).username || '');
      setEmail((data as any).email);
      setDescription((data as any).description || '');
      setPhotoUrl((data as any).avatar_url || '');
    }

    const birth = await birthRequest;
    if (birth.error) {
      console.error('Date of birth load error:', birth.error);
      setBirthDateFailed(true);
    } else {
      const saved = birth.data?.date_of_birth || '';
      setBirthDate(saved);
      setSavedBirthDate(saved);
    }
  };

  // Saved at once: a preview that still needed the Save button looked finished, and was then missing on other devices.
  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !profile) return;
    setSavingPhoto(true);
    try {
      setPhotoUrl(await saveProfilePhoto(supabase, profile.id, file));
      clearPortalShell();
      toast.success('Photo saved');
      router.refresh();
    } catch (error: any) {
      toast.error(error.message || 'Could not save the photo');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleSave = async () => {
    const birthError = birthDateError(birthDate);
    if (birthError) {
      toast.error(birthError);
      return;
    }
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const updateData: any = {
        name,
        description,
      };

      if (username) {
        updateData.username = username;
      }

      // An update that the rules refuse changes nothing and reports no error, so ask which row changed.
      const { data: saved, error } = await (supabase as any)
        .from('profiles')
        .update(updateData)
        .eq('id', user.id)
        .select('id');

      if (error) throw error;
      if (!saved?.length) throw new Error('Your profile was not saved. Please log in again and retry.');
      clearPortalShell();
      await refreshWebsite();

      if (savedBirthDate !== null && birthDate !== savedBirthDate) {
        await saveBirthDate(supabase, user.id, birthDate);
        setSavedBirthDate(birthDate);
      }

      if (email !== profile.email) {
        const { error: emailError } = await supabase.auth.updateUser({
          email,
        });
        if (emailError) throw emailError;
      }

      if (password) {
        const { error: pwError } = await supabase.auth.updateUser({
          password,
        });
        if (pwError) throw pwError;
      }

      toast.success('Profile updated successfully!');
      router.refresh();
    } catch (error: any) {
      toast.error(error.message);
    } finally {
      setLoading(false);
    }
  };

  if (!profile) return <PortalLoadingScreen message="Loading profile…" variant="home" />;

  const inputClass =
    'w-full px-4 py-2.5 rounded-xl premium-input border border-white/60 bg-white/70 focus:ring-2 focus:ring-teal-500/40 focus:border-teal-400 outline-none transition';

  return (
    <div className="min-h-screen bg-mesh relative overflow-hidden">
      <DashboardAtmosphere />
      <PageHeader title="Edit Profile" gradientTitle />

      <div className="max-w-2xl mx-auto px-4 py-8 relative z-10">
        <div className="premium-panel rounded-2xl p-6 sm:p-8 shadow-lg">
          <div className="flex flex-col items-center mb-8">
            <div className="relative">
              <div className="w-48 aspect-[4/5] rounded-2xl bg-gradient-to-br from-teal-50 to-sky-50 flex items-center justify-center overflow-hidden border-4 border-teal-100/80 shadow-inner">
                {photoUrl ? (
                  <img
                    src={memberAvatarSrc(supabase, photoUrl) || ''}
                    alt="Profile"
                    className={`w-full h-full object-cover object-[50%_25%] transition-opacity ${savingPhoto ? 'opacity-40' : ''}`}
                  />
                ) : (
                  <Camera className="w-16 h-16 text-teal-300" />
                )}
              </div>
              <label className="absolute bottom-2 right-2 bg-gradient-to-br from-teal-600 to-blue-600 text-white p-3 rounded-full cursor-pointer hover:from-teal-700 hover:to-blue-700 shadow-lg shadow-teal-500/25 transition">
                <Camera className="w-5 h-5" />
                <input type="file" aria-label="Change profile photo" accept={PHOTO_TYPES} disabled={savingPhoto} onChange={handlePhotoUpload} className="sr-only" />
              </label>
            </div>
            <p className="mt-4 text-sm text-gray-500">{savingPhoto ? 'Saving photo…' : 'Your photo is saved as soon as you choose it. JPG or PNG.'}</p>
          </div>

          <div className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Full Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label htmlFor="birth-date" className="block text-sm font-medium text-gray-700 mb-2">Date of Birth</label>
              <input
                id="birth-date"
                type="date"
                autoComplete="bday"
                min={EARLIEST_BIRTH_DATE}
                max={latestBirthDate()}
                value={birthDate}
                disabled={savedBirthDate === null}
                onChange={(e) => setBirthDate(e.target.value)}
                className={`${inputClass} disabled:opacity-50`}
              />
              {birthDateFailed && (
                <p className="mt-1 text-xs text-gray-500">
                  Date of birth is not available right now
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Portal Theme</label>
              <div className="flex gap-3 flex-wrap">
                <button
                  type="button"
                  onClick={() => applyPortalTheme('dark-gradient')}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                    portalTheme === 'dark-gradient'
                      ? 'bg-gray-900 text-white shadow-md'
                      : 'bg-white/70 text-gray-700 hover:bg-white border border-white/80'
                  }`}
                >
                  Black Gradient
                </button>
                <button
                  type="button"
                  onClick={() => applyPortalTheme('light-gradient')}
                  className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
                    portalTheme === 'light-gradient'
                      ? 'bg-gradient-to-r from-teal-600 to-blue-600 text-white shadow-md shadow-teal-500/20'
                      : 'bg-white/70 text-gray-700 hover:bg-white border border-white/80'
                  }`}
                >
                  White Gradient
                </button>
              </div>
            </div>

            <ProfileAppSettings />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Description / Bio</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={4}
                placeholder="Tell us about yourself..."
                className={`${inputClass} resize-none`}
              />
              <p className="mt-1 text-xs text-gray-500">Shown on your public profile</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">New Password (optional)</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Leave blank to keep current"
                className={inputClass}
              />
            </div>

            <button
              onClick={handleSave}
              disabled={loading}
              className="w-full btn-gradient-blue py-3 rounded-xl font-semibold disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-blue-500/20"
            >
              <Save className="w-5 h-5" />
              {loading ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
