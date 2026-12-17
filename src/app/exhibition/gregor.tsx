import { useRef } from 'react';
import type { GregorVariant, Vec3 } from './scenes';
import { ModelSlot } from './model-slot';

const legs = [[-.29,.14],[-.13,.06],[.07,-.04],[.27,-.12]] as const;

export function Gregor({ variant, modelPath, softModelPath, modelYaw, softModelYaw }: {
  variant: GregorVariant; modelPath?: string | null; softModelPath?: string | null; modelYaw?: number; softModelYaw?: number;
}) {
  const initialVariant = useRef(variant).current;
  return <>
    <group rotation={[0, -.64, 0]}>
      <group name="gregor-apple-anchor" position={[.078,.341,.117]} />
      <mesh name="gregor-apple-mark" position={[.077,.32,.116]} scale={[.078,.022,.084]} visible={false}>
        <sphereGeometry args={[1,14,9]} /><meshStandardMaterial color="#493632" roughness={1} />
      </mesh>
      <group name="gregor-insect" visible={initialVariant === 'insect'}>
        <ModelSlot path={modelPath} yaw={modelYaw}><InsectBody /></ModelSlot>
      </group>
      <group name="gregor-softened" visible={initialVariant === 'softened'}>
        <ModelSlot path={softModelPath} yaw={softModelYaw}>
          <mesh position={[0,.157,-.019]} scale={[.335,.19,.475]} castShadow receiveShadow>
            <sphereGeometry args={[1,32,20]} /><meshStandardMaterial color="#514940" roughness={1} />
          </mesh>
        </ModelSlot>
      </group>
    </group>
  </>;
}

function InsectBody() {
  return <>
      <mesh position={[0,.17,.06]} scale={[.26,.18,.41]} castShadow receiveShadow>
        <sphereGeometry args={[1,20,12]} /><meshStandardMaterial color="#514339" roughness={.61} />
      </mesh>
      {[-1,1].map((side) => <mesh key={side} position={[side*.116,.242,.085]} rotation={[0,side*.1,side*.16]} scale={[.128,.1,.323]} castShadow>
        <sphereGeometry args={[1,18,10]} /><meshStandardMaterial color="#6b5240" roughness={.57} />
      </mesh>)}
      <mesh position={[0,.16,-.274]} scale={[.169,.115,.163]} castShadow><sphereGeometry args={[1,16,10]} /><meshStandardMaterial color="#45382f" roughness={.69} /></mesh>
      <mesh position={[0,.123,-.395]} scale={[.101,.074,.115]} castShadow><sphereGeometry args={[1,14,9]} /><meshStandardMaterial color="#392f29" /></mesh>
      {[-1,1].map((side) => <group key={side}>
        {legs.map(([longitudinal, sweep]) => <group key={longitudinal}>
          <Limb start={[side*.17,.151,longitudinal]} end={[side*.34,.138,longitudinal+sweep]} thickness={.021} />
          <Limb start={[side*.34,.138,longitudinal+sweep]} end={[side*.44,-.033,longitudinal+sweep*1.45]} thickness={.014} />
        </group>)}
        <Limb start={[side*.057,.16,-.441]} end={[side*.147,.201,-.58]} thickness={.012} />
        <Limb start={[side*.147,.201,-.58]} end={[side*.199,.181,-.657]} thickness={.008} />
      </group>)}
  </>;
}

function Limb({ start, end, thickness }: { start: Vec3; end: Vec3; thickness: number }) {
  const difference = end.map((value, index) => value - start[index]);
  const length = Math.hypot(...difference);
  const yaw = Math.atan2(difference[0], difference[2]);
  const pitch = Math.atan2(Math.hypot(difference[0], difference[2]), difference[1]);
  const midpoint = start.map((value, index) => (value + end[index]) / 2) as Vec3;
  return <group position={midpoint} rotation={[0,yaw,0]}>
    <mesh rotation={[pitch,0,0]} castShadow><cylinderGeometry args={[thickness*.5,thickness,length,7]} /><meshStandardMaterial color="#514339" roughness={.76} /></mesh>
  </group>;
}
