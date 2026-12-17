'use client';

import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { Box3, Color, Euler, FogExp2, Quaternion, Ray, type DirectionalLight, type PerspectiveCamera, type Light, type Material, type Mesh, Object3D, MathUtils, PCFShadowMap, Spherical, Vector3, type HemisphereLight, type MeshBasicMaterial, type ShadowMaterial } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Bedroom, interiorLimits, isInsideRoom, roomLimits, roomProps, type BedroomView } from './bedroom';
import { cameraPresets, duration, furnitureLayout, scenes, type CameraPreset, type GregorVariant, type RoomObject, type SceneId } from './scenes';
import { clickSlop, PropInteraction, propEvents, type PropSelection } from './prop-interaction';
import { RoomAtmosphere, useReducedMotion, windowLightEnd, windowLightOrigin, type AtmosphereFrame } from './room-atmosphere';
import { preloadRoomModel } from './model-slot';
import { modelRevision } from './model-status';

const lightIds = ['sky', 'ambient', 'key', 'window', 'windowDirection'] as const;
const objectIds = Object.keys(scenes.before.objectPositions) as RoomObject[];
const minPolar = .25;
const maxPolar = Math.PI * .55;

function keepInside(position: Vector3, target: Vector3, offset: Vector3) {
  const radius = offset.copy(position).sub(target).length();
  if (radius < 1e-6) return false;
  offset.multiplyScalar(1 / radius);
  const limit = (origin: number, direction: number, low: number, high: number) =>
    Math.abs(direction) < 1e-6 ? Infinity : ((direction > 0 ? high : low) - origin) / direction;
  const exit = Math.min(
    limit(target.x, offset.x, -interiorLimits.halfWidth, interiorLimits.halfWidth),
    limit(target.z, offset.z, -interiorLimits.halfDepth, interiorLimits.halfDepth),
    limit(target.y, offset.y, interiorLimits.floor, interiorLimits.top),
  );
  if (radius <= exit + 1e-6) return false;
  position.copy(offset.multiplyScalar(exit)).add(target);
  return true;
}

function constrainCamera(orbit: OrbitControls, offset: Vector3, inside: boolean) {
  const { position } = orbit.object;
  if (inside) {
    if (keepInside(position, orbit.target, offset)) orbit.update();
    return;
  }
  const safeY = Math.max(position.y, roomLimits.floor);
  offset.set(position.x, safeY, position.z).sub(orbit.target).normalize();
  const boundary = (origin: number, direction: number, limit: number) => Math.abs(direction) < 1e-6 ? Infinity : ((direction > 0 ? limit : -limit) - origin) / direction;
  const exit = Math.min(
    boundary(orbit.target.x, offset.x, roomLimits.halfWidth),
    boundary(orbit.target.z, offset.z, roomLimits.halfDepth),
    offset.y > 0 ? (roomLimits.top - orbit.target.y) / offset.y : Infinity,
  );
  const distance = Math.hypot(position.x-orbit.target.x, safeY-orbit.target.y, position.z-orbit.target.z);
  if (distance < exit || position.y < safeY) {
    position.copy(offset.multiplyScalar(Math.max(distance, exit))).add(orbit.target);
    position.y = Math.max(position.y, roomLimits.floor);
    orbit.update();
  }
}

const bedCenter = furnitureLayout.bed.position;
const [bedWidth, bedHeight, bedDepth] = furnitureLayout.bed.size;
const bedLeft = bedCenter[0] - bedWidth / 2, bedRight = bedCenter[0] + bedWidth / 2;
const bedFoot = bedCenter[2] - bedDepth / 2, bedHead = bedCenter[2] + bedDepth / 2;
const box = (left: number, bottom: number, front: number, right: number, top: number, back: number) =>
  new Box3(new Vector3(left, bottom, front), new Vector3(right, top, back)).expandByScalar(.052);
