import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Lock, AlertCircle } from 'lucide-react';
import maintainaLogo from '../assets/images/maintainalogo.png';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export default function Login() {
  const { login, profile, profileMissing, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      // Navigation handled by App.tsx route guard after profile loads
    } catch {
      setError('Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // If already logged in, redirect
  if (profile) {
    navigate(profile.role === 'admin' ? '/admin' : '/portal', { replace: true });
    return null;
  }

  // Signed in to Firebase Auth but no md_users doc exists
  if (profileMissing) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center p-4">
        <div className="max-w-sm w-full text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center mx-auto">
            <AlertCircle size={22} className="text-red-400" />
          </div>
          <div>
            <p className="text-sm font-medium text-surface-200">Account not set up</p>
            <p className="text-xs text-surface-500 mt-1">Your login works but your account profile hasn't been created yet. Contact your account manager.</p>
          </div>
          <button
            onClick={() => logout()}
            className="text-xs text-brand-400 hover:text-brand-300 transition-colors"
          >
            Sign out
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 flex items-center justify-center p-4">
      {/* Background glow */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-brand-600/10 rounded-full blur-3xl" />
      </div>

      <div className="relative w-full max-w-sm animate-slide-up">
        {/* Logo */}
        <div className="flex flex-col items-center gap-3 mb-10">
          <img src={maintainaLogo} alt="Maintaina" className="h-14 w-auto object-contain" />
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Email"
            type="email"
            value={email}
            onChange={e => setEmail(e.target.value)}
            placeholder="you@example.com"
            icon={<Mail size={14} />}
            required
            autoComplete="email"
          />
          <Input
            label="Password"
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="••••••••"
            icon={<Lock size={14} />}
            required
            autoComplete="current-password"
          />

          {error && (
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-red-500/10 text-red-400 text-sm">
              <AlertCircle size={14} className="flex-shrink-0" />
              {error}
            </div>
          )}

          <Button type="submit" loading={loading} className="w-full mt-2" size="lg">
            Sign in
          </Button>
        </form>

        <p className="text-center text-xs text-surface-600 mt-8">
          Access is by invitation only. Contact your account manager if you need help.
        </p>
      </div>
    </div>
  );
}
