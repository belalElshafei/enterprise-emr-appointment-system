import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Button } from '../components/common/Button.jsx';
import { Input } from '../components/common/Input.jsx';
import { Mail, Lock, ShieldAlert, Sparkles } from 'lucide-react';

export const LoginPage = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError('Please provide both email and password');
      return;
    }

    try {
      setError('');
      setIsLoading(true);
      await login(email, password);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  const setDemoCredentials = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password123!');
    setError('');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-sky-50 to-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sky-600 text-white font-black text-2xl shadow-lg shadow-sky-600/30 mb-4">
            EMR
          </div>
          <h2 className="text-2xl font-bold text-slate-900">ApexCare Clinic</h2>
          <p className="text-sm text-slate-500 mt-1">
            Enterprise Appointment Management System
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xl p-8 backdrop-blur-xl">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex gap-3 text-rose-700 text-sm">
              <ShieldAlert className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              icon={Mail}
              placeholder="doctor@clinic.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />

            <Input
              label="Password"
              type="password"
              icon={Lock}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-2"
              isLoading={isLoading}
            >
              Sign In
            </Button>
          </form>

          {/* Quick Demo Logins */}
          <div className="mt-8 pt-6 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>Quick Demo Sign-In</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setDemoCredentials('admin@clinic.com')}
                className="px-2 py-2 text-xs font-medium rounded-lg border border-purple-200 bg-purple-50/60 text-purple-700 hover:bg-purple-100 transition-colors"
              >
                Super Admin
              </button>
              <button
                type="button"
                onClick={() => setDemoCredentials('reception1@clinic.com')}
                className="px-2 py-2 text-xs font-medium rounded-lg border border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100 transition-colors"
              >
                Receptionist
              </button>
              <button
                type="button"
                onClick={() => setDemoCredentials('dr.house@clinic.com')}
                className="px-2 py-2 text-xs font-medium rounded-lg border border-sky-200 bg-sky-50/60 text-sky-700 hover:bg-sky-100 transition-colors"
              >
                Doctor
              </button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          ApexCare EMR v1.0 • Secure HIPAA-compliant session handling
        </p>
      </div>
    </div>
  );
};
export default LoginPage;
