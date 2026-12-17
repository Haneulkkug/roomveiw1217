import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react';
import { AdditiveBlending, BufferAttribute, BufferGeometry, type Color, DataTexture, DoubleSide, LinearFilter, type Mesh, MeshBasicMaterial, type Object3D, type Points, type PointsMaterial, Vector3 } from 'three';

const query = '(prefers-reduced-motion: reduce)';
const particleLimit = 18;
export const windowLightOrigin = new Vector3(1.69, 2.39, -2.72);
export const windowLightEnd = new Vector3(.36, .16, .98);

function subscribe(callback: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener('change', callback);
  return () => media.removeEventListener('change', callback);
}

export function useReducedMotion() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);
}

export type AtmosphereFrame = { color: Color; beam: number; dust: number; curtains: number; doorDecay: number; doorLight: number };

function alphaTexture(width: number, height: number, value: (across: number, along: number) => number) {
  const pixels = new Uint8Array(width * height * 4);
  for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
    pixels[(row * width + column) * 4 + 1] = Math.round(255 * value(column / (width - 1), row / (height - 1)));
  }
  const texture = new DataTexture(pixels, width, height);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const direction = windowLightEnd.clone().sub(windowLightOrigin).normalize();
const horizontal = new Vector3().crossVectors(direction, new Vector3(0,1,0)).normalize();
const vertical = new Vector3().crossVectors(horizontal, direction).normalize();

function shaftPlane(axis: Vector3) {
  const corners = [windowLightOrigin.clone().addScaledVector(axis, -.30), windowLightOrigin.clone().addScaledVector(axis, .30),
    windowLightEnd.clone().addScaledVector(axis, -.86), windowLightEnd.clone().addScaledVector(axis, .86)];
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(new Float32Array(corners.flatMap((corner) => corner.toArray())), 3))
    .setAttribute('uv', new BufferAttribute(new Float32Array([0,0,1,0,0,1,1,1]), 2))
    .setIndex([0,1,2,1,3,2]);
}

