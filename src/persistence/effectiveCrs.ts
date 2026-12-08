// The coordinate system a dataset is taken to be in: its own, recorded in
// its metadata.json, and only when it records none, the project's
// (project.json). The exports, the terrain and density rasters and the
// survey's files state the same (src-tauri octree.rs meta_with_project_crs
// and dataset_epsg); this is the renderer's half, for what the panels show
// and what the export dialog reprojects from.

import type { OctreeCrs } from './octreeReader';

/** project.json's `coordinateSystem`. */
export interface ProjectCrsRecord { epsg: number | null; name: string; vertical?: string }

export interface EffectiveCrs {
  crs: OctreeCrs;
  /** The dataset records none: this is the project's. */
  fromProject: boolean;
}

/** The dataset's own CRS first, else the project's; null when neither says. */
export function effectiveCrs(own: OctreeCrs | null | undefined, project: ProjectCrsRecord | null | undefined): EffectiveCrs | null {
  if (own) return { crs: own, fromProject: false };
  const epsg = project?.epsg;
  if (!epsg || !Number.isInteger(epsg) || epsg <= 0) return null;
  const name = (project?.name ?? '').trim();
  const named = name && name.toLowerCase() !== 'unknown' && !/^epsg:/i.test(name);
  return { crs: { epsg, label: named ? `${name} (EPSG:${epsg})` : `EPSG:${epsg}` }, fromProject: true };
}
