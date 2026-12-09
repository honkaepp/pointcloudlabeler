// A dataset out as tiles on a new grid: square cells of a given
// size from a given origin, each with an optional buffer, every cell with
// points written as its own file by the ordinary export (every option of
// it: columns, LAS 1.4, reprojection, text, PLY, E57).
//
// * One pass over the octree routes each point — edits and merges baked in,
//   deleted points left out — to every cell whose buffered square holds it,
//   into a one-node dataset per cell in a temporary folder. Each such
//   dataset is then exported with the request as given and removed.
// * Temporary space is held to about TEMP_BUDGET a pass: a bigger dataset is
//   cut into bands of grid columns, one pass over the octree each.
// * Names come from a pattern: {name} (the dataset), {x} {y} (the cell's
//   lower-left corner in metres), {col} {row} (its grid indices).

use std::fs::{create_dir_all, File};
use std::io::{BufReader, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use rayon::prelude::*;
use rustc_hash::FxHashMap;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use super::{
    extra_layout, layout_find, lock_dataset, parse_export_patches_full, parse_remap, point_bytes_of,
    run_export_request, write_file_atomic, ExportRequest, StagedSink, LAYING_DEADWOOD_NAME, STANDING_DEADWOOD_NAME,
};

/// Temporary space one pass may fill before the grid is cut into bands.
const TEMP_BUDGET: u64 = 8 << 30;
/// Points held in memory before they go to their cells' files.
const FLUSH_BYTES: usize = 256 << 20;
const DEFAULT_PATTERN: &str = "{name}_{x}_{y}";

/// The grid: where its cells lie and what the files are called.
#[derive(Clone, Debug, Deserialize, JsonSchema, Default)]
#[serde(rename_all = "camelCase")]
pub struct GridSpec {
    /// The folder the tiles are written into.
    pub out_dir: String,
    /// The side of a cell, metres.
    pub tile_size: f64,
    /// The grid's origin [x, y]; default the multiple of the size at or below the data.
    #[serde(default)]
    pub origin: Option<[f64; 2]>,
    /// How far past its square each file reaches, metres (default 0): points there are in both files.
    #[serde(default)]
    pub buffer: Option<f64>,
    /// File names: {name}, {x}, {y} (lower-left corner, metres), {col}, {row}; default "{name}_{x}_{y}".
    #[serde(default)]
    pub name_pattern: Option<String>,
    /// File type by extension: las, laz (default), txt, xyz, csv, ply or e57.
    #[serde(default)]
    pub format: Option<String>,
    /// Replace files already in the folder (default false).
    #[serde(default)]
    pub overwrite: Option<bool>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GridFile {
    pub name: String,
    pub path: String,
    pub col: i64,
    pub row: i64,
    /// The cell's own square [xmin, ymin, xmax, ymax], buffer not included.
    pub square: [f64; 4],
    /// Points written (buffer included).
    pub points: u64,
    /// Why this file is LAS 1.4 though LAS 1.2 was asked for — see
    /// `ExportReport::las14_because`.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub las14_because: Option<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GridExportReport {
    pub out_dir: String,
    pub files: Vec<GridFile>,
    pub tile_size: f64,
    pub origin: [f64; 2],
    pub buffer: f64,
    /// Passes over the octree (more than one for a dataset bigger than the temporary budget).
    pub passes: usize,
    pub duration_ms: u64,
}

/// The cells whose buffered square holds x, along one axis.
fn cells_along(v: f64, origin: f64, size: f64, buffer: f64) -> std::ops::RangeInclusive<i64> {
    // cell c holds [o + c s - b, o + (c + 1) s + b): its lower edges in, its upper ones out
    let lo = ((v - buffer - origin) / size).floor() as i64;
    let hi = ((v + buffer - origin) / size).floor() as i64;
    lo..=hi.max(lo)
}

/// A coordinate in a file name: whole metres when it is one.
fn coord(v: f64) -> String {
    if (v - v.round()).abs() < 1e-6 { format!("{}", v.round() as i64) } else { format!("{:.2}", v).trim_end_matches('0').trim_end_matches('.').to_string() }
}

fn file_name(pattern: &str, name: &str, x: f64, y: f64, col: i64, row: i64, ext: &str) -> String {
    let stem = pattern
        .replace("{name}", name)
        .replace("{x}", &coord(x))
        .replace("{y}", &coord(y))
        .replace("{col}", &col.to_string())
        .replace("{row}", &row.to_string());
    let stem: String = stem.chars().map(|c| if matches!(c, '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|') || c.is_control() { '_' } else { c }).collect();
    format!("{stem}.{ext}")
}

/// The dataset out as tiles on a grid — see the module comment.
pub fn run_export_grid(progress: StagedSink, octree_dir: &str, grid: &GridSpec, req: &ExportRequest) -> Result<GridExportReport, String> {
    let started = std::time::Instant::now();
    let cancel = crate::commands::cancel::token("export");
    let size = grid.tile_size;
    if !(size.is_finite() && size > 0.0) { return Err(format!("tileSize {size}: give the side of a cell in metres")); }
    let buffer = grid.buffer.unwrap_or(0.0);
    if !(buffer.is_finite() && (0.0..=size).contains(&buffer)) { return Err(format!("buffer {buffer}: from 0 to the cell size")); }
    let ext = grid.format.as_deref().unwrap_or("laz").trim_start_matches('.').to_ascii_lowercase();
    if !matches!(ext.as_str(), "las" | "laz" | "txt" | "xyz" | "csv" | "asc" | "pts" | "ply" | "e57") {
        return Err(format!("format '{ext}': las, laz, txt, xyz, csv, ply or e57"));
    }
    let pattern = grid.name_pattern.as_deref().filter(|p| !p.trim().is_empty()).unwrap_or(DEFAULT_PATTERN);
    if !(pattern.contains("{x}") && pattern.contains("{y}")) && !(pattern.contains("{col}") && pattern.contains("{row}")) {
        return Err(format!("name pattern '{pattern}' does not tell the cells apart: use {{x}} and {{y}}, or {{col}} and {{row}}"));
    }
    let overwrite = grid.overwrite.unwrap_or(false);
    let out_dir = PathBuf::from(grid.out_dir.trim());
    if grid.out_dir.trim().is_empty() { return Err("outDir is empty".into()); }

    let dir = Path::new(octree_dir);
    let meta: serde_json::Value;
    let tmp = out_dir.join(".grid_export_tmp");
    // The temporary folder goes on every return.
    let cleanup: TmpDir;
    // The dataset is read under its lock; the cells are exported after it
    // is released, each one locked on its own by the export.
    let (origin, bands_cols, cell_points, name) = {
        let _guard = lock_dataset(octree_dir)?;
        meta = serde_json::from_slice(&std::fs::read(dir.join("metadata.json")).map_err(|e| format!("read metadata.json: {e}"))?)
            .map_err(|e| format!("parse metadata.json: {e}"))?;
        let name = meta.get("name").and_then(|v| v.as_str()).map(str::to_string)
            .unwrap_or_else(|| dir.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "cloud".into()));
        let scale = super::json_f64_3(&meta, "scale")?;
        let offset = super::json_f64_3(&meta, "offset")?;
        let stride = point_bytes_of(&meta)?;
        let point_count = meta.get("pointCount").and_then(|v| v.as_u64()).unwrap_or(0);
        // Where the points are: the octree's chunks, else its cube.
        let (mut lo, mut hi) = ([f64::INFINITY; 2], [f64::NEG_INFINITY; 2]);
        if let Some(tiles) = meta.get("tiles").and_then(|t| t.as_array()) {
            for t in tiles {
                let (Some(a), Some(b)) = (t.get("bbox_min").or_else(|| t.get("bboxMin")), t.get("bbox_max").or_else(|| t.get("bboxMax"))) else { continue };
                for k in 0..2 {
                    if let (Some(x0), Some(x1)) = (a.get(k).and_then(|v| v.as_f64()), b.get(k).and_then(|v| v.as_f64())) {
                        lo[k] = lo[k].min(x0);
                        hi[k] = hi[k].max(x1);
                    }
                }
            }
        }
        if !(lo[0].is_finite() && hi[0].is_finite()) {
            let bb = meta.get("boundingBox").ok_or("metadata.json has no boundingBox")?;
            for k in 0..2 {
                lo[k] = bb["min"][k].as_f64().unwrap_or(0.0);
                hi[k] = bb["max"][k].as_f64().unwrap_or(0.0);
            }
        }
        let origin = grid.origin.unwrap_or([(lo[0] / size).floor() * size, (lo[1] / size).floor() * size]);
        let col_lo = ((lo[0] - buffer - origin[0]) / size).floor() as i64;
        let col_hi = ((hi[0] + buffer - origin[0]) / size).floor() as i64;
        let cols = (col_hi - col_lo + 1).max(1);
        if cols * (((hi[1] + buffer - origin[1]) / size).floor() as i64 - ((lo[1] - buffer - origin[1]) / size).floor() as i64 + 1) > 1_000_000 {
            return Err(format!("a {size} m grid over this cloud has over a million cells — choose a larger tile size"));
        }
        // Bands of columns, so one pass fills at most the budget.
        let grow = (1.0 + 2.0 * buffer / size).powi(2);
        let need = (point_count as f64 * stride as f64 * grow) as u64;
        let n_bands = (need / TEMP_BUDGET + 1).min(cols as u64).max(1) as i64;
        let per = (cols + n_bands - 1) / n_bands;
        let bands_cols: Vec<(i64, i64)> = (0..n_bands).map(|b| (col_lo + b * per, (col_lo + (b + 1) * per - 1).min(col_hi))).filter(|(a, b)| a <= b).collect();

        let ExportPatchesAll { main: patches, deadwood } = read_patches(dir)?;
        let remap = parse_remap(&dir.join("treemap.json"))?;
        let layout = extra_layout(&meta);
        let dw = [layout_find(&layout, STANDING_DEADWOOD_NAME).cloned(), layout_find(&layout, LAYING_DEADWOOD_NAME).cloned()];
        let has_sem = stride >= 21;
        let hier = std::fs::read(dir.join("hierarchy.bin")).map_err(|e| format!("read hierarchy.bin: {e}"))?;
        if hier.len() % 24 != 0 { return Err("hierarchy.bin is damaged".into()); }
        let n_records = hier.len() / 24;

        let _ = std::fs::remove_dir_all(&tmp);
        create_dir_all(&tmp).map_err(|e| format!("create {}: {e}", tmp.display()))?;
        cleanup = TmpDir(tmp.clone());
        let mut cell_points: Vec<Vec<((i64, i64), u64)>> = Vec::new();
        let n_passes = bands_cols.len();
        for (pass, &(c0, c1)) in bands_cols.iter().enumerate() {
            let mut bin = BufReader::with_capacity(4 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
            let mut held: FxHashMap<(i64, i64), Vec<u8>> = FxHashMap::default();
            let mut held_bytes = 0usize;
            // per cell: points written, and those in its own square (a cell with
            // only its neighbours' buffer points gets no file)
            let mut counts: FxHashMap<(i64, i64), (u64, u64)> = FxHashMap::default();
            let flush = |held: &mut FxHashMap<(i64, i64), Vec<u8>>| -> Result<(), String> {
                for (k, v) in held.iter_mut() {
                    if v.is_empty() { continue; }
                    let cd = tmp.join(format!("c_{}_{}", k.0, k.1));
                    create_dir_all(&cd).map_err(|e| format!("create cell folder: {e}"))?;
                    let mut f = std::fs::OpenOptions::new().append(true).create(true).open(cd.join("octree.bin"))
                        .map_err(|e| format!("open cell file: {e}"))?;
                    f.write_all(v).map_err(|e| format!("write cell file: {e}"))?;
                    v.clear();
                }
                Ok(())
            };
            let mut r0 = 0usize;
            let mut cur = 0u64;
            let mut block: Vec<u8> = Vec::new();
            while r0 < n_records {
                if crate::commands::cancel::stopped(&cancel) { let _ = std::fs::remove_dir_all(&tmp); return Err("Stopped — nothing was written.".into()); }
                let mut spans: Vec<(usize, usize, usize)> = Vec::new();
                block.clear();
                let mut r = r0;
                while r < n_records && (block.len() < 64 << 20 || spans.is_empty()) {
                    let h = &hier[r * 24..r * 24 + 24];
                    let off = u64::from_le_bytes(h[8..16].try_into().unwrap());
                    let sz = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
                    if sz > 0 {
                        if off != cur { bin.seek(SeekFrom::Start(off)).map_err(|e| format!("seek octree.bin: {e}"))?; cur = off; }
                        let start = block.len();
                        block.resize(start + sz, 0);
                        bin.read_exact(&mut block[start..]).map_err(|e| format!("read octree.bin: {e}"))?;
                        cur += sz as u64;
                        spans.push((r, start, sz));
                    }
                    r += 1;
                }
                let blk = &block;
                let parts: Vec<FxHashMap<(i64, i64), (Vec<u8>, u64)>> = spans.par_iter().map(|&(rec, start, sz)| {
                    let mut out: FxHashMap<(i64, i64), (Vec<u8>, u64)> = FxHashMap::default();
                    let mut pt = vec![0u8; stride];
                    for p in 0..sz / stride {
                        let o = start + p * stride;
                        pt.copy_from_slice(&blk[o..o + stride]);
                        let key = (rec as u32, p as u32);
                        let mut tree = i32::from_le_bytes(pt[12..16].try_into().unwrap());
                        if let Some(&(p_tree, p_sem, p_del)) = patches.get(&key) {
                            if p_del == 1 { continue; }
                            if p_tree >= 0 { tree = p_tree; }
                            if p_sem != 0 && has_sem { pt[20] = if p_sem == 3 { 0 } else { p_sem }; }
                        }
                        if let Some(&to) = remap.get(&tree) { tree = to; }
                        pt[12..16].copy_from_slice(&tree.to_le_bytes());
                        if let Some(&(sd, ld)) = deadwood.get(&key) {
                            if sd >= 0 { if let Some(c) = &dw[0] { c.write(&mut pt, sd as f64); } }
                            if ld >= 0 { if let Some(c) = &dw[1] { c.write(&mut pt, ld as f64); } }
                        }
                        let x = i32::from_le_bytes(pt[0..4].try_into().unwrap()) as f64 * scale[0] + offset[0];
                        let y = i32::from_le_bytes(pt[4..8].try_into().unwrap()) as f64 * scale[1] + offset[1];
                        let own = (((x - origin[0]) / size).floor() as i64, ((y - origin[1]) / size).floor() as i64);
                        for c in cells_along(x, origin[0], size, buffer) {
                            if c < c0 || c > c1 { continue; }
                            for rw in cells_along(y, origin[1], size, buffer) {
                                let e = out.entry((c, rw)).or_default();
                                e.0.extend_from_slice(&pt);
                                if (c, rw) == own { e.1 += 1; }
                            }
                        }
                    }
                    out
                }).collect();
                for part in parts {
                    for (k, (v, own)) in part {
                        let n = counts.entry(k).or_default();
                        n.0 += (v.len() / stride) as u64;
                        n.1 += own;
                        held_bytes += v.len();
                        held.entry(k).or_default().extend_from_slice(&v);
                    }
                }
                if held_bytes >= FLUSH_BYTES { flush(&mut held)?; held_bytes = 0; }
                r0 = r;
                progress("grid", 0.5 * ((pass as f32 + r0 as f32 / n_records.max(1) as f32) / n_passes as f32));
            }
            flush(&mut held)?;
            let mut list: Vec<((i64, i64), u64)> = counts.into_iter().filter(|(_, n)| n.1 > 0).map(|(k, n)| (k, n.0)).collect();
            list.sort_by_key(|((c, r), _)| (-*r, *c));
            cell_points.push(list);
        }
        (origin, bands_cols, cell_points, name)
    };

    // Each cell's points as a dataset of one node, exported as asked.
    create_dir_all(&out_dir).map_err(|e| format!("create {}: {e}", out_dir.display()))?;
    let stride = point_bytes_of(&meta)?;
    let total_cells: usize = cell_points.iter().map(|b| b.len()).sum();
    let mut files = Vec::with_capacity(total_cells);
    let mut done = 0usize;
    for band in &cell_points {
        // Every name of the band first, so an occupied name stops the export before it writes.
        let names: Vec<(PathBuf, String)> = band.iter().map(|&((c, r), _)| {
            let x = origin[0] + c as f64 * size;
            let y = origin[1] + r as f64 * size;
            let n = file_name(pattern, &name, x, y, c, r, &ext);
            (out_dir.join(&n), n)
        }).collect();
        let mut seen = std::collections::HashSet::new();
        for (p, n) in &names {
            if !seen.insert(n.to_lowercase()) { let _ = std::fs::remove_dir_all(&tmp); return Err(format!("the name pattern gives two cells the name {n}")); }
            if p.exists() && !overwrite { let _ = std::fs::remove_dir_all(&tmp); return Err(format!("{} exists — choose an empty folder or allow overwriting", p.display())); }
        }
        for (&((c, r), n), (target, fname)) in band.iter().zip(names) {
            if crate::commands::cancel::stopped(&cancel) { let _ = std::fs::remove_dir_all(&tmp); return Err(format!("Stopped — {done} of {total_cells} tiles were written.")); }
            let cd = tmp.join(format!("c_{c}_{r}"));
            let bytes = std::fs::metadata(cd.join("octree.bin")).map(|m| m.len()).unwrap_or(0);
            debug_assert_eq!(bytes, n * stride as u64);
            let mut cm = meta.clone();
            if let Some(o) = cm.as_object_mut() {
                o.insert("pointCount".into(), serde_json::json!(n));
                o.insert("name".into(), serde_json::json!(fname));
                o.insert("tiles".into(), serde_json::json!([]));
            }
            write_file_atomic(&cd.join("metadata.json"), &serde_json::to_vec_pretty(&cm).map_err(|e| e.to_string())?, "metadata.json")?;
            let mut rec = [0u8; 24];
            rec[1] = 3;
            rec[4..8].copy_from_slice(&(n.min(u32::MAX as u64) as u32).to_le_bytes());
            rec[16..24].copy_from_slice(&bytes.to_le_bytes());
            std::fs::write(cd.join("hierarchy.bin"), rec).map_err(|e| format!("write cell hierarchy: {e}"))?;
            let base = 0.5 + 0.5 * done as f32 / total_cells.max(1) as f32;
            let span = 0.5 / total_cells.max(1) as f32;
            let report = run_export_request(&|p| progress("grid", base + span * p), &cd.to_string_lossy(), &target.to_string_lossy(), req.clone())
                .map_err(|e| { let _ = std::fs::remove_dir_all(&tmp); format!("{fname}: {e}") })?;
            let _ = std::fs::remove_dir_all(&cd);
            let x = origin[0] + c as f64 * size;
            let y = origin[1] + r as f64 * size;
            files.push(GridFile { name: fname, path: target.to_string_lossy().into_owned(), col: c, row: r, square: [x, y, x + size, y + size], points: report.written, las14_because: report.las14_because });
            done += 1;
        }
    }
    drop(cleanup);
    progress("done", 1.0);
    Ok(GridExportReport {
        out_dir: out_dir.to_string_lossy().into_owned(),
        files,
        tile_size: size,
        origin,
        buffer,
        passes: bands_cols.len(),
        duration_ms: started.elapsed().as_millis() as u64,
    })
}

struct TmpDir(PathBuf);
impl Drop for TmpDir {
    fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); }
}