const bedSolids = [
  box(bedLeft, .264, bedFoot, bedRight, .93, bedHead),
  box(bedLeft, .64, bedHead - .15, bedRight, bedHeight + bedCenter[1], bedHead),
  ...[bedLeft, bedRight - .13].flatMap((x) => [bedFoot + .02, bedHead - .15].map((z) => box(x, 0, z, x + .13, .29, z + .13))),
];
const openDoorSolid = box(-3.61, 0, .48, -2.52, 2.54, .60);
const [sofaX, sofaY, sofaZ] = furnitureLayout.sofa.position;
const [sofaWidth, sofaHeight, sofaDepth] = furnitureLayout.sofa.size;
const sofaLeft = sofaX - sofaWidth / 2, sofaRight = sofaX + sofaWidth / 2;
const sofaFront = sofaZ - sofaDepth / 2, sofaBack = sofaZ + sofaDepth / 2;
const sofaSolids = [
  box(sofaLeft, sofaY + .27, sofaFront, sofaRight, sofaY + sofaHeight, sofaBack),
  ...[-.92,.92].flatMap((side) => [-.32,.32].map((depth) => box(sofaX+side-.065, 0, sofaZ+depth-.065, sofaX+side+.065, .30, sofaZ+depth+.065))),
];

function cameraSolids(sceneId: SceneId) {
  const solids = [...bedSolids, ...sofaSolids];
  for (const id of ['desk', 'chair', 'wardrobe', 'dresser', 'nightstand', 'clutter'] as const) {
    if (!scenes[sceneId].objectVisibility[id]) continue;
    const [x, y, z] = scenes[sceneId].objectPositions[id];
    const { size: [width, height, depth], yaw } = furnitureLayout[id];
    const [halfX, halfZ] = Math.abs(Math.sin(yaw)) > .5 ? [depth / 2, width / 2] : [width / 2, depth / 2];
    solids.push(box(x - halfX, y, z - halfZ, x + halfX, y + height, z + halfZ));
  }
  if (scenes[sceneId].doorAngle) solids.push(openDoorSolid);
  return solids;
}

function clearDistance(start: Vector3, end: Vector3, solids: Box3[], scratch: Vector3) {
  const distance = scratch.copy(end).sub(start).length();
  if (distance < 1e-6) return distance;
  const ray = new Ray(start, scratch.clone().multiplyScalar(1 / distance));
  let limit = distance;
  for (const solid of solids) {
    if (solid.containsPoint(start)) continue;
    const hit = ray.intersectBox(solid, scratch);
    if (hit) limit = Math.min(limit, Math.max(0, start.distanceTo(hit) - .004));
  }
  return limit;
}

function cameraRoute(start: Vector3, end: Vector3, solids: Box3[], scratch: Vector3) {
  const startInside = isInsideRoom(start);
  const endInside = isInsideRoom(end);
  const underSofa = (position: Vector3) => position.y < .23 && position.x > sofaLeft && position.x < sofaRight && position.z >= sofaFront - .06 && position.z < sofaBack;
  const besideSofa = (position: Vector3) => new Vector3(position.x, position.y, sofaFront - .22);
  const startLow = underSofa(start), endLow = underSofa(end);
  const from = startLow ? besideSofa(start) : start;
  const to = endLow ? besideSofa(end) : end;
  const route = [start];
  if (startLow) route.push(from);
  if (startInside !== endInside) {
    const clearance = Math.max(roomLimits.top + .64, from.y, to.y);
    route.push(new Vector3(from.x, clearance, from.z), new Vector3(to.x, clearance, to.z));
  } else if (startLow || endLow || (endInside && clearDistance(from, to, solids, scratch) < from.distanceTo(to) - .005)) {
    const clearance = Math.max(2.84, from.y, to.y);
    route.push(new Vector3(from.x, clearance, from.z), new Vector3(to.x, clearance, to.z));
  }
  if (endLow) route.push(to);
  route.push(end);
  return route.filter((point, index) => index === 0 || point.distanceToSquared(route[index - 1]) > .0001);
}

