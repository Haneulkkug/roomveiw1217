export type SceneId = 'before' | 'transformation' | 'isolation';
export type GregorVariant = 'insect' | 'softened';

export const roomObjectDetails = {
  gregor: {
    description: '침실에서 깨어난 그레고르가 달라진 몸으로 방 안을 움직입니다.',
    descriptionSoft: '침실은 그대로지만, 그레고르에게 익숙하던 공간은 낯설어집니다.',
    softApplePosition: [-1.22, .014, -2.675] as [number, number, number],
  },
};

export type Vec3 = [number, number, number];
export const presetLabels = { front: '정면', overhead: '상단', gregor: '그레고르 시점', underSofa: '소파 아래 시점' } as const;
export type CameraPreset = keyof typeof presetLabels;
export type CameraPose = { position: Vec3; target: Vec3; fov: number };

export const floorLevel = .014;
export const furnitureLayout = {
  bed: { position: [2.94, floorLevel, 1.52], size: [1.20, 1.45, 2.44], yaw: Math.PI },
  desk: { position: [1.69, floorLevel, -2.43], size: [1.40, .95, .75], yaw: 0 },
  chair: { position: [1.69, floorLevel, -1.71], size: [.67, 1.36, .60], yaw: 0 },
  wardrobe: { position: [-3.17, floorLevel, -1.95], size: [1.40, 2.58, .75], yaw: Math.PI / 2 },
  dresser: { position: [-2.62, floorLevel, 2.41], size: [1.27, 1.29, .66], yaw: Math.PI },
  nightstand: { position: [2.005, floorLevel, 2.52], size: [.63, .69, .57], yaw: Math.PI },
  rug: { position: [.42, floorLevel, 1.22], size: [2.30, .04, 1.32], yaw: 0 },
  sofa: { position: [-.58, floorLevel, 2.36], size: [2.16, 1.16, .90], yaw: Math.PI },
  clutter: { position: [-2.97, floorLevel, -2.37], size: [.79, .95, 1.25], yaw: Math.PI / 2 },
} satisfies Record<string, { position: Vec3; size: Vec3; yaw: number }>;
export const doorLayout = { openingWidth: 1.13, lintel: 2.62, leafWidth: 1.08, leafHeight: 2.49, hinge: [-.54, 0, .09] as Vec3 };
const underSofaPosition: Vec3 = [furnitureLayout.sofa.position[0], .175, 2.19];
const underSofa: CameraPose = { position: underSofaPosition, target: [-.40, .27, .95], fov: 62 };

export const cameraPresets: Record<SceneId, Record<CameraPreset, CameraPose>> = {
  before: {
    front: { position: [0, 3.6, 12], target: [0, 1.39, -.35], fov: 37 },
    overhead: { position: [0, 13, .75], target: [0, .48, -.24], fov: 40 },
    gregor: { position: [furnitureLayout.bed.position[0], 1.32, 2.21], target: [1.54, 1.20, -.44], fov: 59 },
    underSofa,
  },
  transformation: {
    front: { position: [0, 2.75, 11.1], target: [-.25, 1.27, -.44], fov: 40 },
    overhead: { position: [-.33, 12.8, .84], target: [-.33, .42, -.16], fov: 41 },
    gregor: { position: [-1.03, .38, .90], target: [1.69, 1.44, -2.53], fov: 60 },
    underSofa,
  },
  isolation: {
    front: { position: [0, 3.25, 11.45], target: [-.35, 1.35, -.62], fov: 39 },
    overhead: { position: [-.4, 12.9, .62], target: [-.4, .46, -.28], fov: 40 },
    gregor: { position: [-.89, 1.92, -2.59], target: [-1.21, .82, .68], fov: 61 },
    underSofa,
  },
};

export type RoomObject = 'bed' | 'desk' | 'chair' | 'wardrobe' | 'rug' | 'nightstand' | 'dresser' | 'curtains' | 'gregor' | 'sofa' | 'sofaSheet' | 'blanketDrape' | 'samples' | 'clutter';
type Light = { color: string; intensity: number };
export type RoomEffects = { color: string; beam: number; dust: number; curtains: number; doorDecay: number };
type Scene = {
  sceneId: SceneId;
  number: string;
  title: string;
  caption: string;
  lighting: { sky: Light & { ground: string }; ambient: Light; key: Light; window: Light; windowDirection: Light };
  cameraPosition: Vec3;
  cameraTarget: Vec3;
  cameraFov: number;
  doorAngle: number;
  gregorPose: 'floor' | 'wall';
  gregorRotation: Vec3;
  objectVisibility: Record<RoomObject, boolean>;
  objectPositions: Record<RoomObject, Vec3>;
  atmosphere: { windowColor: string; stageTint: string; groundShadow: number; fog: { color: string; density: number }; doorLight: number; apple: number };
  effects: RoomEffects;
};

