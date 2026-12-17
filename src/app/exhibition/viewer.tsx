'use client';

import dynamic from 'next/dynamic';
import { Component, type ReactNode, useCallback, useEffect, useId, useRef, useState } from 'react';
import { Icon } from './icons';
import { useSceneSelection } from './scene-selection';
import { presetLabels, scenes, type CameraPreset, type SceneId } from './scenes';
import { getPropNote } from './prop-notes';
import type { PropSelection } from './prop-interaction';
import { useModelProgress } from './model-status';

const preferenceKey = 'metamorphosis:softened-gregor';

const RoomCanvas = dynamic(() => import('./room-canvas'), {
  ssr: false,
  loading: () => <p className="viewer-message" role="status">침실을 불러오는 중입니다.</p>,
});

function Unavailable() {
  return <p className="viewer-message" role="status">3D 전시를 열 수 없습니다.<br />새로고침하거나 다른 브라우저에서 다시 열어주세요.</p>;
}

function ModelProgress() {
  const progress = useModelProgress();
  if (progress < 0) return null;
  return <div className="model-progress">
    <progress aria-label="3D 소품 불러오기" max={100} value={progress} />
    <span aria-hidden="true">{progress}%</span>
  </div>;
}

class RoomBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <Unavailable /> : this.props.children; }
}

