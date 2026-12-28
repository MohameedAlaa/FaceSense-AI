import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Logo from '../components/brand/Logo';
import BiometricMeshCanvas from '../components/brand/BiometricMeshCanvas';
import ThemeSwitcher from '../components/layout/ThemeSwitcher';
import useTheme from '../hooks/useTheme';
import {
  VERIFIED_MODEL_METRICS,
  EMOTION_TELEMETRY_VECTORS,
} from '../data/demo/metrics';

gsap.registerPlugin(ScrollTrigger);

const PIPELINE_STAGES = [
  {
    step: '01',
    tag: 'OPTICAL CAPTURE',
    title: 'OpenCV Haar + CLAHE Normalization',
    icon: 'crop_free',
    accent: 'cyan',
    summary:
      'Frames are proportionally downscaled to 640px max-dimension for low-latency Haar Cascade localization, contrast-equalized via CLAHE, and cropped to 48×48 grayscale tensors.',
    specs: ['Max-Dim 640px', 'CLAHE Equalized', '48×48 Grayscale'],
  },
  {
    step: '02',
    tag: 'NEURAL INFERENCE',
    title: 'ResidualEmotionCNN Batched Forward Pass',
    icon: 'memory',
    accent: 'cyan',
    summary:
      'Custom 4-stage PyTorch residual architecture (1,259,751 parameters) evaluates all localized faces in one batched tensor pass with an explicit τ=0.50 Uncertain confidence gate.',
    specs: ['1,259,751 Params', 'Batched PyTorch', 'τ = 0.50 Gate'],
  },
  {
    step: '03',
    tag: 'HARDENED API',
    title: 'FastAPI, Argon2id & JWT Security Boundary',
    icon: 'shield_lock',
    accent: 'amber',
    summary:
      'Zero-trust startup validation, Argon2id password hashing, PyJWT bearer authentication, per-IP sliding-window rate limiting, 10MB MIME inspection, and OWASP headers.',
    specs: ['Argon2id + PyJWT', 'Sliding Rate Limit', '10MB MIME Guard'],
  },
  {
    step: '04',
    tag: 'FEEDBACK LOOP',
    title: 'Human-in-the-Loop Store & Promotion Gate',
    icon: 'fact_check',
    accent: 'emerald',
    summary:
      'Per-face corrections persist to PostgreSQL and JSONL audit logs for administrative review, controlled retraining, metric gating, and automated checkpoint rollback protection.',
    specs: ['PostgreSQL + JSONL', 'Admin Adjudication', 'Rollback Backups'],
  },
];

const HERO_METRICS = [
  {
    value: `${VERIFIED_MODEL_METRICS.testAccuracy.toFixed(2)}%`,
    label: 'Test Accuracy',
    sub: '7,178 FER2013 test images',
    accent: 'text-[#38BDF8]',
  },
  {
    value: `${VERIFIED_MODEL_METRICS.macroF1.toFixed(2)}%`,
    label: 'Macro F1 Score',
    sub: '+10.85 pts vs Epoch-24 run',
    accent: 'text-[#F59E0B]',
  },
  {
    value: VERIFIED_MODEL_METRICS.parameterCountFormatted,
    label: 'Model Parameters',
    sub: 'ResidualEmotionCNN (PyTorch)',
    accent: 'text-slate-100',
  },
  {
    value: VERIFIED_MODEL_METRICS.dataset.totalImages.toLocaleString(),
    label: 'FER2013 Corpus',
    sub: '7 classes • 28,709 train / 7,178 test',
    accent: 'text-emerald-400',
  },
];