export const duration = 1.55;
const room: Record<RoomObject, Vec3> = {
  bed: furnitureLayout.bed.position, desk: furnitureLayout.desk.position, chair: furnitureLayout.chair.position,
  wardrobe: furnitureLayout.wardrobe.position, rug: furnitureLayout.rug.position, nightstand: furnitureLayout.nightstand.position,
  dresser: furnitureLayout.dresser.position, curtains: [1.69, 1.31, 0], gregor: [-1.20, .06, 1.18],
  sofa: furnitureLayout.sofa.position, sofaSheet: furnitureLayout.sofa.position, clutter: furnitureLayout.clutter.position,
  blanketDrape: furnitureLayout.bed.position, samples: [1.35, .965, -2.40],
};
const furnished = { bed: true, desk: true, chair: true, wardrobe: true, rug: true, nightstand: true, dresser: true, curtains: true, gregor: false, sofa: true, sofaSheet: false, blanketDrape: false, samples: true, clutter: false };

export const scenes: Record<SceneId, Scene> = {
  before: {
    sceneId: 'before', number: '01', title: 'BEFORE',
    caption: '외판원 그레고르 잠자의 평범한 침실. 이른 기차를 타야 하는 아침을 앞두고, 방 안의 모든 것이 아직 제자리에 있습니다.',
    lighting: {
      sky: { color: '#fff0d6', ground: '#74604c', intensity: 1.65 }, ambient: { color: '#b8c0ce', intensity: .34 },
      key: { color: '#ffdfb2', intensity: 2.25 }, window: { color: '#e0d1ae', intensity: 8.8 }, windowDirection: { color: '#ffe1b7', intensity: .36 },
    },
    cameraPosition: [8, 6.7, 10.9], cameraTarget: [0, 1.25, 0], cameraFov: 37, gregorPose: 'floor', gregorRotation: [0, 0, 0],
    doorAngle: -Math.PI / 2,
    objectVisibility: furnished, objectPositions: room,
    atmosphere: { windowColor: '#c6c4a4', stageTint: 'transparent', groundShadow: .45, fog: { color: '#6c5540', density: .011 }, doorLight: 0, apple: 0 },
    effects: { color: '#f1c782', beam: .16, dust: 18, curtains: .016, doorDecay: 0 },
  },
  transformation: {
    sceneId: 'transformation', number: '02', title: 'TRANSFORMATION',
    caption: '어느 날 아침, 그레고르 잠자는 낯선 몸으로 눈을 뜹니다. 모든 것이 달라진 아침, 어제와 같은 방을 둘러보세요.',
    lighting: {
      sky: { color: '#b6c8f0', ground: '#65566d', intensity: 1.45 }, ambient: { color: '#9baeda', intensity: .29 },
      key: { color: '#bacbf5', intensity: 1.4 }, window: { color: '#add0ff', intensity: 8.4 }, windowDirection: { color: '#9bcbff', intensity: .63 },
    },
    cameraPosition: [-1.81, .62, 2.48], cameraTarget: [-.58, 1.01, -.17], cameraFov: 67, gregorPose: 'floor', gregorRotation: [0, 0, 0],
    doorAngle: -Math.PI / 2,
    objectVisibility: { ...furnished, gregor: true, blanketDrape: true }, objectPositions: room,
    atmosphere: { windowColor: '#a0b6d1', stageTint: '#7085b226', groundShadow: .35, fog: { color: '#34465e', density: .042 }, doorLight: 0, apple: 0 },
    effects: { color: '#91b7ed', beam: .115, dust: 0, curtains: .01, doorDecay: 0 },
  },
  isolation: {
    sceneId: 'isolation', number: '03', title: 'ISOLATION',
    caption: '가구가 하나씩 빠져나간 방. 닫힌 문 너머로 가족의 목소리가 멀어지고, 벽에 걸린 그림만이 인간이었던 시절을 기억합니다.',
    lighting: {
      sky: { color: '#98b5f1', ground: '#3b416e', intensity: 1.24 }, ambient: { color: '#7c91bf', intensity: .21 },
      key: { color: '#879bd9', intensity: 1.07 }, window: { color: '#7ca6f1', intensity: 3.7 }, windowDirection: { color: '#8fa9e3', intensity: .15 },
    },
    cameraPosition: [6.7, 5.1, 10.85], cameraTarget: [-.44, 1.19, -.37], cameraFov: 39, gregorPose: 'wall', gregorRotation: [0, 0, -.18],
    doorAngle: 0,
    objectVisibility: { ...furnished, desk: false, wardrobe: false, rug: false, nightstand: false, dresser: false, curtains: false, gregor: true, samples: false, sofaSheet: true, clutter: true },
    objectPositions: { ...room, chair: [1.69, floorLevel, -2.42], gregor: [-1.22, 1.74, -2.79] },
    atmosphere: { windowColor: '#5b6e97', stageTint: '#283d822b', groundShadow: .51, fog: { color: '#202d49', density: .026 }, doorLight: 1, apple: 1 },
    effects: { color: '#8da7df', beam: .045, dust: 4, curtains: 0, doorDecay: .26 },
  },
};
