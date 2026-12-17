import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef, type ComponentType } from 'react';
import { type Group, type MeshStandardMaterial, type Texture, type Vector3, Shape, ExtrudeGeometry, DataTexture, PlaneGeometry, DoubleSide, SRGBColorSpace, TextureLoader } from 'three';
import { surface } from './materials';
import { exhibitionAsset } from './asset-path';
import { Gregor } from './gregor';
import { ModelSlot } from './model-slot';
import { doorLayout, furnitureLayout, scenes, roomObjectDetails, type GregorVariant } from './scenes';

const initial = scenes.before.objectPositions;

type Vec = [number, number, number];
const oak = '#57331f';
const trim = '#754a2d';
const dark = '#382519';
const brass = '#bb935a';
const plaster = '#77745c';
const width = 7.4;
const depth = 5.8;
const height = 3.35;
const north = -depth / 2;
const west = -width / 2;
export const roomLimits = { halfWidth: width / 2 + .24, halfDepth: depth / 2 + .24, top: height + .21, floor: .16 };

export const interiorLimits = { halfWidth: width / 2 - .28, halfDepth: depth / 2 - .28, top: height - .28, floor: roomLimits.floor };
export type BedroomView = { target: Vector3 };

export function isInsideRoom(eye: Vector3) {
  return Math.abs(eye.x) < -west && Math.abs(eye.z) < -north && eye.y < height;
}

function crossesWall(eye: Vector3, target: Vector3, axis: 'x' | 'z', edge: number) {
  const other = axis === 'x' ? 'z' : 'x';
  const extent = axis === 'x' ? depth / 2 : width / 2;
  const toward = target[axis] - eye[axis];
  if (Math.abs(toward) < 1e-6) return false;
  const fraction = (edge - eye[axis]) / toward;
  if (fraction <= 0 || fraction >= 1) return false;
  const across = eye[other] + (target[other] - eye[other]) * fraction;
  const level = eye.y + (target.y - eye.y) * fraction;
  return Math.abs(across) <= extent + .075 && level >= 0 && level <= height;
}

function Block({ at, size, color, map, rotation, cast = true }: { at: Vec; size: Vec; color: string; map?: Texture; rotation?: Vec; cast?: boolean }) {
  return <mesh position={at} rotation={rotation} castShadow={cast} receiveShadow>
    <boxGeometry args={size} /><meshStandardMaterial color={color} map={map} roughness={.85} />
  </mesh>;
}