export function Viewer() {
  const { scene } = useSceneSelection();
  const [reset, setReset] = useState(0);
  const [presetChoice, setPresetChoice] = useState<{ scene: SceneId; id: CameraPreset } | null>(null);
  const preset = presetChoice?.scene === scene ? presetChoice.id : null;
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [immersion, setImmersion] = useState<'native' | 'viewport' | null>(null);
  const fullscreenPending = useRef(false);
  const [softened, setSoftened] = useState<boolean | null>(null);
  const [picked, setPicked] = useState<{ scene: SceneId; prop: PropSelection } | null>(null);
  const selection = picked?.scene === scene ? picked.prop : null;
  const note = selection && getPropNote(selection.id, scene);
  const viewerRef = useRef<HTMLElement>(null);
  const presetMenuRef = useRef<HTMLDivElement>(null);
  const presetButtonRef = useRef<HTMLButtonElement>(null);
  const immersionButtonRef = useRef<HTMLButtonElement>(null);
  const immersionExitRef = useRef<HTMLButtonElement>(null);
  const presetMenuId = useId();
  const softModeId = useId();
  const noteTitleId = useId();
  useEffect(() => {
    try { setSoftened(window.localStorage.getItem(preferenceKey) === 'true'); } catch { setSoftened(false); }
  }, []);
  const updateSoftMode = (checked: boolean) => {
    setSoftened(checked);
    try { window.localStorage.setItem(preferenceKey, String(checked)); } catch {}
  };
  const [lost, setLost] = useState(false);
  const onContextLost = useCallback(() => { setLost(true); setPicked(null); }, []);
  const onSelect = useCallback((prop: PropSelection | null) => setPicked(prop && getPropNote(prop.id, scene) ? { scene, prop } : null), [scene]);
  useEffect(() => { setPicked(null); setPresetChoice(null); setPresetsOpen(false); }, [scene]);
  const exitImmersion = useCallback(() => {
    if (document.fullscreenElement === viewerRef.current && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    } else {
      setImmersion(null);
    }
  }, []);
  async function enterImmersion() {
    const viewer = viewerRef.current;
    if (!viewer || fullscreenPending.current) return;
    setPresetsOpen(false);
    setPicked(null);
    fullscreenPending.current = true;
    try {
      if (typeof viewer.requestFullscreen === 'function') await viewer.requestFullscreen();
      if (viewer.isConnected) setImmersion(document.fullscreenElement === viewer ? 'native' : 'viewport');
    } catch {
      if (viewer.isConnected) setImmersion('viewport');
    } finally {
      fullscreenPending.current = false;
    }
  }
  useEffect(() => {
    const onFullscreen = () => {
      const ownsFullscreen = document.fullscreenElement === viewerRef.current && document.fullscreenElement !== null;
      setImmersion((current) => ownsFullscreen ? 'native' : current === 'native' ? null : current);
    };
    document.addEventListener('fullscreenchange', onFullscreen);
    return () => document.removeEventListener('fullscreenchange', onFullscreen);
  }, []);
  useEffect(() => {
    if (!immersion) return;
    immersionExitRef.current?.focus({ preventScroll: true });
    const body = document.body;
    const originalOverflow = body.style.overflow;
    if (immersion === 'viewport') body.style.overflow = 'hidden';
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && immersion === 'viewport') { event.preventDefault(); exitImmersion(); }
      if (event.key !== 'Tab') return;
      const viewer = viewerRef.current;
      const canvas = viewer?.querySelector('canvas');
      const exit = immersionExitRef.current;
      const focused = document.activeElement;
      if (!canvas || !exit || (focused !== canvas && focused !== exit) || (event.shiftKey ? focused === canvas : focused === exit)) {
        event.preventDefault();
        (event.shiftKey ? exit : canvas ?? exit)?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', keys);
    return () => {
      document.removeEventListener('keydown', keys);
      if (immersion === 'viewport') body.style.overflow = originalOverflow;
      requestAnimationFrame(() => immersionButtonRef.current?.focus({ preventScroll: true }));
    };
  }, [exitImmersion, immersion]);
  useEffect(() => {
    if (!presetsOpen) return;
    const dismiss = (event: PointerEvent) => {
      if (event.target instanceof Node && !presetMenuRef.current?.contains(event.target)) setPresetsOpen(false);
    };
    document.addEventListener('pointerdown', dismiss);
    return () => document.removeEventListener('pointerdown', dismiss);
  }, [presetsOpen]);
  const closeNote = useCallback(() => {
    setPicked(null);
    viewerRef.current?.querySelector('canvas')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!selection || immersion) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === 'Escape' && !event.defaultPrevented && !document.querySelector('dialog[open]')) closeNote(); };
    document.addEventListener('keydown', dismiss);
    return () => document.removeEventListener('keydown', dismiss);
  }, [closeNote, immersion, selection]);
  const activeSelection = immersion ? null : selection;
  const resetCamera = () => { setPicked(null); setPresetChoice(null); setReset((value) => value + 1); };
  return <section ref={viewerRef} id="bedroom-viewer" className={`viewer${immersion ? ` viewer-immersion viewer-immersion-${immersion}` : ''}`}
    role={immersion ? 'dialog' : undefined} aria-modal={immersion ? true : undefined} aria-label="그레고르 잠자의 3D 침실 전시">
    <div className="viewer-frame" aria-hidden="true"><i /><i /><i /><i /></div>
    <div className="viewer-canvas" style={{ backgroundColor: scenes[scene].atmosphere.stageTint }} onKeyDown={(event) => {
      if (event.key === 'Home' && event.target instanceof HTMLCanvasElement) { event.preventDefault(); resetCamera(); }
    }}>
      <RoomBoundary>{lost ? <Unavailable /> : softened === null
        ? <p className="viewer-message" role="status">침실을 불러오는 중입니다.</p>
        : <RoomCanvas variant={softened ? 'softened' : 'insect'} sceneId={scene} reset={reset} preset={preset} onContextLost={onContextLost}
          selection={activeSelection} onSelect={immersion ? undefined : onSelect} />}</RoomBoundary>
    </div>
    {!lost && <ModelProgress />}
    {immersion ? <>
      <button ref={immersionExitRef} type="button" className="reset-button immersion-exit" onClick={exitImmersion}><Icon name="close" /> 몰입 모드 종료</button>
      <p className="immersion-caption">{scenes[scene].caption}</p>
    </> : <>
    <div className="viewer-label"><span className="status-mark" /> 3D 공간 전시</div>
    <div className="viewer-index" aria-hidden="true">FIG. {scenes[scene].number} <span>/</span> INTERIOR</div>
    <div className="viewer-modes">
      <div className="viewer-preset" ref={presetMenuRef} onKeyDown={(event) => {
        if (event.key === 'Escape' && presetsOpen) { event.preventDefault(); setPresetsOpen(false); presetButtonRef.current?.focus(); }
      }}>
        <button ref={presetButtonRef} className="reset-button" type="button" disabled={lost} aria-expanded={presetsOpen} aria-controls={presetMenuId}
          onClick={() => setPresetsOpen(!presetsOpen)}>시점 선택 <Icon name="chevron" /></button>
        <div className="preset-options" id={presetMenuId} hidden={!presetsOpen} role="group" aria-label="카메라 시점">
          {(Object.keys(presetLabels) as CameraPreset[]).map((id) => <button className="reset-button" type="button" key={id} aria-pressed={preset === id}
            onClick={() => { setPresetChoice({ scene, id }); setPicked(null); setReset((value) => value + 1); setPresetsOpen(false); presetButtonRef.current?.focus(); }}>{presetLabels[id]}</button>)}
        </div>
      </div>
      <button ref={immersionButtonRef} className="reset-button" type="button" disabled={lost} onClick={enterImmersion}>몰입 모드</button>
    </div>
    {selection && note && <aside key={selection.id} className="prop-note" aria-labelledby={noteTitleId}>
      <div className="prop-note-heading">
        <div><p className="prop-note-kicker">소품 해설</p><h2 id={noteTitleId}>{selection.label}</h2></div>
        <button type="button" className="reset-button prop-note-close" onClick={closeNote} aria-label="소품 해설 닫기"><Icon name="close" /></button>
      </div>
      <dl aria-live="polite">
        {note.original && <div><dt>원작에서</dt><dd>{note.original}</dd></div>}
        <div><dt>전시의 해석</dt><dd>{softened && note.descriptionSoft ? note.descriptionSoft : note.description}</dd></div>
      </dl>
    </aside>}
    <div className="viewer-tools">
      <div className="viewer-hints"><span title="드래그 회전"><Icon name="rotate" /><span className="viewer-hint-copy">드래그 회전</span></span><span title="휠 확대·축소"><Icon name="mouse" /><span className="viewer-hint-copy">휠 확대·축소</span></span></div>
      <div className="viewer-actions">
        <label className="soft-mode" htmlFor={softModeId} onPointerDown={(event) => event.stopPropagation()} onClick={(event) => event.stopPropagation()}>
          <input id={softModeId} type="checkbox" checked={softened ?? false} disabled={softened === null} onChange={(event) => updateSoftMode(event.currentTarget.checked)} />
          <span>순화된 모습으로 보기</span>
        </label>
      <button type="button" className="reset-button" onClick={resetCamera} disabled={lost}><Icon name="reset" /> 시점 초기화</button>
      </div>
    </div>
    </>}
  </section>;
}
