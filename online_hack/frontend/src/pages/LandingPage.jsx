import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Sparkles,
  CopyCheck,
  Route,
  MapPin,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  Activity,
  Clock,
  Building2,
  Users,
} from 'lucide-react';
import BrandLogo from '../components/BrandLogo';
import { useAuth } from '../context/AuthContext';
import { getRoleHomePath } from '../services/constants';
import api from '../services/api';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Gemini Vision Analysis',
    desc: 'Upload a street photograph and let multimodal AI classify the issue, estimate severity, and score priority (0–100).',
    tone: 'bg-blue-50 text-blue-600',
  },
  {
    icon: CopyCheck,
    title: 'Duplicate Detection',
    desc: 'Automatically compares issue category, GPS proximity (50m radius), and image hash to avoid redundant tickets.',
    tone: 'bg-cyan-50 text-cyan-600',
  },
  {
    icon: Route,
    title: 'Smart Dept. Routing',
    desc: 'Instantly routes potholes, garbage, water leaks, and broken lights to the right municipal department.',
    tone: 'bg-indigo-50 text-indigo-600',
  },
  {
    icon: MapPin,
    title: 'Live City Issue Map',
    desc: 'Interactive OpenStreetMap visualization with color-coded severity pins and real-time filtering.',
    tone: 'bg-emerald-50 text-emerald-600',
  },
  {
    icon: Activity,
    title: 'Actionable Analytics',
    desc: 'Real-time MongoDB dashboards tracking category trends, resolution speeds, and department workloads.',
    tone: 'bg-amber-50 text-amber-600',
  },
  {
    icon: ShieldCheck,
    title: 'Repair Verification',
    desc: 'Before-and-after AI image comparison assists administrators with human-in-the-loop repair approval.',
    tone: 'bg-rose-50 text-rose-600',
  },
];

