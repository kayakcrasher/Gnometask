import { Html } from "@react-three/drei";
import { useGame } from "@/lib/game/store";
import { groundY, to3 } from "@/lib/game/world3";

/** Bramble's mushroom ring. It used to exist only on the 2D fallback map, so the
 * "Say hello to the mushrooms" quest could not be finished in the 3D world. */
export const MUSHROOM_RING = { x: 98, y: 276 };

const CAPS = Array.from({ length: 8 }, (_, i) => {
  const a = (i / 8) * Math.PI * 2;
  return { x: Math.cos(a) * 0.95, z: Math.sin(a) * 0.95, s: 0.75 + ((i * 37) % 10) / 25 };
});

export function MushroomRing3({ onOpen }: { onOpen: () => void }) {
  const greeted = useGame((s) => s.woodsGreeted);
  const near = useGame((s) => Math.hypot(s.gnomeX - MUSHROOM_RING.x, s.gnomeY - MUSHROOM_RING.y) < 260);
  const { x, y } = MUSHROOM_RING;
  return (
    <group
      position={to3(x, y, groundY(x, y))}
      onClick={(e) => {
        e.stopPropagation();
        onOpen();
      }}
    >
      {CAPS.map((c, i) => (
        <group key={i} position={[c.x, 0, c.z]} scale={c.s}>
          <mesh position={[0, 0.14, 0]}>
            <cylinderGeometry args={[0.06, 0.08, 0.28, 8]} />
            <meshStandardMaterial color="#efe3c8" />
          </mesh>
          <mesh position={[0, 0.3, 0]} scale={[1, 0.6, 1]}>
            <sphereGeometry args={[0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color={greeted ? "#d9a441" : "#b8453a"}
              emissive={greeted ? "#d9a441" : "#000000"}
              emissiveIntensity={greeted ? 0.35 : 0}
            />
          </mesh>
        </group>
      ))}
      {/* Generous invisible tap target. */}
      <mesh position={[0, 0.3, 0]}>
        <cylinderGeometry args={[1.3, 1.3, 0.6, 12]} />
        <meshBasicMaterial visible={false} />
      </mesh>
      {near && (
        <Html center position={[0, 1.1, 0]} zIndexRange={[12, 0]}>
          <button
            type="button"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              onOpen();
            }}
            className="min-h-11 whitespace-nowrap rounded-full bg-parchment px-3 text-xs font-bold text-pine shadow-panel"
          >
            Mushroom ring
          </button>
        </Html>
      )}
    </group>
  );
}
