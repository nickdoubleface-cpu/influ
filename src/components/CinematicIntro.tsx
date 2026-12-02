import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { X } from 'lucide-react';
import { IntroAudioEngine } from '../lib/introAudio';
import {
  ExtractedInfluLogos,
  INFLU_LOGO_SOURCE_URL,
  loadExtractedInfluLogos,
} from '../lib/logoExtractor';

interface CinematicIntroProps {
  onComplete: () => void;
}

const INTRO_DURATION_SEC = 15.0;

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _targetVec = new THREE.Vector3();

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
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

export const CinematicIntro: React.FC<CinematicIntroProps> = ({ onComplete }) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const audioRef = useRef<IntroAudioEngine | null>(null);
  const startTimeRef = useRef<number>(performance.now());
  const elapsedRef = useRef<number>(0);
  const completedRef = useRef<boolean>(false);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  const [fadingOut, setFadingOut] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [logosReady, setLogosReady] = useState<ExtractedInfluLogos | null>(null);

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    audioRef.current?.dispose();
    audioRef.current = null;
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 360);
  }, []);

  const ensureAudioStarted = useCallback(async () => {
    if (!audioRef.current) {
      audioRef.current = new IntroAudioEngine();
    }
    await audioRef.current.startOrResume(elapsedRef.current);
  }, []);

  // Attempt Web Audio autoplay (browser may require gesture; if allowed it starts immediately)
  useEffect(() => {
    const engine = new IntroAudioEngine();
    audioRef.current = engine;
    engine.startOrResume(0).catch(() => {});
    return () => {
      engine.dispose();
      if (audioRef.current === engine) audioRef.current = null;
    };
  }, []);

  // Main Three.js 15-second cosmic 3D scene
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReducedMotion) {
      setFallbackMode(true);
    }

    let disposed = false;
    let frameId = 0;
    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    const disposables: Array<{ dispose: () => void }> = [];

    const initScene = async () => {
      const extracted = await loadExtractedInfluLogos();
      if (disposed) return;
      if (extracted) setLogosReady(extracted);

      const width = mount.clientWidth || 1280;
      const height = mount.clientHeight || 720;
      const isSoftwareGl = detectSoftwareWebGL();

      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isSoftwareGl,
          powerPreference: 'high-performance',
          alpha: false,
        });
      } catch {
        setFallbackMode(true);
        return;
      }

      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.15;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const handleContextLost = (e: Event) => {
        e.preventDefault();
        setFallbackMode(true);
      };
      renderer.domElement.addEventListener('webglcontextlost', handleContextLost);

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0x020308);
      scene.fog = new THREE.FogExp2(0x030510, 0.022);

      // Studio environment reflections for 3D metallic rim bevels
      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const roomEnv = new RoomEnvironment();
      const envMap = pmremGenerator.fromScene(roomEnv, 0.04).texture;
      scene.environment = envMap;
      roomEnv.dispose();
      pmremGenerator.dispose();
      disposables.push(envMap);

      const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 220);
      camera.position.set(0, 0.2, 18.5);
      camera.lookAt(0, 0, 0);

      // 3-Point Cosmic Studio Lighting
      const hemi = new THREE.HemisphereLight(0x38bdf8, 0x3b0764, 0.9);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight(0xe0f2fe, 2.4);
      keyLight.position.set(5, 6, 10);
      scene.add(keyLight);

      const rimLightViolet = new THREE.PointLight(0x8b5cf6, 18, 40, 1.5);
      rimLightViolet.position.set(-4.5, -2.5, 4.5);
      scene.add(rimLightViolet);

      const rimLightCyan = new THREE.PointLight(0x06b6d4, 18, 40, 1.5);
      rimLightCyan.position.set(4.5, 2.5, 4.5);
      scene.add(rimLightCyan);

      // 1. Deep Cosmic Nebula Backdrop Sphere (ShaderMaterial)
      const nebulaGeo = new THREE.SphereGeometry(95, 32, 32);
      const nebulaMat = new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          uTime: { value: 0 },
          uIntensity: { value: 1.0 },
        },
        vertexShader: `
          varying vec3 vWorldDir;
          void main() {
            vWorldDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          varying vec3 vWorldDir;

          float hash(vec3 p) {
            p = fract(p * 0.3183099 + 0.1);
            p *= 17.0;
            return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
          }

          float noise(vec3 x) {
            vec3 i = floor(x);
            vec3 f = fract(x);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
                  mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
              mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
                  mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z
            );
          }

          float fbm(vec3 p) {
            float v = 0.0;
            float a = 0.5;
            for (int i = 0; i < 4; i++) {
              v += a * noise(p);
              p = p * 2.05 + vec3(0.17, 0.23, 0.11);
              a *= 0.5;
            }
            return v;
          }

          void main() {
            vec3 dir = normalize(vWorldDir);
            float n1 = fbm(dir * 3.2 + vec3(uTime * 0.025, -uTime * 0.015, 0.0));
            float n2 = fbm(dir * 6.0 - vec3(0.0, uTime * 0.02, uTime * 0.03));

            vec3 deepSpace = vec3(0.008, 0.012, 0.035);
            vec3 cosmicBlue = vec3(0.03, 0.32, 0.78);
            vec3 cosmicViolet = vec3(0.38, 0.11, 0.72);
            vec3 cyanCore = vec3(0.08, 0.72, 0.96);

            float cloudBlue = smoothstep(0.38, 0.78, n1);
            float cloudViolet = smoothstep(0.42, 0.82, n2);

            // Distant galaxy glow band
            float band = exp(-abs(dir.y * 2.4 + dir.x * 0.6) * 2.8);
            vec3 col = deepSpace;
            col += cosmicBlue * cloudBlue * 0.52;
            col += cosmicViolet * cloudViolet * 0.48;
            col += cyanCore * band * n2 * 0.22;

            // Subtle central forward galaxy core behind emblem
            float centerGlow = pow(max(0.0, dot(dir, vec3(0.0, 0.0, -1.0))), 6.0);
            col += mix(cosmicBlue, cosmicViolet, 0.5) * centerGlow * 0.55;

            gl_FragColor = vec4(col * uIntensity, 1.0);
          }
        `,
      });
      const nebulaSphere = new THREE.Mesh(nebulaGeo, nebulaMat);
      scene.add(nebulaSphere);
      disposables.push(nebulaGeo, nebulaMat);

      // 2. Multi-Layer Starfield & Depth Dust
      const starCount = isSoftwareGl ? 1600 : 2800;
      const starPos = new Float32Array(starCount * 3);
      const starCols = new Float32Array(starCount * 3);
      for (let i = 0; i < starCount; i++) {
        const radius = 8 + Math.random() * 68;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        starPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        starPos[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta) * 0.72;
        starPos[i * 3 + 2] = -40 + Math.random() * 65;

        const tint = Math.random();
        if (tint < 0.45) {
          starCols[i * 3] = 0.78;
          starCols[i * 3 + 1] = 0.92;
          starCols[i * 3 + 2] = 1.0;
        } else if (tint < 0.8) {
          starCols[i * 3] = 0.75;
          starCols[i * 3 + 1] = 0.68;
          starCols[i * 3 + 2] = 1.0;
        } else {
          starCols[i * 3] = 1.0;
          starCols[i * 3 + 1] = 1.0;
          starCols[i * 3 + 2] = 1.0;
        }
      }
      const starGeo = new THREE.BufferGeometry();
      starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
      starGeo.setAttribute('color', new THREE.BufferAttribute(starCols, 3));
      const starMat = new THREE.PointsMaterial({
        size: 0.14,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const stars = new THREE.Points(starGeo, starMat);
      scene.add(stars);
      disposables.push(starGeo, starMat);

      // 3. Volumetric Radial Light Beams Plane behind Emblem
      const beamGeo = new THREE.PlaneGeometry(18, 18);
      const beamMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uAlpha: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uAlpha;
          varying vec2 vUv;
          void main() {
            vec2 p = vUv - 0.5;
            float r = length(p);
            float ang = atan(p.y, p.x);
            float rays = 0.5 + 0.5 * sin(ang * 12.0 + uTime * 0.45) * cos(ang * 7.0 - uTime * 0.3);
            float radial = exp(-r * 5.2) * smoothstep(0.5, 0.05, r);
            vec3 c1 = vec3(0.05, 0.72, 1.0);
            vec3 c2 = vec3(0.55, 0.25, 0.98);
            vec3 col = mix(c1, c2, 0.5 + 0.5 * sin(ang * 2.0 + uTime * 0.4));
            float a = radial * (0.35 + 0.65 * rays) * uAlpha;
            gl_FragColor = vec4(col * a, a);
          }
        `,
      });
      const beamPlane = new THREE.Mesh(beamGeo, beamMat);
      beamPlane.position.set(0, 0.35, -2.5);
      scene.add(beamPlane);
      disposables.push(beamGeo, beamMat);

      // 4. Blue & Violet Energy Vortex Disc (2.2s -> 9.0s)
      const vortexGeo = new THREE.PlaneGeometry(11, 11);
      const vortexMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uTightness: { value: 1.0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uOpacity;
          uniform float uTightness;
          varying vec2 vUv;
          void main() {
            vec2 p = (vUv - 0.5) * 2.0;
            float r = length(p);
            if (r > 1.0) discard;
            float ang = atan(p.y, p.x);
            float spiral1 = sin(ang * 4.0 - r * (10.0 + uTightness * 8.0) + uTime * 4.2);
            float spiral2 = cos(ang * 6.0 - r * 14.0 + uTime * 5.6);
            float ring = exp(-pow((r - 0.34) * 5.5, 2.0)) + 0.45 * exp(-r * 3.8);
            float arms = smoothstep(-0.2, 0.85, spiral1 * 0.65 + spiral2 * 0.35);
            vec3 blue = vec3(0.04, 0.78, 1.0);
            vec3 violet = vec3(0.58, 0.22, 0.98);
            vec3 col = mix(blue, violet, 0.5 + 0.5 * sin(ang * 2.0 - uTime * 2.0));
            float fade = smoothstep(1.0, 0.15, r) * (0.25 + 0.75 * arms) * ring * uOpacity;
            gl_FragColor = vec4(col * fade * 1.4, fade);
          }
        `,
      });
      const vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
      vortexMesh.position.set(0, 0.42, -0.4);
      scene.add(vortexMesh);
      disposables.push(vortexGeo, vortexMat);

      // 5. Converging Particle Cloud -> Exact INFLU Emblem Silhouette
      const samples = extracted?.emblemParticles || [];
      const pCount = samples.length > 0 ? samples.length : 1800;
      const pTarget = new Float32Array(pCount * 3);
      const pOrigin = new Float32Array(pCount * 3);
      const pColor = new Float32Array(pCount * 3);
      const pSeed = new Float32Array(pCount);

      for (let i = 0; i < pCount; i++) {
        const s = samples[i];
        const tx = s ? s.x * 1.45 : Math.cos((i / pCount) * Math.PI * 2) * 1.25;
        const ty = s ? s.y * 1.45 + 0.45 : Math.sin((i / pCount) * Math.PI * 2) * 1.25 + 0.45;
        pTarget[i * 3] = tx;
        pTarget[i * 3 + 1] = ty;
        pTarget[i * 3 + 2] = (Math.random() - 0.5) * 0.06;

        const orbitAngle = (i / pCount) * Math.PI * 16 + Math.random() * 0.8;
        const orbitRadius = 3.5 + Math.random() * 9.5;
        pOrigin[i * 3] = Math.cos(orbitAngle) * orbitRadius;
        pOrigin[i * 3 + 1] = Math.sin(orbitAngle) * orbitRadius * 0.72 + 0.45;
        pOrigin[i * 3 + 2] = -8 + Math.random() * 14;

        pColor[i * 3] = s ? s.r : 0.25;
        pColor[i * 3 + 1] = s ? s.g : 0.7;
        pColor[i * 3 + 2] = s ? s.b : 1.0;
        pSeed[i] = Math.random();
      }

      const convGeo = new THREE.BufferGeometry();
      convGeo.setAttribute('position', new THREE.BufferAttribute(pOrigin.slice(), 3));
      convGeo.setAttribute('aTarget', new THREE.BufferAttribute(pTarget, 3));
      convGeo.setAttribute('aOrigin', new THREE.BufferAttribute(pOrigin, 3));
      convGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));
      convGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));

      const convMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uConverge: { value: 0 },
          uOpacity: { value: 1 },
          uTime: { value: 0 },
        },
        vertexShader: `
          attribute vec3 aTarget;
          attribute vec3 aOrigin;
          attribute vec3 aColor;
          attribute float aSeed;
          uniform float uConverge;
          uniform float uTime;
          varying vec3 vCol;
          varying float vAlpha;

          void main() {
            vCol = aColor;
            float delay = aSeed * 0.18;
            float p = clamp((uConverge - delay) / (1.0 - delay), 0.0, 1.0);
            float ease = p * p * (3.0 - 2.0 * p);

            // Spiral swirl while converging
            float swirlAng = (1.0 - ease) * (4.5 + aSeed * 3.0);
            float cs = cos(swirlAng);
            float sn = sin(swirlAng);
            vec3 rotatedOrigin = vec3(
              aOrigin.x * cs - aOrigin.y * sn,
              aOrigin.x * sn + aOrigin.y * cs,
              aOrigin.z
            );

            vec3 pos = mix(rotatedOrigin, aTarget, ease);
            pos.z += sin(uTime * 2.0 + aSeed * 20.0) * 0.08 * (1.0 - ease);
            vAlpha = smoothstep(0.0, 0.2, p) * (0.65 + 0.35 * ease);

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            gl_PointSize = clamp((16.0 + 18.0 * (1.0 - ease)) / max(1.0, -mvPosition.z), 1.5, 9.0);
            gl_Position = projectionMatrix * mvPosition;
          }
        `,
        fragmentShader: `
          uniform float uOpacity;
          varying vec3 vCol;
          varying float vAlpha;
          void main() {
            float d = length(gl_PointCoord - vec2(0.5));
            if (d > 0.5) discard;
            float glow = pow(1.0 - d * 2.0, 1.8);
            gl_FragColor = vec4(vCol * 1.45, glow * vAlpha * uOpacity);
          }
        `,
      });
      const convergeParticles = new THREE.Points(convGeo, convMat);
      scene.add(convergeParticles);
      disposables.push(convGeo, convMat);

      // 6. Composite 3D Hero Logo Assembly (THREE.Group: Metallic Rim + Energy Halo + Exact Emblem + Exact Typography)
      const logoGroup = new THREE.Group();
      logoGroup.position.set(0, 0.05, 0);
      scene.add(logoGroup);

      // Part A: Brushed Metallic Bevel Ring surrounding emblem for crisp 3D depth & reflections
      const rimGeo = new THREE.TorusGeometry(1.52, 0.032, 24, 96);
      const rimMat = new THREE.MeshPhysicalMaterial({
        color: 0x3b82f6,
        emissive: 0x1e1b4b,
        emissiveIntensity: 0.45,
        metalness: 0.94,
        roughness: 0.14,
        clearcoat: 1.0,
        clearcoatRoughness: 0.1,
        transparent: true,
        opacity: 0,
      });
      const rimMesh = new THREE.Mesh(rimGeo, rimMat);
      rimMesh.position.set(0, 0.45, -0.08);
      logoGroup.add(rimMesh);
      disposables.push(rimGeo, rimMat);

      // Part B: Rear Violet Metallic Accent Arc
      const rearRingGeo = new THREE.TorusGeometry(1.68, 0.018, 16, 96);
      const rearRingMat = new THREE.MeshPhysicalMaterial({
        color: 0x8b5cf6,
        emissive: 0x6d28d9,
        emissiveIntensity: 0.7,
        metalness: 0.9,
        roughness: 0.2,
        transparent: true,
        opacity: 0,
      });
      const rearRingMesh = new THREE.Mesh(rearRingGeo, rearRingMat);
      rearRingMesh.position.set(0, 0.45, -0.22);
      logoGroup.add(rearRingMesh);
      disposables.push(rearRingGeo, rearRingMat);

      // Part C: Exact Original INFLU Emblem (CanvasTexture with SRGBColorSpace + Light Sweep Shader)
      let emblemTex: THREE.Texture;
      if (extracted) {
        emblemTex = new THREE.CanvasTexture(extracted.emblemCanvas);
      } else {
        emblemTex = new THREE.TextureLoader().load(INFLU_LOGO_SOURCE_URL);
      }
      emblemTex.colorSpace = THREE.SRGBColorSpace;
      emblemTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
      disposables.push(emblemTex);

      const emblemGeo = new THREE.PlaneGeometry(3.1, 3.1);
      const emblemMat = new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uMap: { value: emblemTex },
          uOpacity: { value: 0 },
          uSweep: { value: -1.5 },
          uPulse: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uMap;
          uniform float uOpacity;
          uniform float uSweep;
          uniform float uPulse;
          varying vec2 vUv;
          void main() {
            vec4 tex = texture2D(uMap, vUv);
            if (tex.a < 0.02) discard;

            // Diagonal metallic studio light sweep across the exact emblem
            float diag = (vUv.x * 0.85 + vUv.y * 0.55) - uSweep;
            float sweepBand = exp(-diag * diag * 42.0);
            vec3 sweepCol = vec3(0.85, 0.96, 1.0) * sweepBand * 0.85;
            vec3 pulseCol = vec3(0.35, 0.75, 1.0) * uPulse * 0.45;

            vec3 finalCol = tex.rgb + (sweepCol + pulseCol) * tex.a;
            gl_FragColor = vec4(finalCol, tex.a * uOpacity);
          }
        `,
      });
      const emblemMesh = new THREE.Mesh(emblemGeo, emblemMat);
      emblemMesh.position.set(0, 0.45, 0.04);
      logoGroup.add(emblemMesh);
      disposables.push(emblemGeo, emblemMat);

      // Part D: Exact Original "INFLU" Wordmark Plane beneath the emblem
      let wordmarkMesh: THREE.Mesh | null = null;
      let wordmarkMat: THREE.ShaderMaterial | null = null;
      if (extracted) {
        const wCanvas = extracted.wordmarkLightCanvas;
        const wTex = new THREE.CanvasTexture(wCanvas);
        wTex.colorSpace = THREE.SRGBColorSpace;
        wTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        disposables.push(wTex);

        const wAspect = wCanvas.width / Math.max(1, wCanvas.height);
        const wHeight = 0.72;
        const wGeo = new THREE.PlaneGeometry(wHeight * wAspect, wHeight);
        wordmarkMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            uMap: { value: wTex },
            uOpacity: { value: 0 },
            uSweep: { value: -1.5 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform float uOpacity;
            uniform float uSweep;
            varying vec2 vUv;
            void main() {
              vec4 tex = texture2D(uMap, vUv);
              if (tex.a < 0.02) discard;
              float diag = (vUv.x * 0.9 + vUv.y * 0.3) - uSweep;
              float sweepBand = exp(-diag * diag * 32.0);
              vec3 col = tex.rgb + vec3(0.65, 0.88, 1.0) * sweepBand * 0.75 * tex.a;
              gl_FragColor = vec4(col, tex.a * uOpacity);
            }
          `,
        });
        wordmarkMesh = new THREE.Mesh(wGeo, wordmarkMat);
        wordmarkMesh.position.set(0, -1.38, 0.04);
        logoGroup.add(wordmarkMesh);
        disposables.push(wGeo, wordmarkMat);
      }

      // Part E: Exact Original "MULTISOCIAL PUBLISHING HUB" Subtitle Plane
      let subtitleMesh: THREE.Mesh | null = null;
      let subtitleMat: THREE.ShaderMaterial | null = null;
      if (extracted) {
        const sCanvas = extracted.subtitleLightCanvas;
        const sTex = new THREE.CanvasTexture(sCanvas);
        sTex.colorSpace = THREE.SRGBColorSpace;
        sTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
        disposables.push(sTex);

        const sAspect = sCanvas.width / Math.max(1, sCanvas.height);
        const sHeight = 0.25;
        const sGeo = new THREE.PlaneGeometry(sHeight * sAspect, sHeight);
        subtitleMat = new THREE.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          uniforms: {
            uMap: { value: sTex },
            uOpacity: { value: 0 },
          },
          vertexShader: `
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `,
          fragmentShader: `
            uniform sampler2D uMap;
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
              vec4 tex = texture2D(uMap, vUv);
              if (tex.a < 0.02) discard;
              gl_FragColor = vec4(tex.rgb, tex.a * uOpacity);
            }
          `,
        });
        subtitleMesh = new THREE.Mesh(sGeo, subtitleMat);
        subtitleMesh.position.set(0, -1.88, 0.04);
        logoGroup.add(subtitleMesh);
        disposables.push(sGeo, subtitleMat);
      }

      // Part F: Expanding Energy Shockwave Pulse Ring (triggered at emblem emergence & final impact)
      const pulseGeo = new THREE.RingGeometry(1.15, 1.42, 96);
      const pulseMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const pulseRing = new THREE.Mesh(pulseGeo, pulseMat);
      pulseRing.position.set(0, 0.45, 0.02);
      logoGroup.add(pulseRing);
      disposables.push(pulseGeo, pulseMat);

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }

      startTimeRef.current = performance.now();

      const afterDraw = (cb: () => void) => {
        if (!renderer) return;
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl.fenceSync) {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      };

      const renderFrame = () => {
        if (disposed || !renderer || !scene) return;

        const nowMs = performance.now();
        const t = Math.min(INTRO_DURATION_SEC, (nowMs - startTimeRef.current) / 1000);
        elapsedRef.current = t;

        // Camera choreography:
        // 0s-4s: Slow cinematic forward glide through deep space
        // 4s-9s: Dramatic approach toward vortex & logo reveal
        // 9s-15s: Settled widescreen hero framing with gentle cosmic drift
        const camZTarget =
          t < 4.5
            ? THREE.MathUtils.lerp(18.5, 11.8, smoothstep(0, 4.5, t))
            : THREE.MathUtils.lerp(11.8, 7.25, smoothstep(4.5, 10.5, t));
        const camXTarget = Math.sin(t * 0.35) * 0.45 * (1 - smoothstep(8.5, 13.5, t));
        const camYTarget = 0.25 * (1 - smoothstep(7.0, 12.0, t)) + Math.cos(t * 0.28) * 0.08;

        _vec3.set(camXTarget, camYTarget, camZTarget);
        camera.position.lerp(_vec3, 0.08);
        _targetVec.set(0, -0.18 * smoothstep(8.0, 11.5, t), 0);
        camera.lookAt(_targetVec);

        // Cosmic backdrop & star drift
        nebulaMat.uniforms.uTime.value = t;
        stars.rotation.z = t * 0.015;
        stars.position.z = (t * 0.8) % 12;

        // Energy vortex builds (1.8s -> 7.8s) and softly settles behind logo
        const vortexIn = smoothstep(1.8, 4.6, t);
        const vortexOut = 1 - 0.68 * smoothstep(8.2, 11.2, t);
        vortexMat.uniforms.uTime.value = t;
        vortexMat.uniforms.uOpacity.value = vortexIn * vortexOut * 0.95;
        vortexMat.uniforms.uTightness.value = smoothstep(2.5, 8.2, t);

        // Volumetric light beams rise for logo reveal & final hero shot
        beamMat.uniforms.uTime.value = t;
        beamMat.uniforms.uAlpha.value = smoothstep(5.5, 9.5, t) * 0.72;

        // Particle convergence -> exact INFLU emblem (3.0s -> 8.3s)
        const convergeProgress = smoothstep(3.0, 8.3, t);
        const particlesFade = 1 - smoothstep(8.2, 9.6, t);
        convMat.uniforms.uConverge.value = convergeProgress;
        convMat.uniforms.uOpacity.value = particlesFade;
        convMat.uniforms.uTime.value = t;

        // 3D Emblem emergence + metallic bevel rings (7.6s -> 9.4s)
        const emblemAlpha = smoothstep(7.6, 9.1, t);
        const emblemPulse =
          Math.exp(-Math.pow((t - 8.5) * 2.2, 2)) * 0.9 +
          Math.exp(-Math.pow((t - 13.5) * 3.0, 2)) * 0.75;
        emblemMat.uniforms.uOpacity.value = emblemAlpha;
        emblemMat.uniforms.uPulse.value = emblemPulse;

        // Diagonal light sweep across emblem & wordmark (12.1s -> 13.6s)
        const sweepPos = THREE.MathUtils.lerp(-0.6, 2.2, smoothstep(12.0, 13.65, t));
        emblemMat.uniforms.uSweep.value = sweepPos;
        if (wordmarkMat) wordmarkMat.uniforms.uSweep.value = sweepPos;

        const emblemScale = THREE.MathUtils.lerp(0.82, 1.0, smoothstep(7.5, 9.4, t));
        emblemMesh.scale.setScalar(emblemScale);
        rimMesh.scale.setScalar(emblemScale);
        rearRingMesh.scale.setScalar(emblemScale);

        rimMat.opacity = emblemAlpha * 0.72;
        rearRingMat.opacity = emblemAlpha * 0.55;
        rimMesh.rotation.z = t * 0.18;
        rearRingMesh.rotation.z = -t * 0.14;

        // Subtle 3D parallax sway on the logo group before settling dead-center for final shot
        const sway = (1 - smoothstep(10.5, 13.0, t)) * 0.14;
        logoGroup.rotation.y = Math.sin(t * 0.7) * sway;
        logoGroup.rotation.x = Math.cos(t * 0.5) * sway * 0.5;

        // Shockwave energy pulse at 8.2s & 13.5s
        const p1 = smoothstep(8.2, 9.8, t);
        const p2 = smoothstep(13.45, 14.9, t);
        const activeP = p2 > 0.01 ? p2 : p1;
        if (activeP > 0 && activeP < 1) {
          pulseMat.opacity = Math.sin(activeP * Math.PI) * 0.65;
          pulseRing.scale.setScalar(1 + activeP * 2.6);
        } else {
          pulseMat.opacity = 0;
        }

        // Exact typography reveals: "INFLU" (8.8s -> 10.1s), "MULTISOCIAL PUBLISHING HUB" (10.2s -> 11.4s)
        if (wordmarkMesh && wordmarkMat) {
          const wAlpha = smoothstep(8.8, 10.1, t);
          wordmarkMat.uniforms.uOpacity.value = wAlpha;
          wordmarkMesh.position.z = THREE.MathUtils.lerp(-1.4, 0.04, wAlpha);
        }
        if (subtitleMesh && subtitleMat) {
          const sAlpha = smoothstep(10.2, 11.4, t);
          subtitleMat.uniforms.uOpacity.value = sAlpha;
          subtitleMesh.position.z = THREE.MathUtils.lerp(-1.0, 0.04, sAlpha);
        }

        renderer.render(scene, camera);

        if (t >= INTRO_DURATION_SEC) {
          finishIntro();
          return;
        }

        if (isSoftwareGl) {
          afterDraw(renderFrame);
        } else {
          frameId = requestAnimationFrame(renderFrame);
        }
      };

      const handleResize = () => {
        if (!mount || !renderer) return;
        const w = mount.clientWidth || 1280;
        const h = mount.clientHeight || 720;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
      };
      window.addEventListener('resize', handleResize);

      frameId = requestAnimationFrame(renderFrame);

      return () => {
        window.removeEventListener('resize', handleResize);
        renderer?.domElement.removeEventListener('webglcontextlost', handleContextLost);
      };
    };

    let cleanupEvents: (() => void) | undefined;
    initScene().then((fn) => {
      cleanupEvents = fn;
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      if (cleanupEvents) cleanupEvents();
      for (const item of disposables) {
        try {
          item.dispose();
        } catch {
          // ignore
        }
      }
      renderer?.dispose();
    };
  }, [finishIntro]);

  return (
    <div
      onClick={ensureAudioStarted}
      className={`fixed inset-0 z-50 bg-[#020308] flex items-center justify-center overflow-hidden transition-opacity duration-300 ${
        fadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* 16:9 Widescreen Theatrical Cinema Stage */}
      <div className="relative w-full max-w-[177.78vh] aspect-video max-h-screen bg-[#020308] overflow-hidden shadow-2xl">
        {/* Isolated Three.js WebGL Mount */}
        <div ref={canvasMountRef} className="absolute inset-0" />

        {/* Graceful Fallback for Reduced Motion or Unavailable WebGL */}
        {fallbackMode && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-8 bg-[radial-gradient(circle_at_center,rgba(56,189,248,0.18)_0%,rgba(109,40,217,0.16)_40%,#020308_78%)]">
            <img
              src={logosReady?.lockupLightDataUrl || INFLU_LOGO_SOURCE_URL}
              alt="INFLU — Multisocial Publishing Hub"
              referrerPolicy="no-referrer"
              className="max-h-64 w-auto object-contain"
            />
          </div>
        )}

        {/* Minimal Skip X Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            finishIntro();
          }}
          aria-label="Skip Intro"
          title="Kite jenerik la"
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-black/50 border border-white/15 text-slate-200 hover:text-white hover:bg-black/80 flex items-center justify-center transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