type Surface = { material: Material; opacity: number; transparent: boolean; depthWrite: boolean };
type ObjectSlot = { node: Object3D; surfaces: Surface[]; shadowMeshes: Mesh[]; opacity: number };
function objectSlot(node: Object3D, previous?: ObjectSlot): ObjectSlot {
  const materials = new Set<Material>();
  const original = new Map(previous?.surfaces.map((surface) => [surface.material, surface]));
  const originalShadows = new Set(previous?.shadowMeshes);
  const shadowMeshes: Mesh[] = [];
  if (node.name !== 'gregor') node.traverse((child) => {
    const mesh = child as Mesh;
    if (!mesh.isMesh || mesh.name === 'prop-highlight-overlay') return;
    if (mesh.castShadow || originalShadows.has(mesh)) shadowMeshes.push(mesh);
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
  });
  const surfaces: Surface[] = Array.from(materials, (material) => original.get(material) ?? ({ material, opacity: material.opacity, transparent: material.transparent, depthWrite: material.depthWrite }));
  return { node, surfaces, shadowMeshes, opacity: node.visible ? 1 : 0 };
}

function setObjectOpacity(slot: ReturnType<typeof objectSlot>, opacity: number) {
  slot.opacity = opacity;
  slot.node.visible = opacity > .001;
  for (const { material, opacity: originalOpacity, transparent, depthWrite } of slot.surfaces) {
    const fading = opacity > .001 && opacity < .999;
    const nextTransparent = transparent || fading;
    if (material.transparent !== nextTransparent) {
      material.transparent = nextTransparent;
      material.needsUpdate = true;
    }
    material.depthWrite = depthWrite && !fading;
    material.opacity = originalOpacity * opacity;
  }
  for (const mesh of slot.shadowMeshes) mesh.castShadow = opacity > .22;
}

type Motion = { started?: number; apply: (amount: number) => void };
const variantParts = ['gregor-insect', 'gregor-softened', 'gregor-apple-mark', 'apple'] as const;
type VariantPart = typeof variantParts[number];
const variantDuration = .4;

