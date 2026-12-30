import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Live Camera & Analyze 3-Mode Integration Tests', () => {
  test('1. AnalyzePage exposes all 3 distinct modes: upload, camera, live', async () => {
    const pagePath = path.resolve(__dirname, '../src/pages/AnalyzePage.jsx');
    const source = await fs.readFile(pagePath, 'utf8');

    // Verify mode state allows 'upload', 'camera', 'live'
    assert.ok(
      source.includes("'upload'") && source.includes("'camera'") && source.includes("'live'"),
      'AnalyzePage must support upload, camera, and live modes'
    );

    // Verify mode selector buttons exist
    assert.ok(
      source.includes("switchMode('upload')") || source.includes("setMode('upload')"),
      'Upload mode button handler present'
    );
    assert.ok(
      source.includes("switchMode('camera')") || source.includes("setMode('camera')"),
      'Camera mode button handler present'
    );
    assert.ok(
      source.includes("switchMode('live')") || source.includes("setMode('live')"),
      'Live camera mode button handler present'
    );

    // Verify LiveCamera component is imported and rendered
    assert.ok(source.includes('LiveCamera'), 'LiveCamera component imported');
    assert.ok(source.includes('<LiveCamera'), 'LiveCamera component rendered in live mode');
  });

  test('2. Live Camera strictly NEVER submits feedback during continuous streaming', async () => {
    const liveCamPath = path.resolve(__dirname, '../src/components/analyze/LiveCamera.jsx');
    const source = await fs.readFile(liveCamPath, 'utf8');

    // Live Camera continuous loop must call predictApi.predictImage
    assert.ok(
      source.includes('predictApi.predictImage('),
      'LiveCamera loop must call predictApi.predictImage for inference'
    );

    // Live Camera continuous loop must NEVER import or call feedbackApi.submitFeedback
    assert.ok(
      !source.includes('submitFeedback'),
      'LiveCamera must NEVER call submitFeedback during live streaming'
    );
    assert.ok(
      !source.includes('feedbackApi') && !source.includes("'/feedback'"),
      'LiveCamera must not import or call feedback API'
    );
  });

  test('3. Live Camera supports snapshot capture and passes source="live_snapshot"', async () => {
    const liveCamPath = path.resolve(__dirname, '../src/components/analyze/LiveCamera.jsx');
    const pagePath = path.resolve(__dirname, '../src/pages/AnalyzePage.jsx');
    const liveSource = await fs.readFile(liveCamPath, 'utf8');
    const pageSource = await fs.readFile(pagePath, 'utf8');

    // Verify onSnapshot prop is called with image, faces, and predictions
    assert.ok(
      liveSource.includes('onSnapshot'),
      'LiveCamera must invoke onSnapshot callback'
    );
    assert.ok(
      liveSource.includes('Take Snapshot'),
      'LiveCamera must render "Take Snapshot" button'
    );

    // Verify AnalyzePage sets feedbackSource to 'live_snapshot' on snapshot
    assert.ok(
      pageSource.includes("setFeedbackSource('live_snapshot')"),
      'AnalyzePage must set feedbackSource to live_snapshot'
    );
    assert.ok(
      pageSource.includes('source: feedbackSource'),
      'Feedback payload must include the tracked source'
    );
  });

  test('4. Live Camera uses client-side throttle interval (~200-250ms) and latest-frame-only protection', async () => {
    const liveCamPath = path.resolve(__dirname, '../src/components/analyze/LiveCamera.jsx');
    const source = await fs.readFile(liveCamPath, 'utf8');

    // Verify interval constant or throttle protection exists
    assert.ok(
      source.includes('STREAM_INTERVAL_MS = 250') ||
      source.includes('INTERVAL_MS') ||
      source.includes('250'),
      'LiveCamera must throttle frame capture to ~250ms (3-5 fps)'
    );

    // The next frame is scheduled only after the previous answer, so requests cannot pile up
    const answer = source.indexOf('await predictApi.predictImage(');
    const next = source.indexOf('setTimeout(readFrame');
    assert.ok(answer > 0 && next > answer, 'LiveCamera must wait for an answer before reading another frame');
  });

  test('5. UploadArea includes button to switch to Live Camera mode', async () => {
    const uploadAreaPath = path.resolve(__dirname, '../src/components/analyze/UploadArea.jsx');
    const source = await fs.readFile(uploadAreaPath, 'utf8');

    assert.ok(
      source.includes('onStartLive'),
      'UploadArea must accept onStartLive prop'
    );
    assert.ok(
      source.includes('Live Camera'),
      'UploadArea must display Live Camera button'
    );
  });
});
