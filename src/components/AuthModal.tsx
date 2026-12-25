import { useState } from 'react';
import { Loader2, User, X } from 'lucide-react';
import type { AuthUser, PlayerProfile } from '../../shared/types';
import { api } from '../api/client';

interface AuthModalProps {
  onSuccess: (user: AuthUser, profile: PlayerProfile) => void;
  onClose: () => void;
}

export function AuthModal({ onSuccess, onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>('register');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res =
        mode === 'register'
          ? await api.register(username, password)
          : await api.login(username, password);
      onSuccess(res.user, res.profile);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm overflow-hidden rounded-3xl border-2 border-slate-700 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/90 px-5 py-4">
          <div className="flex items-center gap-2">
            <User className="h-5 w-5 text-amber-300" />
            <h2 className="font-display text-lg font-bold text-white">
              {mode === 'register' ? 'Create Hero Account' : 'Welcome Back, Hero!'}
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          <p className="text-xs text-slate-400">
            Save your custom pixel hero, XP, coins, defeated bosses, and study decks across visits.
          </p>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">Hero Username</label>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g., StarExplorer99"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-slate-300">Password</label>
            <input
              required
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 4 characters"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
            />
          </div>

          {error && <p className="text-xs font-bold text-rose-400">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-400 py-3 font-display text-sm font-bold text-slate-950 shadow transition hover:bg-amber-300 disabled:opacity-60"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {mode === 'register' ? 'Create Account & Save' : 'Sign In'}
          </button>

          <button
            type="button"
            onClick={() => {
              setMode(mode === 'register' ? 'login' : 'register');
              setError(null);
            }}
            className="w-full text-center text-xs font-bold text-sky-300 hover:underline"
          >
            {mode === 'register' ? 'Already have an account? Sign in' : 'New to Wundr? Create an account'}
          </button>
        </form>
      </div>
    </div>
  );
}
