// The forest pass in blocks: for an area one run's working set
// does not hold, and for a region of a dataset (the chosen tiles) with the
// points around it as margin.
//
// * Cores: square blocks over the data, or the region's rectangles. Each
//   runs the ordinary pass (commands/forest) on the points of its core and a
//   margin around it, wider than a crown, so every tree whose stem stands in
//   the core grows whole, its branches in the next block included. A block
//   whose working set is still too large is cut into four.
// * A tree belongs to the block its stem base stands in. Each point is
//   labelled by the run of the block whose core holds it; a tree another
//   block owns is recognised there by its stems (within 0.5 m) and gets the
//   owner's number — one tree, one id, on both sides of a border.
// * Two passes over each block's points: labels written as block-local keys
//   ((block + 1) << 20 | tree); then, every block run and every tree
//   numbered, the keys turned into tree ids.
// * A region keeps the rest of the dataset: a tree found again where it was
//   (a stem within 0.5 m of a saved one) keeps its id, a new one gets the
//   next free id, and no point outside the region is touched.

use std::collections::VecDeque;
use std::fs::{File, OpenOptions};
use std::io::{BufReader, Read, Seek, SeekFrom, Write};
use std::path::Path;

use rustc_hash::FxHashMap;

use super::forest::{
    apply_refits, forest_dir, forest_params, near_tie_rows, read_seeds, write_near_tie_files, write_seeds, ForestRequest,
    ForestResult, SeedJson, SeedsFile, MAX_NODES,
};
use super::{build_dtm_grid, emit_progress, extra_layout, layout_find, open_octree_meta, parse_export_patches, write_file_atomic};
use crate::commands::forest::pipeline::{prepare, segment};
use crate::commands::forest::stems::{bh_reach, refine_at_breast_height, Seed, BH_BAND};
use crate::commands::forest::{WorkSet, BRANCH, LEAF, STEM};
use crate::progress::Progress;

const KEY_SHIFT: u32 = 20;
const LOCAL_MASK: i32 = (1 << KEY_SHIFT) - 1;
/// Blocks a pass may run in: the key's block part, less one.
const MAX_BLOCKS: usize = (1usize << (31 - KEY_SHIFT)) - 2;
/// Stems this close (metres) are one stem in two runs.
const MATCH: f64 = 0.5;
pub const DEFAULT_MARGIN: f64 = 10.0;
/// The cell of the density survey, metres.
const SURVEY_CELL: f64 = 10.0;
/// No block is cut smaller than this, metres.
const MIN_BLOCK: f64 = 10.0;

type Rect = [f64; 4];

#[inline]
fn holds(r: &Rect, x: f64, y: f64) -> bool { x >= r[0] && x < r[2] && y >= r[1] && y < r[3] }
fn grow(r: &Rect, m: f64) -> Rect { [r[0] - m, r[1] - m, r[2] + m, r[3] + m] }
fn meets(a: &Rect, b: &Rect) -> bool { a[0] <= b[2] && b[0] <= a[2] && a[1] <= b[3] && b[1] <= a[3] }

/// A block: its core, and — in a region — the rank of the region rectangle
/// it came from (a point in two rectangles is the first one's).
#[derive(Clone, Copy, Debug)]
struct Block { core: Rect, rank: usize }

/// Each record's horizontal extent, and the non-ground points per 10 m cell.
struct Survey {
    boxes: Vec<Option<Rect>>,
    counts: FxHashMap<(i64, i64), u64>,
    extent: Option<Rect>,
}

fn read_record(file: &mut BufReader<File>, cur: &mut u64, h: &[u8], block: &mut Vec<u8>) -> Result<bool, String> {
    let off = u64::from_le_bytes(h[8..16].try_into().unwrap());
    let sz = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
    if sz == 0 { return Ok(false); }
    if off != *cur { file.seek(SeekFrom::Start(off)).map_err(|e| format!("seek octree.bin: {e}"))?; *cur = off; }
    block.resize(sz, 0);
    file.read_exact(block).map_err(|e| format!("read octree.bin: {e}"))?;
    *cur += sz as u64;
    Ok(true)
}

