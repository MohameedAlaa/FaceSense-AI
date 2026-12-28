import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import gsap from 'gsap';
import Card from '../components/common/Card';
import Badge from '../components/common/Badge';
import Button from '../components/common/Button';
import { useAuth } from '../hooks/useAuth';
import { predictApi } from '../lib/api/predict';
import { feedbackApi } from '../lib/api/feedback';
import { VERIFIED_MODEL_METRICS } from '../data/demo/metrics';

export default function DashboardPage() {
  const { user, isAdmin } = useAuth();
  const [modelInfo, setModelInfo] = useState(null);
  const [adminStats, setAdminStats] = useState(null);
  const containerRef = useRef(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion || !containerRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.dash-enter', {
        y: 8,
        opacity: 0,
        duration: 0.2,
        stagger: 0.035,
        ease: 'power2.out',
        clearProps: 'transform,opacity',
      });
    }, containerRef);

    return () => ctx.revert();
  }, []);

  useEffect(() => {
    let mounted = true;
    predictApi.getModelInfo()
      .then((info) => {
        if (mounted && info) setModelInfo(info);
      })
      .catch(() => {});

    if (isAdmin) {
      feedbackApi.getStats()
        .then((stats) => {
          if (mounted && stats) setAdminStats(stats);
        })
        .catch(() => {});
    }

    return () => {
      mounted = false;
    };
  }, [isAdmin]);

  return (
    <div
      ref={containerRef}
      className="p-3 sm:p-6 lg:p-8 flex flex-col gap-5 sm:gap-6 max-w-7xl mx-auto text-left w-full max-w-full overflow-hidden"
    >
      {/* Welcome Banner */}
      <div className="dash-enter bg-gradient-to-r from-white via-white to-slate-50 dark:from-[#12182B] dark:via-[#171F36] dark:to-[#12182B] border border-slate-200 dark:border-[#1E294B] rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4 w-full max-w-full min-w-0">
        <div className="flex flex-col gap-1 min-w-0 max-w-full">
          <div className="flex items-center gap-2 flex-wrap min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold text-slate-900 dark:text-[#F8FAFC]">
              Telemetry Dashboard
            </h1>
            <Badge variant="cyan">
              {modelInfo?.status || 'Online'}
            </Badge>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-[#94A3B8] break-words">
            Operator session active for <strong className="text-slate-800 dark:text-[#F8FAFC] break-all">{user?.email}</strong> ({user?.role}).
          </p>
        </div>

        <Link to="/analyze" className="w-full sm:w-auto shrink-0">
          <Button variant="primary" icon="add" size="md" className="w-full sm:w-auto min-h-[44px]">
            Launch Analysis
          </Button>
        </Link>
      </div>

      {/* 4 Summary Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 w-full max-w-full">
        <Card elevation="container" className="dash-enter flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8] text-xs">
            <span>Production Model</span>
            <span className="material-symbols-outlined text-[18px] text-[#38BDF8]">memory</span>
          </div>
          <div className="text-base font-bold font-mono-tabular text-[#0284C7] dark:text-[#38BDF8] mt-1 truncate" title={modelInfo?.model_name}>
            {modelInfo?.model_name || VERIFIED_MODEL_METRICS.architecture}
          </div>
          <span className="text-[11px] text-slate-400 font-mono-tabular truncate">
            {VERIFIED_MODEL_METRICS.parameterCountFormatted} params • {modelInfo?.device || 'CUDA/CPU'}
          </span>
        </Card>

        <Card elevation="container" className="dash-enter flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8] text-xs">
            <span>Emotion Classes</span>
            <span className="material-symbols-outlined text-[18px] text-[#38BDF8]">face</span>
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-[#F8FAFC] mt-1">
            {modelInfo?.num_classes || VERIFIED_MODEL_METRICS.dataset.numClasses}
          </div>
          <span className="text-[11px] text-slate-400 dark:text-[#64748B]">
            FER2013 • {VERIFIED_MODEL_METRICS.testAccuracy}% Test Acc
          </span>
        </Card>

        <Card elevation="container" className="dash-enter flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8] text-xs">
            <span>Feedback Records</span>
            <span className="material-symbols-outlined text-[18px] text-emerald-500">rate_review</span>
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-[#F8FAFC] mt-1">
            {adminStats ? adminStats.total_records : (isAdmin ? '...' : 'Admin Only')}
          </div>
          <span className="text-[11px] text-emerald-500 font-medium truncate">
            {adminStats ? `${adminStats.correct} verified correct` : 'Human-in-the-loop'}
          </span>
        </Card>

        <Card elevation="container" className="dash-enter flex flex-col gap-1 min-w-0">
          <div className="flex items-center justify-between text-slate-500 dark:text-[#94A3B8] text-xs">
            <span>Macro F1 Benchmark</span>
            <span className="material-symbols-outlined text-[18px] text-[#F59E0B]">ssid_chart</span>
          </div>
          <div className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-[#F8FAFC] mt-1">
            {VERIFIED_MODEL_METRICS.macroF1}%
          </div>
          <span className="text-[11px] text-slate-400 truncate">
            7,178 FER2013 test images
          </span>
        </Card>
      </div>

      {/* Quick Launch Analyze Card */}
      <Card elevation="container" className="dash-enter flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 sm:p-6 bg-gradient-to-r from-[#38BDF8]/8 via-transparent to-[#F59E0B]/8 border border-[#38BDF8]/25 w-full max-w-full min-w-0">
        <div className="flex flex-col gap-1 min-w-0">
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-[#F8FAFC]">
            Vision Emotion Telemetry Workspace
          </h3>
          <p className="text-xs text-slate-500 dark:text-[#94A3B8] max-w-xl leading-relaxed">
            Upload images or camera captures for real-time face localization, bounding box mapping, and 7-class emotion probability analysis.
          </p>
        </div>
        <Link to="/analyze" className="w-full sm:w-auto shrink-0">
          <Button variant="primary" icon="arrow_forward" className="w-full sm:w-auto min-h-[44px]">
            Open Analyze Workspace
          </Button>
        </Link>
      </Card>
    </div>
  );
}
