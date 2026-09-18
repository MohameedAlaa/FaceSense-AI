import React, { useState, useEffect, useRef, useCallback } from 'react';
import Button from '../common/Button';
import { predictApi } from '../../lib/api/predict';

const WEBCAM_JPEG_QUALITY = 0.85;
const INFERENCE_INTERVAL_MS = 250; // ~4 predictions/sec (within 3-5/sec target)

// Color mapping for emotions on the live overlay
const EMOTION_COLORS = {
  happy: '#10B981',    // Emerald
  sad: '#3B82F6',      // Blue
  angry: '#EF4444',    // Red
  surprise: '#F59E0B', // Amber
  fear: '#8B5CF6',     // Purple
  disgust: '#14B8A6',  // Teal
  neutral: '#6B7280',  // Slate/Gray
  uncertain: '#94A3B8',
};

export default function LiveCamera({
  onSnapshot,
  onStop,
  onError,
}) {
  const videoRef = useRef(null);
  const overlayCanvasRef = useRef(null);
  const streamRef = useRef(null);
  const loopTimeoutRef = useRef(null);
  const isInferringRef = useRef(false);
  const isMountedRef = useRef(true);
  const latestPredictionsRef = useRef([]);

  const [cameraStatus, setCameraStatus] = useState('INITIALIZING'); // 'INITIALIZING' | 'ACTIVE' | 'ERROR'
  const [errorMessage, setErrorMessage] = useState(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [detectedFacesCount, setDetectedFacesCount] = useState(0);
  const [videoDimensions, setVideoDimensions] = useState({ width: 0, height: 0 });

  // Cleanly stops all camera media tracks
  const stopTracks = useCallback(() => {
    if (loopTimeoutRef.current) {
      clearTimeout(loopTimeoutRef.current);
      loopTimeoutRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore error during track shutdown
        }
      });
      streamRef.current = null;
    }
  }, []);

  // Draw bounding boxes and emotion badges onto overlay canvas
  const drawOverlay = useCallback((predictions, width, height) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;

    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, width, height);

    if (!predictions || predictions.length === 0) return;

    predictions.forEach((pred, idx) => {
      const box = pred.box || { x: 0, y: 0, w: 0, h: 0 };
      const { x, y, w, h } = box;
      const emotion = pred.emotion ? String(pred.emotion).toLowerCase() : 'neutral';
      const confidence = typeof pred.confidence === 'number' ? Math.round(pred.confidence * 100) : 0;
      const color = EMOTION_COLORS[emotion] || '#22D3EE';

      // 1. Draw Bounding Box with subtle corner markers
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x, y, w, h);

      // Corner accent brackets for futuristic AI aesthetic
      const cornerLen = Math.min(14, w * 0.2, h * 0.2);
      ctx.lineWidth = 4;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(x, y + cornerLen);
      ctx.lineTo(x, y);
      ctx.lineTo(x + cornerLen, y);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(x + w - cornerLen, y);
      ctx.lineTo(x + w, y);
      ctx.lineTo(x + w, y + cornerLen);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(x, y + h - cornerLen);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x + cornerLen, y + h);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(x + w - cornerLen, y + h);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x + w, y + h - cornerLen);
      ctx.stroke();

      // 2. Emotion Label Tag Background & Text
      const labelText = `${emotion.toUpperCase()} ${confidence}%`;
      const faceTag = `Face #${idx + 1}`;
      ctx.font = 'bold 12px monospace, system-ui, sans-serif';
      const textMetrics = ctx.measureText(labelText);
      const badgeWidth = textMetrics.width + 16;
      const badgeHeight = 22;

      // Position badge above box if space permits, else inside top
      const badgeY = y > badgeHeight + 6 ? y - badgeHeight - 4 : y + 4;
      const badgeX = Math.max(0, Math.min(x, width - badgeWidth));

      // Draw Badge Container
      ctx.fillStyle = 'rgba(11, 16, 32, 0.85)';
      ctx.beginPath();
      ctx.roundRect(badgeX, badgeY, badgeWidth, badgeHeight, 6);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      // Draw Colored Emotion Indicator Dot
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(badgeX + 10, badgeY + badgeHeight / 2, 4, 0, Math.PI * 2);
      ctx.fill();

      // Draw Emotion Text
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(labelText, badgeX + 18, badgeY + badgeHeight / 2 + 4);

      // Draw Face Index Tag below box
      ctx.font = '10px monospace';
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.beginPath();
      ctx.roundRect(x, y + h + 3, 52, 16, 4);
      ctx.fill();
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(faceTag, x + 6, y + h + 15);
    });
  }, []);

  // Single inference tick (Latest-frame-only protection)
  const processFrame = useCallback(async () => {
    if (!isMountedRef.current || !videoRef.current || isInferringRef.current) {
      return;
    }

    const video = videoRef.current;
    if (video.readyState < 2 || video.paused || video.ended) {
      return;
    }

    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;

    // Set guard: inference is now in flight. Any intermediate ticks will be dropped.
    isInferringRef.current = true;
    setIsDetecting(true);

    try {
      // Extract latest frame via offscreen canvas
      const offscreen = document.createElement('canvas');
      offscreen.width = width;
      offscreen.height = height;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return;

      ctx.drawImage(video, 0, 0, width, height);

      // Convert to blob for prediction API
      const blob = await new Promise((resolve) =>
        offscreen.toBlob(resolve, 'image/jpeg', WEBCAM_JPEG_QUALITY)
      );

      if (!blob || !isMountedRef.current) return;

      const file = new File([blob], 'live_frame.jpg', {
        type: 'image/jpeg',
        lastModified: Date.now(),
      });

      // Continuous Live Camera inference NEVER creates feedback records and NEVER calls the feedback API!
      const response = await predictApi.predictImage(file, { allowFallback: false });

      if (isMountedRef.current) {
        const predictions = response?.predictions || [];
        latestPredictionsRef.current = predictions;
        setDetectedFacesCount(predictions.length);
        drawOverlay(predictions, width, height);
      }
    } catch {
      // In live camera mode, network or transient inference errors shouldn't crash the loop
      if (isMountedRef.current) {
        // Clear overlay if error occurs
        drawOverlay([], width, height);
      }
    } finally {
      if (isMountedRef.current) {
        isInferringRef.current = false;
        setIsDetecting(false);

        // Schedule next inference tick with controlled interval (latest-frame-only)
        loopTimeoutRef.current = setTimeout(() => {
          if (isMountedRef.current) {
            processFrame();
          }
        }, INFERENCE_INTERVAL_MS);
      }
    }
  }, [drawOverlay]);

  // Start webcam
  const startCamera = useCallback(async () => {
    stopTracks();
    setCameraStatus('INITIALIZING');
    setErrorMessage(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const msg = 'Camera access is not supported by your browser environment.';
      setErrorMessage(msg);
      setCameraStatus('ERROR');
      if (onError) onError(msg);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      if (!isMountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          if (videoRef.current && isMountedRef.current) {
            const w = videoRef.current.videoWidth;
            const h = videoRef.current.videoHeight;
            setVideoDimensions({ width: w, height: h });
            videoRef.current.play().catch(() => {});
            setCameraStatus('ACTIVE');

            // Kick off latest-frame-only inference loop
            loopTimeoutRef.current = setTimeout(() => {
              processFrame();
            }, 300);
          }
        };
      }
    } catch (err) {
      if (!isMountedRef.current) return;

      let friendlyMsg = 'Failed to access webcam.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        friendlyMsg = 'Camera permission was denied. Please allow camera access in your browser settings to use Live Camera.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        friendlyMsg = 'No camera device was detected on your system.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        friendlyMsg = 'Camera is currently in use by another application or unavailable.';
      } else if (err.name === 'OverconstrainedError') {
        friendlyMsg = 'Requested camera resolution constraints could not be satisfied by your device.';
      } else if (err.message) {
        friendlyMsg = err.message;
      }

      setErrorMessage(friendlyMsg);
      setCameraStatus('ERROR');
      if (onError) onError(friendlyMsg);
    }
  }, [onError, processFrame, stopTracks]);

  useEffect(() => {
    isMountedRef.current = true;
    startCamera();

    return () => {
      isMountedRef.current = false;
      stopTracks();
    };
  }, [startCamera, stopTracks]);

  // Take Snapshot: Captures the REAL current frame and freezes it for analysis/feedback
  const handleTakeSnapshot = () => {
    const video = videoRef.current;
    if (!video || cameraStatus !== 'ACTIVE') return;

    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw real current frame onto canvas
    ctx.drawImage(video, 0, 0, width, height);

    const dataUrl = canvas.toDataURL('image/jpeg', WEBCAM_JPEG_QUALITY);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], `live_snapshot_${Date.now()}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });

        // Capture snapshot of current predictions
        const currentPredictions = latestPredictionsRef.current || [];

        // Stop live stream when transitioning to snapshot result
        stopTracks();

        if (onSnapshot) {
          onSnapshot(file, dataUrl, currentPredictions, { width, height });
        }
      },
      'image/jpeg',
      WEBCAM_JPEG_QUALITY
    );
  };

  const handleStop = () => {
    stopTracks();
    if (onStop) {
      onStop();
    }
  };

  return (
    <div className="relative w-full max-w-full bg-slate-100 dark:bg-[#090D1A] border border-slate-200 dark:border-[#1E294B] rounded-2xl flex flex-col items-center justify-center p-3 sm:p-5 overflow-hidden select-none min-h-[380px] lg:min-h-[480px] lg:flex-1">
      {/* Top Left Live Status Badges */}
      <div className="absolute top-2.5 left-2.5 sm:top-4 sm:left-4 z-20 flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/95 dark:bg-[#12182B]/95 border border-slate-200 dark:border-[#1E294B] backdrop-blur-md text-[11px] font-semibold text-slate-700 dark:text-[#F8FAFC] shadow-md">
          <span
            className={`w-2.5 h-2.5 rounded-full ${
              cameraStatus === 'ACTIVE'
                ? 'bg-rose-500 animate-pulse'
                : cameraStatus === 'INITIALIZING'
                ? 'bg-amber-400 animate-ping'
                : 'bg-slate-400'
            }`}
          ></span>
          <span>● LIVE</span>
        </div>

        {cameraStatus === 'ACTIVE' && (
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/80 border border-slate-700 text-[10px] font-mono text-[#22D3EE] backdrop-blur-md shadow-sm">
            {isDetecting ? (
              <>
                <div className="w-2 h-2 rounded-full border border-[#22D3EE] border-t-transparent animate-spin"></div>
                <span>Detecting...</span>
              </>
            ) : (
              <>
                <span className="material-symbols-outlined text-[12px] text-emerald-400">check_circle</span>
                <span>Active ({detectedFacesCount} {detectedFacesCount === 1 ? 'face' : 'faces'})</span>
              </>
            )}
          </div>
        )}
      </div>

      {/* Top Right Resolution Readout */}
      {cameraStatus === 'ACTIVE' && videoDimensions.width > 0 && (
        <div className="absolute top-2.5 right-2.5 sm:top-4 sm:right-4 z-20 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-md bg-white/90 dark:bg-[#12182B]/90 border border-slate-200 dark:border-[#1E294B] text-[10px] sm:text-[11px] font-mono text-slate-500 dark:text-[#94A3B8] shadow-sm">
          <span>{videoDimensions.width}×{videoDimensions.height}</span>
        </div>
      )}

      {/* Camera Video Viewport with Live Canvas Overlay */}
      <div className="relative max-w-full sm:max-w-2xl w-full rounded-xl shadow-xl overflow-hidden border border-slate-200 dark:border-[#1E294B] bg-black flex items-center justify-center min-h-[260px] sm:min-h-[380px]">
        {/* The Live Video Element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className={`w-full h-auto max-h-[440px] object-contain ${
            cameraStatus === 'ACTIVE' ? 'block' : 'hidden'
          }`}
        />

        {/* The Live Face Bounding Box & Emotion Overlay Canvas */}
        <canvas
          ref={overlayCanvasRef}
          className={`absolute inset-0 w-full h-full object-contain pointer-events-none ${
            cameraStatus === 'ACTIVE' ? 'block' : 'hidden'
          }`}
        />

        {/* Initializing Spinner */}
        {cameraStatus === 'INITIALIZING' && (
          <div className="flex flex-col items-center justify-center gap-3 p-8 text-center text-slate-300">
            <div className="w-10 h-10 rounded-full border-2 border-[#6C63FF]/30 border-t-[#6C63FF] animate-spin"></div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-semibold text-white">Starting Live Camera</span>
              <span className="text-xs text-slate-400">
                Opening camera stream and initializing vision loop...
              </span>
            </div>
          </div>
        )}

        {/* Error State */}
        {cameraStatus === 'ERROR' && (
          <div className="flex flex-col items-center justify-center gap-3 p-6 sm:p-8 text-center max-w-md">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center">
              <span className="material-symbols-outlined text-[28px]">videocam_off</span>
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-sm font-bold text-white">Camera Access Error</span>
              <p className="text-xs text-slate-300 leading-relaxed">{errorMessage}</p>
            </div>
            <div className="flex items-center gap-2 mt-2">
              <Button
                variant="primary"
                size="sm"
                icon="refresh"
                onClick={startCamera}
                className="min-h-[44px] px-4"
              >
                Try Again
              </Button>
              <Button
                variant="outline"
                size="sm"
                icon="close"
                onClick={handleStop}
                className="min-h-[44px] px-4 text-white border-slate-600 hover:bg-slate-800"
              >
                Exit Live
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Live Camera Action Toolbar */}
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3 w-full max-w-md">
        {cameraStatus === 'ACTIVE' && (
          <Button
            variant="primary"
            size="md"
            icon="photo_camera"
            onClick={handleTakeSnapshot}
            id="btn-take-snapshot"
            className="min-h-[44px] px-6 text-sm font-semibold shadow-lg shadow-[#6C63FF]/20"
          >
            Take Snapshot
          </Button>
        )}

        <Button
          variant="outline"
          size="md"
          icon="stop"
          onClick={handleStop}
          id="btn-stop-live"
          className="min-h-[44px] px-5 text-sm"
        >
          Stop Live
        </Button>
      </div>

      <div className="mt-2 text-[10px] text-slate-400 dark:text-[#64748B] font-mono text-center">
        Real-time ~4 fps latest-frame inference • Bounding boxes & emotions update live • Snapshot captures full image for review
      </div>
    </div>
  );
}