export default function LandingPage() {
  const pageRef = useRef(null);
  const [selectedEmotionId, setSelectedEmotionId] = useState('happy');
  const { resolvedTheme, setTheme } = useTheme();

  const activeVector =
    EMOTION_TELEMETRY_VECTORS.find((v) => v.id === selectedEmotionId) ||
    EMOTION_TELEMETRY_VECTORS[0];

  const isUncertainSample =
    activeVector.calibrationSample < VERIFIED_MODEL_METRICS.confidenceThreshold;

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !pageRef.current) return;

    const ctx = gsap.context(() => {
      // Crisp optical hero stagger entrance
      gsap.from('.hero-reveal', {
        y: 20,
        opacity: 0,
        duration: 0.55,
        stagger: 0.065,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
      });

      // Interactive telemetry section reveal
      gsap.from('.telemetry-reveal', {
        y: 22,
        opacity: 0,
        duration: 0.5,
        stagger: 0.06,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#telemetry',
          start: 'top 88%',
          once: true,
        },
      });

      // Architecture pipeline stage choreography
      gsap.from('.pipeline-stage', {
        y: 24,
        opacity: 0,
        duration: 0.5,
        stagger: 0.09,
        ease: 'power3.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#architecture',
          start: 'top 86%',
          once: true,
        },
      });

      // Animated optical signal line across desktop pipeline
      gsap.fromTo(
        '.pipeline-signal-bar',
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.9,
          ease: 'power2.inOut',
          transformOrigin: 'left center',
          scrollTrigger: {
            trigger: '#architecture',
            start: 'top 82%',
            once: true,
          },
        }
      );

      // Verification cards reveal
      gsap.from('.spec-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.45,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: '#verification',
          start: 'top 90%',
          once: true,
        },
      });
    }, pageRef);

    return () => ctx.revert();
  }, []);

  const toggleMobileTheme = () => {
    setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
  };

  return (
    <div
      ref={pageRef}
      className="min-h-screen bg-[#F4F7FB] dark:bg-[#050811] text-slate-900 dark:text-[#F8FAFC] transition-colors flex flex-col overflow-x-clip"
    >
      {/* Precision Sticky Top Navbar */}
      <header className="sticky top-0 z-40 h-16 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#050811]/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <Link to="/" className="shrink-0">
            <Logo variant="full" size="md" />
          </Link>

          <nav
            aria-label="Primary sections"
            className="hidden lg:flex items-center gap-7 text-xs font-medium text-slate-600 dark:text-slate-400"
          >
            <a
              href="#telemetry"
              className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors"
            >
              7-Class Telemetry
            </a>
            <a
              href="#architecture"
              className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors"
            >
              Pipeline Architecture
            </a>
            <a
              href="#verification"
              className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors"
            >
              Verification & Scope
            </a>
          </nav>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {/* Desktop ThemeSwitcher */}
            <div className="hidden md:block w-auto shrink-0">
              <ThemeSwitcher className="w-auto" />
            </div>

            {/* Compact Mobile Theme Toggle */}
            <button
              type="button"
              onClick={toggleMobileTheme}
              aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
              className="md:hidden w-9 h-9 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#0F172A] flex items-center justify-center text-slate-700 dark:text-[#38BDF8] cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">
                {resolvedTheme === 'dark' ? 'light_mode' : 'dark_mode'}
              </span>
            </button>

            <Link
              to="/login"
              className="hidden sm:inline-flex items-center px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>

            <Link
              to="/analyze"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#0EA5E9] hover:bg-[#0284C7] dark:bg-[#38BDF8] dark:hover:bg-[#7DD3FC] text-white dark:text-[#040812] shadow-sm shadow-sky-500/20 transition-all active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[15px]">center_focus_strong</span>
              <span>Launch Lab</span>
            </Link>
          </div>
        </div>
      </header>

      {/* ===================================================================== */}
      {/* OBSIDIAN OPTICAL NEURAL LAB HERO                                      */}
      {/* ===================================================================== */}
      <section className="relative bg-[#050811] text-[#F8FAFC] border-b border-slate-800/80 overflow-hidden">
        {/* Precision grid + calibrated radial illumination (no generic purple neon) */}
        <div className="absolute inset-0 optical-lab-grid pointer-events-none" />
        <div
          className="absolute -top-32 right-[-10%] w-[640px] h-[640px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(56, 189, 248, 0.14) 0%, rgba(14, 165, 233, 0.04) 42%, transparent 70%)',
          }}
        />
        <div
          className="absolute -bottom-40 left-[-8%] w-[520px] h-[520px] rounded-full pointer-events-none"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 158, 11, 0.09) 0%, rgba(245, 158, 11, 0.02) 45%, transparent 72%)',
          }}
        />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-14 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
            {/* Left Column: Editorial Lab Thesis + Verified Readouts */}
            <div className="lg:col-span-6 flex flex-col items-start text-left">
              <div className="hero-reveal inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#0A1324] border border-sky-400/30 text-[11px] font-mono-tabular text-[#38BDF8] mb-5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                <span className="tracking-wider uppercase">
                  ResidualEmotionCNN • Epoch 39 Verified
                </span>
              </div>

              <h1 className="hero-reveal font-display text-4xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.06] text-white mb-5">
                Biometric Expression Telemetry.{' '}
                <span className="text-[#38BDF8]">Built for Precision.</span>
              </h1>

              <p className="hero-reveal text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl mb-7">
                End-to-end facial expression recognition combining OpenCV Haar + CLAHE
                normalization, a custom <span className="font-mono-tabular text-sky-300">1,259,751</span>-parameter
                PyTorch Residual CNN, a security-hardened FastAPI inference API, and
                human-in-the-loop feedback adjudication.
              </p>

              {/* Action Row */}
              <div className="hero-reveal flex flex-wrap items-center gap-3 w-full sm:w-auto mb-8">
                <Link
                  to="/analyze"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#050811] shadow-lg shadow-sky-500/20 transition-all active:scale-[0.98] w-full sm:w-auto"
                >
                  <span className="material-symbols-outlined text-[18px]">center_focus_strong</span>
                  <span>Open Analyze Workspace</span>
                </Link>

                <a
                  href="#telemetry"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-[#0B1325] hover:bg-[#111D38] text-slate-100 border border-slate-700/80 hover:border-sky-400/50 transition-all w-full sm:w-auto"
                >
                  <span className="material-symbols-outlined text-[18px] text-[#F59E0B]">
                    ssid_chart
                  </span>
                  <span>Explore Live Telemetry</span>
                </a>

                <Link
                  to="/dashboard"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl text-xs font-mono-tabular uppercase tracking-wider text-slate-300 hover:text-[#38BDF8] transition-colors"
                >
                  <span>Dashboard</span>
                  <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                </Link>
              </div>

              {/* 4 Verified Telemetry Metrics */}
              <div className="hero-reveal grid grid-cols-2 gap-3 w-full">
                {HERO_METRICS.map((metric) => (
                  <div
                    key={metric.label}
                    className="p-3.5 rounded-xl bg-[#0A1120]/90 border border-slate-800/90 backdrop-blur-sm flex flex-col gap-0.5"
                  >
                    <span className={`font-mono-tabular text-xl sm:text-2xl font-bold ${metric.accent}`}>
                      {metric.value}
                    </span>
                    <span className="text-xs font-semibold text-slate-200">{metric.label}</span>
                    <span className="text-[11px] font-mono-tabular text-slate-400 leading-snug">
                      {metric.sub}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Right Column: Interactive 3D Three.js Biometric Optical Viewport */}
            <div className="hero-reveal lg:col-span-6 w-full">
              <div className="relative rounded-2xl bg-[#080E1C] border border-sky-500/25 shadow-2xl shadow-black/60 overflow-hidden">
                {/* Top Viewport Telemetry HUD */}
                <div className="relative z-10 flex items-center justify-between px-4 py-3 border-b border-slate-800/90 bg-[#060B16]/90 font-mono-tabular text-[10px] sm:text-[11px] text-slate-400 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-2 h-2 rounded-full bg-[#38BDF8] shrink-0" />
                    <span className="text-slate-200 font-semibold truncate">
                      OPTICAL TOPOLOGY // 3D LANDMARK MESH
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="px-2 py-0.5 rounded bg-amber-500/15 text-[#F59E0B] border border-amber-500/30 font-semibold uppercase">
                      {activeVector.label}: {activeVector.f1.toFixed(2)}% F1
                    </span>
                  </div>
                </div>

                {/* 3D WebGL Canvas Stage with Optical Viewfinder Reticles */}
                <div className="relative h-[340px] sm:h-[410px] lg:h-[430px] w-full optical-scanlines">
                  <span className="reticle-corner top-3 left-3 border-t-2 border-l-2 border-[#38BDF8]/80 z-20" />
                  <span className="reticle-corner top-3 right-3 border-t-2 border-r-2 border-[#38BDF8]/80 z-20" />
                  <span className="reticle-corner bottom-3 left-3 border-b-2 border-l-2 border-[#F59E0B]/75 z-20" />
                  <span className="reticle-corner bottom-3 right-3 border-b-2 border-r-2 border-[#F59E0B]/75 z-20" />

                  <BiometricMeshCanvas activeEmotion={selectedEmotionId} />

                  {/* Floating Corner Telemetry Callouts (non-blocking) */}
                  <div className="pointer-events-none absolute top-5 left-5 z-10 hidden sm:flex flex-col gap-1 font-mono-tabular text-[10px] text-slate-400">
                    <span>DETECTOR: HAAR + CLAHE</span>
                    <span>INPUT: 1×48×48 FP32</span>
                    <span className="text-[#38BDF8]">GATE: τ = 0.50 UNCERTAIN</span>
                  </div>

                  <div className="pointer-events-none absolute top-5 right-5 z-10 hidden sm:flex flex-col items-end gap-1 font-mono-tabular text-[10px] text-slate-400">
                    <span>SYNAPTIC NODES: 7 VECTORS</span>
                    <span className="text-[#F59E0B]">FOCUS: {activeVector.region.toUpperCase()}</span>
                  </div>

                  <div className="pointer-events-none absolute bottom-4 left-5 right-5 z-10 flex items-center justify-between font-mono-tabular text-[10px] text-slate-400">
                    <span>MOVE POINTER TO ORBIT MESH</span>
                    <span className="text-emerald-400">TEST LOSS: 1.0020</span>
                  </div>
                </div>

                {/* Interactive 7-Emotion Vector Switcher Bar */}
                <div className="relative z-10 px-3.5 py-3 border-t border-slate-800/90 bg-[#060B16]/90">
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-slate-400">
                      Select Synaptic Emotion Vector
                    </span>
                    <span className="font-mono-tabular text-[10px] text-[#38BDF8]">
                      FER2013 Test F1
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {EMOTION_TELEMETRY_VECTORS.map((vec) => {
                      const isSelected = vec.id === selectedEmotionId;
                      return (
                        <button
                          key={vec.id}
                          type="button"
                          onClick={() => setSelectedEmotionId(vec.id)}
                          aria-pressed={isSelected}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-mono-tabular font-medium transition-all cursor-pointer border ${
                            isSelected
                              ? 'bg-[#F59E0B]/20 text-[#F59E0B] border-[#F59E0B]/60 shadow-sm'
                              : 'bg-[#0D1628] text-slate-300 border-slate-800 hover:border-sky-400/50 hover:text-[#38BDF8]'
                          }`}
                        >
                          {vec.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* INTERACTIVE 7-EMOTION VECTOR TELEMETRY SHOWCASE                       */}
      {/* ===================================================================== */}
      <section
        id="telemetry"
        className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto">
          <div className="telemetry-reveal flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-10">
            <div className="text-left max-w-2xl">
              <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-widest text-[#0284C7] dark:text-[#38BDF8] font-semibold mb-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38BDF8]" />
                Verified FER2013 Evaluation Telemetry
              </span>
              <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
                7-Class Expression Performance Matrix
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
                Inspect per-class F1 performance measured on all{' '}
                <strong className="font-mono-tabular text-slate-900 dark:text-slate-200">
                  7,178
                </strong>{' '}
                FER2013 test images. Select any vector to highlight its focal landmark cluster
                and confidence calibration threshold.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono-tabular text-[11px]">
              <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                Weighted F1: <strong className="text-[#0284C7] dark:text-[#38BDF8]">62.25%</strong>
              </span>
              <span className="px-3 py-1.5 rounded-lg bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                vs Epoch-24 ResidualCNN:{' '}
                <strong className="text-amber-600 dark:text-[#F59E0B]">+10.85 Macro F1</strong>
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Interactive 7-Emotion Bar Matrix */}
            <div className="telemetry-reveal lg:col-span-7 rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 p-5 sm:p-6 shadow-sm flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800/80 text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
                <span>CLASS VECTOR (CLICK TO INSPECT)</span>
                <span>TEST F1 / DELTA VS EP-24</span>
              </div>

              <div className="flex flex-col gap-2.5 my-1">
                {EMOTION_TELEMETRY_VECTORS.map((vec) => {
                  const isSelected = vec.id === selectedEmotionId;
                  return (
                    <button
                      key={vec.id}
                      type="button"
                      onClick={() => setSelectedEmotionId(vec.id)}
                      className={`group w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-sky-50/80 dark:bg-[#101C33] border-[#0284C7] dark:border-[#38BDF8]/70 shadow-sm'
                          : 'bg-slate-50/70 dark:bg-[#080E1C] border-slate-200/70 dark:border-slate-800/70 hover:border-sky-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isSelected ? 'bg-[#F59E0B]' : 'bg-[#38BDF8]/70'
                            }`}
                          />
                          <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-white">
                            {vec.label}
                          </span>
                          <span className="hidden sm:inline font-mono-tabular text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                            {vec.signal}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono-tabular text-xs">
                          <span className="font-bold text-slate-900 dark:text-white">
                            {vec.f1.toFixed(2)}%
                          </span>
                          <span className="text-emerald-600 dark:text-emerald-400 text-[11px] font-semibold">
                            {vec.delta}
                          </span>
                        </div>
                      </div>

                      {/* Dual-layer progress bar: Epoch-24 marker + Epoch-39 verified F1 */}
                      <div className="relative h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="absolute inset-y-0 left-0 rounded-full transition-all duration-300"
                          style={{
                            width: `${vec.f1}%`,
                            backgroundColor: isSelected ? '#F59E0B' : '#38BDF8',
                          }}
                        />
                        <div
                          className="absolute inset-y-0 w-0.5 bg-slate-900/50 dark:bg-white/70"
                          style={{ left: `${vec.priorF1}%` }}
                          title={`Earlier Epoch-24 ResidualEmotionCNN F1: ${vec.priorF1}%`}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>

              <p className="text-[11px] font-mono-tabular text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                Vertical tick marks indicate the earlier Epoch-24 ResidualEmotionCNN checkpoint
                (55.63% Acc / 50.58% Macro F1).
              </p>
            </div>

            {/* Selected Vector Inspector Console */}
            <div className="telemetry-reveal lg:col-span-5 rounded-2xl bg-[#080E1C] text-[#F8FAFC] border border-slate-800 p-5 sm:p-6 shadow-md flex flex-col justify-between gap-5 text-left">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
                  <div>
                    <span className="font-mono-tabular text-[10px] uppercase tracking-widest text-[#38BDF8]">
                      Active Vector Telemetry
                    </span>
                    <h3 className="font-display text-2xl font-bold text-white mt-0.5">
                      {activeVector.label}
                    </h3>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 font-mono-tabular text-xs font-bold text-[#F59E0B]">
                    {activeVector.f1.toFixed(2)}% F1
                  </span>
                </div>

                {/* Telemetry Key-Values */}
                <div className="grid grid-cols-2 gap-3 font-mono-tabular">
                  <div className="p-3 rounded-xl bg-[#0D1628] border border-slate-800/90">
                    <span className="text-[10px] text-slate-400 uppercase block">
                      Prior Epoch-24 F1
                    </span>
                    <span className="text-base font-bold text-slate-200 mt-0.5 block">
                      {activeVector.priorF1.toFixed(2)}%
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-[#0D1628] border border-slate-800/90">
                    <span className="text-[10px] text-slate-400 uppercase block">
                      Absolute Gain
                    </span>
                    <span className="text-base font-bold text-emerald-400 mt-0.5 block">
                      {activeVector.delta}
                    </span>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl bg-[#0D1628] border border-slate-800/90 flex flex-col gap-1.5">
                  <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-slate-400">
                    Primary Landmark Region
                  </span>
                  <span className="text-xs font-semibold text-[#38BDF8]">
                    {activeVector.region}
                  </span>
                  <p className="text-xs text-slate-300 leading-relaxed mt-1">
                    {activeVector.note}
                  </p>
                </div>

                {/* Confidence Thresholding Demonstration */}
                <div className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800/90 flex flex-col gap-2">
                  <div className="flex items-center justify-between font-mono-tabular text-[11px]">
                    <span className="text-slate-400">Confidence Gate (τ = 0.50)</span>
                    <span
                      className={`font-semibold ${
                        isUncertainSample ? 'text-[#F59E0B]' : 'text-emerald-400'
                      }`}
                    >
                      {isUncertainSample ? 'ROUTED -> UNCERTAIN' : 'CLASSIFIED'}
                    </span>
                  </div>
                  <div className="relative h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.round(activeVector.calibrationSample * 100)}%`,
                        backgroundColor: isUncertainSample ? '#F59E0B' : '#10B981',
                      }}
                    />
                    <div
                      className="absolute inset-y-0 left-1/2 w-0.5 bg-white/80"
                      title="Confidence threshold τ = 0.50"
                    />
                  </div>
                  <div className="flex items-center justify-between font-mono-tabular text-[10px] text-slate-400">
                    <span>0.00</span>
                    <span className="text-slate-300">τ = 0.50 Threshold</span>
                    <span>1.00</span>
                  </div>
                </div>

                {/* Verified Checkpoint Ledger */}
                <div className="p-3.5 rounded-xl bg-[#0B1324] border border-slate-800/90 flex flex-col gap-2 font-mono-tabular text-[11px]">
                  <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 pb-1.5 border-b border-slate-800">
                    <span>Promoted Checkpoint Audit</span>
                    <span className="text-emerald-400">EPOCH 39</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Architecture</span>
                    <span className="text-slate-200">ResidualEmotionCNN</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Trainable Params</span>
                    <span className="text-[#38BDF8]">1,259,751</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Test Acc / Macro F1</span>
                    <span className="text-slate-200">62.84% / 61.43%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Test Loss / Weighted F1</span>
                    <span className="text-slate-200">1.0020 / 62.25%</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Corpus Split</span>
                    <span className="text-slate-300">28,709 Train / 7,178 Test</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3">
                <span className="font-mono-tabular text-[11px] text-slate-400">
                  Run live webcam or photo inference
                </span>
                <Link
                  to="/analyze"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#38BDF8] hover:bg-[#7DD3FC] text-[#050811] transition-colors shrink-0"
                >
                  <span>Try Analyze</span>
                  <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SCROLL-TRIGGERED ARCHITECTURE PIPELINE REVEAL                         */}
      {/* ===================================================================== */}
      <section
        id="architecture"
        className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#070C18]"
      >
        <div className="max-w-7xl mx-auto">
          <div className="text-left max-w-2xl mb-10">
            <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[11px] uppercase tracking-widest text-amber-600 dark:text-[#F59E0B] font-semibold mb-2">
              <span className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
              End-to-End Production Architecture
            </span>
            <h2 className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-slate-900 dark:text-white">
              From Optical Frame to Audited Feedback
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              Every frame flows through four deterministic engineering stages — balancing fast
              CPU/GPU inference with defense-in-depth API controls and human-in-the-loop review.
            </p>
          </div>

          {/* Animated Optical Signal Rail (desktop) */}
          <div className="hidden lg:block relative h-1 w-full bg-slate-200 dark:bg-slate-800/80 rounded-full mb-7 overflow-hidden">
            <div className="pipeline-signal-bar h-full w-full bg-gradient-to-r from-[#38BDF8] via-[#0EA5E9] to-[#F59E0B] rounded-full" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {PIPELINE_STAGES.map((stage) => {
              const iconStyle =
                stage.accent === 'amber'
                  ? 'bg-amber-500/10 text-amber-600 dark:text-[#F59E0B] border-amber-500/25'
                  : stage.accent === 'emerald'
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/25'
                  : 'bg-sky-500/10 text-[#0284C7] dark:text-[#38BDF8] border-sky-500/25';

              return (
                <article
                  key={stage.step}
                  className="pipeline-stage rounded-2xl bg-[#F8FAFC] dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800/90 p-5 flex flex-col justify-between gap-4 text-left hover:border-sky-400/50 transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-xl border flex items-center justify-center ${iconStyle}`}
                      >
                        <span className="material-symbols-outlined text-[20px]">
                          {stage.icon}
                        </span>
                      </div>
                      <span className="font-mono-tabular text-xs font-bold text-slate-400 dark:text-slate-500">
                        STAGE {stage.step}
                      </span>
                    </div>

                    <span className="font-mono-tabular text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                      {stage.tag}
                    </span>
                    <h3 className="font-display text-base font-bold text-slate-900 dark:text-white mt-1 mb-2">
                      {stage.title}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      {stage.summary}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-1.5 pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                    {stage.specs.map((spec) => (
                      <span
                        key={spec}
                        className="px-2 py-0.5 rounded bg-white dark:bg-[#080E1C] border border-slate-200 dark:border-slate-800 font-mono-tabular text-[10px] text-slate-600 dark:text-slate-300"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* VERIFICATION, TEST COVERAGE & RESPONSIBLE AI SCOPE                    */}
      {/* ===================================================================== */}
      <section
        id="verification"
        className="py-14 sm:py-16 px-4 sm:px-6 lg:px-8 border-b border-slate-200 dark:border-slate-800/80"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-5 text-left">
          <div className="spec-reveal rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-bold text-emerald-600 dark:text-emerald-400">
                302 AUTOMATED TESTS
              </span>
              <span className="material-symbols-outlined text-[18px] text-emerald-500">
                verified
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Full-Stack Test Coverage
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Verified across <strong className="font-mono-tabular">96 ML</strong> pipeline tests,{' '}
              <strong className="font-mono-tabular">156 backend</strong> API & security tests, and{' '}
              <strong className="font-mono-tabular">50 frontend</strong> logic & route tests.
            </p>
          </div>

          <div className="spec-reveal rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-bold text-[#0284C7] dark:text-[#38BDF8]">
                3 CAPTURE MODES
              </span>
              <span className="material-symbols-outlined text-[18px] text-[#38BDF8]">
                videocam
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Upload, Snapshot & Live Stream
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Supports multi-face photo uploads, single webcam captures (Q=0.85 JPEG compression),
              and throttled live camera telemetry with independent per-face feedback submission.
            </p>
          </div>

          <div className="spec-reveal rounded-2xl bg-white dark:bg-[#0B1222] border border-slate-200 dark:border-slate-800 p-5 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-mono-tabular text-xs font-bold text-amber-600 dark:text-[#F59E0B]">
                RESPONSIBLE AI SCOPE
              </span>
              <span className="material-symbols-outlined text-[18px] text-[#F59E0B]">
                policy
              </span>
            </div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Morphological Expressions Only
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Classifies visible FER2013 facial expression categories for human-in-the-loop visual
              analysis. Performs zero biometric identification, mind-reading, or covert tracking.
            </p>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-7 px-4 sm:px-6 lg:px-8 bg-white dark:bg-[#050811] text-xs text-slate-500 dark:text-slate-400">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Logo variant="compact" size="sm" />
            <span className="text-slate-300 dark:text-slate-700">|</span>
            <span className="font-mono-tabular text-[11px]">
              ResidualEmotionCNN • 1,259,751 Params
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5 font-medium">
            <Link to="/analyze" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors">
              Analyze Workspace
            </Link>
            <Link to="/dashboard" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors">
              Dashboard
            </Link>
            <Link to="/login" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-[#0284C7] dark:hover:text-[#38BDF8] transition-colors">
              Register
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
