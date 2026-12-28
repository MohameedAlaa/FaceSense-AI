import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';

/**
 * 7 FER2013 emotion synaptic beacon coordinates mapped onto the 3D biometric facial topology.
 */
const EMOTION_SYNAPTIC_NODES = [
  { id: 'happy', pos: [0.68, -0.44, 0.94], yawTarget: -0.22, pitchTarget: 0.08 },
  { id: 'surprise', pos: [0.54, 0.72, 0.88], yawTarget: -0.18, pitchTarget: -0.14 },
  { id: 'neutral', pos: [0.0, 0.14, 1.24], yawTarget: 0.0, pitchTarget: 0.0 },
  { id: 'disgust', pos: [-0.28, -0.18, 1.08], yawTarget: 0.14, pitchTarget: 0.04 },
  { id: 'angry', pos: [-0.24, 0.56, 1.04], yawTarget: 0.12, pitchTarget: -0.12 },
  { id: 'sad', pos: [-0.66, -0.42, 0.92], yawTarget: 0.24, pitchTarget: 0.1 },
  { id: 'fear', pos: [-0.82, 0.34, 0.76], yawTarget: 0.28, pitchTarget: -0.06 },
];

/**
 * Build a sculptural 3D biometric facial landmark constellation:
 * Jawline/cranial contour, brow arches, orbital eye rings, nasal bridge, lips, and zygomatic anchors.
 */
function buildBiometricFaceTopology() {
  const pts = [
    // 0-10: Jawline & chin contour (left temple -> chin -> right temple)
    [-1.08, 0.42, 0.18],
    [-1.04, 0.02, 0.30],
    [-0.90, -0.46, 0.44],
    [-0.64, -0.88, 0.58],
    [-0.32, -1.16, 0.70],
    [0.0, -1.26, 0.76],
    [0.32, -1.16, 0.70],
    [0.64, -0.88, 0.58],
    [0.90, -0.46, 0.44],
    [1.04, 0.02, 0.30],
    [1.08, 0.42, 0.18],

    // 11-15: Forehead cranial arch (right -> crown -> left)
    [0.88, 0.94, 0.34],
    [0.48, 1.26, 0.48],
    [0.0, 1.38, 0.54],
    [-0.48, 1.26, 0.48],
    [-0.88, 0.94, 0.34],

    // 16-19: Left eyebrow arch
    [-0.78, 0.58, 0.74],
    [-0.56, 0.69, 0.88],
    [-0.32, 0.64, 0.96],
    [-0.16, 0.54, 0.98],

    // 20-23: Right eyebrow arch
    [0.16, 0.54, 0.98],
    [0.32, 0.64, 0.96],
    [0.56, 0.69, 0.88],
    [0.78, 0.58, 0.74],

    // 24-29: Left orbital eye loop
    [-0.68, 0.32, 0.78],
    [-0.52, 0.42, 0.88],
    [-0.32, 0.39, 0.92],
    [-0.22, 0.29, 0.92],
    [-0.36, 0.21, 0.90],
    [-0.56, 0.22, 0.86],

    // 30-35: Right orbital eye loop
    [0.22, 0.29, 0.92],
    [0.32, 0.39, 0.92],
    [0.52, 0.42, 0.88],
    [0.68, 0.32, 0.78],
    [0.56, 0.22, 0.86],
    [0.36, 0.21, 0.90],

    // 36-41: Nasal bridge, tip, and alae
    [0.0, 0.46, 1.04],
    [0.0, 0.16, 1.18],
    [0.0, -0.10, 1.24],
    [-0.20, -0.18, 1.02],
    [0.0, -0.22, 1.10],
    [0.20, -0.18, 1.02],

    // 42-49: Outer lip contour
    [-0.44, -0.52, 0.92],
    [-0.22, -0.44, 1.04],
    [0.0, -0.47, 1.08],
    [0.22, -0.44, 1.04],
    [0.44, -0.52, 0.92],
    [0.22, -0.66, 1.01],
    [0.0, -0.70, 1.03],
    [-0.22, -0.66, 1.01],

    // 50-55: Cheekbone zygomatic & center structural anchors
    [-0.78, -0.14, 0.66],
    [0.78, -0.14, 0.66],
    [-0.46, -0.14, 0.92],
    [0.46, -0.14, 0.92],
    [0.0, 0.88, 0.86],
    [0.0, -0.96, 0.92],
  ];

  // Clean anatomical & triangulated biometric mesh connections
  const edges = [
    // Jawline + forehead perimeter
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 9], [9, 10],
    [10, 11], [11, 12], [12, 13], [13, 14], [14, 15], [15, 0],
    // Forehead triangulation
    [13, 54], [12, 54], [14, 54], [54, 19], [54, 20], [54, 36],
    [15, 16], [14, 17], [12, 22], [11, 23],
    // Left & right eyebrows
    [16, 17], [17, 18], [18, 19], [19, 36],
    [20, 21], [21, 22], [22, 23], [20, 36],
    // Left eye loop
    [24, 25], [25, 26], [26, 27], [27, 28], [28, 29], [29, 24],
    [16, 24], [17, 25], [18, 26], [19, 27],
    // Right eye loop
    [30, 31], [31, 32], [32, 33], [33, 34], [34, 35], [35, 30],
    [20, 30], [21, 31], [22, 32], [23, 33],
    // Nose bridge & pyramid
    [36, 37], [37, 38], [38, 40], [38, 39], [38, 41], [39, 40], [40, 41],
    [27, 36], [30, 36], [27, 37], [30, 37], [28, 39], [35, 41],
    // Lip loop & philtrum
    [42, 43], [43, 44], [44, 45], [45, 46], [46, 47], [47, 48], [48, 49], [49, 42],
    [42, 44], [44, 46], [40, 44], [39, 43], [41, 45],
    // Cheekbone & jaw struts
    [0, 24], [1, 50], [2, 50], [24, 50], [29, 52], [50, 52], [52, 39], [52, 42], [2, 42],
    [10, 33], [9, 51], [8, 51], [33, 51], [34, 53], [51, 53], [53, 41], [53, 46], [8, 46],
    // Chin struts
    [48, 55], [49, 55], [47, 55], [55, 5], [55, 4], [55, 6], [3, 49], [7, 47], [3, 42], [7, 46],
  ];

  return { pts, edges };
}

function createGlowSpriteTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)');
  gradient.addColorStop(0.28, 'rgba(186, 230, 253, 0.9)');
  gradient.addColorStop(0.65, 'rgba(56, 189, 248, 0.25)');
  gradient.addColorStop(1, 'rgba(56, 189, 248, 0)');

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * Clean static SVG fallback if WebGL is unavailable in the host browser.
 */
function BiometricMeshFallback({ activeEmotion = 'happy' }) {
  return (
    <div
      className="relative w-full h-full flex items-center justify-center select-none"
      aria-label="Biometric facial landmark topology preview"
    >
      <svg
        viewBox="0 0 420 420"
        className="w-full h-full max-w-[380px] max-h-[380px]"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <radialGradient id="fallback-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="210" cy="210" r="170" fill="url(#fallback-glow)" />
        <circle cx="210" cy="210" r="154" stroke="#38BDF8" strokeOpacity="0.22" strokeDasharray="4 6" />
        <circle cx="210" cy="210" r="126" stroke="#F59E0B" strokeOpacity="0.18" />
        {/* Facial silhouette */}
        <path
          d="M126 155 L132 232 L156 292 L210 326 L264 292 L288 232 L294 155 L262 102 L210 88 L158 102 Z"
          stroke="#38BDF8"
          strokeWidth="1.5"
          strokeOpacity="0.72"
        />
        {/* Eye & brow wireframe */}
        <path d="M148 168 L172 158 L196 168 L172 178 Z" stroke="#38BDF8" strokeWidth="1.3" />
        <path d="M224 168 L248 158 L272 168 L248 178 Z" stroke="#38BDF8" strokeWidth="1.3" />
        <path d="M210 148 L210 218 L194 226 L210 232 L226 226 L210 218" stroke="#38BDF8" strokeWidth="1.2" />
        <path d="M172 262 L210 254 L248 262 L210 278 Z" stroke="#38BDF8" strokeWidth="1.3" />
        {/* Scan line */}
        <line x1="62" y1="208" x2="358" y2="208" stroke="#38BDF8" strokeWidth="1.5" strokeOpacity="0.85" />
        {/* Synaptic highlight */}
        <circle cx="262" cy="254" r="6" fill="#F59E0B" />
        <circle cx="262" cy="254" r="13" stroke="#F59E0B" strokeOpacity="0.5" />
        <text
          x="210"
          y="374"
          textAnchor="middle"
          fill="#94A3B8"
          fontSize="11"
          fontFamily="monospace"
        >
          VECTOR LOCK: {String(activeEmotion).toUpperCase()}
        </text>
      </svg>
    </div>
  );
}

function detectWebGLSupport() {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl =
      canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: false }) ||
      canvas.getContext('webgl', { failIfMajorPerformanceCaveat: false });
    return Boolean(gl);
  } catch {
    return false;
  }
}

