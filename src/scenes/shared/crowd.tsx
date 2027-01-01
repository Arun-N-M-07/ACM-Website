'use client';
/**
 * The furniture of all the rooms, drawn together. From before the Events' wall a phone sees nine rooms at once,
 * some fifty chairs in them and as many desks and screens, each of them two or three things to be asked for one by
 * one — more of its frame than drawing them. There (config/quality: lens `single`) a prop only marks its place
 * (`Stand`, used by props.tsx), and every chair is drawn in one go, every desk of a size in another.
 *
 * A place is read off the scene as it stands: a room that slides away with its part of the wall, or is hidden, takes
 * its chairs with it.
 */
import { useEffect, useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from 'react';
import { type BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, type Material, type Object3D } from 'three';

/** One kind of part, everywhere it stands, and what draws them all. */
interface Kind {
  key: string;
  geometry: BufferGeometry;
  material: Material;
  places: Set<Group>;
}
let kinds: Kind[] = [];
const heard = new Set<() => void>();
/** (Said once for all that come or go in one commit.) */
let telling = false;
const tell = () => {
  if (telling) return;
  telling = true;
  queueMicrotask(() => {
    telling = false;
    kinds = kinds.filter((k) => k.places.size);
    heard.forEach((f) => f());
  });
};

function join(place: Group, geometry: BufferGeometry, material: Material) {
  const key = `${geometry.uuid} ${material.uuid}`;
  let kind = kinds.find((k) => k.key === key);
  if (!kind) kinds.push((kind = { key, geometry, material, places: new Set() }));
  kind.places.add(place);
  tell();
  return () => {
    kind.places.delete(place);
    tell();
  };
}

interface StandProps {
  position?: [number, number, number];
  rotation?: [number, number, number];
  /** What it is made of (cached geometries and the kit's materials: the same from one render to the next). */
  parts: [BufferGeometry, Material][];
  children?: ReactNode;
}
/** Where one prop stands. */
export function Stand({ position, rotation, parts, children }: StandProps) {
  const place = useRef<Group>(null);
  useEffect(() => {
    const leave = parts.map(([g, m]) => join(place.current!, g, m));
    return () => leave.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, parts.flat());
  return (
    <group ref={place} position={position} rotation={rotation}>
      {children}
    </group>
  );
}

const shown = (o: Object3D | null) => {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
};

/** Puts every one of a kind where its place is now. */
function settle(mesh: InstancedMesh, places: Set<Group>) {
  const to = mesh.instanceMatrix.array;
  let n = 0;
  let moved = false;
  for (const place of places) {
    if (!shown(place)) continue;
    const from = place.matrixWorld.elements;
    for (let i = 0, at = n * 16; i < 16; i++, at++) {
      const v = Math.fround(from[i]);
      if (to[at] === v) continue;
      to[at] = v;
      moved = true;
    }
    n++;
  }
  mesh.count = n;
  mesh.visible = n > 0;
  if (moved) mesh.instanceMatrix.needsUpdate = true;
}

/** The room a thing stands in: what moves, or is hidden, with everything in it. */
function roomOf(o: Object3D) {
  let at = o;
  for (; at.parent; at = at.parent) if (at.name.startsWith('room-')) return at;
  return at;
}
/** How often (frames) every place is looked at again, whether or not its room has moved: something in it may have. */
const LOOK_AGAIN = 30;

const now = () => kinds;
const listen = (f: () => void) => {
  heard.add(f);
  return () => void heard.delete(f);
};

/** All of it: once, after the rooms (so that where they are this frame is known by the time it is asked), with nothing moved above it. */
export function Crowd() {
  const all = useSyncExternalStore(listen, now, now);
  const group = useRef<Group>(null);
  useLayoutEffect(() => {
    const g = group.current!;
    const meshes = all.map((k) => {
      const mesh = new InstancedMesh(k.geometry, k.material, k.places.size);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      settle(mesh, k.places);
      return { mesh, places: k.places };
    });
    meshes.forEach((m) => g.add(m.mesh));
    const rooms = [...new Set(all.flatMap((k) => [...k.places].map(roomOf)))].map((room) => ({ room, x: NaN, y: NaN, z: NaN, shown: false }));
    let since = 0;
    g.updateMatrixWorld = function (force) {
      Group.prototype.updateMatrixWorld.call(this, force);
      if (!shown(this)) return;
      let moved = ++since >= LOOK_AGAIN;
      for (const r of rooms) {
        const [x, y, z] = [r.room.matrixWorld.elements[12], r.room.matrixWorld.elements[13], r.room.matrixWorld.elements[14]];
        const seen = shown(r.room);
        if (x === r.x && y === r.y && z === r.z && seen === r.shown) continue;
        Object.assign(r, { x, y, z, shown: seen });
        moved = true;
      }
      if (!moved) return;
      since = 0;
      meshes.forEach((m) => settle(m.mesh, m.places));
    };
    return () => {
      g.updateMatrixWorld = Group.prototype.updateMatrixWorld;
      meshes.forEach((m) => {
        g.remove(m.mesh);
        m.mesh.dispose();
      });
    };
  }, [all]);
  return <group ref={group} name="events-furniture" />;
}