struct ExportPatchesAll {
    main: super::patch_index::RecGated<(i32, u8, u8)>,
    deadwood: super::patch_index::RecGated<(i32, i32)>,
}

fn read_patches(dir: &Path) -> Result<ExportPatchesAll, String> {
    let p = parse_export_patches_full(&dir.join("patches.bin"))?;
    Ok(ExportPatchesAll { main: p.main, deadwood: p.deadwood })
}

/// The grid export for the desktop application, into a folder the user chose.
#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub async fn octree_export_grid(
    state: tauri::State<'_, crate::state::AppState>,
    window: tauri::Window,
    octree_dir: String,
    mut grid: GridSpec,
    options: Option<ExportRequest>,
) -> Result<GridExportReport, String> {
    grid.out_dir = state.authorise_path(&grid.out_dir).map_err(|e| e.to_string())?.to_string_lossy().into_owned();
    let progress = crate::progress::Progress::window(window, "octree-progress");
    let req = options.unwrap_or_default();
    crate::rt::spawn_blocking(move || {
        run_export_grid(&|stage, p| super::emit_progress(&progress, stage, p), &octree_dir, &grid, &req)
    })
    .await
    .map_err(|e| format!("join error: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_point_is_in_every_cell_whose_buffered_square_holds_it() {
        assert_eq!(cells_along(5.0, 0.0, 10.0, 0.0), 0..=0);
        assert_eq!(cells_along(10.0, 0.0, 10.0, 0.0), 1..=1, "a cell owns its lower edge");
        assert_eq!(cells_along(9.5, 0.0, 10.0, 1.0), 0..=1);
        assert_eq!(cells_along(10.5, 0.0, 10.0, 1.0), 0..=1);
        assert_eq!(cells_along(5.0, 0.0, 10.0, 1.0), 0..=0);
        assert_eq!(cells_along(-0.5, 0.0, 10.0, 1.0), -1..=0);
        assert_eq!(cells_along(9.0, 0.0, 10.0, 1.0), 0..=1, "the next cell's buffer starts at 9");
        assert_eq!(cells_along(11.0, 0.0, 10.0, 1.0), 1..=1, "and this cell's ends before 11");
    }

    #[test]
    fn names_come_from_the_pattern() {
        assert_eq!(file_name("{name}_{x}_{y}", "plot", 500_100.0, 6_800_200.0, 3, 4, "laz"), "plot_500100_6800200.laz");
        assert_eq!(file_name("t_{col}_{row}", "p", 0.5, 0.25, -1, 2, "las"), "t_-1_2.las");
        assert_eq!(file_name("{name}_{x}", "a/b", 2.5, 0.0, 0, 0, "las"), "a_b_2.5.las");
    }
}
