'use client';

import { createContext, useContext, useState, type ReactNode } from 'react';
import { scenes, type SceneId } from './scenes';

const Selection = createContext<{ scene: SceneId; selectScene: (scene: SceneId) => void } | null>(null);

export function SceneSelection({ children }: { children: ReactNode }) {
  const [scene, selectScene] = useState<SceneId>('before');
  return <Selection.Provider value={{ scene, selectScene }}>{children}</Selection.Provider>;
}

export function useSceneSelection() {
  const selection = useContext(Selection);
  if (!selection) throw new Error('Missing scene selection');
  return selection;
}

export function SceneMenu() {
  const { scene, selectScene } = useSceneSelection();
  return <div className="scene-menu" role="group" aria-label="전시 장면 선택">
    {Object.values(scenes).map(({ sceneId, number, title }) => <button key={sceneId} type="button" lang="en" aria-pressed={scene === sceneId} aria-controls="bedroom-viewer" onClick={() => selectScene(sceneId)}>
      <span>SCENE {number}</span><span aria-hidden="true">—</span><strong>{title}</strong>
    </button>)}
  </div>;
}

export function SceneCaption() {
  const { scene } = useSceneSelection();
  return <p className="scene-caption" aria-live="polite">
    {Object.values(scenes).map(({ sceneId, caption }) => <span key={sceneId} data-active={sceneId === scene} aria-hidden={sceneId !== scene}>{caption}</span>)}
  </p>;
}
