/** Vrais modèles dans les tests : les GLB de public/models, sans leurs images, rangés dans la bibliothèque. */
// @ts-expect-error — les types de Node ne sont pas installés ; vitest, lui, tourne bien dans Node.
import { existsSync, readFileSync } from 'node:fs';
import type * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { Ctx, ModelId } from '../src/core/types';

interface Entry { scene: THREE.Object3D; clips: THREE.AnimationClip[]; placeholder: boolean }
const JSON_CHUNK = 0x4e4f534a, HEAD = 20;
const parsed = new Map<ModelId, Promise<Entry | null>>();

/** Hors navigateur, rien ne décode une image : seuls comptent ici la forme, les os et les clips. */
function bare(file: Uint8Array): ArrayBuffer {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength), size = view.getUint32(12, true);
  const json = JSON.parse(new TextDecoder().decode(file.subarray(HEAD, HEAD + size))) as Record<string, unknown> & { meshes?: { primitives: { material?: number }[] }[] };
  for (const k of ['images', 'textures', 'samplers', 'materials', 'extensionsUsed', 'extensionsRequired']) delete json[k];
  for (const m of json.meshes ?? []) for (const p of m.primitives) delete p.material;
  let text = JSON.stringify(json); while (new TextEncoder().encode(text).length % 4) text += ' ';
  const head = new TextEncoder().encode(text), rest = file.subarray(HEAD + size), out = new Uint8Array(HEAD + head.length + rest.length), o = new DataView(out.buffer);
  out.set(file.subarray(0, 12)); o.setUint32(8, out.length, true); o.setUint32(12, head.length, true); o.setUint32(16, JSON_CHUNK, true);
  out.set(head, HEAD); out.set(rest, HEAD + head.length);
  return out.buffer;
}
const file = (id: ModelId): URL => new URL(`../public/models/${id}.glb`, import.meta.url);
const bytes = (id: ModelId): Uint8Array => readFileSync(file(id)) as Uint8Array;
/** Poids du fichier, en octets. */
export const modelSize = (id: ModelId): number => bytes(id).byteLength;
async function read(id: ModelId): Promise<Entry | null> {
  if (!existsSync(file(id))) return null;
  const g = await new GLTFLoader().parseAsync(bare(bytes(id)), '');
  return { scene: g.scene, clips: g.animations, placeholder: false };
}
/** Range les vrais modèles dans la bibliothèque du monde de test. Un modèle pas encore livré garde sa forme de remplacement, comme dans le jeu. */
export async function realModels(ctx: Ctx, ids: ModelId[]): Promise<void> {
  const { cache } = ctx.assets as unknown as { cache: Map<ModelId, Entry> };
  for (const id of ids) { if (!parsed.has(id)) parsed.set(id, read(id)); const e = await parsed.get(id)!; if (e) cache.set(id, e); }
}
