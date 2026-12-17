import { events, type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import { AdditiveBlending, Mesh, MeshBasicMaterial, type Object3D } from 'three';
import { roomProps, type RoomPropId } from './bedroom';
import type { Vec3 } from './scenes';
import { useModelRevision } from './model-status';

export type PropSelection = { id: RoomPropId; label: string; point: Vec3 };
export const clickSlop = 5;

function isVisible(node: Object3D) {
  for (let ancestor: Object3D | null = node; ancestor; ancestor = ancestor.parent) {
    if (!ancestor.visible) return false;
  }
  return true;
}

export const propEvents: typeof events = (store) => ({
  ...events(store),
  filter: (hits) => {
    const first = hits.find(({ object }) => isVisible(object) && object.name !== 'doorLightSlit' && object.name !== 'doorLightSpill');
    return first ? [first] : [];
  },
});

function propAt(object: Object3D) {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (!Object.hasOwn(roomProps, node.name)) continue;
    const id = node.name as RoomPropId;
    return roomProps[id].clickable ? id : null;
  }
  return null;
}

export function PropInteraction({ selected, canClick, onSelect, children }: {
  selected: PropSelection | null;
  canClick: (event: MouseEvent) => boolean;
  onSelect?: (selection: PropSelection | null) => void;
  children: React.ReactNode;
}) {
  const { gl, scene, invalidate } = useThree();
  const modelRevision = useModelRevision();
  const cursor = (pointing: boolean) => { gl.domElement.classList.toggle('can-select-prop', pointing); };
  useEffect(() => {
    if (!onSelect) gl.domElement.classList.remove('can-select-prop');
  }, [gl, onSelect]);

  useEffect(() => {
    if (!selected) return;
    const node = scene.getObjectByName(selected.id);
    if (!node) return;
    const sources: Mesh[] = [];
    node.traverse((child) => {
      if (child instanceof Mesh && !child.name.startsWith('doorLight')) sources.push(child);
    });
    const material = new MeshBasicMaterial({
      color: '#b88748', transparent: true, opacity: .22, blending: AdditiveBlending,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    });
    const overlays = sources.map((source) => {
      const overlay = new Mesh(source.geometry, material);
      overlay.name = 'prop-highlight-overlay';
      overlay.raycast = () => {};
      source.add(overlay);
      return overlay;
    });
    invalidate();
    return () => {
      overlays.forEach((overlay) => overlay.removeFromParent());
      material.dispose();
      invalidate();
    };
  }, [invalidate, modelRevision, scene, selected]);

  useFrame(() => {
    if (!selected) return;
    const node = scene.getObjectByName(selected.id);
    if (!node || !isVisible(node)) onSelect?.(null);
  });

  function select(event: ThreeEvent<MouseEvent>) {
    if (!onSelect || event.delta > clickSlop || !canClick(event.nativeEvent)) return;
    const id = propAt(event.object);
    onSelect(id ? { id, label: roomProps[id].label, point: event.point.toArray() } : null);
  }

  return <group onClick={onSelect ? select : undefined} onPointerMove={onSelect ? (event) => cursor(event.pointerType !== 'touch' && event.buttons === 0 && Boolean(propAt(event.object))) : undefined} onPointerOut={onSelect ? () => cursor(false) : undefined}>
    {children}
  </group>;
}