const STEPS = [
  {
    num: '01',
    icon: Camera,
    title: 'Capture & Upload',
    desc: 'Citizens snap a photo of a civic issue and attach exact GPS coordinates via geolocation or map pin.',
  },
  {
    num: '02',
    icon: Sparkles,
    title: 'AI Classifies & Scores',
    desc: 'Gemini Vision identifies the problem, drafts a clear description, estimates severity, and checks for duplicates.',
  },
  {
    num: '03',
    icon: Route,
    title: 'Auto-Routed to Dept.',
    desc: 'The ticket is dispatched to the responsible department where admins assign field officers.',
  },
  {
    num: '04',
    icon: CheckCircle2,
    title: 'Resolved & Verified',
    desc: 'Officers upload after-repair photos and update statuses while citizens receive live notifications.',
  },
];

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [publicStats, setPublicStats] = useState(null);

  useEffect(() => {
    api
      .get('/complaints/public-stats')
      .then(({ data }) => {
        if (data?.stats) setPublicStats(data.stats);
      })
      .catch(() => {});
  }, []);

  const dashboardHref = isAuthenticated ? getRoleHomePath(user?.role) : '/login';

  return (
    <div className="min-h-screen bg-white text-navy">
      {/* Navbar */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#home">
            <BrandLogo />
          </a>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#home" className="hover:text-navy">Home</a>
            <a href="#features" className="hover:text-navy">Features</a>
            <a href="#how-it-works" className="hover:text-navy">How It Works</a>
            <a href="#about" className="hover:text-navy">About</a>
          </nav>

          <div className="flex items-center gap-2.5">
            {isAuthenticated ? (
              <Link to={dashboardHref} className="btn-primary py-2">
                Open Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link to="/login" className="btn-secondary py-2">
                  Login
                </Link>
                <Link to="/register" className="btn-primary py-2">
                  Get Started
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" className="relative overflow-hidden bg-navy text-white">
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 25%, #2563EB 0%, transparent 45%), radial-gradient(circle at 80% 70%, #06B6D4 0%, transparent 40%)',
          }}
        />
        <div className="relative mx-auto grid max-w-7xl gap-12 px-4 py-16 sm:px-6 lg:grid-cols-12 lg:items-center lg:px-8 lg:py-24">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5" />
              AI-Powered Smart City Infrastructure Platform
            </div>
            <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-[54px]">
              Making Every Street Smarter with <span className="text-cyan-400">AI</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Report civic issues, detect infrastructure problems, and empower communities through
              intelligent technology. Powered by Google Gemini Vision, real-time geolocation, and
              smart municipal routing.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to={isAuthenticated && user?.role === 'citizen' ? '/citizen/report' : '/register'}
                className="inline-flex items-center gap-2 rounded-lg bg-brand px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand/25 transition-colors hover:bg-brand-hover"
              >
                <Camera className="h-4 w-4" />
                Report an Issue
              </Link>
              <Link
                to={dashboardHref}
                className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/5 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Explore Dashboard
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-6 text-xs font-medium text-slate-300">
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-400" />
                Gemini Vision Classification
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-400" />
                50m Duplicate Detection
              </span>
              <span className="inline-flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-cyan-400" />
                Role-Based Portals
              </span>
            </div>
          </div>

          {/* Interactive Smart City Preview Visual */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl border border-white/15 bg-white/[0.06] p-5 shadow-2xl backdrop-blur-md">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="text-xs font-semibold text-slate-200">AI Inspection Pipeline</span>
                </div>
                <span className="rounded-full bg-cyan-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-300">
                  Sample Workflow
                </span>
              </div>

              <div className="mt-4 space-y-3">
                <div className="rounded-xl bg-navy-900/70 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        Structured JSON Output
                      </p>
                      <p className="mt-1 text-sm font-bold text-white">Pothole • High Severity</p>
                    </div>
                    <span className="rounded-md bg-orange-500/20 px-2 py-1 text-xs font-bold text-orange-300">
                      Priority 85
                    </span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg bg-white/5 p-2.5">
                      <span className="text-slate-400">Confidence</span>
                      <p className="mt-0.5 font-bold text-cyan-300">Model-generated</p>
                    </div>
                    <div className="rounded-lg bg-white/5 p-2.5">
                      <span className="text-slate-400">Department</span>
                      <p className="mt-0.5 font-bold text-white">Road Maintenance</p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <MapPin className="mx-auto h-4 w-4 text-cyan-400" />
                    <p className="mt-1.5 font-semibold text-white">GPS Tag</p>
                    <p className="text-[10px] text-slate-400">OpenStreetMap</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <CopyCheck className="mx-auto h-4 w-4 text-blue-400" />
                    <p className="mt-1.5 font-semibold text-white">Deduplicate</p>
                    <p className="text-[10px] text-slate-400">Haversine 50m</p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                    <ShieldCheck className="mx-auto h-4 w-4 text-emerald-400" />
                    <p className="mt-1.5 font-semibold text-white">Verify</p>
                    <p className="text-[10px] text-slate-400">Admin Review</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Database Statistics Strip */}
      <section className="border-b border-slate-200 bg-surface">
        <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
          <div>
            <div className="flex items-center gap-2 text-slate-500">
              <Activity className="h-4 w-4 text-brand" />
              <span className="text-xs font-semibold uppercase tracking-wide">Total Reported</span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
              {publicStats ? publicStats.totalComplaints : '—'}
            </p>
            <p className="text-xs text-slate-500">Live MongoDB count</p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-slate-500">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              <span className="text-xs font-semibold uppercase tracking-wide">Resolved</span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
              {publicStats ? publicStats.resolvedComplaints : '—'}
            </p>
            <p className="text-xs text-slate-500">Verified completed</p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-slate-500">
              <Clock className="h-4 w-4 text-orange-500" />
              <span className="text-xs font-semibold uppercase tracking-wide">Active Queue</span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
              {publicStats ? publicStats.pendingComplaints + publicStats.inProgressComplaints : '—'}
            </p>
            <p className="text-xs text-slate-500">Pending & in progress</p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-slate-500">
              <Building2 className="h-4 w-4 text-cyan-600" />
              <span className="text-xs font-semibold uppercase tracking-wide">Departments</span>
            </div>
            <p className="mt-2 text-3xl font-extrabold text-navy tabular-nums">
              {publicStats ? publicStats.departments : 6}
            </p>
            <p className="text-xs text-slate-500">Smart routing units</p>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-widest text-brand">Platform Capabilities</p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
            Built for transparent, intelligent civic governance
          </h2>
          <p className="mt-3 text-slate-600">
            Every workflow connects citizens, field officers, and administrators through a single
            verified data pipeline.
          </p>
        </div>

        <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f) => {
            const Icon = f.icon;
            return (
              <div key={f.title} className="card p-6 transition-shadow hover:shadow-elevated">
                <div className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ${f.tone}`}>
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-navy">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="border-y border-slate-200 bg-surface py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-brand">How It Works</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy sm:text-4xl">
              From street photo to verified resolution
            </h2>
          </div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.num} className="card relative p-6">
                  <span className="text-3xl font-extrabold text-slate-100">{s.num}</span>
                  <div className="mt-2 flex h-10 w-10 items-center justify-center rounded-lg bg-navy text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-bold text-navy">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{s.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* About / Roles Section */}
      <section id="about" className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-brand">About CivicEye AI</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-navy">
              Dedicated portals for every municipal stakeholder
            </h2>
            <p className="mt-4 text-slate-600 leading-relaxed">
              CivicEye AI keeps human judgment at the center of city operations. AI predictions are
              always labeled transparently and never fabricate certainty — citizens can confirm or
              override categories, officers document field repairs with evidence photos, and
              administrators retain final sign-off authority.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/register" className="btn-primary">
                Create Citizen Account
              </Link>
              <Link to="/login" className="btn-secondary">
                <Users className="h-4 w-4" />
                Sign In to Portal
              </Link>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { role: 'Citizens', items: ['Photo + GPS report', 'Gemini AI preview', 'Duplicate support', 'Live status alerts'] },
              { role: 'Officers', items: ['Assigned ticket queue', 'Location map view', 'After-repair photos', 'AI repair check'] },
              { role: 'Admins', items: ['Live KPI analytics', 'Officer assignment', 'Department routing', 'Approval workflow'] },
            ].map((card) => (
              <div key={card.role} className="card p-5">
                <h3 className="text-sm font-bold text-navy">{card.role}</h3>
                <ul className="mt-3 space-y-2 text-xs text-slate-600">
                  {card.items.map((item) => (
                    <li key={item} className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-10 sm:flex-row sm:px-6 lg:px-8">
          <BrandLogo dark />
          <p className="text-xs">
            CivicEye AI — Smart City Civic Issue Detection, Reporting & Resolution Platform.
          </p>
          <div className="flex items-center gap-5 text-xs font-medium">
            <Link to="/login" className="hover:text-white">Login</Link>
            <Link to="/register" className="hover:text-white">Register</Link>
            <a href="#features" className="hover:text-white">Features</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
