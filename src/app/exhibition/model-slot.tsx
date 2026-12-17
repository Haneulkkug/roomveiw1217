'use client';

import { useLoader, useThree } from '@react-three/fiber';
import { Component, Suspense, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { Box3, Group, LoadingManager, Matrix4, Vector3, type Material, type Mesh, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { markModelChange, updateModelProgress } from './model-status';
import { exhibitionAsset } from './asset-path';

const manager = new LoadingManager();
const requestedPaths = new Set<string>();
const percentage = (loaded: number, total: number) => total ? Math.min(100, Math.round(loaded / total * 100)) : 0;
manager.onStart = (_, loaded, total) => updateModelProgress(percentage(loaded, total));
manager.onProgress = (_, loaded, total) => updateModelProgress(percentage(loaded, total));
manager.onLoad = () => updateModelProgress(-1);

class RoomGLTFLoader extends GLTFLoader {
  constructor() { super(manager); }
}

function modelUrl(path: string) {
  return path.startsWith('/') && !path.startsWith('//') ? exhibitionAsset(path as `/${string}`) : path;
}

export function preloadRoomModel(path: string | null | undefined) {
  if (!path) return;
  const url = modelUrl(path);
  if (requestedPaths.has(url)) return;
  requestedPaths.add(url);
  useLoader.preload(RoomGLTFLoader, url);
}

function fallbackBounds(root: Group) {
  root.updateWorldMatrix(true, true);
  const inverse = new Matrix4().copy(root.matrixWorld).invert();
  const bounds = new Box3();
  const relative = new Matrix4();
  const part = new Box3();
  root.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) bounds.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(relative.multiplyMatrices(inverse, mesh.matrixWorld)));
  });
  return bounds;
}

export function normalizeRoomModel(source: Object3D, target: Box3, yaw: number) {
  const group = new Group();
  const oriented = new Group();
  const instance = clone(source);
  oriented.rotation.y = yaw;
  oriented.add(instance);
  const sourceBounds = new Box3().setFromObject(oriented, true);
  if (sourceBounds.isEmpty() || target.isEmpty()) throw new Error('The model or its fallback has no usable bounds.');
  const size = sourceBounds.getSize(new Vector3());
  const ideal = target.getSize(new Vector3());
  const ratios = ['x', 'y', 'z'].flatMap((axis) => {
    const dimension = axis as 'x' | 'y' | 'z';
    return size[dimension] > .0001 && ideal[dimension] > .0001 ? [ideal[dimension] / size[dimension]] : [];
  });
  const scale = Math.min(...ratios);
  if (!Number.isFinite(scale) || scale <= 0) throw new Error('The model does not have a usable scale.');
  const from = sourceBounds.getCenter(new Vector3());
  const to = target.getCenter(new Vector3());
  group.scale.setScalar(scale);
  group.position.set(to.x - from.x * scale, target.min.y - sourceBounds.min.y * scale, to.z - from.z * scale);
  group.add(oriented);
  const materials = new Map<Material, Material>();
  function localMaterial(sourceMaterial: Material) {
    let owned = materials.get(sourceMaterial);
    if (!owned) { owned = sourceMaterial.clone(); materials.set(sourceMaterial, owned); }
    return owned;
  }
  instance.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(localMaterial) : localMaterial(mesh.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  });
  return { group, dispose: () => {
    materials.forEach((material) => material.dispose());
    group.traverse((object) => { if ('isSkinnedMesh' in object && object.isSkinnedMesh && 'skeleton' in object) (object.skeleton as { dispose: () => void }).dispose(); });
  } };
}

class ModelBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? null : this.props.children; }
}

function ModelInstance({ path, yaw, fallback, host }: { path: string; yaw: number; fallback: RefObject<Group | null>; host: RefObject<Group | null> }) {
  const { scene } = useLoader(RoomGLTFLoader, path);
  const invalidate = useThree((state) => state.invalidate);
  useLayoutEffect(() => {
    const placeholder = fallback.current;
    const parent = host.current;
    if (!placeholder || !parent) return;
    const model = normalizeRoomModel(scene, fallbackBounds(placeholder), yaw);
    parent.add(model.group);
    placeholder.visible = false;
    markModelChange();
    invalidate();
    return () => {
      parent.remove(model.group);
      model.dispose();
      placeholder.visible = true;
      markModelChange();
      invalidate();
    };
  }, [fallback, host, invalidate, scene, yaw]);
  return null;
}

export function ModelSlot({ path, yaw = 0, children }: { path?: string | null; yaw?: number; children: ReactNode }) {
  const fallback = useRef<Group>(null);
  const host = useRef<Group>(null);
  if (!path) return children;
  const url = modelUrl(path);
  return <>
    <group ref={fallback}>{children}</group>
    <group ref={host} />
    <ModelBoundary key={url}><Suspense fallback={null}><ModelInstance path={url} yaw={yaw} fallback={fallback} host={host} /></Suspense></ModelBoundary>
  </>;
}