fn survey(dir: &Path, hier: &[u8], point_bytes: usize, scale: [f64; 3], offset: [f64; 3]) -> Result<Survey, String> {
    let mut file = BufReader::with_capacity(4 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
    let n = hier.len() / 24;
    let mut boxes = vec![None; n];
    let mut counts: FxHashMap<(i64, i64), u64> = FxHashMap::default();
    let mut extent: Option<Rect> = None;
    let mut block = Vec::new();
    let mut cur = 0u64;
    for r in 0..n {
        if !read_record(&mut file, &mut cur, &hier[r * 24..r * 24 + 24], &mut block)? { continue; }
        let mut b = [f64::INFINITY, f64::INFINITY, f64::NEG_INFINITY, f64::NEG_INFINITY];
        for p in 0..block.len() / point_bytes {
            let o = p * point_bytes;
            let x = i32::from_le_bytes(block[o..o + 4].try_into().unwrap()) as f64 * scale[0] + offset[0];
            let y = i32::from_le_bytes(block[o + 4..o + 8].try_into().unwrap()) as f64 * scale[1] + offset[1];
            b = [b[0].min(x), b[1].min(y), b[2].max(x), b[3].max(y)];
            if block[o + 18] != 2 {
                *counts.entry(((x / SURVEY_CELL).floor() as i64, (y / SURVEY_CELL).floor() as i64)).or_default() += 1;
            }
        }
        if b[0].is_finite() {
            boxes[r] = Some(b);
            extent = Some(match extent { None => b, Some(e) => [e[0].min(b[0]), e[1].min(b[1]), e[2].max(b[2]), e[3].max(b[3])] });
        }
    }
    Ok(Survey { boxes, counts, extent })
}

/// The non-ground points in the 10 m cells a rectangle meets.
fn points_in(counts: &FxHashMap<(i64, i64), u64>, r: &Rect) -> u64 {
    let (i0, i1) = ((r[0] / SURVEY_CELL).floor() as i64, ((r[2] / SURVEY_CELL).ceil() as i64) - 1);
    let (j0, j1) = ((r[1] / SURVEY_CELL).floor() as i64, ((r[3] / SURVEY_CELL).ceil() as i64) - 1);
    let mut s = 0;
    for i in i0..=i1 { for j in j0..=j1 { s += counts.get(&(i, j)).copied().unwrap_or(0); } }
    s
}

/// Square blocks over the data: the given side, or the largest of a few
/// whose every block with its margin holds about half a run's working
/// points (three points a working voxel), and only blocks with points.
fn plan_grid(s: &Survey, margin: f64, max_nodes: usize, fixed: Option<f64>) -> Vec<Block> {
    let Some(e) = s.extent else { return Vec::new() };
    let budget = (max_nodes as f64 * 1.5) as u64;
    let cores_of = |side: f64| -> Vec<Rect> {
        let (x0, y0) = ((e[0] / side).floor() * side, (e[1] / side).floor() * side);
        let nx = ((e[2] - x0) / side).floor() as i64 + 1;
        let ny = ((e[3] - y0) / side).floor() as i64 + 1;
        let mut out = Vec::new();
        for j in 0..ny { for i in 0..nx {
            let c = [x0 + i as f64 * side, y0 + j as f64 * side, x0 + (i + 1) as f64 * side, y0 + (j + 1) as f64 * side];
            out.push(c);
        }}
        out
    };
    let side = match fixed {
        Some(b) => b.max(5.0),
        None => {
            let mut pick = 20.0;
            for b in [400.0, 300.0, 200.0, 150.0, 100.0, 75.0, 50.0, 40.0, 30.0, 20.0] {
                if cores_of(b).iter().all(|c| points_in(&s.counts, &grow(c, margin)) <= budget) { pick = b; break; }
            }
            pick
        }
    };
    cores_of(side).into_iter().filter(|c| points_in(&s.counts, c) > 0).map(|core| Block { core, rank: usize::MAX }).collect()
}

/// Which block a point is: the blocks' cores in a 25 m hash, the first
/// holding it (by region rank, then by number).
struct Owners {
    blocks: Vec<Block>,
    cells: FxHashMap<(i64, i64), Vec<usize>>,
}

const OWNER_CELL: f64 = 25.0;

impl Owners {
    fn new(blocks: Vec<Block>) -> Owners {
        let mut cells: FxHashMap<(i64, i64), Vec<usize>> = FxHashMap::default();
        for (k, b) in blocks.iter().enumerate() {
            let c = b.core;
            for i in (c[0] / OWNER_CELL).floor() as i64..=(c[2] / OWNER_CELL).floor() as i64 {
                for j in (c[1] / OWNER_CELL).floor() as i64..=(c[3] / OWNER_CELL).floor() as i64 {
                    cells.entry((i, j)).or_default().push(k);
                }
            }
        }
        Owners { blocks, cells }
    }
    fn of(&self, x: f64, y: f64) -> Option<usize> {
        let ks = self.cells.get(&((x / OWNER_CELL).floor() as i64, (y / OWNER_CELL).floor() as i64))?;
        ks.iter().copied().filter(|&k| holds(&self.blocks[k].core, x, y)).min_by_key(|&k| (self.blocks[k].rank, k))
    }
}

type Acc = (f64, f64, f64, u32, f64);

/// What a block's run leaves for the numbering and the files.
struct BlockOut {
    core: Rect,
    /// local tree → (base world xy, owned, seeds' world xy)
    trees: Vec<(u32, [f64; 2], bool, Vec<[f64; 2]>)>,
    tree_info: Vec<crate::commands::forest::flags::TreeInfo>,
    seeds: Vec<Seed>,
    refined: Vec<Option<(f64, f64, f64)>>,
    suggestions: Vec<(u32, u32, u32, [f64; 3])>,
    merged: usize,
    ties: Option<(Vec<serde_json::Value>, Vec<u8>)>,
    working: usize,
    seconds: f64,
    stems_n: (u64, u64, u64),
}

/// The forest pass in blocks — see the module comment. `req.region` set:
/// only there; else blocks over the whole dataset (`req.block_size`, or a
/// size the data allow).
pub fn run(progress: &Progress, octree_dir: &str, req: &ForestRequest) -> Result<ForestResult, String> {
    let t0 = std::time::Instant::now();
    let cancel = crate::commands::cancel::token("forest");
    let dir = Path::new(octree_dir);
    emit_progress(progress, "forest", 0.0);
    let (meta, scale, offset, _b, point_bytes, _e) = open_octree_meta(dir)?;
    let off = offset;
    let hier = std::fs::read(dir.join("hierarchy.bin")).map_err(|e| format!("read hierarchy.bin: {e}"))?;
    if hier.len() % 24 != 0 { return Err(format!("hierarchy.bin length {} not a multiple of 24", hier.len())); }
    let n_records = hier.len() / 24;
    let patches = parse_export_patches(&dir.join("patches.bin"))?;
    let layout = extra_layout(&meta);
    let refl_col = if req.use_reflectance { layout_find(&layout, "Reflectance").cloned() } else { None };
    let used_reflectance = refl_col.is_some();
    let dtm = build_dtm_grid(dir, req.dtm_cell)
        .map_err(|e| format!("{e} — the forest pass measures heights above the ground: classify ground first"))?;
    let voxel = req.voxel.max(0.01);
    let inv = 1.0 / voxel;
    let cut = req.cut.max(0.0) as f32;
    let vkey = |x: f64, y: f64, z: f64| -> (i32, i32, i32) { ((x * inv).floor() as i32, (y * inv).floor() as i32, (z * inv).floor() as i32) };
    let max_nodes = req.max_working.unwrap_or(MAX_NODES);
    let margin = req.margin.unwrap_or(DEFAULT_MARGIN).max(0.0);
    let region = req.region.clone().filter(|r| !r.is_empty());
    let in_region = region.is_some();
    if let Some(rs) = &region {
        for r in rs { if !(r[0] < r[2] && r[1] < r[3]) { return Err(format!("region {r:?}: xmin < xmax and ymin < ymax")); } }
    }
    let has_sem = point_bytes >= 21 && req.write_semantic;
    let (prm, _tune) = forest_params(&meta, req, used_reflectance)?;

    emit_progress(progress, "forest", 0.02);
    let sv = survey(dir, &hier, point_bytes, scale, offset)?;
    // the blocks: the region's rectangles, or a grid
    let mut plan: VecDeque<Block> = match &region {
        Some(rs) => rs.iter().enumerate().map(|(k, r)| Block { core: *r, rank: k }).collect(),
        None => plan_grid(&sv, margin, max_nodes, req.block_size).into(),
    };
    if plan.is_empty() { return Err("no points to segment".into()); }

    // the saved stems, for ids a region keeps
    let old_seeds: Vec<SeedJson> = if in_region || req.use_saved_seeds { read_seeds(dir)?.map(|f| f.seeds).unwrap_or_default() } else { Vec::new() };
    let saved_in = |b: &Rect| -> Vec<Seed> {
        old_seeds.iter().filter(|s| holds(b, s.x, s.y)).map(|s| s.to_seed(off)).collect()
    };

    // ---- each block: its working set, its run, its labels as keys ----
    let mut done: Vec<Block> = Vec::new();
    let mut outs: Vec<BlockOut> = Vec::new();
    let total_guess = plan.len();
    let mut file = OpenOptions::new().read(true).write(true).open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin rw: {e}"))?;
    // the blocks are known in full only as they run (a large one is cut in
    // four); a point's block is decided among those known when it is written
    // — no two cores of a grid meet, and a region's ranks keep the first
    let mut stopped = false;
    while let Some(blk) = plan.pop_front() {
        if crate::commands::cancel::stopped(&cancel) { stopped = true; break; }
        if done.len() >= MAX_BLOCKS { return Err(format!("more than {MAX_BLOCKS} blocks — give a larger block size")); }
        let bt = std::time::Instant::now();
        let ext = grow(&blk.core, margin);
        // 1. the working set: points in the block and its margin
        let mut vox: FxHashMap<(i32, i32, i32), Acc> = FxHashMap::default();
        let mut overflow = false;
        {
            let mut rd = BufReader::with_capacity(4 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
            let mut block = Vec::new();
            let mut cur = 0u64;
            for r in 0..n_records {
                let Some(bx) = sv.boxes[r] else { continue };
                if !meets(&bx, &ext) { continue; }
                if !read_record(&mut rd, &mut cur, &hier[r * 24..r * 24 + 24], &mut block)? { continue; }
                for p in 0..block.len() / point_bytes {
                    if let Some(&(_t, _s, del)) = patches.get(&(r as u32, p as u32)) { if del == 1 { continue; } }
                    let o = p * point_bytes;
                    if block[o + 18] == 2 { continue; }
                    let c = |k: usize| i32::from_le_bytes(block[o + 4 * k..o + 4 * k + 4].try_into().unwrap()) as f64 * scale[k];
                    let (rx, ry, rz) = (c(0), c(1), c(2));
                    if !holds(&ext, rx + off[0], ry + off[1]) { continue; }
                    let Some(g) = dtm.sample(rx + off[0], ry + off[1]) else { continue };
                    if ((rz + off[2] - g as f64) as f32) < cut { continue; }
                    let refl = refl_col.as_ref().map(|c| c.read(&block[o..o + point_bytes])).unwrap_or(0.0);
                    let e = vox.entry(vkey(rx, ry, rz)).or_insert((0.0, 0.0, 0.0, 0, 0.0));
                    e.0 += rx; e.1 += ry; e.2 += rz; e.3 += 1; e.4 += refl;
                }
                if vox.len() > max_nodes { overflow = true; break; }
            }
        }
        if overflow {
            let c = blk.core;
            let (w, h) = (c[2] - c[0], c[3] - c[1]);
            if w.min(h) < 2.0 * MIN_BLOCK {
                return Err(format!("a {:.0} × {:.0} m block still has more than {max_nodes} working points — use a larger voxel", w, h));
            }
            let (mx, my) = (c[0] + w / 2.0, c[1] + h / 2.0);
            for q in [[c[0], c[1], mx, my], [mx, c[1], c[2], my], [c[0], my, mx, c[3]], [mx, my, c[2], c[3]]] {
                plan.push_front(Block { core: q, rank: blk.rank });
            }
            continue;
        }
        let bi = done.len();
        done.push(blk);
        let owners = Owners::new(done.clone());
        let mine = |x: f64, y: f64| owners.of(x, y) == Some(bi);
        let mut keys: Vec<((i32, i32, i32), Acc)> = vox.into_iter().collect();
        keys.sort_unstable_by_key(|&(k, _)| k);
        let mut index: FxHashMap<(i32, i32, i32), u32> = FxHashMap::default();
        let mut ws = WorkSet { voxel: voxel as f32, ..WorkSet::default() };
        let mut refl = Vec::new();
        for (i, (k, (sx, sy, sz, n, sr))) in keys.into_iter().enumerate() {
            let nf = n as f64;
            let (x, y, z) = (sx / nf, sy / nf, sz / nf);
            let g = dtm.sample(x + off[0], y + off[1]).map(|g| g as f64).unwrap_or(z + off[2]);
            ws.p.push([x as f32, y as f32, z as f32]);
            ws.hag.push(((z + off[2] - g) as f32).max(0.0));
            ws.n.push(n);
            refl.push((sr / nf) as f32);
            index.insert(k, i as u32);
        }
        if used_reflectance { ws.refl = Some(refl); }

        // 2. the run (a block with too little above the ground has no trees)
        let out = if ws.len() >= 100 {
            let prep = prepare(&ws, &prm, &|_, _| !crate::commands::cancel::stopped(&cancel))?;
            let seeds_in = if req.use_saved_seeds { Some(saved_in(&ext)) } else { None };
            Some((segment(&ws, &prep, seeds_in, &prm), prep))
        } else { None };

        // 3. the labels of this block's points, as keys
        let seeds: Vec<Seed> = out.as_ref().map(|o| o.0.seeds.clone()).unwrap_or_default();
        let mut seed_grid: FxHashMap<(i32, i32), Vec<usize>> = FxHashMap::default();
        for (k, s) in seeds.iter().enumerate() { seed_grid.entry((s.x.floor() as i32, s.y.floor() as i32)).or_default().push(k); }
        let foot = |x: f64, y: f64, hag: f64| -> Option<u32> {
            let (gx, gy) = (x.floor() as i32, y.floor() as i32);
            let mut best: Option<(f64, u32)> = None;
            for dx in -1..=1 { for dy in -1..=1 {
                if let Some(ks) = seed_grid.get(&(gx + dx, gy + dy)) {
                    for &k in ks {
                        let s = &seeds[k];
                        let (ax, ay) = s.axis_at(hag);
                        let d = ((x - ax).powi(2) + (y - ay).powi(2)).sqrt();
                        if d <= s.reach() && best.map_or(true, |b| d < b.0) { best = Some((d, s.tree)); }
                    }
                }
            }}
            best.map(|b| b.1)
        };
        let key_of = |local: u32| -> i32 {
            if local == 0 { 0 } else if req.use_saved_seeds { local as i32 } else { (((bi + 1) as i32) << KEY_SHIFT) | (local as i32 & LOCAL_MASK) }
        };
        let mut bh_pts: Vec<Vec<(f64, f64)>> = vec![Vec::new(); seeds.len()];
        let (mut stem_n, mut branch_n, mut leaf_n) = (0u64, 0u64, 0u64);
        let mut too_many = false;
        {
            let mut block = Vec::new();
            for r in 0..n_records {
                let Some(bx) = sv.boxes[r] else { continue };
                if !meets(&bx, &ext) { continue; }
                let h = &hier[r * 24..r * 24 + 24];
                let byte_offset = u64::from_le_bytes(h[8..16].try_into().unwrap());
                let byte_size = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
                if byte_size == 0 { continue; }
                block.resize(byte_size, 0);
                file.seek(SeekFrom::Start(byte_offset)).map_err(|e| format!("seek octree.bin: {e}"))?;
                file.read_exact(&mut block).map_err(|e| format!("read octree.bin: {e}"))?;
                let mut dirty = false;
                for p in 0..byte_size / point_bytes {
                    if let Some(&(_t, _s, del)) = patches.get(&(r as u32, p as u32)) { if del == 1 { continue; } }
                    let o = p * point_bytes;
                    let c = |k: usize| i32::from_le_bytes(block[o + 4 * k..o + 4 * k + 4].try_into().unwrap()) as f64 * scale[k];
                    let (rx, ry, rz) = (c(0), c(1), c(2));
                    let (wx, wy) = (rx + off[0], ry + off[1]);
                    if !holds(&ext, wx, wy) { continue; }
                    let here = mine(wx, wy);
                    let (local, sem): (u32, u8) = if block[o + 18] == 2 { (0, 0) } else {
                        match dtm.sample(wx, wy) {
                            None => (0, 0),
                            Some(g) => {
                                let hag = rz + off[2] - g as f64;
                                if hag >= BH_BAND.0 && hag <= BH_BAND.1 {
                                    let (gx, gy) = (rx.floor() as i32, ry.floor() as i32);
                                    for dx in -1..=1 { for dy in -1..=1 {
                                        if let Some(ks) = seed_grid.get(&(gx + dx, gy + dy)) {
                                            for &k in ks {
                                                let (ax, ay) = seeds[k].axis_at(hag);
                                                if (rx - ax).powi(2) + (ry - ay).powi(2) <= bh_reach(&seeds[k]).powi(2) { bh_pts[k].push((rx, ry)); }
                                            }
                                        }
                                    }}
                                }
                                if !here { (0, 0) }
                                else if (hag as f32) < cut {
                                    match foot(rx, ry, hag.max(0.0)) { Some(t) => (t, STEM), None => (0, 0) }
                                } else {
                                    match (index.get(&vkey(rx, ry, rz)), &out) {
                                        (Some(&i), Some((o, _))) => (o.label[i as usize], o.sem[i as usize]),
                                        _ => (0, 0),
                                    }
                                }
                            }
                        }
                    };
                    if !here { continue; }
                    if local as i32 > LOCAL_MASK && !req.use_saved_seeds { too_many = true; }
                    match sem { STEM => stem_n += 1, BRANCH => branch_n += 1, LEAF => leaf_n += 1, _ => {} }
                    let key = key_of(local);
                    let cur = i32::from_le_bytes(block[o + 12..o + 16].try_into().unwrap());
                    if cur != key { block[o + 12..o + 16].copy_from_slice(&key.to_le_bytes()); dirty = true; }
                    if has_sem && block[o + 20] != sem { block[o + 20] = sem; dirty = true; }
                }
                if dirty {
                    file.seek(SeekFrom::Start(byte_offset)).map_err(|e| format!("seek back octree.bin: {e}"))?;
                    file.write_all(&block).map_err(|e| format!("write octree.bin: {e}"))?;
                }
            }
        }
        if too_many { return Err(format!("a block grew more than {LOCAL_MASK} trees — give a smaller block size")); }
        let refined: Vec<Option<(f64, f64, f64)>> = {
            use rayon::prelude::*;
            seeds.par_iter().zip(bh_pts.par_iter()).map(|(s, p)| refine_at_breast_height(s, p)).collect()
        };

        // 4. what the numbering and the files need
        let mut bo = BlockOut {
            core: blk.core, trees: Vec::new(), tree_info: Vec::new(), seeds: seeds.clone(), refined,
            suggestions: Vec::new(), merged: 0, ties: None, working: ws.len(),
            seconds: 0.0, stems_n: (stem_n, branch_n, leaf_n),
        };
        if let Some((o, _prep)) = &out {
            for t in &o.trees {
                let base = [t.x + off[0], t.y + off[1]];
                let owned = owners.of(base[0], base[1]) == Some(bi);
                let sxy: Vec<[f64; 2]> = o.seeds.iter().filter(|s| s.tree == t.tree).map(|s| [s.x + off[0], s.y + off[1]]).collect();
                bo.trees.push((t.tree, base, owned, sxy));
            }
            bo.tree_info = o.trees.clone();
            bo.suggestions = o.suggestions.iter().map(|s| (s.a, s.b, s.votes, [s.x + off[0], s.y + off[1], s.z + off[2]])).collect();
            bo.merged = o.merged.len();
            let owned: rustc_hash::FxHashSet<u32> = bo.trees.iter().filter(|t| t.2).map(|t| t.0).collect();
            // the near ties of the trees this block owns, numbered later
            bo.ties = Some(near_tie_rows(&ws, &index, o, voxel, off, &|b| owned.contains(&b.tree), &|t| t as i64, 0, 0));
        }
        bo.seconds = bt.elapsed().as_secs_f64();
        outs.push(bo);
        emit_progress(progress, "forest", 0.05 + 0.8 * (done.len() as f32 / (done.len() + plan.len()).max(total_guess) as f32));
    }
    file.flush().map_err(|e| format!("flush octree.bin: {e}"))?;

    // ---- the numbering: owned trees first, then the others by their stems ----
    let owners = Owners::new(done.clone());
    let outside = |x: f64, y: f64| owners.of(x, y).is_none();
    let mut next_id: i64 = if in_region {
        let max_saved = old_seeds.iter().map(|s| s.tree as i64).max().unwrap_or(0);
        let max_points = super::tree_tally::max_tree_id(progress, octree_dir).unwrap_or(0) as i64;
        max_saved.max(max_points) + 1
    } else { 1 };
    let mut global: FxHashMap<(usize, u32), i64> = FxHashMap::default();
    let mut registry: Vec<([f64; 2], i64)> = Vec::new();
    let mut taken: rustc_hash::FxHashSet<i64> = rustc_hash::FxHashSet::default();
    let near = |list: &[([f64; 2], i64)], p: [f64; 2]| -> Option<i64> {
        list.iter().map(|(q, id)| (((q[0] - p[0]).powi(2) + (q[1] - p[1]).powi(2)).sqrt(), *id))
            .filter(|(d, _)| *d <= MATCH).min_by(|a, b| a.0.partial_cmp(&b.0).unwrap()).map(|(_, id)| id)
    };
    let old_inside: Vec<([f64; 2], i64)> = old_seeds.iter().filter(|s| !outside(s.x, s.y)).map(|s| ([s.x, s.y], s.tree as i64)).collect();
    let old_outside: Vec<([f64; 2], i64)> = old_seeds.iter().filter(|s| outside(s.x, s.y)).map(|s| ([s.x, s.y], s.tree as i64)).collect();
    if req.use_saved_seeds {
        for (bi, bo) in outs.iter().enumerate() { for t in &bo.trees { global.insert((bi, t.0), t.0 as i64); } }
    } else {
        for (bi, bo) in outs.iter().enumerate() {
            for t in bo.trees.iter().filter(|t| t.2) {
                let again = if in_region { t.3.iter().find_map(|s| near(&old_inside, *s)).filter(|id| !taken.contains(id)) } else { None };
                let id = match again { Some(id) => id, None => { let id = next_id; next_id += 1; id } };
                taken.insert(id);
                global.insert((bi, t.0), id);
                for s in &t.3 { registry.push((*s, id)); }
            }
        }
        let mut orphans = 0usize;
        for (bi, bo) in outs.iter().enumerate() {
            for t in bo.trees.iter().filter(|t| !t.2) {
                let id = t.3.iter().find_map(|s| near(&registry, *s))
                    .or_else(|| t.3.iter().find_map(|s| near(&old_outside, *s)))
                    .unwrap_or_else(|| { orphans += 1; let id = next_id; next_id += 1; id });
                global.insert((bi, t.0), id);
            }
        }
        let _ = orphans;
        if next_id > i32::MAX as i64 { return Err("too many trees to number".into()); }

        // ---- the keys turned into tree ids ----
        emit_progress(progress, "forest", 0.88);
        let mut block = Vec::new();
        for r in 0..n_records {
            let Some(bx) = sv.boxes[r] else { continue };
            if !done.iter().any(|b| meets(&bx, &b.core)) { continue; }
            let h = &hier[r * 24..r * 24 + 24];
            let byte_offset = u64::from_le_bytes(h[8..16].try_into().unwrap());
            let byte_size = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
            if byte_size == 0 { continue; }
            block.resize(byte_size, 0);
            file.seek(SeekFrom::Start(byte_offset)).map_err(|e| format!("seek octree.bin: {e}"))?;
            file.read_exact(&mut block).map_err(|e| format!("read octree.bin: {e}"))?;
            let mut dirty = false;
            for p in 0..byte_size / point_bytes {
                let o = p * point_bytes;
                let v = i32::from_le_bytes(block[o + 12..o + 16].try_into().unwrap());
                if v <= LOCAL_MASK { continue; }
                let c = |k: usize| i32::from_le_bytes(block[o + 4 * k..o + 4 * k + 4].try_into().unwrap()) as f64 * scale[k] + off[k];
                let Some(bi) = owners.of(c(0), c(1)) else { continue };
                if (v >> KEY_SHIFT) as usize != bi + 1 { continue; }
                let id = global.get(&(bi, (v & LOCAL_MASK) as u32)).copied().unwrap_or(0) as i32;
                block[o + 12..o + 16].copy_from_slice(&id.to_le_bytes());
                dirty = true;
            }
            if dirty {
                file.seek(SeekFrom::Start(byte_offset)).map_err(|e| format!("seek back octree.bin: {e}"))?;
                file.write_all(&block).map_err(|e| format!("write octree.bin: {e}"))?;
            }
        }
        file.flush().map_err(|e| format!("flush octree.bin: {e}"))?;
    }
    drop(file);
    emit_progress(progress, "forest", 0.95);

    // ---- the files beside the dataset ----
    let fd = forest_dir(dir);
    std::fs::create_dir_all(&fd).map_err(|e| format!("create forest/: {e}"))?;
    let gid = |bi: usize, t: u32| global.get(&(bi, t)).copied();
    // seeds: the owned trees' (refitted), and in a region the saved ones outside
    let mut seeds_out: Vec<SeedJson> = if in_region { old_seeds.iter().filter(|s| outside(s.x, s.y)).cloned().collect() } else { Vec::new() };
    let mut next_seed = seeds_out.iter().map(|s| s.id).max().unwrap_or(0) + 1;
    let mut tree_r: FxHashMap<i64, f64> = FxHashMap::default();
    let mut refined_n = 0usize;
    let (mut seeds_total, mut seeds_flow) = (0u32, 0u32);
    for (bi, bo) in outs.iter().enumerate() {
        let owned: rustc_hash::FxHashSet<u32> = bo.trees.iter().filter(|t| t.2).map(|t| t.0).collect();
        let mut s: Vec<Seed> = Vec::new();
        let mut f: Vec<Option<(f64, f64, f64)>> = Vec::new();
        for (k, sd) in bo.seeds.iter().enumerate() {
            if owned.contains(&sd.tree) { s.push(sd.clone()); f.push(bo.refined[k]); }
        }
        refined_n += apply_refits(&mut s, &f);
        for sd in s {
            let Some(id) = gid(bi, sd.tree) else { continue };
            let e = tree_r.entry(id).or_insert(0.0);
            if sd.r > *e { *e = sd.r; }
            seeds_total += 1;
            if sd.circles == 0 { seeds_flow += 1; }
            let mut j = SeedJson::from_seed(&sd, off);
            j.tree = id as u32;
            j.id = next_seed;
            next_seed += 1;
            seeds_out.push(j);
        }
    }
    write_seeds(dir, &SeedsFile { version: 1, seeds: seeds_out })?;
    // trees
    let mut trees: Vec<serde_json::Value> = Vec::new();
    if in_region {
        if let Ok(b) = std::fs::read(fd.join("trees.json")) {
            if let Ok(v) = serde_json::from_slice::<serde_json::Value>(&b) {
                for t in v.get("trees").and_then(|t| t.as_array()).cloned().unwrap_or_default() {
                    let (x, y) = (t["x"].as_f64().unwrap_or(f64::NAN), t["y"].as_f64().unwrap_or(f64::NAN));
                    if outside(x, y) { trees.push(t); }
                }
            }
        }
    }
    let (mut tree_count, mut edge_trees, mut under_trees, mut merged) = (0u32, 0u32, 0u32, 0u32);
    for (bi, bo) in outs.iter().enumerate() {
        merged += bo.merged as u32;
        for t in &bo.tree_info {
            if !bo.trees.iter().any(|q| q.0 == t.tree && q.2) { continue; }
            let Some(id) = gid(bi, t.tree) else { continue };
            tree_count += 1;
            if t.flags.iter().any(|f| f == "edge") { edge_trees += 1; }
            if t.flags.iter().any(|f| f == "understory") { under_trees += 1; }
            trees.push(serde_json::json!({
                "tree": id, "x": t.x + off[0], "y": t.y + off[1], "z": t.z + off[2],
                "height": t.height, "r": tree_r.get(&id).copied().unwrap_or(t.r), "voxels": t.nodes, "flags": t.flags,
            }));
        }
    }
    write_file_atomic(&fd.join("trees.json"), &serde_json::to_vec_pretty(&serde_json::json!({ "version": 1, "trees": trees })).map_err(|e| e.to_string())?, "trees.json")?;
    // suggestions: both trees numbered, each pair once
    let mut sugg: Vec<serde_json::Value> = Vec::new();
    if in_region {
        if let Ok(Some(v)) = super::forest::read_file(dir, "suggestions") {
            for s in v.get("suggestions").and_then(|t| t.as_array()).cloned().unwrap_or_default() {
                if outside(s["x"].as_f64().unwrap_or(f64::NAN), s["y"].as_f64().unwrap_or(f64::NAN)) { sugg.push(s); }
            }
        }
    }
    let mut seen_pairs = rustc_hash::FxHashSet::default();
    for (bi, bo) in outs.iter().enumerate() {
        for &(a, b, votes, p) in &bo.suggestions {
            let (Some(ga), Some(gb)) = (gid(bi, a), gid(bi, b)) else { continue };
            if ga == gb || !seen_pairs.insert((ga.min(gb), ga.max(gb))) { continue; }
            if owners.of(p[0], p[1]) != Some(bi) { continue; }
            sugg.push(serde_json::json!({ "a": ga, "b": gb, "votes": votes, "x": p[0], "y": p[1], "z": p[2] }));
        }
    }
    let n_sugg = sugg.len() as u32;
    write_file_atomic(&fd.join("suggestions.json"), &serde_json::to_vec_pretty(&serde_json::json!({ "version": 1, "suggestions": sugg })).map_err(|e| e.to_string())?, "suggestions.json")?;
    // near ties: each block's own, renumbered; in a region the saved ones outside
    let mut rows: Vec<serde_json::Value> = Vec::new();
    let mut bin: Vec<u8> = Vec::new();
    if in_region {
        if let (Ok(Some(v)), Ok(old_bin)) = (super::forest::read_file(dir, "near_ties"), std::fs::read(fd.join("near_ties.bin"))) {
            for r in v.get("branches").and_then(|t| t.as_array()).cloned().unwrap_or_default() {
                let c = r.get("centre").and_then(|c| c.as_array()).cloned().unwrap_or_default();
                let (x, y) = (c.first().and_then(|v| v.as_f64()).unwrap_or(f64::NAN), c.get(1).and_then(|v| v.as_f64()).unwrap_or(f64::NAN));
                if !outside(x, y) { continue; }
                let (first, count) = (r["first"].as_u64().unwrap_or(0) as usize, r["count"].as_u64().unwrap_or(0) as usize);
                if old_bin.len() < (first + count) * 12 { continue; }
                let mut r = r.clone();
                r["first"] = serde_json::json!(bin.len() / 12);
                r["id"] = serde_json::json!(rows.len() + 1);
                bin.extend_from_slice(&old_bin[first * 12..(first + count) * 12]);
                rows.push(r);
            }
        }
    }
    for (bi, bo) in outs.iter().enumerate() {
        let Some((brows, bbin)) = &bo.ties else { continue };
        let base_key = bin.len() / 12;
        for r in brows {
            let mut r = r.clone();
            let map = |v: &serde_json::Value| v.as_i64().and_then(|t| gid(bi, t as u32)).map(serde_json::Value::from).unwrap_or(serde_json::Value::Null);
            r["tree"] = map(&r["tree"]);
            r["other"] = map(&r["other"]);
            r["first"] = serde_json::json!(r["first"].as_u64().unwrap_or(0) as usize + base_key);
            r["id"] = serde_json::json!(rows.len() + 1);
            rows.push(r);
        }
        bin.extend_from_slice(bbin);
    }
    write_near_tie_files(&fd, voxel, rows, &bin)?;

    // the old merges join other trees now, unless the ids were kept
    let merges_cleared = if req.use_saved_seeds || in_region { false } else {
        let tm = dir.join("treemap.json");
        let had = std::fs::read(&tm).map(|b| !b.iter().all(|c| c.is_ascii_whitespace()) && b != b"{}").unwrap_or(false);
        if had {
            std::fs::copy(&tm, fd.join("treemap_before.json")).map_err(|e| format!("keep treemap.json: {e}"))?;
            write_file_atomic(&tm, b"{}", "treemap.json")?;
        }
        had
    };
    let (stem_n, branch_n, leaf_n) = outs.iter().fold((0, 0, 0), |a, b| (a.0 + b.stems_n.0, a.1 + b.stems_n.1, a.2 + b.stems_n.2));
    let result = ForestResult {
        tree_count,
        assigned_points: stem_n + branch_n + leaf_n,
        stem_points: stem_n,
        branch_points: branch_n,
        leaf_points: leaf_n,
        seeds: seeds_total,
        seeds_without_circle: seeds_flow,
        stems_measured: refined_n as u32,
        merged,
        suggestions: n_sugg,
        edge_trees,
        understory_trees: under_trees,
        working_points: outs.iter().map(|b| b.working).max().unwrap_or(0) as u32,
        reused: false,
        used_reflectance,
        seconds: t0.elapsed().as_secs_f64(),
        timings: outs.iter().enumerate().map(|(k, b)| (format!("block {}", k + 1), b.seconds)).collect(),
        merges_cleared,
        blocks: outs.len() as u32,
    };
    let blocks_json: Vec<serde_json::Value> = outs.iter().map(|b| serde_json::json!({
        "core": b.core, "working": b.working, "trees": b.trees.iter().filter(|t| t.2).count(), "seconds": b.seconds,
    })).collect();
    write_file_atomic(&fd.join("report.json"), &serde_json::to_vec_pretty(&serde_json::json!({
        "request": req, "result": result, "margin": margin, "blocks": blocks_json, "region": region,
    })).map_err(|e| e.to_string())?, "report.json")?;
    emit_progress(progress, "forest", 1.0);
    if stopped {
        return Err(format!("Stopped after {} blocks — those are segmented and numbered; run again for the whole", outs.len()));
    }
    Ok(result)
}

/// The rectangles of a dataset's source tiles (their own squares where
/// cropped, else their extents), by number or name: the region for "these
/// tiles only".
pub fn tile_region(dir: &Path, tiles: &[String]) -> Result<Vec<[f64; 4]>, String> {
    let m = super::tiles::read_manifest(dir)?.ok_or("this dataset was not imported from tiles")?;
    let mut out = Vec::new();
    for w in tiles {
        let w = w.trim();
        if w.is_empty() { continue; }
        let t = m.tiles.iter().find(|t| t.name.eq_ignore_ascii_case(w)
            || w.parse::<u32>().ok() == Some(t.tile)
            || Path::new(&t.name).file_stem().map(|s| s.to_string_lossy().eq_ignore_ascii_case(w)).unwrap_or(false))
            .ok_or(format!("no source tile '{w}' in this dataset"))?;
        out.push(t.core.unwrap_or([t.min[0], t.min[1], t.max[0], t.max[1]]));
    }
    if out.is_empty() { return Err("name the tiles to segment".into()); }
    Ok(out)
}

/// Clear the tree id and semantic overrides (patches.bin) of the points in
/// `region` only — the edits elsewhere stay. How many were cleared.
pub fn clear_patches_in(octree_dir: &str, region: &[[f64; 4]], semantic: bool) -> Result<u64, String> {
    let dir = Path::new(octree_dir);
    let path = dir.join("patches.bin");
    let Ok(bytes) = std::fs::read(&path) else { return Ok(0) };
    if bytes.len() < 8 { return Ok(0); }
    if &bytes[0..4] != super::PATCHES_MAGIC { return Err("patches.bin missing TROP magic".into()); }
    let version = u32::from_le_bytes(bytes[4..8].try_into().unwrap());
    let rec_size = match version {
        super::PATCHES_VERSION_V1 => super::PATCHES_REC_V1,
        super::PATCHES_VERSION_V2 => super::PATCHES_REC_V2,
        other => return Err(format!("unsupported patches version {other}")),
    };
    let body = &bytes[8..];
    if body.len() % rec_size != 0 { return Err("patches.bin is damaged".into()); }
    // where each patched point is
    let (_meta, scale, offset, _b, point_bytes, _e) = open_octree_meta(dir)?;
    let hier = std::fs::read(dir.join("hierarchy.bin")).map_err(|e| format!("read hierarchy.bin: {e}"))?;
    let mut by_rec: FxHashMap<u32, Vec<u32>> = FxHashMap::default();
    for rec in body.chunks_exact(rec_size) {
        by_rec.entry(u32::from_le_bytes(rec[4..8].try_into().unwrap())).or_default().push(u32::from_le_bytes(rec[8..12].try_into().unwrap()));
    }
    let mut inside: rustc_hash::FxHashSet<(u32, u32)> = rustc_hash::FxHashSet::default();
    let mut file = BufReader::with_capacity(1 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
    let mut block = Vec::new();
    let mut cur = 0u64;
    let mut recs: Vec<u32> = by_rec.keys().copied().collect();
    recs.sort_unstable();
    for r in recs {
        let r_us = r as usize;
        if (r_us + 1) * 24 > hier.len() { continue; }
        if !read_record(&mut file, &mut cur, &hier[r_us * 24..r_us * 24 + 24], &mut block)? { continue; }
        for &p in &by_rec[&r] {
            let o = p as usize * point_bytes;
            if o + point_bytes > block.len() { continue; }
            let c = |k: usize| i32::from_le_bytes(block[o + 4 * k..o + 4 * k + 4].try_into().unwrap()) as f64 * scale[k] + offset[k];
            let (x, y) = (c(0), c(1));
            if region.iter().any(|q| holds(q, x, y)) { inside.insert((r, p)); }
        }
    }
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    out.extend_from_slice(&bytes[0..8]);
    let mut cleared = 0u64;
    for rec in body.chunks_exact(rec_size) {
        let mut r = rec.to_vec();
        let key = (u32::from_le_bytes(rec[4..8].try_into().unwrap()), u32::from_le_bytes(rec[8..12].try_into().unwrap()));
        if inside.contains(&key) {
            if i32::from_le_bytes(r[12..16].try_into().unwrap()) != -1 { r[12..16].copy_from_slice(&(-1i32).to_le_bytes()); cleared += 1; }
            if semantic && r[16] != 0 { r[16] = 0; cleared += 1; }
        }
        out.extend_from_slice(&r);
    }
    write_file_atomic(&path, &out, "patches.bin")?;
    Ok(cleared)
}

#[cfg(test)]
mod tests;
