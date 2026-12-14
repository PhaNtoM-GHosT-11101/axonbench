import { useState, type FormEvent } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { loginAccount, registerAccount } from '../lib/api';
import type { UserRecord } from '../types/api';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  onAuthenticated: (user: UserRecord) => void;
}

export function AuthModal({ open, onClose, onAuthenticated }: AuthModalProps) {
  const [tab, setTab] = useState<'register' | 'login'>('register');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res =
        tab === 'register'
          ? await registerAccount(username, password, displayName)
          : await loginAccount(username, password);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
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
          <div className="w-11 h-11 rounded-2xl bg-[#FF73E6] border-2 border-[#0E0D0B] shadow-[3px_3px_0px_#0E0D0B] flex items-center justify-center text-[#0E0D0B] shrink-0">
            <ShieldCheck className="w-5 h-5 stroke-[2.5]" />
          </div>
          <div>
            <h2 className="font-display font-extrabold text-xl text-[#0E0D0B] leading-tight">
              {tab === 'register' ? 'Claim Your Neuro Profile' : 'Sign In to AxonBench'}
            </h2>
            <p className="text-xs font-medium text-[#0E0D0B]/70 mt-0.5">
              Guest runs & daily streaks automatically merge into your handle.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 bg-[#E9DFC9] p-1.5 rounded-2xl mb-5 border-2 border-[#0E0D0B]">
          <button
            type="button"
            onClick={() => { setTab('register'); setError(null); }}
            className={`py-2 text-xs font-display font-extrabold uppercase tracking-wider rounded-xl transition cursor-pointer ${
              tab === 'register'
                ? 'bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                : 'text-[#0E0D0B]/65 hover:text-[#0E0D0B]'
            }`}
          >
            Claim Handle
          </button>
          <button
            type="button"
            onClick={() => { setTab('login'); setError(null); }}
            className={`py-2 text-xs font-display font-extrabold uppercase tracking-wider rounded-xl transition cursor-pointer ${
              tab === 'login'
                ? 'bg-[#D9FF00] text-[#0E0D0B] border-2 border-[#0E0D0B] shadow-[2px_2px_0px_#0E0D0B]'
                : 'text-[#0E0D0B]/65 hover:text-[#0E0D0B]'
            }`}
          >
            Sign In
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
              Username (leaderboard handle)
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. neural_ace"
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
            />
          </div>

          {tab === 'register' && (
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[#0E0D0B] mb-1">
                Display Name (optional)
              </label>
              <input
                type="text"
                maxLength={32}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Neural Ace"
                className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
              />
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
              className="w-full px-3.5 py-2.5 rounded-xl bg-white border-2 border-[#0E0D0B] text-sm font-medium text-[#0E0D0B] placeholder:text-[#0E0D0B]/40 focus:outline-none focus:ring-2 focus:ring-[#2E5BFF]"
            />
          </div>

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
              ? 'Securing session...'
              : tab === 'register'
              ? 'Claim Profile & Sync Stats'
              : 'Sign In & Merge Guest Stats'}
          </button>
        </form>
      </div>
    </div>
  );
}