export function RoomAtmosphere({ state, reduced }: { state: RefObject<AtmosphereFrame>; reduced: boolean }) {
  const { scene, invalidate, size } = useThree();
  const compact = size.width <= 600;
  const clock = useRef({ elapsed: 0, doorElapsed: 0, last: 0 });
  const dust = useRef<Points<BufferGeometry, PointsMaterial>>(null);
  const panes = useRef<Object3D>(null);
  const room = useMemo(() => ({ window: undefined as Object3D | undefined, curtains: [] as Object3D[], lights: [] as Mesh<BufferGeometry, MeshBasicMaterial>[] }), [scene]);
  const assets = useMemo(() => {
    const beamAlpha = alphaTexture(64, 32, (across, along) => Math.sin(Math.PI * across) ** 1.8 * Math.sin(Math.PI * along ** .7) * (1 - along * .55));
    const beamMaterial = new MeshBasicMaterial({ alphaMap: beamAlpha, side: DoubleSide, blending: AdditiveBlending, depthWrite: false, transparent: true });
    const dustAlpha = alphaTexture(16, 16, (across, along) => Math.max(0, 1 - Math.hypot(across - .5, along - .5) * 2) ** 1.6);
    const particlePositions = new BufferAttribute(new Float32Array(particleLimit * 3), 3);
    const dustGeometry = new BufferGeometry().setAttribute('position', particlePositions);
    return { beamAlpha, beamMaterial, dustAlpha, particlePositions, dustGeometry, planes: [shaftPlane(horizontal), shaftPlane(vertical)] };
  }, []);
  useEffect(() => () => {
    assets.planes.forEach((plane) => plane.dispose());
    assets.dustGeometry.dispose();
    assets.beamAlpha.dispose();
    assets.beamMaterial.dispose();
    assets.dustAlpha.dispose();
  }, [assets]);
  useEffect(() => {
    room.window = scene.getObjectByName('window');
    room.curtains = ['curtain-left-sway', 'curtain-right-sway'].flatMap((name) => {
      const node = scene.getObjectByName(name);
      return node ? [node] : [];
    });
    room.lights = ['doorLightSlit', 'doorLightSpill'].flatMap((name) => {
      const node = scene.getObjectByName(name) as Mesh<BufferGeometry, MeshBasicMaterial> | undefined;
      return node ? [node] : [];
    });
  }, [room, scene]);

  useEffect(() => {
    invalidate();
    if (reduced) return;
    const tick = window.setInterval(() => { if (!document.hidden) invalidate(); }, compact ? 50 : 33);
    return () => { window.clearInterval(tick); clock.current.last = 0; };
  }, [compact, invalidate, reduced]);

  useFrame(() => {
    const settings = state.current;
    const time = clock.current;
    const now = performance.now();
    const delta = !reduced && time.last ? Math.min(.1, (now - time.last) / 1000) : 0;
    time.last = reduced ? 0 : now;
    time.elapsed += delta;
    const windowVisible = room.window?.parent?.visible !== false;

    if (panes.current) {
      panes.current.visible = windowVisible && settings.beam > .001;
      assets.beamMaterial.color.copy(settings.color);
      assets.beamMaterial.opacity = settings.beam;
    }
    if (dust.current) {
      const count = Math.round(settings.dust * (compact ? .5 : 1));
      dust.current.visible = !reduced && windowVisible && count > 0;
      if (dust.current.visible) {
        dust.current.material.color.copy(settings.color);
        dust.current.material.opacity = Math.min(.68, settings.dust * .19);
        for (let index = 0; index < count; index++) {
          const phase = index * 2.39996;
          const progress = .11 + ((index * .38197) % 1) * .73;
          const drift = time.elapsed * (.23 + (index % 3) * .11);
          const side = Math.sin(phase) * (.23 + progress * .19) + Math.sin(drift + phase) * .085;
          const lift = Math.cos(phase) * (.18 + progress * .19) + Math.cos(drift * .8 + phase) * .11;
          assets.particlePositions.setXYZ(index,
            windowLightOrigin.x + (windowLightEnd.x - windowLightOrigin.x) * progress + horizontal.x * side + vertical.x * lift,
            windowLightOrigin.y + (windowLightEnd.y - windowLightOrigin.y) * progress + vertical.y * lift,
            windowLightOrigin.z + (windowLightEnd.z - windowLightOrigin.z) * progress + horizontal.z * side + vertical.z * lift);
        }
        assets.dustGeometry.setDrawRange(0, count);
        assets.particlePositions.needsUpdate = true;
      }
    }
    room.curtains.forEach((curtain, index) => {
      const phase = time.elapsed * .77 + index * 1.55;
      curtain.rotation.x = reduced ? 0 : Math.sin(phase) * settings.curtains;
      curtain.rotation.z = reduced ? 0 : Math.sin(phase * .71) * settings.curtains * .54;
    });

    time.doorElapsed = settings.doorLight > .001 ? time.doorElapsed + delta : 0;
    const glow = settings.doorLight * (1 - (reduced ? 0 : settings.doorDecay * (1 - Math.exp(-time.doorElapsed / 13))));
    room.lights.forEach((light) => {
      light.material.opacity = glow * (light.name === 'doorLightSlit' ? .93 : .54);
      light.visible = light.material.opacity > .001;
    });
  });

  return <>
    <group ref={panes} visible={false}>
      {assets.planes.map((plane) => <mesh key={plane.id} geometry={plane} material={assets.beamMaterial} />)}
    </group>
    <points ref={dust} geometry={assets.dustGeometry} frustumCulled={false} visible={false}>
      <pointsMaterial alphaMap={assets.dustAlpha} size={.042} sizeAttenuation transparent depthWrite={false} blending={AdditiveBlending} />
    </points>
  </>;
}
