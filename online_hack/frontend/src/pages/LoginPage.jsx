import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Lock, Mail, User, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { getErrorMessage } from '../services/api';
import { getRoleHomePath } from '../services/constants';

export default function LoginPage({ initialTab = 'login' }) {
  const { login, register, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [tab, setTab] = useState(
    location.pathname === '/register' ? 'register' : initialTab
  );

  // Sign In state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Register state
  const [regForm, setRegForm] = useState({
    fullName: '',
    email: '',
    role: 'citizen',
    password: '',
    confirmPassword: '',
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setTab(location.pathname === '/register' ? 'register' : 'login');
  }, [location.pathname]);

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(getRoleHomePath(user.role), { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      toast.error('Please enter your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      const loggedIn = await login(loginEmail.trim().toLowerCase(), loginPassword.trim());
      toast.success(`Welcome back, ${loggedIn.fullName}!`);
      navigate(getRoleHomePath(loggedIn.role), { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    if (regForm.fullName.trim().length < 2) {
      toast.error('Please enter your full name.');
      return;
    }
    if (!regForm.email.trim()) {
      toast.error('Please enter a valid email address.');
      return;
    }
    const pwd = regForm.password.trim();
    const confirmPwd = regForm.confirmPassword.trim();
    if (pwd.length < 6) {
      toast.error('Password must be at least 6 characters long.');
      return;
    }
    if (pwd !== confirmPwd) {
      toast.error('Password and Confirm Password do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await register({
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim().toLowerCase(),
        role: regForm.role,
        password: pwd,
        confirmPassword: confirmPwd,
      });
      toast.success(`Account created! Welcome, ${created.fullName}.`);
      navigate(getRoleHomePath(created.role), { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Registration failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Left branding panel */}
      <div className="relative hidden flex-col justify-between bg-navy p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 15% 20%, #2563EB 0%, transparent 45%), radial-gradient(circle at 85% 80%, #06B6D4 0%, transparent 40%)',
          }}
        />
        <div className="relative">
          <Link to="/">
            <BrandLogo dark />
          </Link>
        </div>
        <div className="relative max-w-md space-y-4">
          <h2 className="text-3xl font-extrabold leading-tight">
            Intelligent civic operations start with one photo.
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Create a Citizen or Officer account to submit geotagged civic issues, inspect real
            EXIF coordinates, update resolution statuses, and track every repair persistently.
          </p>
        </div>
        <div className="relative text-xs text-slate-400">
          CivicEye AI • Role-based JWT Security • Real MongoDB Persistence
        </div>
      </div>

      {/* Right auth card */}
      <div className="flex flex-col items-center justify-center bg-surface px-4 py-12 sm:px-8">
        <div className="w-full max-w-md">
          <div className="mb-8 flex justify-center lg:hidden">
            <Link to="/">
              <BrandLogo />
            </Link>
          </div>

          <div className="card overflow-hidden">
            {/* Tabs */}
            <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  if (location.pathname !== '/login') navigate('/login', { replace: true });
                }}
                className={`py-3.5 text-sm font-bold transition-colors ${
                  tab === 'login'
                    ? 'border-b-2 border-brand bg-white text-brand'
                    : 'text-slate-500 hover:text-navy'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  if (location.pathname !== '/register') navigate('/register', { replace: true });
                }}
                className={`py-3.5 text-sm font-bold transition-colors ${
                  tab === 'register'
                    ? 'border-b-2 border-brand bg-white text-brand'
                    : 'text-slate-500 hover:text-navy'
                }`}
              >
                Register (Create Account)
              </button>
            </div>

            <div className="p-7 sm:p-8">
              {tab === 'login' ? (
                <>
                  <h1 className="text-2xl font-extrabold tracking-tight text-navy">
                    Sign in to CivicEye AI
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-500">
                    Use your registered email address and password.
                  </p>

                  <form onSubmit={handleLoginSubmit} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="login-email" className="label-text">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="login-email"
                          type="email"
                          value={loginEmail}
                          onChange={(e) => setLoginEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="input-field pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="login-password" className="label-text">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="login-password"
                          type="password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="input-field pl-9"
                          required
                        />
                      </div>
                    </div>

                    <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      Sign In
                    </button>
                  </form>

                  <p className="mt-5 text-center text-sm text-slate-600">
                    New here?{' '}
                    <button
                      type="button"
                      onClick={() => setTab('register')}
                      className="font-semibold text-brand hover:underline"
                    >
                      Create an Account
                    </button>
                  </p>
                </>
              ) : (
                <>
                  <h1 className="text-2xl font-extrabold tracking-tight text-navy">
                    Create Account
                  </h1>
                  <p className="mt-1.5 text-sm text-slate-500">
                    Register as a Citizen or Officer to get started.
                  </p>

                  <form onSubmit={handleRegisterSubmit} className="mt-6 space-y-4">
                    <div>
                      <label htmlFor="reg-fullName" className="label-text">
                        Full Name *
                      </label>
                      <div className="relative">
                        <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="reg-fullName"
                          value={regForm.fullName}
                          onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                          placeholder="Enter your full name"
                          className="input-field pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-email" className="label-text">
                        Email Address *
                      </label>
                      <div className="relative">
                        <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <input
                          id="reg-email"
                          type="email"
                          value={regForm.email}
                          onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="you@example.com"
                          className="input-field pl-9"
                          required
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="reg-role" className="label-text">
                        Account Role *
                      </label>
                      <div className="relative">
                        <Shield className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                        <select
                          id="reg-role"
                          value={regForm.role}
                          onChange={(e) => setRegForm((p) => ({ ...p, role: e.target.value }))}
                          className="input-field pl-9"
                          required
                        >
                          <option value="citizen">Citizen</option>
                          <option value="officer">Officer</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label htmlFor="reg-password" className="label-text">
                          Password *
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="reg-password"
                            type="password"
                            value={regForm.password}
                            onChange={(e) => setRegForm((p) => ({ ...p, password: e.target.value }))}
                            placeholder="Min. 6 chars"
                            className="input-field pl-9"
                            minLength={6}
                            required
                          />
                        </div>
                      </div>
                      <div>
                        <label htmlFor="reg-confirm" className="label-text">
                          Confirm Password *
                        </label>
                        <div className="relative">
                          <Lock className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                          <input
                            id="reg-confirm"
                            type="password"
                            value={regForm.confirmPassword}
                            onChange={(e) =>
                              setRegForm((p) => ({ ...p, confirmPassword: e.target.value }))
                            }
                            placeholder="Repeat password"
                            className="input-field pl-9"
                            required
                          />
                        </div>
                      </div>
                    </div>

                    <button type="submit" disabled={submitting} className="btn-primary w-full py-2.5">
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                      Create Account
                    </button>
                  </form>

                  <p className="mt-5 text-center text-sm text-slate-600">
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => setTab('login')}
                      className="font-semibold text-brand hover:underline"
                    >
                      Sign In
                    </button>
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
