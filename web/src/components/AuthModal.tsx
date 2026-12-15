import { useEffect, useState, type FormEvent } from 'react';
import { ShieldCheck, Sparkles, X } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { loginAccount, quickEnterPlayer, registerAccount } from '../lib/api';
import type { UserRecord } from '../types/api';

interface AuthModalProps {
  open: boolean;
  initialTab?: 'enter' | 'register' | 'login';
  currentUser?: UserRecord | null;
  googleClientId?: string | null;
  onClose: () => void;
  onAuthenticated: (user: UserRecord) => void;
}

export function AuthModal({
  open,
  initialTab = 'enter',
  currentUser,
  googleClientId,
  onClose,
  onAuthenticated,
}: AuthModalProps) {
  const [tab, setTab] = useState<'enter' | 'register' | 'login'>(initialTab);
  const [nameInput, setNameInput] = useState('');
  const [ageInput, setAgeInput] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setTab(initialTab);
    setError(null);
    if (currentUser) {
      if (!currentUser.display_name.startsWith('Guest-')) {
        setNameInput(currentUser.display_name);
      }
      if (currentUser.age !== null && currentUser.age !== undefined) {
        setAgeInput(String(currentUser.age));
      }
    }
  }, [open, initialTab, currentUser]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (tab === 'enter') {
        const parsedAge = Number(ageInput);
        if (!Number.isFinite(parsedAge) || parsedAge < 5 || parsedAge > 120) {
          throw new Error('Please enter an age between 5 and 120');
        }
        const res = await quickEnterPlayer(nameInput.trim(), Math.round(parsedAge));
        onAuthenticated(res.user);
        onClose();
      } else if (tab === 'register') {
        const parsedAge = ageInput.trim() ? Math.round(Number(ageInput)) : undefined;
        if (parsedAge !== undefined && (!Number.isFinite(parsedAge) || parsedAge < 5 || parsedAge > 120)) {
          throw new Error('Please enter a valid age between 5 and 120');
        }
        const res = await registerAccount(username, password, nameInput.trim() || undefined, parsedAge);
        onAuthenticated(res.user);
        onClose();
      } else {
        const res = await loginAccount(username, password);
        onAuthenticated(res.user);
        onClose();
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update session');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl p-6 animate-pop-in relative bg-[#FFF6E5] text-[#0E0D0B] border-[3px] border-[#0E0D0B] shadow-[8px_8px_0px_#D9FF00]">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-xl bg-white border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B] text-[#0E0D0B] hover:bg-[#FF73E6] flex items-center justify-center cursor-pointer transition-colors"
        >
          <X className="w-4 h-4 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-3 mb-5 pr-8">
          <div className="w-11 h-11 rounded-2xl bg-[#D9FF00] border-2 border-[#0E0D0B] shadow-[3px_3px_0px_#0E0D0B] flex items-center justify-center text-[#0E0D0B] shrink-0">
            {tab === 'enter' ? (
              <Sparkles className="w-5 h-5 stroke-[2.5]" />
            ) : (
              <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
            )}
          </div>
          <div>
            <h2 className="font-display font-extrabold text-xl text-[#0E0D0B] leading-tight">
              {tab === 'enter'
                ? 'Player Profile'
                : tab === 'register'
                ? 'Save Permanent Handle'
                : 'Sign In to Human Benchmark v2'}
            </h2>
            <p className="text-xs font-medium text-[#0E0D0B]/70 mt-0.5">
              {tab === 'enter'
                ? 'Enter your name & age to join leaderboards and vote in polls.'
                : 'Keeps all your runs, poll votes, and streaks across devices.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5 bg-[#E9DFC9] p-1.5 rounded-2xl mb-5 border-2 border-[#0E0D0B]">
          {(
            [
              ['enter', 'Name & Age'],
              ['register', 'Save Handle'],
              ['login', 'Sign In'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setError(null);
              }}
              className={`py-2 text-[11px] font-display font-extrabold uppercase tracking-wider rounded-xl transition cursor-pointer ${
                tab === id
                  ? 'bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                  : 'text-[#0E0D0B]/65 hover:text-[#0E0D0B]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {tab === 'enter' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g. Aditya"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-semibold text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                  Your Age
                </label>
                <input
                  type="number"
                  required
                  min={5}
                  max={120}
                  value={ageInput}
                  onChange={(e) => setAgeInput(e.target.value)}
                  placeholder="e.g. 22"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-mono-tabular font-semibold text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                />
              </div>
            </>
          )}

          {tab !== 'enter' && (
            <>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                  Username (handle)
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={24}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="e.g. neural_ace"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                />
              </div>

              {tab === 'register' && (
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="col-span-2">
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={nameInput}
                      onChange={(e) => setNameInput(e.target.value)}
                      placeholder="Aditya"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                      Age
                    </label>
                    <input
                      type="number"
                      min={5}
                      max={120}
                      value={ageInput}
                      onChange={(e) => setAgeInput(e.target.value)}
                      placeholder="22"
                      className="w-full px-3 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-mono-tabular font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-base sm:text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
                />
              </div>
            </>
          )}

          {error && (
            <div className="px-3.5 py-2 rounded-xl bg-[#FF4D2E] border-2 border-[#0E0D0B] text-xs font-bold text-[#FFF6E5]">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 btn-primary text-xs disabled:opacity-50 cursor-pointer"
          >
            {loading
              ? 'Saving...'
              : tab === 'enter'
              ? 'Save Name & Age →'
              : tab === 'register'
              ? 'Create Account & Merge Stats'
              : 'Sign In & Sync Stats'}
          </button>
        </form>

        {currentUser?.has_google && currentUser.email && (
          <div className="mt-4 px-3.5 py-2 rounded-xl bg-[#3DFFAE]/35 border-2 border-[#0E0D0B] text-[11px] font-mono-tabular font-bold text-[#0E0D0B]">
            Connected Gmail: {currentUser.email}
          </div>
        )}

        {googleClientId ? (
          <div className="mt-4 pt-4 border-t-2 border-dashed border-[#0E0D0B]/20 space-y-2.5">
            <div className="text-center text-[11px] font-mono-tabular font-extrabold uppercase tracking-wider text-[#0E0D0B]/60">
              or 1-tap sign in with Gmail
            </div>
            <GoogleSignInButton
              clientId={googleClientId}
              age={
                ageInput.trim() &&
                Number.isFinite(Number(ageInput)) &&
                Number(ageInput) >= 5 &&
                Number(ageInput) <= 120
                  ? Math.round(Number(ageInput))
                  : undefined
              }
              onAuthenticated={(u) => {
                onAuthenticated(u);
                onClose();
              }}
              onError={(msg) => setError(msg)}
            />
          </div>
        ) : (
          <div className="mt-4 pt-3 border-t border-dashed border-[#0E0D0B]/15 text-center text-[11px] font-mono-tabular text-[#0E0D0B]/55">
            Gmail Sign-In ready (add <code className="font-bold">GOOGLE_CLIENT_ID</code> to enable)
          </div>
        )}
      </div>
    </div>
  );
}
