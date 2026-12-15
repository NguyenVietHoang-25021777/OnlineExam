import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

interface SmartExam3DCanvasProps {
  /** Optional className for outer positioning container */
  className?: string;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3(0, 0, 0);
const _dummyObj = new THREE.Object3D();

function detectSoftwareWebGL(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createFormulaPlaqueTexture(
  formula: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep matte slate surface
    const grad = ctx.createLinearGradient(0, 0, 512, 320);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#111d38');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 320);

    // Subtle precision grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
    ctx.lineWidth = 1;
    for (let x = 32; x < 512; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 320);
      ctx.stroke();
    }
    for (let y = 32; y < 320; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(512, y);
      ctx.stroke();
    }

    // Crisp outer hairline frame
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 14, 484, 292);

    // Top thin accent bar
    ctx.fillStyle = accentHex;
    ctx.fillRect(14, 14, 484, 6);

    // Subtitle label
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 22px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(subtitle, 38, 66);

    // Main mathematical formula
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 66px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(formula, 256, 174);

    // Subtle bottom coordinate rule
    ctx.fillStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('SMARTEXAM · 10.0', 474, 276);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAnisotropy, 8);
  tex.needsUpdate = true;
  return tex;
}

function createRoundedPlaqueGeometry(width: number, height: number, depth: number, radius: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  const hh = height / 2;
  shape.moveTo(-hw + radius, -hh);
  shape.lineTo(hw - radius, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + radius);
  shape.lineTo(hw, hh - radius);
  shape.quadraticCurveTo(hw, hh, hw - radius, hh);
  shape.lineTo(-hw + radius, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - radius);
  shape.lineTo(-hw, -hh + radius);
  shape.quadraticCurveTo(-hw, -hh, -hw + radius, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
  geo.center();
  return geo;
}

export const SmartExam3DCanvas: React.FC<SmartExam3DCanvasProps> = ({ className = '' }) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      // Graceful fallback if WebGL is unavailable in the browser environment
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = false;
    renderer.setClearColor(0x060b16, 1);

    const initialW = container.clientWidth || window.innerWidth;
    const initialH = container.clientHeight || window.innerHeight;
    renderer.setSize(initialW, initialH);

    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060b16);
    scene.fog = new THREE.FogExp2(0x060b16, 0.036);

    const camera = new THREE.PerspectiveCamera(42, initialW / Math.max(1, initialH), 0.1, 120);
    camera.position.set(0, 0.4, 9.2);

    // Studio PBR environment map (mandatory for realistic metallic & crystal reflections)
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/Cool 3-point Studio Lighting Rig
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b1224, 0.85);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e0, 2.2);
    keyLight.position.set(6, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.7);
    rimLight.position.set(-7, -3, -5);
    scene.add(rimLight);

    const accentWarmLight = new THREE.PointLight(0xf59e0b, 4.5, 18, 1.8);
    accentWarmLight.position.set(3.2, 2.6, 3.8);
    scene.add(accentWarmLight);

    // Track disposable resources
    const geometries: THREE.BufferGeometry[] = [];
    const materials: THREE.Material[] = [];
    const textures: THREE.Texture[] = [];

    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends THREE.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    // =========================================================================
    // Composite Procedural Hero Subject: SmartExam Precision Astrolabe
    // =========================================================================
    const astrolabeGroup = new THREE.Group();
    scene.add(astrolabeGroup);

    // Materials with deliberate roughness/metalness contrast (>= 0.25 delta between adjacent parts)
    const brushedTitaniumMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x94a3b8,
        metalness: 0.88,
        roughness: 0.38,
        clearcoat: 0.25,
      })
    );

    const satinBrassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xd99b26,
        metalness: 0.94,
        roughness: 0.16,
        clearcoat: 0.5,
      })
    );

    const anodizedCobaltMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        metalness: 0.55,
        roughness: 0.44,
        clearcoat: 0.7,
      })
    );

    const crystalCoreMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x3b82f6,
        emissive: 0x1e3a8a,
        emissiveIntensity: 0.45,
        metalness: 0.15,
        roughness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.88,
      })
    );

    const innerWireMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.9,
        roughness: 0.2,
        wireframe: true,
      })
    );

    const darkFrameMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        metalness: 0.72,
        roughness: 0.32,
      })
    );

    // 1. Primary Core Assembly (nested crystal + wireframe + golden nucleus)
    const coreGroup = new THREE.Group();
    astrolabeGroup.add(coreGroup);

    const crystalGeo = trackGeo(new THREE.IcosahedronGeometry(0.88, 0));
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalCoreMat);
    coreGroup.add(crystalMesh);

    const cageGeo = trackGeo(new THREE.IcosahedronGeometry(1.06, 0));
    const cageMesh = new THREE.Mesh(cageGeo, innerWireMat);
    coreGroup.add(cageMesh);

    const nucleusGeo = trackGeo(new THREE.OctahedronGeometry(0.42, 0));
    const nucleusMesh = new THREE.Mesh(nucleusGeo, satinBrassMat);
    coreGroup.add(nucleusMesh);

    // 2. Three Concentric Machined Gimbal Rings (for scroll exploded-view & RBAC alignment)
    const outerRingGroup = new THREE.Group();
    const midRingGroup = new THREE.Group();
    const innerRingGroup = new THREE.Group();
    astrolabeGroup.add(outerRingGroup, midRingGroup, innerRingGroup);

    const outerTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(2.55, 0.068, 20, 96)),
      brushedTitaniumMat
    );
    outerRingGroup.add(outerTorus);

    // 4 cardinal machined mounting bolts on outer ring
    const pinGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.055, 0.28, 12));
    for (let i = 0; i < 4; i++) {
      const angle = (i * Math.PI) / 2;
      const pin = new THREE.Mesh(pinGeo, satinBrassMat);
      pin.position.set(Math.cos(angle) * 2.55, Math.sin(angle) * 2.55, 0);
      pin.rotation.z = angle + Math.PI / 2;
      outerRingGroup.add(pin);
    }

    // 96 Instanced graduation ticks around outer equatorial ring
    const tickGeo = trackGeo(new THREE.BoxGeometry(0.018, 0.085, 0.018));
    const tickCount = 96;
    const tickMesh = new THREE.InstancedMesh(tickGeo, satinBrassMat, tickCount);
    for (let i = 0; i < tickCount; i++) {
      const a = (i / tickCount) * Math.PI * 2;
      const r = 2.38;
      _dummyObj.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      _dummyObj.rotation.set(0, 0, a + Math.PI / 2);
      const isMajor = i % 8 === 0;
      _dummyObj.scale.set(isMajor ? 1.5 : 0.85, isMajor ? 1.6 : 0.85, 1);
      _dummyObj.updateMatrix();
      tickMesh.setMatrixAt(i, _dummyObj.matrix);
    }
    tickMesh.instanceMatrix.needsUpdate = true;
    tickMesh.computeBoundingSphere();
    outerRingGroup.add(tickMesh);

    // Middle Satin Brass Gimbal Ring
    const midTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.98, 0.052, 18, 84)),
      satinBrassMat
    );
    midRingGroup.add(midTorus);

    const midAccentArc = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.86, 0.02, 12, 64, Math.PI * 1.4)),
      brushedTitaniumMat
    );
    midRingGroup.add(midAccentArc);

    // Inner Anodized Cobalt Gimbal Ring
    const innerTorus = new THREE.Mesh(
      trackGeo(new THREE.TorusGeometry(1.48, 0.044, 16, 72)),
      anodizedCobaltMat
    );
    innerRingGroup.add(innerTorus);

    // 3. Four Orbiting Precision Formula Plaques (Beveled ExtrudeGeometry + CanvasTexture)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const plaqueConfigs = [
      { formula: 'ΔU = Q + A', subtitle: 'Vật lý Nhiệt', accent: '#3b82f6', angle: 0.4, radius: 3.55, yOff: 0.9 },
      { formula: '∫ f(x) dx', subtitle: 'Giải tích THPT', accent: '#f59e0b', angle: 2.1, radius: 3.7, yOff: -0.75 },
      { formula: 'F = qvB', subtitle: 'Từ trường 12', accent: '#06b6d4', angle: 3.7, radius: 3.45, yOff: 0.65 },
      { formula: 'E = mc²', subtitle: 'Hạt nhân 12', accent: '#6366f1', angle: 5.2, radius: 3.65, yOff: -0.55 },
    ];

    const plaqueBaseGeo = trackGeo(createRoundedPlaqueGeometry(1.22, 0.76, 0.04, 0.07));
    const plaqueFaceGeo = trackGeo(new THREE.PlaneGeometry(1.14, 0.7));

    interface PlaqueEntry {
      group: THREE.Group;
      baseAngle: number;
      baseRadius: number;
      baseY: number;
    }
    const plaques: PlaqueEntry[] = [];

    plaqueConfigs.forEach((cfg) => {
      const pGroup = new THREE.Group();
      const bodyMesh = new THREE.Mesh(plaqueBaseGeo, darkFrameMat);
      pGroup.add(bodyMesh);

      const tex = trackTex(createFormulaPlaqueTexture(cfg.formula, cfg.subtitle, cfg.accent, maxAniso));
      const faceMat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.25,
          metalness: 0.12,
        })
      );
      const frontFace = new THREE.Mesh(plaqueFaceGeo, faceMat);
      frontFace.position.z = 0.047;
      pGroup.add(frontFace);

      const backFace = new THREE.Mesh(plaqueFaceGeo, faceMat);
      backFace.position.z = -0.047;
      backFace.rotation.y = Math.PI;
      pGroup.add(backFace);

      astrolabeGroup.add(pGroup);
      plaques.push({
        group: pGroup,
        baseAngle: cfg.angle,
        baseRadius: cfg.radius,
        baseY: cfg.yOff,
      });
    });

    // 4. Instanced Deep-Space Spatial Reference Nodes (140 micro-octahedrons)
    const starCount = 140;
    const starGeo = trackGeo(new THREE.OctahedronGeometry(0.032, 0));
    const starMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: 0x3b82f6,
        emissiveIntensity: 0.35,
        roughness: 0.3,
        metalness: 0.6,
      })
    );
    const starsMesh = new THREE.InstancedMesh(starGeo, starMat, starCount);
    const starColor = new THREE.Color();
    for (let i = 0; i < starCount; i++) {
      // Deterministic golden-angle distribution in a spacious cylinder shell
      const t = i / starCount;
      const theta = i * 2.3999632297;
      const rad = 5.2 + (i % 7) * 1.45;
      const y = (t - 0.5) * 16;
      const scale = 0.65 + (i % 5) * 0.22;
      _dummyObj.position.set(Math.cos(theta) * rad, y, Math.sin(theta) * rad - 2.5);
      _dummyObj.rotation.set(theta * 0.5, theta, 0);
      _dummyObj.scale.setScalar(scale);
      _dummyObj.updateMatrix();
      starsMesh.setMatrixAt(i, _dummyObj.matrix);

      if (i % 5 === 0) {
        starColor.setHex(0xf59e0b);
      } else if (i % 3 === 0) {
        starColor.setHex(0x60a5fa);
      } else {
        starColor.setHex(0x94a3b8);
      }
      starsMesh.setColorAt(i, starColor);
    }
    starsMesh.instanceMatrix.needsUpdate = true;
    if (starsMesh.instanceColor) starsMesh.instanceColor.needsUpdate = true;
    starsMesh.computeBoundingSphere();
    scene.add(starsMesh);

    // Pre-warm shaders on hardware GPU
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // =========================================================================
    // Scroll & Pointer State (mutable refs, zero React re-renders)
    // =========================================================================
    let scrollTarget = 0;
    let scrollSmooth = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pointerSmoothX = 0;
    let pointerSmoothY = 0;
    let viewportWidth = initialW;

    const updateScrollTarget = () => {
      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      scrollTarget = THREE.MathUtils.clamp(window.scrollY / maxScroll, 0, 1);
    };
    updateScrollTarget();

    const onScroll = () => {
      updateScrollTarget();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (prefersReducedMotion) return;
      pointerX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerY = -((e.clientY / Math.max(1, window.innerHeight)) * 2 - 1);
    };

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      viewportWidth = w;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      updateScrollTarget();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });

    // =========================================================================
    // Animation Loop (Hardware GPU rAF / Software WebGL fence-sync paced)
    // =========================================================================
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function updateScene(dt: number) {
      const speedMult = prefersReducedMotion ? 0 : 1;
      elapsed += dt * speedMult;

      scrollSmooth = THREE.MathUtils.damp(scrollSmooth, scrollTarget, 5.5, dt);
      pointerSmoothX = THREE.MathUtils.damp(pointerSmoothX, pointerX, 4.0, dt);
      pointerSmoothY = THREE.MathUtils.damp(pointerSmoothY, pointerY, 4.0, dt);

      const s = scrollSmooth;
      const isDesktop = viewportWidth >= 1024;

      // Exploded-view curve peaks smoothly in the middle sections (scroll ~0.38)
      const explodeFactor = Math.sin(THREE.MathUtils.clamp(s * Math.PI, 0, Math.PI));

      // Position astrolabe cleanly behind left hero on desktop so right-hand Auth Box stays ultra legible
      const targetGroupX = isDesktop
        ? THREE.MathUtils.lerp(-2.25, 0.85, Math.sin(s * Math.PI))
        : 0;
      const targetGroupY = THREE.MathUtils.lerp(0.15, -0.35, s);

      astrolabeGroup.position.x = THREE.MathUtils.damp(astrolabeGroup.position.x, targetGroupX, 4.5, dt);
      astrolabeGroup.position.y = THREE.MathUtils.damp(astrolabeGroup.position.y, targetGroupY, 4.5, dt);

      // Gentle breathing + scroll-driven 3D rotation
      astrolabeGroup.rotation.y = elapsed * 0.12 + s * Math.PI * 1.15 + pointerSmoothX * 0.24;
      astrolabeGroup.rotation.x = 0.22 + Math.sin(s * Math.PI) * 0.35 - pointerSmoothY * 0.16;

      // Core counter-rotation
      coreGroup.rotation.y = -elapsed * 0.35 - s * 2.2;
      coreGroup.rotation.x = elapsed * 0.22 + s * 1.1;
      nucleusMesh.rotation.z = elapsed * 0.6;

      // Gimbal rings articulate into distinct planes & separate gently along Z during scroll exploration
      outerRingGroup.rotation.x = 0.45 + elapsed * 0.11 + s * 1.4;
      outerRingGroup.rotation.y = elapsed * 0.08;
      outerRingGroup.position.z = -explodeFactor * 0.55;

      midRingGroup.rotation.x = -0.65 - elapsed * 0.16 + s * 2.1;
      midRingGroup.rotation.y = 0.5 + elapsed * 0.14;
      midRingGroup.position.z = explodeFactor * 0.22;

      innerRingGroup.rotation.x = 1.05 + elapsed * 0.22 - s * 1.8;
      innerRingGroup.rotation.z = elapsed * 0.18;
      innerRingGroup.position.z = explodeFactor * 0.65;

      // Orbiting formula plaques spread slightly outward on scroll for depth storytelling
      const plaqueSpread = 1 + explodeFactor * 0.28;
      for (let i = 0; i < plaques.length; i++) {
        const p = plaques[i];
        const angle = p.baseAngle + elapsed * 0.14 + s * 1.65;
        const r = p.baseRadius * plaqueSpread;
        p.group.position.set(
          Math.cos(angle) * r,
          p.baseY + Math.sin(elapsed * 0.7 + i * 1.5) * 0.14,
          Math.sin(angle) * r * 0.72
        );
        // Subtle gentle tilt facing roughly toward viewer
        p.group.rotation.y = -astrolabeGroup.rotation.y + Math.sin(angle) * 0.28;
        p.group.rotation.x = -astrolabeGroup.rotation.x * 0.5 + Math.cos(angle) * 0.12;
      }

      // Subtle slow spatial starfield rotation
      starsMesh.rotation.y = elapsed * 0.025 + s * 0.45;

      // Camera smooth orbital glide tied to scroll progress
      const camX = (isDesktop ? 0.35 : 0) + Math.sin(s * Math.PI * 1.5) * 1.35 + pointerSmoothX * 0.4;
      const camY = 0.35 + Math.cos(s * Math.PI) * 0.45 + pointerSmoothY * 0.28;
      const camZ = 9.4 - explodeFactor * 1.35 + (isDesktop ? 0 : 1.8);

      _targetCamPos.set(camX, camY, camZ);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 4.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 4.5, dt);

      _targetLookAt.set(
        isDesktop ? -0.95 + Math.sin(s * Math.PI) * 0.95 : 0,
        -0.1 * s,
        0
      );
      _currentLookAt.x = THREE.MathUtils.damp(_currentLookAt.x, _targetLookAt.x, 5, dt);
      _currentLookAt.y = THREE.MathUtils.damp(_currentLookAt.y, _targetLookAt.y, 5, dt);
      _currentLookAt.z = THREE.MathUtils.damp(_currentLookAt.z, _targetLookAt.z, 5, dt);
      camera.lookAt(_currentLookAt);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      updateScene(dt);
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    // Initial render
    updateScene(0.016);
    renderer.render(scene, camera);

    if (prefersReducedMotion) {
      // Render on scroll / resize only when reduced motion is enabled
      const reducedScrollHandler = () => {
        if (disposed) return;
        updateScrollTarget();
        scrollSmooth = scrollTarget;
        updateScene(0.016);
        renderer.render(scene, camera);
      };
      window.addEventListener('scroll', reducedScrollHandler, { passive: true });
      return () => {
        disposed = true;
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('scroll', reducedScrollHandler);
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('resize', onResize);
        geometries.forEach((g) => g.dispose());
        materials.forEach((m) => m.dispose());
        textures.forEach((t) => t.dispose());
        envTarget.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className={`pointer-events-none ${className}`}
    />
  );
};