function RoomMotion({ sceneId, reset, preset, onContextLost, view, variant, selection, atmosphere, reduced }: { variant: GregorVariant; sceneId: SceneId; reset: number; preset: CameraPreset | null; onContextLost: () => void; view: { current: BedroomView }; selection: PropSelection | null; atmosphere: RefObject<AtmosphereFrame>; reduced: boolean }) {
  const { camera, gl, invalidate, scene: world, size } = useThree();
  const orbitRef = useRef<OrbitControls>(null);
  const sceneMotion = useRef<Motion>(null);
  const cameraMotion = useRef<Motion>(null);
  const focusMotion = useRef<Motion>(null);
  const pendingFocus = useRef<PropSelection>(null);
  const slots = useRef<Partial<Record<RoomObject, ReturnType<typeof objectSlot>>>>({});
  const first = useRef(true);
  const variantMix = useRef(Number(variant === 'softened'));
  const variantMotion = useRef<Motion>(null);
  const appleAmount = useRef(0);
  const variantSlots = useRef<Partial<Record<VariantPart, ReturnType<typeof objectSlot>>>>({});
  const currentModelRevision = useRef(modelRevision());
  const appleAnchor = useRef<Object3D | undefined>(undefined);
  const guardOffset = useRef(new Vector3());
  const lastSafeEye = useRef(camera.position.clone());
  const lastInside = useRef(isInsideRoom(camera.position));
  const lens = camera as PerspectiveCamera;
  const framing = MathUtils.clamp(1.15 * size.height / Math.max(size.width, 1), 1, 2.2);

  useEffect(() => {
    const canvas = gl.domElement;
    const orbit = new OrbitControls(camera, canvas);
    orbitRef.current = orbit;
    orbit.enablePan = false;
    orbit.minDistance = 3.25;
    orbit.minPolarAngle = minPolar;
    orbit.maxPolarAngle = maxPolar;
    orbit.rotateSpeed = .67;
    orbit.zoomSpeed = .9;
    const redraw = () => invalidate();
    orbit.addEventListener('change', redraw);
    const interruptFocus = () => { focusMotion.current = null; pendingFocus.current = null; };
    orbit.addEventListener('start', interruptFocus);
    canvas.tabIndex = 0;
    canvas.setAttribute('aria-label', '3D 침실. 방향키로 회전하고 +와 - 키로 확대하거나 축소합니다.');
    const onKey = (event: KeyboardEvent) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-'].includes(event.key)) return;
      event.preventDefault();
      if (!orbit.enabled) return;
      interruptFocus();
      const view = new Spherical().setFromVector3(camera.position.clone().sub(orbit.target));
      if (event.key === 'ArrowLeft') view.theta += .18;
      if (event.key === 'ArrowRight') view.theta -= .18;
      if (event.key === 'ArrowUp') view.phi -= .12;
      if (event.key === 'ArrowDown') view.phi += .12;
      if (event.key === '+' || event.key === '=') view.radius *= .9;
      if (event.key === '-') view.radius /= .9;
      view.phi = MathUtils.clamp(view.phi, orbit.minPolarAngle, orbit.maxPolarAngle);
      view.radius = MathUtils.clamp(view.radius, orbit.minDistance, orbit.maxDistance);
      camera.position.copy(new Vector3().setFromSpherical(view).add(orbit.target));
      orbit.update();
    };
    canvas.addEventListener('keydown', onKey);
    canvas.addEventListener('webglcontextlost', onContextLost);
    return () => {
      canvas.removeEventListener('keydown', onKey);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      orbit.removeEventListener('change', redraw);
      orbit.removeEventListener('start', interruptFocus);
      orbit.dispose();
      orbitRef.current = null;
      first.current = true;
      sceneMotion.current = null;
      cameraMotion.current = null;
      variantMotion.current = null;
    };
  }, [camera, gl, invalidate, onContextLost]);

  useEffect(() => {
    for (const name of variantParts) {
      const node = world.getObjectByName(name);
      if (node && variantSlots.current[name]?.node !== node) variantSlots.current[name] = objectSlot(node);
    }
    appleAnchor.current = world.getObjectByName('gregor-apple-anchor');
    const start = variantMix.current;
    const end = Number(variant === 'softened');
    if (start === end) {
      variantMix.current = end;
      variantMotion.current = null;
    } else {
      variantMotion.current = { apply: (amount) => { variantMix.current = MathUtils.lerp(start, end, amount); } };
    }
    invalidate();
  }, [invalidate, variant, world]);

  const selected = scenes[sceneId];
  const solids = useMemo(() => cameraSolids(sceneId), [sceneId]);
  useEffect(() => {
    const actions: Array<(progress: number) => void> = [];
    for (const id of objectIds) {
      const node = world.getObjectByName(id);
      if (!node) continue;
      const existing = slots.current[id];
      const slot = existing?.node === node ? existing : objectSlot(node);
      slots.current[id] = slot;
      const start = node.position.clone();
      const end = new Vector3(...selected.objectPositions[id]);
      if (id === 'gregor') {
        const from = node.quaternion.clone();
        const to = new Quaternion().setFromEuler(new Euler(selected.gregorPose === 'wall' ? Math.PI / 2 : 0, 0, 0));
        to.multiply(new Quaternion().setFromEuler(new Euler(...selected.gregorRotation)));
        if (slot.opacity === 0) { node.quaternion.copy(to); from.copy(to); }
        actions.push((amount) => node.quaternion.slerpQuaternions(from, to, amount));
      }
      const startOpacity = slot.opacity;
      const endOpacity = Number(selected.objectVisibility[id]);
      if (startOpacity === 0) { node.position.copy(end); start.copy(end); }
      actions.push((amount) => {
        node.position.lerpVectors(start, end, amount);
        if (startOpacity !== endOpacity) setObjectOpacity(slot, MathUtils.lerp(startOpacity, endOpacity, amount));
      });
    }
    for (const id of lightIds) {
      const light = world.getObjectByName(`room-light-${id}`) as Light | undefined;
      if (!light) continue;
      const startColor = light.color.clone();
      const startIntensity = light.intensity;
      const { color, intensity } = selected.lighting[id];
      const endColor = new Color(color);
      actions.push((amount) => {
        light.color.lerpColors(startColor, endColor, amount);
        light.intensity = MathUtils.lerp(startIntensity, intensity, amount);
      });
      if (id === 'sky') {
        const ground = (light as HemisphereLight).groundColor;
        const startGround = ground.clone();
        const endGround = new Color(selected.lighting.sky.ground);
        actions.push((amount) => ground.lerpColors(startGround, endGround, amount));
      }
    }
    const windowGlass = world.getObjectByName('windowGlass') as Mesh | undefined;
    if (windowGlass) {
      const color = (windowGlass.material as MeshBasicMaterial).color;
      const start = color.clone();
      const end = new Color(selected.atmosphere.windowColor);
      actions.push((amount) => color.lerpColors(start, end, amount));
    }
    if (world.fog instanceof FogExp2) {
      const fog = world.fog;
      const startColor = fog.color.clone();
      const startDensity = fog.density;
      const endColor = new Color(selected.atmosphere.fog.color);
      actions.push((amount) => {
        fog.color.lerpColors(startColor, endColor, amount);
        fog.density = MathUtils.lerp(startDensity, selected.atmosphere.fog.density, amount);
      });
    }
    const current = atmosphere.current;
    const from = { ...current, color: current.color.clone() };
    const to = { ...selected.effects, doorLight: selected.atmosphere.doorLight, color: new Color(selected.effects.color) };
    actions.push((amount) => {
      current.color.lerpColors(from.color, to.color, amount);
      for (const field of ['beam', 'dust', 'curtains', 'doorDecay', 'doorLight'] as const) current[field] = MathUtils.lerp(from[field], to[field], amount);
    });
    const fromApple = appleAmount.current;
    actions.push((amount) => { appleAmount.current = MathUtils.lerp(fromApple, selected.atmosphere.apple, amount); });
    const doorHinge = world.getObjectByName('door-hinge');
    if (doorHinge) {
      const fromAngle = doorHinge.rotation.y;
      actions.push((amount) => { doorHinge.rotation.y = MathUtils.lerp(fromAngle, selected.doorAngle, amount); });
    }
    const shadowFloor = world.getObjectByName('shadowFloor') as Mesh | undefined;
    if (shadowFloor) {
      const material = shadowFloor.material as ShadowMaterial;
      const start = material.opacity;
      actions.push((amount) => { material.opacity = MathUtils.lerp(start, selected.atmosphere.groundShadow, amount); });
    }
    const apply = (amount: number) => { actions.forEach((action) => action(amount)); };
    if (first.current) {
      apply(1);
      sceneMotion.current = null;
    } else {
      sceneMotion.current = { apply };
    }
    invalidate();
  }, [atmosphere, invalidate, selected, world]);

  useEffect(() => {
    const orbit = orbitRef.current;
    if (!orbit) return;
    const startTarget = orbit.target.clone();
    const framedPose = (pose: { position: number[]; target: number[]; fov: number }) => {
      const position = new Vector3().fromArray(pose.position);
      const target = new Vector3().fromArray(pose.target);
      const inside = isInsideRoom(position);
      if (inside) keepInside(position, target, guardOffset.current);
      else position.sub(target).multiplyScalar(framing).add(target);
      return { position, target, inside, fov: inside ? Math.min(74, pose.fov + (framing - 1) * 17) : pose.fov };
    };
    const { target: endTarget, position: endPosition, inside, fov: endFov } = framedPose(preset
      ? cameraPresets[sceneId][preset]
      : { position: selected.cameraPosition, target: selected.cameraTarget, fov: selected.cameraFov });
    const startPosition = camera.position.clone();
    const route = cameraRoute(startPosition, endPosition, solids, guardOffset.current);
    const startFov = lens.fov;
    const endPose = new Spherical().setFromVector3(endPosition.clone().sub(endTarget));
    const startPose = new Spherical().setFromVector3(startPosition.clone().sub(startTarget));
    const angle = MathUtils.euclideanModulo(endPose.theta - startPose.theta + Math.PI, Math.PI * 2) - Math.PI;
    const currentPose = new Spherical();
    orbit.maxDistance = Math.max(24, endPose.radius * 1.35, startPose.radius);
    const setFov = (fov: number) => { lens.fov = fov; lens.updateProjectionMatrix(); };
    const finish = () => {
      setFov(endFov);
      lastInside.current = inside;
      orbit.minDistance = inside ? .65 : 3.25;
      orbit.minPolarAngle = preset === 'overhead' ? .045 : minPolar;
      orbit.target.copy(endTarget);
      camera.position.copy(endPosition);
      orbit.maxDistance = Math.max(24, endPose.radius * 1.35);
      orbit.update();
      constrainCamera(orbit, guardOffset.current, inside);
      lastSafeEye.current.copy(camera.position);
      orbit.saveState();
      orbit.enabled = true;
    };
    const immediate = first.current;
    first.current = false;
    if (immediate) {
      cameraMotion.current = null;
      finish();
    } else {
      orbit.enabled = false;
      cameraMotion.current = { apply: (amount) => {
        if (amount >= 1) { finish(); return; }
        setFov(MathUtils.lerp(startFov, endFov, amount));
        orbit.target.lerpVectors(startTarget, endTarget, amount);
        if (route.length > 2) {
          const fraction = amount * (route.length - 1);
          const segment = Math.floor(fraction);
          const part = MathUtils.smoothstep(fraction - segment, 0, 1);
          camera.position.lerpVectors(route[segment], route[segment + 1], part);
        } else if (inside) {
          camera.position.lerpVectors(startPosition, endPosition, amount);
        } else {
          currentPose.set(MathUtils.lerp(startPose.radius, endPose.radius, amount), MathUtils.lerp(startPose.phi, endPose.phi, amount), startPose.theta + angle*amount);
          camera.position.setFromSpherical(currentPose).add(orbit.target);
          constrainCamera(orbit, guardOffset.current, false);
        }
        camera.lookAt(orbit.target);
      } };
    }
    invalidate();
  }, [camera, framing, invalidate, lens, preset, reset, sceneId, selected, solids]);

  useEffect(() => {
    focusMotion.current = null;
    pendingFocus.current = selection;
    invalidate();
  }, [invalidate, selection]);

  useFrame(() => {
    if (currentModelRevision.current !== modelRevision()) {
      currentModelRevision.current = modelRevision();
      for (const slot of [...Object.values(slots.current), ...Object.values(variantSlots.current)]) {
        const next = objectSlot(slot.node, slot);
        slot.surfaces = next.surfaces;
        slot.shadowMeshes = next.shadowMeshes;
        setObjectOpacity(slot, slot.opacity);
      }
    }
    const now = performance.now();
    for (const [reference, seconds] of [[sceneMotion, reduced ? .16 : duration], [cameraMotion, reduced ? 0 : duration], [variantMotion, reduced ? 0 : variantDuration]] as const) {
      const motion = reference.current;
      if (!motion) continue;
      motion.started ??= now;
      const linear = seconds === 0 ? 1 : Math.min((now - motion.started) / (seconds*1000), 1);
      motion.apply(linear*linear*(3-2*linear));
      if (linear >= 1) reference.current = null;
    }
    const softened = variantMix.current;
    const gregor = slots.current.gregor?.opacity ?? 0;
    const apple = gregor * appleAmount.current;
    const desired: Record<VariantPart, number> = {
      'gregor-insect': gregor * (1 - softened),
      'gregor-softened': gregor * softened,
      'gregor-apple-mark': apple * (1 - softened),
      apple: apple * Math.abs(1 - 2 * softened),
    };
    for (const part of variantParts) {
      const slot = variantSlots.current[part];
      if (slot && slot.opacity !== desired[part]) setObjectOpacity(slot, desired[part]);
    }
    const appleNode = variantSlots.current.apple?.node;
    if (appleNode?.visible && appleAnchor.current) {
      if (softened < .5) {
        appleAnchor.current.getWorldPosition(appleNode.position);
        appleNode.parent?.worldToLocal(appleNode.position);
        appleAnchor.current.getWorldQuaternion(appleNode.quaternion);
        appleNode.scale.set(.058,.049,.052);
      } else {
        appleNode.position.fromArray(roomProps.apple.position);
        appleNode.position.y += roomProps.apple.scale[1];
        appleNode.rotation.set(...roomProps.apple.rotation);
        appleNode.scale.fromArray(roomProps.apple.scale);
      }
    }
    if (orbitRef.current) {
      const orbit = orbitRef.current;
      if (!cameraMotion.current && pendingFocus.current) {
        const start = orbit.target.clone();
        const end = new Vector3(...pendingFocus.current.point);
        pendingFocus.current = null;
        end.clamp(new Vector3(-interiorLimits.halfWidth, interiorLimits.floor, -interiorLimits.halfDepth),
          new Vector3(interiorLimits.halfWidth, interiorLimits.top, interiorLimits.halfDepth));
        const apply = (amount: number) => { orbit.target.lerpVectors(start, end, amount); orbit.update(); };
        if (reduced) apply(1);
        else focusMotion.current = { started: now, apply };
      }
      const focus = focusMotion.current;
      if (focus && focus.started !== undefined) {
        const amount = reduced ? 1 : Math.min((now - focus.started) / 580, 1);
        focus.apply(amount * amount * (3 - 2 * amount));
        if (amount === 1) focusMotion.current = null;
      }
      if (!cameraMotion.current) {
        constrainCamera(orbit, guardOffset.current, lastInside.current);
        if (lastInside.current) {
          const previous = lastSafeEye.current;
          const travel = previous.distanceTo(camera.position);
          const clear = clearDistance(previous, camera.position, solids, guardOffset.current);
          if (clear < travel) {
            camera.position.lerp(previous, 1 - clear / travel);
            camera.lookAt(orbit.target);
          }
        }
        lastSafeEye.current.copy(camera.position);
        lastInside.current = isInsideRoom(camera.position);
      }
      view.current.target.copy(orbit.target);
    }
    if (sceneMotion.current || cameraMotion.current || variantMotion.current || focusMotion.current) invalidate();
  }, -1);
  return null;
}