export default function BiometricMeshCanvas({ activeEmotion = 'happy', className = '' }) {
  const containerRef = useRef(null);
  const activeEmotionRef = useRef(activeEmotion);
  const triggerRenderRef = useRef(null);
  const [webglSupported] = useState(() => detectWebGLSupport());

  useEffect(() => {
    activeEmotionRef.current = activeEmotion;
    if (triggerRenderRef.current) {
      triggerRenderRef.current();
    }
  }, [activeEmotion]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !webglSupported) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    if (!renderer.getContext()) {
      renderer.dispose();
      return;
    }

    const width = Math.max(container.clientWidth || 440, 200);
    const height = Math.max(container.clientHeight || 420, 200);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.08, 6.4);

    // Master rig that responds to pointer parallax & active emotion focus
    const rig = new THREE.Group();
    scene.add(rig);

    const disposables = [];
    const glowTexture = createGlowSpriteTexture();
    if (glowTexture) disposables.push(glowTexture);

    // 1. Outer Geodesic Neural Cage (icosahedral lattice + subtle point vertices)
    const icoGeo = new THREE.IcosahedronGeometry(2.08, 2);
    const icoEdgesGeo = new THREE.EdgesGeometry(icoGeo);
    const icoWireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerCage = new THREE.LineSegments(icoEdgesGeo, icoWireMat);
    rig.add(outerCage);
    disposables.push(icoGeo, icoEdgesGeo, icoWireMat);

    // Outer neural point cloud with per-vertex colors for scan illumination
    const outerPosAttr = icoGeo.getAttribute('position');
    const outerCount = outerPosAttr.count;
    const outerColors = new Float32Array(outerCount * 3);
    const baseOuterColor = new THREE.Color(0x0284c7);
    const brightScanColor = new THREE.Color(0xe0f2fe);
    for (let i = 0; i < outerCount; i++) {
      outerColors[i * 3] = baseOuterColor.r;
      outerColors[i * 3 + 1] = baseOuterColor.g;
      outerColors[i * 3 + 2] = baseOuterColor.b;
    }
    const outerPointsGeo = new THREE.BufferGeometry();
    outerPointsGeo.setAttribute('position', outerPosAttr.clone());
    outerPointsGeo.setAttribute('color', new THREE.BufferAttribute(outerColors, 3));
    const outerPointsMat = new THREE.PointsMaterial({
      size: 0.085,
      map: glowTexture || null,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerPoints = new THREE.Points(outerPointsGeo, outerPointsMat);
    rig.add(outerPoints);
    disposables.push(outerPointsGeo, outerPointsMat);

    // 2. Sculptural 3D Biometric Facial Landmark Mesh
    const { pts, edges } = buildBiometricFaceTopology();
    const faceLinePositions = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], idx) => {
      const pa = pts[a];
      const pb = pts[b];
      faceLinePositions[idx * 6] = pa[0];
      faceLinePositions[idx * 6 + 1] = pa[1];
      faceLinePositions[idx * 6 + 2] = pa[2];
      faceLinePositions[idx * 6 + 3] = pb[0];
      faceLinePositions[idx * 6 + 4] = pb[1];
      faceLinePositions[idx * 6 + 5] = pb[2];
    });
    const faceWireGeo = new THREE.BufferGeometry();
    faceWireGeo.setAttribute('position', new THREE.BufferAttribute(faceLinePositions, 3));
    const faceWireMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const faceWireMesh = new THREE.LineSegments(faceWireGeo, faceWireMat);
    rig.add(faceWireMesh);
    disposables.push(faceWireGeo, faceWireMat);

    // Facial landmark vertices (dynamic scan-highlighted points)
    const facePointPositions = new Float32Array(pts.length * 3);
    const facePointColors = new Float32Array(pts.length * 3);
    const baseFaceColor = new THREE.Color(0x38bdf8);
    pts.forEach((p, idx) => {
      facePointPositions[idx * 3] = p[0];
      facePointPositions[idx * 3 + 1] = p[1];
      facePointPositions[idx * 3 + 2] = p[2];
      facePointColors[idx * 3] = baseFaceColor.r;
      facePointColors[idx * 3 + 1] = baseFaceColor.g;
      facePointColors[idx * 3 + 2] = baseFaceColor.b;
    });
    const facePointsGeo = new THREE.BufferGeometry();
    facePointsGeo.setAttribute('position', new THREE.BufferAttribute(facePointPositions, 3));
    facePointsGeo.setAttribute('color', new THREE.BufferAttribute(facePointColors, 3));
    const facePointsMat = new THREE.PointsMaterial({
      size: 0.16,
      map: glowTexture || null,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const facePoints = new THREE.Points(facePointsGeo, facePointsMat);
    rig.add(facePoints);
    disposables.push(facePointsGeo, facePointsMat);

    // Dual optical iris focal rings
    const irisGeo = new THREE.RingGeometry(0.055, 0.085, 24);
    const irisMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const leftIris = new THREE.Mesh(irisGeo, irisMat);
    leftIris.position.set(-0.46, 0.31, 0.92);
    const rightIris = new THREE.Mesh(irisGeo, irisMat);
    rightIris.position.set(0.46, 0.31, 0.92);
    rig.add(leftIris, rightIris);
    disposables.push(irisGeo, irisMat);

    // 3. Scanning Laser Latitude Ring + Translucent Scan Plane
    const scanGroup = new THREE.Group();
    const laserTorusGeo = new THREE.TorusGeometry(2.14, 0.015, 10, 96);
    const laserTorusMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const laserTorus = new THREE.Mesh(laserTorusGeo, laserTorusMat);
    laserTorus.rotation.x = Math.PI / 2;

    const laserHaloGeo = new THREE.RingGeometry(1.18, 2.14, 72);
    const laserHaloMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const laserHalo = new THREE.Mesh(laserHaloGeo, laserHaloMat);
    laserHalo.rotation.x = Math.PI / 2;

    scanGroup.add(laserTorus, laserHalo);
    rig.add(scanGroup);
    disposables.push(laserTorusGeo, laserTorusMat, laserHaloGeo, laserHaloMat);

    // 4. Precision Calibration Gimbal Rings
    const gimbalPrimaryGeo = new THREE.TorusGeometry(2.42, 0.008, 8, 120);
    const gimbalPrimaryMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gimbalPrimary = new THREE.Mesh(gimbalPrimaryGeo, gimbalPrimaryMat);
    gimbalPrimary.rotation.set(Math.PI / 2.6, 0.25, 0);

    const gimbalAmberGeo = new THREE.TorusGeometry(2.62, 0.007, 8, 120);
    const gimbalAmberMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const gimbalAmber = new THREE.Mesh(gimbalAmberGeo, gimbalAmberMat);
    gimbalAmber.rotation.set(-Math.PI / 3.2, -0.4, 0.3);

    rig.add(gimbalPrimary, gimbalAmber);
    disposables.push(gimbalPrimaryGeo, gimbalPrimaryMat, gimbalAmberGeo, gimbalAmberMat);

    // 5. 7 Pulsing Synaptic Emotion Landmark Nodes
    const nodeSphereGeo = new THREE.SphereGeometry(0.062, 16, 16);
    const nodeHaloGeo = new THREE.RingGeometry(0.095, 0.128, 28);
    disposables.push(nodeSphereGeo, nodeHaloGeo);

    const cyanColor = new THREE.Color(0x38bdf8);
    const amberColor = new THREE.Color(0xf59e0b);

    const synapticMeshes = EMOTION_SYNAPTIC_NODES.map((node, index) => {
      const group = new THREE.Group();
      group.position.set(node.pos[0], node.pos[1], node.pos[2]);

      const coreMat = new THREE.MeshBasicMaterial({
        color: cyanColor.clone(),
        transparent: true,
        opacity: 0.95,
      });
      const haloMat = new THREE.MeshBasicMaterial({
        color: cyanColor.clone(),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });

      const core = new THREE.Mesh(nodeSphereGeo, coreMat);
      const halo = new THREE.Mesh(nodeHaloGeo, haloMat);
      group.add(core, halo);
      rig.add(group);

      // Subtle radial vector tether to internal focal core
      const tetherGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(node.pos[0], node.pos[1], node.pos[2]),
      ]);
      const tetherMat = new THREE.LineBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const tether = new THREE.Line(tetherGeo, tetherMat);
      rig.add(tether);

      disposables.push(coreMat, haloMat, tetherGeo, tetherMat);

      return {
        ...node,
        index,
        group,
        core,
        halo,
        coreMat,
        haloMat,
        tetherMat,
      };
    });

    // Pointer parallax tracking
    const pointer = { x: 0, y: 0 };
    const handlePointerMove = (e) => {
      const rect = container.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.x = Math.max(-1, Math.min(1, nx));
      pointer.y = Math.max(-1, Math.min(1, ny));
    };
    const handlePointerLeave = () => {
      pointer.x = 0;
      pointer.y = 0;
    };

    container.addEventListener('pointermove', handlePointerMove, { passive: true });
    container.addEventListener('pointerleave', handlePointerLeave, { passive: true });

    // Resize observer for responsive viewport
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 200);
        const h = Math.max(Math.floor(entry.contentRect.height), 200);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        if (prefersReducedMotion) {
          renderFrame(0.65);
        }
      }
    });
    resizeObserver.observe(container);

    const tempColor = new THREE.Color();
    const faceColorAttr = facePointsGeo.getAttribute('color');
    const outerColorAttr = outerPointsGeo.getAttribute('color');

    function renderFrame(elapsed) {
      const currentActiveId = activeEmotionRef.current;
      const activeNode =
        EMOTION_SYNAPTIC_NODES.find((n) => n.id === currentActiveId) || EMOTION_SYNAPTIC_NODES[0];

      // Smooth latitude laser scan sweep
      const scanY = Math.sin(elapsed * 1.15) * 1.62;
      scanGroup.position.y = scanY;
      const scanScale = Math.sqrt(Math.max(0.18, 1 - Math.pow(scanY / 2.25, 2)));
      scanGroup.scale.set(scanScale, 1, scanScale);

      // Update dynamic laser-proximity glow on facial landmarks
      for (let i = 0; i < pts.length; i++) {
        const dist = Math.abs(pts[i][1] - scanY);
        const boost = Math.max(0, 1 - dist / 0.42);
        tempColor.copy(baseFaceColor).lerp(brightScanColor, boost * 0.92);
        faceColorAttr.setXYZ(i, tempColor.r, tempColor.g, tempColor.b);
      }
      faceColorAttr.needsUpdate = true;

      // Update subtle scan wave on outer geodesic vertices
      for (let i = 0; i < outerCount; i++) {
        const py = outerPosAttr.getY(i);
        const dist = Math.abs(py - scanY);
        const boost = Math.max(0, 1 - dist / 0.5);
        tempColor.copy(baseOuterColor).lerp(brightScanColor, boost * 0.85);
        outerColorAttr.setXYZ(i, tempColor.r, tempColor.g, tempColor.b);
      }
      outerColorAttr.needsUpdate = true;

      // Update 7 synaptic emotion nodes
      synapticMeshes.forEach((node) => {
        const isActive = node.id === currentActiveId;
        const pulse = 0.5 + 0.5 * Math.sin(elapsed * (isActive ? 4.2 : 2.1) + node.index * 0.95);

        node.coreMat.color.copy(isActive ? amberColor : cyanColor);
        node.haloMat.color.copy(isActive ? amberColor : cyanColor);
        node.tetherMat.color.copy(isActive ? amberColor : cyanColor);

        const coreScale = isActive ? 1.35 + pulse * 0.3 : 0.78 + pulse * 0.2;
        node.core.scale.setScalar(coreScale);

        const haloScale = isActive ? 1.35 + pulse * 0.85 : 0.85 + pulse * 0.3;
        node.halo.scale.setScalar(haloScale);
        node.haloMat.opacity = isActive ? 0.78 - pulse * 0.35 : 0.28 + pulse * 0.16;
        node.tetherMat.opacity = isActive ? 0.48 : 0.12;

        node.halo.lookAt(camera.position);
      });

      // Gentle gimbal & cage choreography
      outerCage.rotation.y = elapsed * 0.09;
      outerPoints.rotation.y = elapsed * 0.09;
      gimbalPrimary.rotation.z = elapsed * 0.16;
      gimbalAmber.rotation.z = -elapsed * 0.12;

      // Smooth pointer parallax + active emotion focal offset
      const idleYaw = prefersReducedMotion ? -0.14 : Math.sin(elapsed * 0.42) * 0.22;
      const idlePitch = prefersReducedMotion ? 0.04 : Math.cos(elapsed * 0.31) * 0.06;
      const targetYaw = idleYaw + pointer.x * 0.36 + (activeNode?.yawTarget || 0) * 0.55;
      const targetPitch = idlePitch + pointer.y * 0.22 + (activeNode?.pitchTarget || 0) * 0.55;

      if (prefersReducedMotion) {
        rig.rotation.y = targetYaw;
        rig.rotation.x = targetPitch;
      } else {
        rig.rotation.y += (targetYaw - rig.rotation.y) * 0.06;
        rig.rotation.x += (targetPitch - rig.rotation.x) * 0.06;
      }

      renderer.render(scene, camera);
    }

    triggerRenderRef.current = () => {
      if (prefersReducedMotion) {
        renderFrame(0.65);
      }
    };

    let rafId = null;
    let inViewport = true;
    let tabVisible = document.visibilityState !== 'hidden';
    const clock = new THREE.Clock();

    const animate = () => {
      if (!inViewport || !tabVisible) {
        rafId = null;
        return;
      }
      rafId = window.requestAnimationFrame(animate);
      renderFrame(clock.getElapsedTime());
    };

    const syncLoop = () => {
      if (prefersReducedMotion) return;
      if (inViewport && tabVisible && rafId === null) {
        clock.getDelta();
        animate();
      } else if ((!inViewport || !tabVisible) && rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const handleVisibilityChange = () => {
      tabVisible = document.visibilityState !== 'hidden';
      syncLoop();
    };

    let intersectionObserver = null;
    if (typeof IntersectionObserver !== 'undefined') {
      intersectionObserver = new IntersectionObserver(
        (entries) => {
          inViewport = entries[0]?.isIntersecting ?? true;
          syncLoop();
        },
        { threshold: 0.01 }
      );
      intersectionObserver.observe(container);
    }

    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (prefersReducedMotion) {
      renderFrame(0.65);
    } else {
      animate();
    }

    return () => {
      triggerRenderRef.current = null;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      if (intersectionObserver) intersectionObserver.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver.disconnect();
      container.removeEventListener('pointermove', handlePointerMove);
      container.removeEventListener('pointerleave', handlePointerLeave);

      disposables.forEach((item) => {
        if (item && typeof item.dispose === 'function') {
          item.dispose();
        }
      });

      renderer.dispose();
      if (renderer.domElement && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [webglSupported]);

  if (!webglSupported) {
    return (
      <div className={`w-full h-full ${className}`}>
        <BiometricMeshFallback activeEmotion={activeEmotion} />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`w-full h-full cursor-crosshair ${className}`}
      aria-label="Interactive 3D biometric facial landmark neural topology"
    />
  );
}