function SoftBlock({ at, size, radius, color, map }: { at: Vec; size: Vec; radius: number; color: string; map: Texture }) {
  const geometry = useMemo(() => {
    const [wide, tall, deep] = size;
    const left = -wide / 2 + radius, right = wide / 2 - radius;
    const bottom = -tall / 2 + radius, top = tall / 2 - radius;
    const shape = new Shape();
    shape.moveTo(left, bottom); shape.lineTo(right, bottom); shape.lineTo(right, top); shape.lineTo(left, top); shape.closePath();
    const mesh = new ExtrudeGeometry(shape, { depth: deep - radius * 2, bevelThickness: radius, bevelSize: radius, bevelEnabled: true, bevelSegments: 4, steps: 1 });
    mesh.center();
    return mesh;
  }, [size, radius]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh position={at} geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={color} map={map} roughness={1} /></mesh>;
}

function Post({ at, height: length, radius, color }: { at: Vec; height: number; radius: number; color: string }) {
  return <mesh position={at} castShadow receiveShadow><cylinderGeometry args={[radius * .8, radius, length, 12]} /><meshStandardMaterial color={color} roughness={.62} /></mesh>;
}

function Knob({ at }: { at: Vec }) {
  return <mesh position={at} castShadow><sphereGeometry args={[.046, 10, 8]} /><meshStandardMaterial color={brass} metalness={.5} roughness={.36} /></mesh>;
}

function Bed({ wood, cloth }: { wood: Texture; cloth: Texture }) {
  return <>
    <Block at={[0,.41,0]} size={[1.94,.29,2.95]} color={oak} map={wood} />
    <Block at={[0,1.04,-1.42]} size={[1.83,.73,.12]} color={oak} map={wood} />
    <Block at={[0,1.1,-1.35]} size={[1.56,.42,.045]} color={trim} map={wood} />
    <Block at={[0,1.42,-1.42]} size={[2.04,.11,.21]} color={dark} map={wood} />
    <Block at={[0,.64,1.44]} size={[1.9,.41,.13]} color={oak} map={wood} />
    <Block at={[0,.87,1.44]} size={[2.02,.094,.19]} color={trim} map={wood} />
    {[-.91,.91].map((x) => [-1.41,1.41].map((z) => <group key={`${x}/${z}`}>
      <Block at={[x,z < 0 ? .72 : .45,z]} size={[.14,z < 0 ? 1.44 : .9,.14]} color={dark} map={wood} />
      <Post at={[x,z < 0 ? 1.49 : .93,z]} height={.09} radius={.086} color={oak} />
    </group>))}
    <SoftBlock at={[0,.67,-.025]} size={[1.86,.28,2.73]} radius={.086} color="#ada28b" map={cloth} />
    <SoftBlock at={[0,.88,-.91]} size={[1.47,.25,.63]} radius={.098} color="#c7ba9f" map={cloth} />
    <SoftBlock at={[-.01,.825,.43]} size={[1.92,.17,1.85]} radius={.064} color="#766554" map={cloth} />
    <SoftBlock at={[-.01,.893,-.43]} size={[1.92,.15,.29]} radius={.058} color="#a39379" map={cloth} />
    <Block at={[-.95,.724,.47]} size={[.04,.21,1.66]} color="#685748" map={cloth} />
    <Block at={[.94,.738,.47]} size={[.04,.18,1.67]} color="#685748" map={cloth} />
    {[.75,.85,.94].map((z) => <Block key={z} at={[0,.912,z]} size={[1.77,.009,.024]} color="#a08e71" cast={false} />)}
  </>;
}

function Desk({ wood }: PropSurfaces) {
  return <>
    <Block at={[0,1.02,0]} size={[2.02,.125,.85]} color={trim} map={wood} />
    <Block at={[0,.885,-.07]} size={[1.87,.19,.66]} color={oak} map={wood} />
    {[-.63,0,.63].map((x) => <group key={x}>
      <Block at={[x,.889,.29]} size={[.59,.151,.075]} color={trim} map={wood} />
      <Knob at={[x,.89,.35]} />
    </group>)}
    {[-.86,.86].map((x) => [-.28,.28].map((z) => <Post key={`${x}/${z}`} at={[x,.44,z]} height={.87} radius={.074} color={oak} />))}
    <Block at={[0,.28,-.285]} size={[1.64,.064,.07]} color={dark} map={wood} />
  </>;
}

function Samples({ cloth }: PropSurfaces) {
  return <>
    {['#765044','#a59167','#566459','#637982','#9f8155'].map((color, index) => <group key={color} position={[(index-2)*.105,index*.005,(index%2)*.055]} rotation={[0,(index-2)*.11,0]}>
      <Block at={[0,.01,0]} size={[.20,.018,.25]} color={color} map={cloth} />
      {[-.075,0,.075].map((stripe) => <Block key={stripe} at={[stripe,.020,0]} size={[.004,.003,.225]} color={index%2 ? '#c2a978' : '#86775b'} cast={false} />)}
    </group>)}
  </>;
}

function Sofa({ wood, cloth }: PropSurfaces) {
  return <>
    {[-.92,.92].map((side) => [-.32,.32].map((depth) => <Post key={`${side}/${depth}`} at={[side,.14,depth]} height={.28} radius={.055} color={dark} />))}
    <Block at={[0,.33,0]} size={[2.13,.12,.86]} color={oak} map={wood} />
    <SoftBlock at={[0,.87,-.32]} size={[2.10,.58,.26]} radius={.064} color="#644b43" map={cloth} />
    {[-.51,.51].map((side) => <SoftBlock key={side} at={[side,.49,.04]} size={[1.01,.20,.79]} radius={.07} color="#75574a" map={cloth} />)}
    {[-.964,.964].map((side) => <SoftBlock key={side} at={[side,.66,.013]} size={[.232,.40,.874]} radius={.07} color="#684c42" map={cloth} />)}
    <Block at={[0,.345,.438]} size={[1.83,.030,.024]} color="#87604a" map={wood} />
  </>;
}

function DrapedFabric({ cloth, sheet = false }: { cloth: Texture; sheet?: boolean }) {
  const geometry = useMemo(() => {
    const mesh = new PlaneGeometry(1,1,30,22);
    const positions = mesh.attributes.position;
    for (let index = 0; index < positions.count; index++) {
      const spread = positions.getX(index) + .5;
      const fall = .5 - positions.getY(index);
      const ripple = Math.sin(spread * 32 + fall * 3);
      if (sheet) {
        const y = fall < .19 ? .70 + fall * 2.57 : fall < .45 ? 1.188 - (fall-.19)*2.235 : .607 - Math.max(0,fall-.82) * (.92 + spread * .53);
        const z = fall < .19 ? -.470 + fall * .09 : fall < .45 ? -.453 + (fall-.19)*.98 : -.198 + (fall-.45)*1.177;
        positions.setXYZ(index, (spread-.5)*1.72 + .035, y + .012*ripple, z + (fall < .19 ? .008 : .018)*ripple);
      } else {
        const edge = Math.min(fall / .39, 1);
        const hang = Math.max(0,(fall-.39)/.61);
        positions.setXYZ(index, .12 + .445 * edge + .022 * ripple * hang, .871 - hang * (.57+.22*Math.sin(spread*Math.PI)) + .025*ripple, -.11 + spread * 1.12 + .078*hang);
      }
    }
    mesh.computeVertexNormals();
    return mesh;
  }, [sheet]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial color={sheet ? '#e8e0cd' : '#8b7863'} map={cloth} side={DoubleSide} roughness={1} /></mesh>;
}

function SofaSheet({ cloth }: PropSurfaces) { return <DrapedFabric cloth={cloth} sheet />; }
function BlanketDrape({ cloth }: PropSurfaces) { return <DrapedFabric cloth={cloth} />; }

function Clutter({ wood, cloth }: PropSurfaces) {
  return <>
    <Block at={[.015,.20,-.29]} size={[.75,.40,.65]} color="#694732" map={wood} />
    <Block at={[.015,.401,-.29]} size={[.79,.065,.67]} color="#805b3f" map={wood} />
    <SoftBlock at={[.015,.63,-.29]} size={[.74,.41,.61]} radius={.076} color="#746c54" map={cloth} />
    <SoftBlock at={[-.17,.84,-.27]} size={[.38,.22,.43]} radius={.07} color="#82765b" map={cloth} />
    <mesh position={[.07,.31,.361]} castShadow receiveShadow><cylinderGeometry args={[.252,.192,.62,16]} /><meshStandardMaterial color="#53574f" roughness={.77} /></mesh>
    <mesh position={[.07,.624,.361]} castShadow><cylinderGeometry args={[.262,.262,.035,16]} /><meshStandardMaterial color="#77786b" roughness={.73} /></mesh>
    <Block at={[.07,.659,.361]} size={[.14,.044,.039]} color="#424339" />
  </>;
}

function Lamp() {
  return <>
      <Post at={[0,.026,0]} height={.052} radius={.14} color={brass} />
      <Post at={[0,.21,0]} height={.38} radius={.028} color={brass} />
      <mesh position={[0,.438,0]} castShadow><cylinderGeometry args={[.102,.22,.22,24,1,true]} /><meshStandardMaterial color="#b29b70" side={2} roughness={1} /></mesh>
  </>;
}

function Chair({ wood }: { wood: Texture }) {
  return <>
    <Block at={[0,.57,0]} size={[.67,.105,.58]} color={trim} map={wood} />
    {[-.265,.265].map((x) => [-.223,.23].map((z) => <Block key={`${x}/${z}`} at={[x,.285,z]} size={[.067,.57,.067]} color={oak} map={wood} />))}
    {[-.276,.276].map((x) => <Block key={x} at={[x,.91,.248]} size={[.076,.78,.072]} color={oak} map={wood} rotation={[.07,0,0]} />)}
    <Block at={[0,1.29,.273]} size={[.64,.146,.071]} color={trim} map={wood} />
    {[-.143,0,.143].map((x) => <Block key={x} at={[x,.972,.254]} size={[.055,.48,.049]} color={oak} map={wood} />)}
    <Block at={[0,.26,.23]} size={[.57,.066,.05]} color={oak} map={wood} />
  </>;
}

function Wardrobe({ wood }: { wood: Texture }) {
  return <>
    <Block at={[0,1.42,0]} size={[1.48,2.53,.69]} color={dark} map={wood} />
    <Block at={[0,.21,.04]} size={[1.56,.17,.78]} color={oak} map={wood} />
    <Block at={[0,2.71,.012]} size={[1.62,.16,.82]} color={trim} map={wood} />
    <Block at={[0,2.82,.012]} size={[1.51,.075,.76]} color={oak} map={wood} />
    {[-.35,.35].map((x) => <group key={x}>
      <Block at={[x,1.5,.37]} size={[.672,2.2,.09]} color={oak} map={wood} />
      {[.74,1.74].map((y) => <group key={y}>
        <Block at={[x,y,.423]} size={[.51,y < 1 ? .58 : 1.16,.047]} color={trim} map={wood} />
        <Block at={[x,y,.452]} size={[.41,y < 1 ? .47 : 1.05,.018]} color={oak} map={wood} />
      </group>)}
      <Knob at={[x*.42,1.39,.469]} />
    </group>)}
    {[-.63,.63].map((x) => <Block key={x} at={[x,.099,.27]} size={[.139,.198,.14]} color={dark} map={wood} />)}
  </>;
}

function Dresser({ wood }: PropSurfaces) {
  return <>
    <Block at={[0,.65,0]} size={[1.15,1.13,.51]} color={oak} map={wood} />
    <Block at={[0,1.25,.02]} size={[1.27,.085,.62]} color={trim} map={wood} />
    <Block at={[0,.14,.03]} size={[1.21,.12,.59]} color={dark} map={wood} />
    {[-.49,.49].map((side) => [-.19,.19].map((depth) => <Block key={`${side}/${depth}`} at={[side,.055,depth]} size={[.11,.11,.12]} color={dark} map={wood} />))}
    {[.35,.68,1.01].map((level) => <group key={level}>
      <Block at={[0,level,.267]} size={[1.06,.285,.061]} color={trim} map={wood} />
      <Block at={[0,level,.301]} size={[.93,.2,.018]} color={oak} map={wood} />
      <Knob at={[-.265,level,.326]} /><Knob at={[.265,level,.326]} />
    </group>)}
  </>;
}

function Curtains({ cloth }: PropSurfaces) {
  const panel = useMemo(() => {
    const geometry = new PlaneGeometry(1, 1, 32, 16);
    const positions = geometry.attributes.position;
    for (let index = 0; index < positions.count; index++) {
      const across = positions.getX(index) + .5;
      const down = .5 - positions.getY(index);
      positions.setXYZ(index,
        (across - .5) * (.51 - .10 * Math.sin(down * Math.PI)) + down * .045,
        1.79 - down * (1.91 + .044 * Math.cos(across * Math.PI * 8)),
        .063 * Math.cos(across * Math.PI * 8) * (.8 + down * .2));
    }
    geometry.computeVertexNormals();
    return geometry;
  }, []);
  useEffect(() => () => panel.dispose(), [panel]);
  return <>
    <mesh position={[0,1.835,.283]} rotation={[0,0,Math.PI / 2]} castShadow>
      <cylinderGeometry args={[.026,.026,2.54,12]} /><meshStandardMaterial color={dark} roughness={.7} />
    </mesh>
    {[-1.24,1.24].map((side) => <Knob key={side} at={[side,1.835,.283]} />)}
    {[-.94,.94].map((side) => <group key={side} name={side < 0 ? 'curtain-left-sway' : 'curtain-right-sway'} position={[side,1.79,.283]}>
      <mesh position={[0,-1.79,0]} scale={[side < 0 ? -1 : 1,1,1]} geometry={panel} castShadow receiveShadow>
        <meshStandardMaterial color="#745747" map={cloth} roughness={1} side={DoubleSide} />
      </mesh>
    </group>)}
  </>;
}

function Wall({ length, paper, opening, ...surfaces }: PropSurfaces & { length: number; paper: Texture; opening?: 'window' | 'door' }) {
  const { wood } = surfaces;
  const openingX = opening === 'window' ? 1.69 : 0;
  const openingWidth = opening === 'window' ? 1.78 : doorLayout.openingWidth;
  const sill = opening === 'window' ? 1.31 : 0;
  const lintel = opening === 'window' ? 2.92 : doorLayout.lintel;
  const left = openingX - openingWidth / 2, right = openingX + openingWidth / 2;
  const baseboard = (from: number, to: number) => <Block at={[(from + to)/2,.107,.103]} size={[to-from,.214,.09]} color={dark} map={wood} />;
  const slab = (from: number, to: number, base: number, top: number) => <Block at={[(from+to)/2,(base+top)/2,0]} size={[to-from,top-base,.15]} color={plaster} map={paper} cast={false} />;
  return <>
    {opening ? <>
      {slab(-length/2,left,0,height)}{slab(right,length/2,0,height)}{slab(left,right,lintel,height)}
      {sill > 0 && slab(left,right,0,sill)}
    </> : slab(-length/2,length/2,0,height)}
    {opening === 'door' ? <>{baseboard(-length/2,left)}{baseboard(right,length/2)}</> : baseboard(-length/2,length/2)}
    <Block at={[0,height-.04,.033]} size={[length,.079,.228]} color="#99896d" />
    {opening === 'window' && <><RoomProp id="window" {...surfaces} /><RoomProp id="curtains" {...surfaces} /></>}
    {opening === 'door' && <RoomProp id="door" {...surfaces} />}
  </>;
}

function Window({ wood }: PropSurfaces) {
  return <>
    <Block at={[0,.003,.145]} size={[2.06,.102,.435]} color="#856847" map={wood} />
    <Block at={[0,1.61,.036]} size={[1.94,.113,.233]} color={oak} map={wood} />
    {[-.89,.89].map((x) => <Block key={x} at={[x,.805,.037]} size={[.127,1.62,.235]} color={oak} map={wood} />)}
    <Block at={[0,.805,.008]} size={[.082,1.57,.125]} color={oak} map={wood} />
    <Block at={[0,.95,.011]} size={[1.73,.07,.13]} color={oak} map={wood} />
    <Block at={[0,.62,.008]} size={[1.73,.051,.12]} color="#846649" map={wood} />
    <Knob at={[.08,.649,.093]} />
  </>;
}

function WindowGlass() {
  return <mesh name="windowGlass" position={[0,.805,-.063]}><planeGeometry args={[1.77,1.606]} /><meshBasicMaterial color="#c6c4a4" side={2} /></mesh>;
}

function Door({ wood }: { wood: Texture }) {
  return <>
    <Block at={[0,.043 + doorLayout.leafHeight / 2,.06]} size={[doorLayout.leafWidth,doorLayout.leafHeight,.075]} color={oak} map={wood} />
    {[.59,1.64].map((level) => <group key={level}>
      <Block at={[0,level,.122]} size={[.76,level > 1 ? 1.12 : .74,.035]} color={trim} map={wood} />
      <Block at={[0,level,.149]} size={[.61,level > 1 ? .951 : .59,.026]} color={oak} map={wood} />
    </group>)}
    <Block at={[.445,1.135,.129]} size={[.09,.213,.05]} color="#7e6645" />
    <Knob at={[.445,1.18,.183]} />
  </>;
}

function DoorFrame({ wood }: { wood: Texture }) {
  return <>
    {[-.6225,.6225].map((side) => <Block key={side} at={[side,doorLayout.lintel / 2,.11]} size={[.115,doorLayout.lintel,.176]} color={dark} map={wood} />)}
    <Block at={[0,doorLayout.lintel,.11]} size={[1.36,.142,.186]} color={dark} map={wood} />
    {[.38,1.30,2.20].map((level) => <Post key={level} at={[doorLayout.hinge[0],level,doorLayout.hinge[2]]} height={.09} radius={.022} color={brass} />)}
  </>;
}

function DoorLight() {
  const alpha = useMemo(() => {
    const width = 48, height = 32;
    const pixels = new Uint8Array(width * height * 4);
    for (let row = 0; row < height; row++) for (let column = 0; column < width; column++) {
      const along = row / (height - 1);
      const across = Math.abs(column / (width - 1) * 2 - 1);
      const edge = Math.max(0, Math.min(1, (1 - across) / (.08 + (1 - along)*.66)));
      pixels[(row * width + column) * 4 + 1] = 255 * edge * along ** 3;
    }
    const texture = new DataTexture(pixels, width, height);
    texture.needsUpdate = true;
    return texture;
  }, []);
  useEffect(() => () => alpha.dispose(), [alpha]);
  return <>
    <mesh name="doorLightSlit" position={[0,.03,.104]} visible={false}>
      <planeGeometry args={[1.01,.023]} /><meshBasicMaterial color="#ffc080" transparent opacity={0} depthWrite={false} />
    </mesh>
    <mesh name="doorLightSpill" position={[0,.018,.421]} rotation={[-Math.PI/2,0,0]} visible={false}>
      <planeGeometry args={[1.03,.65]} /><meshBasicMaterial color="#ed9c54" alphaMap={alpha} transparent opacity={0} depthWrite={false} polygonOffset polygonOffsetFactor={-1} />
    </mesh>
  </>;
}

function Portrait({ wood, cloth }: PropSurfaces) {
  const material = useRef<MeshStandardMaterial>(null);
  const { gl, invalidate } = useThree();
  useEffect(() => {
    const paper = material.current;
    if (!paper) return;
    let active = true;
    const image = new TextureLoader().load(exhibitionAsset('/fur-portrait.webp'), (loaded) => {
      if (!active) return;
      loaded.colorSpace = SRGBColorSpace;
      loaded.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
      paper.map = loaded;
      paper.needsUpdate = true;
      invalidate();
    });
    return () => {
      active = false;
      paper.map = null;
      paper.needsUpdate = true;
      image.dispose();
    };
  }, [gl, invalidate]);

  const moldings = [
    { inset: 0, edge: .014, depth: .042, color: '#a77c3b' },
    { inset: .012, edge: .030, depth: .050, color: '#bd9454' },
    { inset: .033, edge: .015, depth: .055, color: '#79552b' },
    { inset: .041, edge: .012, depth: .061, color: '#d6b473' },
  ];
  return <>
    <Block at={[0,0,0]} size={[.62,.76,.07]} color="#624829" map={wood} />
    {moldings.map(({ inset, edge, depth, color }) => {
      const width = .62 - 2 * inset, height = .76 - 2 * inset;
      return <group key={inset} position={[0,0,depth]}>
        {[-1,1].map((side) => <group key={side}>
          <Block at={[0,side * (height-edge)/2,0]} size={[width,edge,.030]} color={color} map={wood} />
          <Block at={[side * (width-edge)/2,0,0]} size={[edge,height-2*edge,.030]} color={color} map={wood} />
        </group>)}
      </group>;
    })}
    <Block at={[0,0,.045]} size={[.53,.67,.020]} color="#833548" map={cloth} />
    <Block at={[0,0,.056]} size={[.371,.476,.012]} color="#c9a46b" />
    <Block at={[0,0,.060]} size={[.352,.457,.012]} color="#dfd2b4" />
    <mesh position={[0,0,.067]} receiveShadow>
      <planeGeometry args={[.318,.4074]} />
      <meshStandardMaterial ref={material} color="#f1ead9" emissive="#9c8871" emissiveIntensity={.11} roughness={1} />
    </mesh>
  </>;
}

function Rug({ rug }: PropSurfaces) {
  return <>
    <Block at={[0,0,0]} size={[3.56,.042,2.99]} color="#fff0d4" map={rug} cast={false} />
    {Array.from({ length: 29 }, (_, index) => [-1.527,1.527].map((edge) => <Block key={`${index}/${edge}`} at={[-1.7+index*.121,-.012,edge]} size={[.024,.01,.13]} color={index % 3 ? '#92765a' : '#a78a67'} cast={false} />))}
  </>;
}

function Nightstand({ wood }: PropSurfaces) {
  return <>
    <Block at={[0,.65,0]} size={[.63,.094,.55]} color={trim} map={wood} />
    <Block at={[0,.525,0]} size={[.55,.176,.47]} color={oak} map={wood} />
    <Knob at={[0,.539,.247]} />
    {[-.229,.229].map((side) => [-.178,.178].map((depth) => <Post key={`${side}/${depth}`} at={[side,.229,depth]} height={.449} radius={.045} color={oak} />))}
  </>;
}

function Cup() {
  return <mesh castShadow><cylinderGeometry args={[.075,.097,.13,16]} /><meshStandardMaterial color="#9a886c" roughness={.5} /></mesh>;
}

function Apple({ cloth }: PropSurfaces) {
  return <>
    <mesh castShadow receiveShadow>
      <sphereGeometry args={[1,16,10]} /><meshStandardMaterial color="#995140" map={cloth} roughness={.86} emissive="#4e2320" emissiveIntensity={.24} />
    </mesh>
    <mesh position={[.04,1.02,.03]} rotation={[0,0,-.22]}>
      <cylinderGeometry args={[.08,.12,.43,7]} /><meshStandardMaterial color="#624137" roughness={1} />
    </mesh>
  </>;
}

type PropSurfaces = { wood: Texture; cloth: Texture; rug: Texture; variant: GregorVariant };
type PropDefinition = {
  label: string;
  Fallback: ComponentType<PropSurfaces>;
  modelPath: string | null;
  softModelPath?: string | null;
  modelYaw?: number;
  softModelYaw?: number;
  position: Vec;
  rotation: Vec;
  scale: Vec;
  clickable: boolean;
  initiallyVisible: boolean;
};

function defineProp(label: string, Fallback: ComponentType<PropSurfaces>, position: Vec, options: Partial<Omit<PropDefinition, 'label' | 'Fallback' | 'position'>> = {}): PropDefinition {
  return { label, Fallback, position, modelPath: null, rotation: [0,0,0], scale: [1,1,1], clickable: true, initiallyVisible: true, ...options };
}

export const roomProps = {
  bed: defineProp('침대', Bed, initial.bed, { rotation: [0,furnitureLayout.bed.yaw,0] }),
  desk: defineProp('책상', Desk, initial.desk),
  chair: defineProp('의자', Chair, initial.chair),
  wardrobe: defineProp('옷장', Wardrobe, initial.wardrobe, { rotation: [0,furnitureLayout.wardrobe.yaw,0] }),
  dresser: defineProp('실톱과 공구가 든 서랍장', Dresser, initial.dresser, { rotation: [0,furnitureLayout.dresser.yaw,0] }),
  rug: defineProp('카펫', Rug, initial.rug),
  nightstand: defineProp('협탁', Nightstand, initial.nightstand, { rotation: [0,furnitureLayout.nightstand.yaw,0] }),
  cup: defineProp('컵', Cup, [-.08,.763,.045], { clickable: false }),
  samples: defineProp('직물 견본', Samples, initial.samples),
  sofa: defineProp('소파', Sofa, initial.sofa, { rotation: [0,furnitureLayout.sofa.yaw,0] }),
  sofaSheet: defineProp('소파 위 흰 시트', SofaSheet, initial.sofaSheet, { rotation: [0,furnitureLayout.sofa.yaw,0], initiallyVisible: false }),
  blanketDrape: defineProp('흘러내린 이불', BlanketDrape, initial.blanketDrape, { rotation: [0,furnitureLayout.bed.yaw,0], initiallyVisible: false }),
  clutter: defineProp('잡동사니 더미', Clutter, initial.clutter, { rotation: [0,furnitureLayout.clutter.yaw,0], initiallyVisible: false }),
  lamp: defineProp('스탠드', Lamp, [.65,1.0825,.20], { clickable: false }),
  window: defineProp('창문', Window, initial.curtains),
  curtains: defineProp('커튼', Curtains, initial.curtains, { clickable: false }),
  door: defineProp('문', Door, [0,0,0]),
  portrait: defineProp('금박 액자', Portrait, [-1.76,2.38,.105]),
  apple: defineProp('사과', Apple, roomObjectDetails.gregor.softApplePosition, { scale: [.061,.067,.059], initiallyVisible: false }),
  gregor: defineProp('그레고르', Gregor, initial.gregor, { softModelPath: null, initiallyVisible: false }),
};
export type RoomPropId = keyof typeof roomProps;

const authoredFurnitureBounds: Partial<Record<keyof typeof furnitureLayout, { size: Vec; base: Vec }>> = {
  bed: { size: [2.04,1.535,3.06], base: [0,0,.005] },
  desk: { size: [2.02,1.0775,.85], base: [0,.005,0] },
  chair: { size: [.67,1.363,.5985], base: [0,0,.00925] },
  wardrobe: { size: [1.62,2.8575,.913], base: [0,0,.0585] },
  dresser: { size: [1.27,1.2925,.662], base: [0,0,.041] },
  rug: { size: [3.56,.042,3.184], base: [0,-.021,0] },
  nightstand: { size: [.63,.6925,.568], base: [0,.0045,.009] },
};

function RoomProp({ id, ...surfaces }: PropSurfaces & { id: RoomPropId }) {
  const { Fallback, position, rotation, scale, initiallyVisible, modelPath, softModelPath, modelYaw, softModelYaw } = roomProps[id];
  if (id === 'door') return <group position={position}>
    <DoorFrame {...surfaces} />
    <group name="door-hinge" position={doorLayout.hinge} rotation={[0,scenes.before.doorAngle,0]}>
      <group name="door" position={[-doorLayout.hinge[0],0,-doorLayout.hinge[2]]}>
        <ModelSlot path={modelPath} yaw={modelYaw}><Fallback {...surfaces} /></ModelSlot>
      </group>
    </group>
    <DoorLight />
  </group>;
  const layout = id in furnitureLayout ? furnitureLayout[id as keyof typeof furnitureLayout] : null;
  const authored = id in authoredFurnitureBounds ? authoredFurnitureBounds[id as keyof typeof authoredFurnitureBounds] : null;
  const sizing = layout && authored ? layout.size.map((dimension, axis) => dimension / authored.size[axis]) as Vec : scale;
  const offset = authored ? authored.base.map((axis, index) => -axis * sizing[index]) as Vec : [0,0,0] as Vec;
  return <group name={id} position={position} rotation={rotation} scale={scale} visible={initiallyVisible}>
    {id === 'gregor'
      ? <Gregor variant={surfaces.variant} modelPath={modelPath} softModelPath={softModelPath} modelYaw={modelYaw} softModelYaw={softModelYaw} />
      : <ModelSlot path={modelPath} yaw={modelYaw}><group position={offset} scale={authored ? sizing : undefined}><Fallback {...surfaces} /></group></ModelSlot>}
    {id === 'desk' && <group position={offset} scale={sizing}><RoomProp id="lamp" {...surfaces} /></group>}
    {id === 'nightstand' && <group position={offset} scale={sizing}><RoomProp id="cup" {...surfaces} /></group>}
    {id === 'window' && <WindowGlass />}
  </group>;
}

export function Bedroom({ view, variant }: { view: { current: BedroomView }; variant: GregorVariant }) {
  const [wood, paper, cloth, rug] = useMemo(() => [surface('wood'), surface('wall'), surface('cloth'), surface('rug')], []);
  const surfaces = { wood, cloth, rug, variant };
  useEffect(() => () => [wood, paper, cloth, rug].forEach((texture) => texture.dispose()), [wood, paper, cloth, rug]);
  const backWall = useRef<Group>(null);
  const leftWall = useRef<Group>(null);
  const frontWall = useRef<Group>(null);
  const rightWall = useRef<Group>(null);
  const ceiling = useRef<Group>(null);
  useFrame(({ camera }) => {
    const eye = camera.position;
    const { target } = view.current;
    const inside = isInsideRoom(eye);
    if (backWall.current) backWall.current.visible = (inside || eye.z > north) && !crossesWall(eye, target, 'z', north);
    if (frontWall.current) frontWall.current.visible = (inside || eye.z < -north) && !crossesWall(eye, target, 'z', -north);
    if (leftWall.current) leftWall.current.visible = (inside || eye.x > west) && !crossesWall(eye, target, 'x', west);
    if (rightWall.current) rightWall.current.visible = (inside || eye.x < -west) && !crossesWall(eye, target, 'x', -west);
    if (ceiling.current) ceiling.current.visible = inside && eye.y < height - .18;
  });
  return <group>
    <group ref={ceiling} visible={false}><Block at={[0,height+.059,0]} size={[width+.14,.14,depth+.14]} color="#6a6253" cast={false} /></group>
    <Block at={[0,-.22,0]} size={[7.69,.41,6.07]} color="#30251b" map={wood} />
    <Block at={[0,-.39,0]} size={[7.78,.105,6.16]} color="#211c17" map={wood} />
    {Array.from({ length: 19 }, (_, index) => {
      const offset = (index % 3)*.82;
      const cuts = [-width/2, -2.41+offset, .06+offset, 2.55+offset, width/2].filter((cut) => cut <= width/2);
      if (cuts.at(-1) !== width/2) cuts.push(width/2);
      return cuts.slice(1).map((cut, segment) => {
        const start = cuts[segment];
        return <Block key={`${index}-${segment}`} at={[(cut+start)/2,-.018,-depth/2+.153+index*.305]} size={[cut-start-.014,.064,.292]} color={['#7d5b3d','#735335','#694b31','#825f40','#755334'][(index*3+segment)%5]} map={wood} cast={false} />;
      });
    })}
    <group ref={backWall} position={[0,0,north]}><Wall length={width} opening="window" paper={paper} {...surfaces} /><RoomProp id="portrait" {...surfaces} /></group>
    <group ref={leftWall} position={[west,0,0]} rotation={[0,Math.PI/2,0]}><Wall length={depth} opening="door" paper={paper} {...surfaces} /></group>
    <group ref={frontWall} position={[0,0,-north]} rotation={[0,Math.PI,0]}><Wall length={width} paper={paper} {...surfaces} /></group>
    <group ref={rightWall} position={[-west,0,0]} rotation={[0,-Math.PI/2,0]}><Wall length={depth} paper={paper} {...surfaces} /></group>
    {(['rug', 'gregor', 'apple', 'bed', 'desk', 'chair', 'wardrobe', 'dresser', 'nightstand', 'sofa', 'sofaSheet', 'blanketDrape', 'samples', 'clutter'] as const).map((id) => <RoomProp key={id} id={id} {...surfaces} />)}
  </group>;
}
