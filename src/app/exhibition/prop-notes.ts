import type { RoomPropId } from './bedroom';
import type { SceneId } from './scenes';

type Note = {
  original?: string;
  description: string;
  descriptionSoft?: string;
};

type PropNotes = { default: Note; scenes?: Partial<Record<SceneId, Note>> };

export const propNotes: Record<Exclude<RoomPropId, 'lamp' | 'cup' | 'curtains'>, PropNotes> = {
  bed: {
    default: { original: '그레고르는 자기 침대에서 전과 다른 몸으로 깨어납니다.', description: '아무것도 바뀌지 않은 것처럼 보이는 침대에서, 가장 큰 변화가 시작됩니다.' },
    scenes: { transformation: { original: '그레고르는 늘 하던 대로 오른쪽으로 돌아누우려 하지만 뜻대로 되지 않습니다.', description: '낮은 시점에서 보이는 침대는 평범한 가구가 아니라, 벗어나기 어려운 첫 번째 장애물입니다.' } },
  },
  wardrobe: { default: { description: '전시의 옷장은 출근을 준비하던 일상의 흔적입니다. 옷장의 구체적인 형태와 위치는 전시가 구성했습니다.' } },
  dresser: { default: { original: '그레테와 어머니는 서랍장과 실톱과 공구가 든 궤를 치웁니다.', description: '전시는 두 가구를 실톱과 공구가 든 서랍장 하나로 표현합니다.' } },
  desk: { default: { original: '그레고르가 오래 써 온 책상은 치워질 위기에 놓입니다.', description: 'SCENE 03에서 책상이 보이지 않는 것은 전시 연출입니다.' } },
  chair: { default: { original: '그레고르는 의자에 기대어 몸을 지탱하고, 의자를 밀며 문 쪽으로 갑니다.', description: '앉는 데 쓰던 물건이 몸을 일으키고 옮기는 도구가 됩니다.' }, scenes: { isolation: { original: '그레테는 그레고르가 쓰던 의자를 창가에 다시 가져다 놓습니다.', description: '의자가 남아 있던 자리에서 창밖을 바라보던 시간을 떠올릴 수 있습니다.' } } },
  nightstand: { default: { description: '전시가 더한 작은 협탁과 컵입니다. 손을 뻗으면 닿던 거리는 몸이 달라진 뒤 더 이상 당연하지 않습니다.' } },
  window: {
    default: { original: '변신한 아침, 그레고르는 창유리에 떨어지는 빗소리를 듣습니다.', description: '전시의 빛은 장면마다 바뀌지만 창은 같은 자리에 있습니다.' },
    scenes: { isolation: { original: '그레고르는 창밖을 바라보지만 예전처럼 멀리 볼 수 없습니다.', description: '푸른 창빛은 밖이 여전히 존재하지만 더는 닿을 수 없다는 감각을 남깁니다.' } },
  },
  door: {
    default: { original: '가족과 지배인은 닫힌 문 너머에서 그레고르에게 말을 겁니다.', description: '문 하나를 사이에 두고 그레고르의 말은 가족에게 통하지 않기 시작합니다.' },
    scenes: { isolation: { original: '후반부에 그레고르는 거실 문이 열리는 저녁을 기다리며 가족의 대화를 듣습니다.', description: '전시는 문을 닫고 틈에만 빛을 남겨, 가까이 있지만 함께할 수 없는 거실을 나타냅니다.' } },
  },
  portrait: {
    default: { original: '그레고르는 잡지에서 오린 모피 차림 여성의 그림을 금박 액자에 넣었습니다.', description: '가족이나 직장이 아니라 그레고르 자신이 골라 간직한 그림입니다.' },
    scenes: { isolation: { original: '가구를 치우는 동안 그레고르는 액자 유리에 몸을 밀착해 그림을 지키려 합니다.', description: '빈 벽에 남은 액자는 그가 마음대로 고를 수 있었던 삶의 작은 흔적입니다.' } },
  },
  rug: { default: { original: '그레고르가 침대에서 떨어질 때 카펫이 충격과 소리를 누그러뜨립니다.', description: '전시에서는 카펫이 사라진 뒤 드러나는 맨바닥으로 방의 변화를 보여 줍니다.' } },
  samples: { default: { original: '소설 첫머리에서 외판원인 그레고르의 탁자 위에는 직물 견본들이 펼쳐져 있습니다.', description: '책상 위에 그가 하던 일의 흔적이 남아 있습니다.' } },
  sofa: { default: { original: '그레고르는 소파 밑으로 숨어듭니다.', description: '전시에서는 같은 소파를 세 장면에 남겨 둡니다.' } },
  sofaSheet: { default: { original: '그레고르는 소파에 시트를 덮어 몸을 가립니다.', description: '흰 시트 아래로 숨을 자리는 여전히 남아 있습니다.' } },
  blanketDrape: { default: { original: '변신한 아침, 이불은 그레고르의 몸에서 미끄러져 내리려 합니다.', description: '전시는 이불 한쪽이 침대 밖으로 흘러내린 상태를 보여 줍니다.' } },
  clutter: { default: { original: '하숙인이 들어온 뒤 그레고르의 방에 여러 살림과 부엌 쓰레기통이 쌓입니다.', description: '전시에서는 상자, 통, 천으로 덮인 짐을 방 한쪽에 모았습니다.' } },
  apple: { default: { original: '아버지가 던진 사과는 그레고르에게 오래가는 부상을 남깁니다.', description: '가족의 식탁에서 온 과일이 그레고르를 가족에게서 멀어지게 하는 물건이 됩니다.', descriptionSoft: '순화 모드에서는 사과를 벽 아래에 두고, 가족 사이에 벌어진 일을 물건 하나로 암시합니다.' } },
  gregor: {
    default: { original: '외판원 그레고르 잠자는 어느 날 아침 낯선 몸으로 눈을 뜹니다.', description: '몸은 달라졌지만 그는 여전히 출근과 가족의 생계를 걱정합니다.', descriptionSoft: '순화된 형태는 외형보다, 익숙한 침실이 낯설어지는 경험에 시선을 둡니다.' },
    scenes: { isolation: { original: '그레고르가 그림을 지키는 일과 사과로 다치는 일은 원작에서 서로 다른 순간입니다.', description: '전시는 두 사건을 한 장면에 겹쳐 놓아, 끝까지 지키려 한 것과 그를 방 안에 가둔 일을 함께 보여 줍니다.', descriptionSoft: '전시는 그레고르를 설명하기보다, 벽의 그림과 바닥의 사과 사이에 남은 거리를 보여 줍니다.' } },
  },
};

export function getPropNote(id: RoomPropId, scene: SceneId) {
  if (id === 'lamp' || id === 'cup' || id === 'curtains' || (id === 'apple' && scene !== 'isolation')) return null;
  const note = propNotes[id];
  return note.scenes?.[scene] ?? note.default;
}
