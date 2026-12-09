// The tile map over the cloud: each source tile of a tiled
// dataset as a rectangle at its lowest point (the file's extent dim, the
// tile's own square bright where it has one) with its number and name at
// its centre. Drawn on top like the survey lines, so the borders show under
// the canopy. Switched in the Layers panel (state/tileMap.ts).

import { useEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { tileOutlines, useTileMap } from '../state/tileMap';
import { toSceneXYZ } from '../io/sceneAxes';
import type { TerrainDisplay } from './terrain';

const EXTENT_COLOR = '#7f8c99';
const CORE_COLOR = '#f2b33d';

export default function TileMapOverlay({ dir, offset, terrain = null }: {
  dir: string; offset: [number, number, number]; terrain?: TerrainDisplay | null;
}) {
  const { scene } = useThree();
  const m = useTileMap();
  const shown = m.visible && m.dir === dir && m.tiles ? m.tiles.tiles : null;
  const outlines = useMemo(() => (shown ? tileOutlines(shown) : null), [shown]);
  const scenePos = useMemo(() => (x: number, y: number, z: number): [number, number, number] =>
    toSceneXYZ(x - offset[0], y - offset[1], z - (terrain ? terrain.shift(x, y) : 0) - offset[2]), [offset, terrain]);

  useEffect(() => {
    if (!outlines) return;
    const group = new THREE.Group();
    group.renderOrder = 995;
    const disposers: Array<() => void> = [];
    const add = (segs: [[number, number, number], [number, number, number]][], color: string, opacity: number) => {
      if (segs.length === 0) return;
      const pos = new Float32Array(segs.length * 6);
      segs.forEach(([a, b], i) => {
        pos.set(scenePos(a[0], a[1], a[2]), i * 6);
        pos.set(scenePos(b[0], b[1], b[2]), i * 6 + 3);
      });
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.computeBoundingSphere();
      const mat = new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity });
      const lines = new THREE.LineSegments(geo, mat);
      lines.frustumCulled = false;
      lines.renderOrder = 995;
      group.add(lines);
      disposers.push(() => { geo.dispose(); mat.dispose(); });
    };
    add(outlines.extent, EXTENT_COLOR, outlines.core.length > 0 ? 0.55 : 0.9);
    add(outlines.core, CORE_COLOR, 0.95);
    scene.add(group);
    return () => { scene.remove(group); for (const d of disposers) d(); };
  }, [outlines, scenePos, scene]);

  if (!outlines || !m.labels) return null;
  return (
    <>
      {outlines.labels.map((l) => (
        <Html key={l.text} position={scenePos(l.x, l.y, l.z)} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="mono" style={{ fontSize: 10, color: CORE_COLOR, whiteSpace: 'nowrap', textShadow: '0 0 3px #000, 0 0 3px #000' }}>{l.text}</div>
        </Html>
      ))}
    </>
  );
}
