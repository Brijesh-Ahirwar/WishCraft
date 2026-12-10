import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

interface ThreeParticleCanvasProps {
  colors: string[];
  intensity?: 'subtle' | 'balanced' | 'vibrant';
  showGiftModel?: boolean;
  className?: string;
}

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function ThreeParticleCanvas({
  colors,
  intensity = 'balanced',
  showGiftModel = false,
  className = '',
}: ThreeParticleCanvasProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const configRef = useRef({ colors, intensity, showGiftModel });
  configRef.current = { colors, intensity, showGiftModel };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareWebGL();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x080711, 0.045);

    const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 100);
    camera.position.set(0, 0.8, 9.5);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = false;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';

    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const hemiLight = new THREE.HemisphereLight(0xa78bfa, 0x080711, 0.7);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xffedd5, 1.8);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xec4899, 1.1);
    rimLight.position.set(-6, -3, -4);
    scene.add(rimLight);

    // Instanced floating crystal particles
    const particleCount = 110;
    const particleGeo = new THREE.OctahedronGeometry(0.055, 0);
    const particleMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.25,
      metalness: 0.75,
    });
    const instancedParticles = new THREE.InstancedMesh(particleGeo, particleMat, particleCount);
    instancedParticles.frustumCulled = false;

    const particleMeta: Array<{
      x: number;
      y: number;
      z: number;
      speed: number;
      phase: number;
      scale: number;
    }> = [];

    for (let i = 0; i < particleCount; i += 1) {
      const x = (Math.random() - 0.5) * 18;
      const y = (Math.random() - 0.5) * 11;
      const z = (Math.random() - 0.5) * 10 - 1;
      const speed = 0.25 + Math.random() * 0.45;
      const phase = Math.random() * Math.PI * 2;
      const scale = 0.5 + Math.random() * 1.05;
      particleMeta.push({ x, y, z, speed, phase, scale });

      _dummy.position.set(x, y, z);
      _dummy.scale.setScalar(scale);
      _dummy.updateMatrix();
      instancedParticles.setMatrixAt(i, _dummy.matrix);

      const hex = configRef.current.colors[i % configRef.current.colors.length] || '#8B5CF6';
      _color.set(hex);
      instancedParticles.setColorAt(i, _color);
    }
    instancedParticles.instanceMatrix.needsUpdate = true;
    if (instancedParticles.instanceColor) instancedParticles.instanceColor.needsUpdate = true;
    instancedParticles.computeBoundingSphere();
    scene.add(instancedParticles);

    // Composite 6-part 3D Gift Box Group (only visible when showGiftModel is true)
    const giftGroup = new THREE.Group();
    const boxMat = new THREE.MeshStandardMaterial({
      color: 0x1b1536,
      roughness: 0.22,
      metalness: 0.55,
    });
    const ribbonMat = new THREE.MeshStandardMaterial({
      color: 0xec4899,
      roughness: 0.48,
      metalness: 0.2,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      roughness: 0.18,
      metalness: 0.9,
    });

    const baseGeo = new THREE.BoxGeometry(1.5, 1.15, 1.5);
    const baseMesh = new THREE.Mesh(baseGeo, boxMat);
    baseMesh.position.y = -0.15;
    giftGroup.add(baseMesh);

    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.45, -0.75);
    const lidGeo = new THREE.BoxGeometry(1.64, 0.3, 1.64);
    const lidMesh = new THREE.Mesh(lidGeo, boxMat);
    lidMesh.position.set(0, 0.15, 0.75);
    lidGroup.add(lidMesh);

    const ribbonBand1 = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.18, 0.22), ribbonMat);
    ribbonBand1.position.y = -0.15;
    giftGroup.add(ribbonBand1);

    const ribbonBand2 = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.18, 1.56), ribbonMat);
    ribbonBand2.position.y = -0.15;
    giftGroup.add(ribbonBand2);

    const bowLoopGeo = new THREE.TorusGeometry(0.24, 0.065, 12, 24);
    const bowLeft = new THREE.Mesh(bowLoopGeo, goldMat);
    bowLeft.position.set(-0.2, 0.38, 0.75);
    bowLeft.rotation.set(0.3, 0, Math.PI / 4);
    lidGroup.add(bowLeft);

    const bowRight = new THREE.Mesh(bowLoopGeo, goldMat);
    bowRight.position.set(0.2, 0.38, 0.75);
    bowRight.rotation.set(0.3, 0, -Math.PI / 4);
    lidGroup.add(bowRight);

    giftGroup.add(lidGroup);
    giftGroup.position.set(0, 2.05, 1.2);
    giftGroup.visible = configRef.current.showGiftModel;
    scene.add(giftGroup);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const startTime = performance.now();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || !gl.fenceSync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const elapsed = (performance.now() - startTime) / 1000;
      const speedMult =
        configRef.current.intensity === 'vibrant'
          ? 1.35
          : configRef.current.intensity === 'subtle'
            ? 0.55
            : 1.0;

      for (let i = 0; i < particleCount; i += 1) {
        const p = particleMeta[i];
        const yOffset = Math.sin(elapsed * p.speed * speedMult + p.phase) * 0.45;
        const xOffset = Math.cos(elapsed * p.speed * 0.6 * speedMult + p.phase) * 0.22;
        _dummy.position.set(p.x + xOffset, p.y + yOffset, p.z);
        _dummy.rotation.set(elapsed * 0.35 + p.phase, elapsed * 0.45, 0);
        _dummy.scale.setScalar(p.scale);
        _dummy.updateMatrix();
        instancedParticles.setMatrixAt(i, _dummy.matrix);
      }
      instancedParticles.instanceMatrix.needsUpdate = true;

      giftGroup.visible = configRef.current.showGiftModel;
      if (giftGroup.visible) {
        giftGroup.rotation.y = Math.sin(elapsed * 0.45) * 0.45;
        giftGroup.position.y = 2.05 + Math.sin(elapsed * 1.1) * 0.1;
        lidGroup.rotation.x = -0.18 - Math.abs(Math.sin(elapsed * 0.9)) * 0.18;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    const handleResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      particleGeo.dispose();
      particleMat.dispose();
      baseGeo.dispose();
      lidGeo.dispose();
      bowLoopGeo.dispose();
      boxMat.dispose();
      ribbonMat.dispose();
      goldMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid="three-particle-canvas"
      className={`pointer-events-none select-none ${className}`}
      aria-hidden="true"
    />
  );
}