function ShadowBudget() {
  const { scene, size, invalidate } = useThree();
  const mapSize = size.width <= 600 ? 1024 : 1536;
  useEffect(() => {
    const light = scene.getObjectByName('room-light-key') as DirectionalLight | undefined;
    if (!light || light.shadow.mapSize.x === mapSize) return;
    light.shadow.map?.dispose();
    light.shadow.map = null;
    light.shadow.mapSize.set(mapSize, mapSize);
    light.shadow.needsUpdate = true;
    invalidate();
  }, [invalidate, mapSize, scene]);
  return null;
}

export default function RoomCanvas({ sceneId, reset, preset, onContextLost, variant, selection, onSelect }: {
  variant: GregorVariant; sceneId: SceneId; reset: number; onContextLost: () => void;
  selection: PropSelection | null; onSelect?: (value: PropSelection | null) => void;
  preset: CameraPreset | null;
}) {
  const { lighting, cameraPosition } = scenes.before;
  useEffect(() => {
    for (const { modelPath, softModelPath } of Object.values(roomProps)) {
      preloadRoomModel(modelPath);
      preloadRoomModel(softModelPath);
    }
  }, []);
  const reduced = useReducedMotion();
  const atmosphere = useRef<AtmosphereFrame>({ ...scenes.before.effects, color: new Color(scenes.before.effects.color), doorLight: 0 });
  const windowTarget = useMemo(() => {
    const target = new Object3D();
    target.position.copy(windowLightEnd);
    return target;
  }, []);
  const view = useRef<BedroomView>({ target: new Vector3(...scenes.before.cameraTarget) });
  const press = useRef<{ pointerId: number; x: number; y: number; start: number; valid: boolean; ended?: number }>(null);
  const canClick = (event: MouseEvent) => {
    const current = press.current;
    return Boolean(current?.valid && current.ended !== undefined && event.button === 0
      && event.timeStamp - current.ended < 650 && Math.hypot(event.clientX - current.x, event.clientY - current.y) <= clickSlop);
  };
  return <Canvas
    events={propEvents}
    onPointerDownCapture={(event) => {
      if (!event.isPrimary) { if (press.current) press.current.valid = false; return; }
      press.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, start: event.timeStamp, valid: event.button === 0 };
    }}
    onPointerMoveCapture={(event) => {
      const current = press.current;
      if (current && current.pointerId === event.pointerId && current.ended === undefined && Math.hypot(event.clientX - current.x, event.clientY - current.y) > clickSlop) current.valid = false;
    }}
    onPointerUpCapture={(event) => {
      const current = press.current;
      if (!current || current.pointerId !== event.pointerId) return;
      current.ended = event.timeStamp;
      if (current.ended - current.start > 425) current.valid = false;
    }}
    onPointerCancelCapture={() => { press.current = null; }}
    onPointerMissed={(event) => { if (canClick(event)) onSelect?.(null); }}
    camera={{ position: cameraPosition, fov: scenes.before.cameraFov, near: .1, far: 60 }}
    dpr={[1, 1.5]}
    frameloop="demand"
    shadows={{ type: PCFShadowMap }}
    gl={{ alpha: true, antialias: true }}
    fallback={<p className="viewer-message">이 브라우저에서는 3D 전시를 열 수 없습니다.</p>}
  >
    <fogExp2 attach="fog" args={[scenes.before.atmosphere.fog.color, scenes.before.atmosphere.fog.density]} />
    <hemisphereLight name="room-light-sky" color={lighting.sky.color} groundColor={lighting.sky.ground} intensity={lighting.sky.intensity} />
    <ambientLight name="room-light-ambient" color={lighting.ambient.color} intensity={lighting.ambient.intensity} />
    <directionalLight name="room-light-key" position={[4.2,8,3]} color={lighting.key.color} intensity={lighting.key.intensity} castShadow
      shadow-mapSize={[1536,1536]} shadow-camera-left={-6.6} shadow-camera-right={6.6}
      shadow-camera-top={5.8} shadow-camera-bottom={-5.8} shadow-camera-near={.4} shadow-camera-far={23}
      shadow-bias={-.00023} shadow-normalBias={.022} />
    <pointLight name="room-light-window" position={[1.7,2.18,-2.64]} color={lighting.window.color} intensity={lighting.window.intensity} distance={6} decay={2} />
    <primitive object={windowTarget} />
    <directionalLight name="room-light-windowDirection" position={windowLightOrigin} target={windowTarget} color={lighting.windowDirection.color} intensity={lighting.windowDirection.intensity} />
    <PropInteraction selected={selection} canClick={canClick} onSelect={onSelect}><Bedroom view={view} variant={variant} /></PropInteraction>
    <RoomMotion variant={variant} view={view} sceneId={sceneId} reset={reset} preset={preset} onContextLost={onContextLost} selection={selection} atmosphere={atmosphere} reduced={reduced} />
    <RoomAtmosphere state={atmosphere} reduced={reduced} />
    <ShadowBudget />
    <mesh name="shadowFloor" rotation={[-Math.PI / 2,0,0]} position={[0,-.447,0]} receiveShadow>
      <planeGeometry args={[200,200]} /><shadowMaterial transparent opacity={.45} />
    </mesh>
  </Canvas>;
}
