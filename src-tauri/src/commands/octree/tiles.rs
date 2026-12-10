// Tiled point clouds: several LAS/LAZ tiles as one dataset, and
// the dataset back out as those tiles.
//
// * Import (`run_convert_tiles`): every file is binned into one octree on one
//   grid, so the forest pass, Tree review, editing and the label transfer see
//   one cloud and a branch in the next tile keeps its stem's tree id. Each
//   point carries two extra columns: `source_tile` (the tile's number, 1…N,
//   in file-name order) and `source_index` (its position in its own file).
//   `source_tiles.json` beside the dataset lists the files.
// * Overlap: where two tiles' extents meet (a buffer around each tile), a
//   point that an earlier tile already has at exactly the same position on
//   the dataset's grid is left out, and the pair goes to
//   `source_tiles/twins_<tile>.bin`, so the export gives the left-out copy
//   what its twin got. Only points inside the overlap of two extents are
//   looked at, and a tile's lookup table is dropped once the last tile
//   overlapping it is read. `overlap: keep` keeps every copy.
// * One file is a tiled dataset of one tile: a single tile imported this way
//   is processed on its own and exported back as the same file.
// * Export (`run_export_tiles`): each chosen source file is read again and
//   written under its own name into another folder, point for point in its
//   own order, every field as it was, plus `tree_id` and `semantic_class`
//   (and the dataset's classification). One pass over the octree spills
//   each point's labels to its tile; a tile's labels are then 15 bytes a
//   point while that tile is written.

use std::fs::{create_dir_all, File};
use std::io::{BufReader, BufWriter, Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};

use laz::laszip::parallel::ParLasZipDecompressor;
use laz::laszip::LazVlr;
use rayon::prelude::*;
use rustc_hash::FxHashMap;
use schemars::JsonSchema;
use serde::{Deserialize, Serialize};

use super::{
    choose_quantisation, class_names_from_las_vlrs, crs_from_las_vlrs, extra_dim_is_scalar, extra_layout,
    import_unit_conversion, is_deadwood_name, las_standard_record_length, layout_find, layout_stride,
    lock_dataset, minmax_fold, minmax_report, parse_export_patches_full, parse_extra_dims, parse_remap,
    point_bytes_of, read_extra_as_i32, read_extra_as_semantic_u8, read_extra_raw_f64,
    record_gps_time_type, record_source_grid, vertical_units_from_las_vlrs, write_export_descriptor,
    write_file_atomic, write_metadata, Aabb, ChunkSink, ColSource, ExtraCol, ExtraColumnReport, ExtraKind,
    LasExtraDim, OctreeImportResult, SourceGrid, StagedSink, StdField, ACCEL_GRID, BASE_POINT_BYTES, GRID_CUBED,
    GRID_SIZE, HARD_MAX_DEPTH, LAYING_DEADWOOD_NAME, STANDING_DEADWOOD_NAME, TARGET_NODE_CELLS,
};

/// The column with each point's tile number (1…N).
pub const SOURCE_TILE_COLUMN: &str = "source_tile";
/// The column with each point's position in its own file (0-based).
pub const SOURCE_INDEX_COLUMN: &str = "source_index";
/// The list of source files beside the dataset.
pub const MANIFEST_FILE: &str = "source_tiles.json";
/// The folder of left-out duplicates, one file per tile that kept the twin.
pub const TWINS_DIR: &str = "source_tiles";
const MANIFEST_VERSION: u32 = 1;
/// One twin record: index in the kept tile (u64), the tile that left its
/// copy out (u32), the copy's index there (u64).
const TWIN_REC: usize = 20;

/// What to do with the copies of a point in two tiles' overlap.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize, JsonSchema, Default)]
#[serde(rename_all = "lowercase")]
pub enum Overlap {
    /// Keep the first tile's copy; the others are written back from it.
    #[default]
    Dedupe,
    /// Keep every copy.
    Keep,
    /// Keep each tile's own square only: a point past it, where a
    /// neighbour's square begins, is the neighbour's (its buffer), whether
    /// or not the neighbour has the very same point. The export writes such
    /// a point back with the labels of the nearest point the dataset holds.
    Core,
}

/// One tree id joined to another across a tile seam at import.
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct SeamMerge {
    pub from: i32,
    pub to: i32,
    /// Buffer voxels (10 cm) that showed the two ids on one spot.
    pub evidence: u32,
}

/// One source file of a tiled dataset.
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct SourceTile {
    /// 1…N, the value of `source_tile`.
    pub tile: u32,
    /// The file name, which the export writes under again.
    pub name: String,
    /// Where the file was at import.
    pub path: String,
    /// Points in the file.
    pub points: u64,
    /// Points of the file the dataset holds (the rest are duplicates of an earlier tile's).
    pub kept: u64,
    /// Points left out as duplicates of an earlier tile's.
    pub duplicates: u64,
    /// The file's extent in metres, from its header.
    pub min: [f64; 3],
    pub max: [f64; 3],
    /// File size in bytes at import, to notice a changed file.
    pub file_size: u64,
    pub point_format: u8,
    pub las_version: String,
    /// The file's coordinate grid fits the dataset's, so its coordinates come back exactly.
    pub exact_grid: bool,
    /// The tile's own square [xmin, ymin, xmax, ymax] (overlap "core"): where
    /// the tile kept its points. A side with no neighbour is the file's edge.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub core: Option<[f64; 4]>,
    /// Points past the square left to the neighbour (overlap "core").
    #[serde(default)]
    pub cropped: u64,
    /// Added to the tile's own tree ids at import (tree ids per tile), 0 otherwise.
    #[serde(default)]
    pub tree_id_offset: i64,
}

/// `source_tiles.json`.
#[derive(Clone, Debug, Serialize, Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase")]
pub struct SourceTiles {
    pub version: u32,
    pub overlap: Overlap,
    pub tiles: Vec<SourceTile>,
    /// Seconds since 1970 at import.
    pub created_at: u64,
    /// Tree ids of tiles segmented each on their own, joined where the
    /// buffers showed them to be one tree (written to treemap.json).
    #[serde(default)]
    pub seam_merges: Vec<SeamMerge>,
}

/// Read a dataset's `source_tiles.json`; None when it has none.
pub fn read_manifest(dir: &Path) -> Result<Option<SourceTiles>, String> {
    let p = dir.join(MANIFEST_FILE);
    let bytes = match std::fs::read(&p) {
        Ok(b) => b,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("read {MANIFEST_FILE}: {e}")),
    };
    let m: SourceTiles = serde_json::from_slice(&bytes).map_err(|e| format!("parse {MANIFEST_FILE}: {e}"))?;
    if m.version > MANIFEST_VERSION {
        return Err(format!("{MANIFEST_FILE} version {} is newer than this program reads", m.version));
    }
    Ok(Some(m))
}

fn twins_path(dir: &Path, tile: u32) -> PathBuf {
    dir.join(TWINS_DIR).join(format!("twins_{tile:05}.bin"))
}

/// The LAS/LAZ files of `sources`: files as given, folders as their LAS/LAZ
/// files (not recursive). Sorted by file name, which numbers the tiles.
pub fn expand_sources(sources: &[String]) -> Result<Vec<PathBuf>, String> {
    let is_cloud = |p: &Path| {
        p.extension().and_then(|e| e.to_str()).map(|e| e.eq_ignore_ascii_case("las") || e.eq_ignore_ascii_case("laz")).unwrap_or(false)
    };
    let mut out: Vec<PathBuf> = Vec::new();
    for s in sources {
        let s = s.trim();
        if s.is_empty() { continue; }
        let p = PathBuf::from(s);
        if p.is_dir() {
            let rd = std::fs::read_dir(&p).map_err(|e| format!("read folder {}: {e}", p.display()))?;
            for entry in rd.flatten() {
                let f = entry.path();
                if f.is_file() && is_cloud(&f) { out.push(f); }
            }
        } else if p.is_file() {
            if !is_cloud(&p) {
                return Err(format!("{} is not a LAS or LAZ file; tiles are LAS or LAZ", p.display()));
            }
            out.push(p);
        } else {
            return Err(format!("{} is not a file or a folder", p.display()));
        }
    }
    let name_of = |p: &PathBuf| p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
    out.sort_by(|a, b| name_of(a).to_lowercase().cmp(&name_of(b).to_lowercase()).then_with(|| a.cmp(b)));
    out.dedup();
    if out.is_empty() {
        return Err("no LAS or LAZ files among the sources".into());
    }
    for w in out.windows(2) {
        if name_of(&w[0]).eq_ignore_ascii_case(&name_of(&w[1])) {
            return Err(format!(
                "two tiles are both named {} ({} and {}); the export writes tiles back under their names, so the names must differ",
                name_of(&w[0]), w[0].display(), w[1].display()
            ));
        }
    }
    Ok(out)
}

/// What the importer knows of one file before reading its points.
struct TileSource {
    path: PathBuf,
    name: String,
    total: u64,
    format_id: u8,
    point_size: usize,
    base_size: usize,
    /// Scale and offset of the file's coordinates, in metres.
    las_scale: [f64; 3],
    las_offset: [f64; 3],
    /// Extent in metres.
    bounds: Aabb,
    declared: Option<serde_json::Value>,
    dims: Vec<LasExtraDim>,
    laz_vlr: Option<Vec<u8>>,
    offset_to_point_data: u64,
    file_size: u64,
    version: String,
    gps_standard: bool,
}

fn read_tile_header(path: &Path) -> Result<TileSource, String> {
    let shown = path.display();
    let f = File::open(path).map_err(|e| format!("open {shown}: {e}"))?;
    let file_size = f.metadata().map(|m| m.len()).unwrap_or(0);
    let header = las::Header::new(BufReader::with_capacity(1 << 16, f)).map_err(|e| format!("{shown}: parse header: {e}"))?;
    let lh = header.bounds();
    let format_id = header.point_format().to_u8().map_err(|e| format!("{shown}: point format: {e}"))?;
    let tr = header.transforms();
    let declared = crs_from_las_vlrs(header.vlrs());
    let units = import_unit_conversion(
        declared.as_ref(),
        vertical_units_from_las_vlrs(header.vlrs()),
        [lh.min.x, lh.min.y, lh.min.z],
        [lh.max.x, lh.max.y, lh.max.z],
    ).map_err(|e| format!("{shown}: {e}"))?;
    let declared = units.crs.clone().or(declared);
    let declared = match class_names_from_las_vlrs(header.vlrs()) {
        None => declared,
        Some(names) => {
            let mut d = declared.unwrap_or_else(|| serde_json::json!({}));
            if let Some(o) = d.as_object_mut() { o.insert("classNames".into(), names); }
            Some(d)
        }
    };
    let laz_vlr = header.vlrs().iter()
        .find(|v| v.user_id == LazVlr::USER_ID && v.record_id == LazVlr::RECORD_ID)
        .map(|v| v.data.clone());
    let mut probe = File::open(path).map_err(|e| format!("reopen {shown}: {e}"))?;
    let raw_h = las::raw::Header::read_from(&mut probe).map_err(|e| format!("{shown}: parse raw header: {e}"))?;
    Ok(TileSource {
        path: path.to_path_buf(),
        name: path.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(),
        total: header.number_of_points(),
        format_id,
        point_size: header.point_format().len() as usize,
        base_size: las_standard_record_length(format_id),
        las_scale: [tr.x.scale * units.xy, tr.y.scale * units.xy, tr.z.scale * units.z],
        las_offset: [tr.x.offset * units.xy, tr.y.offset * units.xy, tr.z.offset * units.z],
        bounds: Aabb {
            min: [lh.min.x * units.xy, lh.min.y * units.xy, lh.min.z * units.z],
            max: [lh.max.x * units.xy, lh.max.y * units.xy, lh.max.z * units.z],
        },
        declared,
        dims: parse_extra_dims(header.vlrs()),
        laz_vlr,
        offset_to_point_data: u64::from(raw_h.offset_to_point_data),
        file_size,
        version: format!("{}.{}", header.version().major, header.version().minor),
        gps_standard: matches!(header.gps_time_type(), las::GpsTimeType::Standard),
    })
}

/// Where one column of the new dataset comes from, for one file.
enum Src {
    Col(ColSource),
    Tile,
    Index,
}

/// The columns the import asked for, resolved against one file: the same
/// names and kinds for every file, from the file's own dimensions.
#[allow(clippy::too_many_arguments)]
fn plan_for(
    t: &TileSource,
    extra_names: &[String],
    include_deadwood: bool,
    standing_name: &str,
    laying_name: &str,
) -> Result<Vec<(String, Src, ExtraKind)>, String> {
    let resolve = |wanted: &str| -> Option<LasExtraDim> {
        if wanted.is_empty() { return None; }
        let w = wanted.to_lowercase();
        t.dims.iter().find(|d| d.name_lower == w).cloned()
    };
    let scalar = |what: &str, name: &str, d: Option<LasExtraDim>| -> Result<Option<LasExtraDim>, String> {
        match d {
            None if name.is_empty() => Ok(None),
            None => Err(format!("{}: {what} column '{name}' is not an Extra-Bytes dimension in this file", t.name)),
            Some(d) if !extra_dim_is_scalar(d.data_type) =>
                Err(format!("{}: {what} column '{name}' has unsupported LAS type {} (not a numeric scalar)", t.name, d.data_type)),
            Some(d) => Ok(Some(d)),
        }
    };
    let mut plan: Vec<(String, Src, ExtraKind)> = Vec::new();
    for raw in extra_names {
        let want = raw.trim();
        if want.is_empty() || is_deadwood_name(want) { continue; }
        if want.eq_ignore_ascii_case(SOURCE_TILE_COLUMN) ||want.eq_ignore_ascii_case(SOURCE_INDEX_COLUMN) { continue; }
        if plan.iter().any(|(n, _, _)| n.eq_ignore_ascii_case(want)) { continue; }
        if let Some(sf) = StdField::by_name(want) {
            if !sf.available(t.format_id) {
                return Err(format!("{}: '{want}' is not in this file: point format {} does not carry {}", t.name, t.format_id, sf.name()));
            }
            plan.push((sf.name().to_string(), Src::Col(ColSource::Std(sf)), sf.kind()));
            continue;
        }
        let d = scalar("extra", want, resolve(want))?.expect("a named column resolves or fails");
        let kind = super::extra_dim_kind(&d);
        plan.push((want.to_string(), Src::Col(ColSource::Dim(d)), kind));
    }
    plan.push((SOURCE_TILE_COLUMN.to_string(), Src::Tile, ExtraKind::F32));
    plan.push((SOURCE_INDEX_COLUMN.to_string(), Src::Index, ExtraKind::F64));
    if include_deadwood {
        let s = scalar("standing deadwood", standing_name, resolve(standing_name))?;
        let l = scalar("laying deadwood", laying_name, resolve(laying_name))?;
        plan.push((STANDING_DEADWOOD_NAME.to_string(), Src::Col(ColSource::Deadwood(s)), ExtraKind::F32));
        plan.push((LAYING_DEADWOOD_NAME.to_string(), Src::Col(ColSource::Deadwood(l)), ExtraKind::F32));
    }
    Ok(plan)
}

/// The rectangle two extents share, widened by `eps`; None when apart.
fn overlap_rect(a: &Aabb, b: &Aabb, eps: f64) -> Option<[f64; 4]> {
    let x0 = a.min[0].max(b.min[0]) - eps;
    let x1 = a.max[0].min(b.max[0]) + eps;
    let y0 = a.min[1].max(b.min[1]) - eps;
    let y1 = a.max[1].min(b.max[1]) + eps;
    (x0 <= x1 && y0 <= y1).then_some([x0, y0, x1, y1])
}

#[inline]
fn in_rect(x: f64, y: f64, r: &[f64; 4]) -> bool {
    x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3]
}

/// A tile's own square: each side a bound, or none where no neighbour's
/// square begins (the file's edge, kept whole). Lower sides in, upper out.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
struct Square {
    lo: [Option<f64>; 2],
    hi: [Option<f64>; 2],
}

impl Square {
    #[inline]
    fn holds(&self, x: f64, y: f64) -> bool {
        let p = [x, y];
        (0..2).all(|a| self.lo[a].map_or(true, |v| p[a] >= v) && self.hi[a].map_or(true, |v| p[a] < v))
    }
    /// As a rectangle, the file's extent where a side is open.
    fn rect(&self, ext: &Aabb) -> [f64; 4] {
        [self.lo[0].unwrap_or(ext.min[0]), self.lo[1].unwrap_or(ext.min[1]), self.hi[0].unwrap_or(ext.max[0]), self.hi[1].unwrap_or(ext.max[1])]
    }
}

/// Each tile's own square.
///
/// * With a grid size: the cell (from `origin`, default 0, 0) that holds the
///   middle of the tile's extent; a side with no tile in the next cell is open.
/// * Without: where two extents overlap in a band along a side (a buffer
///   each), the middle of the band is the border between them. A corner
///   where only diagonal neighbours meet decides nothing; a side with no band
///   is open. This needs no grid at all, so it serves irregular tilings and
///   the tiles at the edge of an area, whose extent the data leaves short.
fn tile_squares(bounds: &[Aabb], names: &[String], size: Option<f64>, origin: Option<[f64; 2]>) -> Result<Vec<Square>, String> {
    let n = bounds.len();
    let mut sq = vec![Square::default(); n];
    if let Some(s) = size {
        if !(s.is_finite() && s > 0.0) { return Err(format!("tileSize {s}: give the side of a tile in metres")); }
        let o = origin.unwrap_or([0.0, 0.0]);
        let cell: Vec<[i64; 2]> = bounds.iter().map(|b| {
            let c = b.center();
            [((c[0] - o[0]) / s).floor() as i64, ((c[1] - o[1]) / s).floor() as i64]
        }).collect();
        for i in 0..n {
            for j in i + 1..n {
                if cell[i] == cell[j] {
                    return Err(format!("{} and {} fall in one {s} m cell of the grid — check the tile size and origin", names[i], names[j]));
                }
            }
        }
        let occupied: std::collections::HashSet<[i64; 2]> = cell.iter().copied().collect();
        for i in 0..n {
            for a in 0..2 {
                let lo = o[a] + cell[i][a] as f64 * s;
                let mut prev = cell[i];
                prev[a] -= 1;
                let mut next = cell[i];
                next[a] += 1;
                sq[i].lo[a] = occupied.contains(&prev).then_some(lo);
                sq[i].hi[a] = occupied.contains(&next).then_some(lo + s);
            }
        }
        return Ok(sq);
    }
    for i in 0..n {
        for j in i + 1..n {
            let (a, b) = (&bounds[i], &bounds[j]);
            let Some(r) = overlap_rect(a, b, 0.0) else { continue };
            let (w, h) = (r[2] - r[0], r[3] - r[1]);
            let min_w = (a.max[0] - a.min[0]).min(b.max[0] - b.min[0]);
            let min_h = (a.max[1] - a.min[1]).min(b.max[1] - b.min[1]);
            if w > 0.5 * min_w && h > 0.5 * min_h {
                return Err(format!("{} and {} cover much the same area — not tiles of one grid (overlap \"core\" needs neighbours meeting in buffers)", names[i], names[j]));
            }
            // neighbours along x: a band narrow in x, along much of their height
            for (axis, band, along, along_min) in [(0usize, w, h, min_h), (1usize, h, w, min_w)] {
                if band < along && along >= 0.5 * along_min {
                    let mid = 0.5 * (r[axis] + r[axis + 2]);
                    let (lo_t, hi_t) = if a.center()[axis] <= b.center()[axis] { (i, j) } else { (j, i) };
                    sq[lo_t].hi[axis] = Some(sq[lo_t].hi[axis].map_or(mid, |v: f64| v.min(mid)));
                    sq[hi_t].lo[axis] = Some(sq[hi_t].lo[axis].map_or(mid, |v: f64| v.max(mid)));
                }
            }
        }
    }
    Ok(sq)
}

/// The import's options beyond what every import takes.
#[derive(Clone, Debug, Default)]
pub struct TileImportOptions {
    pub tree_id_extra_name: String,
    pub semantic_extra_name: String,
    pub standing_deadwood_extra_name: String,
    pub laying_deadwood_extra_name: String,
    pub extra_names: Vec<String>,
    pub include_deadwood: bool,
    pub overlap: Overlap,
    /// Overlap "core": the grid the tiles were cut on (side, metres); none
    /// finds the borders in the middle of the overlapping buffers.
    pub tile_size: Option<f64>,
    /// …and its origin (default 0, 0).
    pub grid_origin: Option<[f64; 2]>,
    /// Tiles segmented each on their own: their tree ids are made distinct
    /// (each tile's above the tiles before it), and a tree a seam cut in two
    /// is joined again where the buffers show both ids on one spot.
    pub tree_ids_per_tile: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TileImportResult {
    #[serde(flatten)]
    pub import: OctreeImportResult,
    /// The source tiles, as source_tiles.json lists them.
    pub tiles: Vec<SourceTile>,
    /// Points in all the files.
    pub source_points: u64,
    /// Copies left out because an earlier tile has the same point.
    pub duplicates: u64,
    /// Points the octree could not hold (a full deepest node); the export writes them without labels.
    pub lost: u64,
    /// Points past their tile's own square, left to the neighbour (overlap "core").
    pub cropped: u64,
    /// Trees joined across seams (tree ids per tile).
    pub seam_merges: Vec<SeamMerge>,
    /// Every file's grid fits the dataset's: coordinates come back exactly.
    pub exact_grid: bool,
    pub warnings: Vec<String>,
}

/// Several LAS/LAZ tiles into one dataset — see the module comment.
#[allow(clippy::too_many_arguments)]
pub fn run_convert_tiles(
    progress: StagedSink,
    sources: &[String],
    out_dir: &str,
    name: &str,
    scanner_type: &str,
    root_spacing: f64,
    max_depth: u32,
    opts: &TileImportOptions,
) -> Result<TileImportResult, String> {
    convert_tiles_into(progress, sources, out_dir, name, scanner_type, root_spacing, max_depth, opts, None, &mut false)
}

/// run_convert_tiles that a Stop (the "import" stage) can end, as
/// run_convert_stoppable does for one file: between tiles, and inside
/// the octree build. A stopped import leaves no partial dataset; a
/// dataset being replaced stays as it was if the Stop comes before the
/// build starts.
#[allow(clippy::too_many_arguments)]
pub fn run_convert_tiles_stoppable(
    progress: StagedSink,
    sources: &[String],
    out_dir: &str,
    name: &str,
    scanner_type: &str,
    root_spacing: f64,
    max_depth: u32,
    opts: &TileImportOptions,
    cancel: &std::sync::atomic::AtomicBool,
) -> Result<TileImportResult, String> {
    let out_path = crate::fsgrant::os_path(out_dir);
    let existed = out_path.join("metadata.json").exists();
    let mut building = false;
    let result = convert_tiles_into(progress, sources, out_dir, name, scanner_type, root_spacing, max_depth, opts, Some(cancel), &mut building);
    if result.is_err() && crate::commands::cancel::stopped(cancel) {
        // The twins written while reading belong to the stopped run.
        if existed && !building { let _ = std::fs::remove_dir_all(out_path.join(TWINS_DIR)); }
        super::clean_stopped_import(&out_path, existed, building);
        return Err(if existed && !building {
            format!("{}; the dataset that was there is unchanged.", super::IMPORT_STOPPED)
        } else {
            format!("{}; the partial dataset was removed.", super::IMPORT_STOPPED)
        });
    }
    result
}

#[allow(clippy::too_many_arguments)]
fn convert_tiles_into(
    progress: StagedSink,
    sources: &[String],
    out_dir: &str,
    name: &str,
    scanner_type: &str,
    root_spacing: f64,
    max_depth: u32,
    opts: &TileImportOptions,
    cancel: Option<&std::sync::atomic::AtomicBool>,
    building: &mut bool,
) -> Result<TileImportResult, String> {
    let started = std::time::Instant::now();
    let max_depth = max_depth.min(HARD_MAX_DEPTH);
    let paths = expand_sources(sources)?;
    let out_path = crate::fsgrant::os_path(out_dir);
    create_dir_all(&out_path).map_err(|e| format!("create out dir: {e}"))?;
    progress("open", 0.0);

    // 1. Every header: extents, grids, coordinate systems, columns.
    let tiles: Vec<TileSource> = paths.iter().map(|p| read_tile_header(p)).collect::<Result<_, _>>()?;
    let mut warnings: Vec<String> = Vec::new();
    let declared = tiles.iter().find_map(|t| t.declared.clone());
    if let Some(d) = &declared {
        let key = |v: &serde_json::Value| (v.get("crs").cloned(), v.get("vertical").cloned());
        for t in &tiles {
            if let Some(td) = &t.declared {
                if key(td) != key(d) {
                    return Err(format!(
                        "{} is in another coordinate system than {} — tiles of one dataset share one",
                        t.name, tiles.iter().find(|t| t.declared.is_some()).map(|t| t.name.as_str()).unwrap_or("")
                    ));
                }
            }
        }
        let silent: Vec<&str> = tiles.iter().filter(|t| t.declared.is_none()).map(|t| t.name.as_str()).collect();
        if !silent.is_empty() {
            warnings.push(format!("{} tile(s) declare no coordinate system; read as the others' ({})", silent.len(), silent.join(", ")));
        }
    }
    if tiles.iter().any(|t| t.gps_standard) != tiles.iter().all(|t| t.gps_standard) {
        warnings.push("the tiles mix GPS time types (standard and week seconds)".into());
    }

    // 2. One grid for all: the cube around every extent, on the first file's grid.
    let mut union = tiles[0].bounds;
    for t in &tiles[1..] {
        for a in 0..3 {
            union.min[a] = union.min[a].min(t.bounds.min[a]);
            union.max[a] = union.max[a].max(t.bounds.max[a]);
        }
    }
    let bbox = union.cube_around();
    // The finest grid every tile lies on, when the extent fits in it:
    // then every coordinate of every file is a whole number of steps,
    // and nothing is rounded. Otherwise the first file's grid, and the
    // tiles off it are said below.
    let src_grid = SourceGrid { scale: tiles[0].las_scale, offset: tiles[0].las_offset };
    let (scale, offset) = match common_grid(&tiles, &bbox) {
        Some(g) => g,
        None => choose_quantisation(bbox, Some(&src_grid)),
    };
    let fits = |t: &TileSource| (0..3).all(|a| {
        let ratio = t.las_scale[a] / scale[a];
        let steps = (t.las_offset[a] - offset[a]) / scale[a];
        (ratio - ratio.round()).abs() < 1e-6 && ratio.round() >= 1.0 && (steps - steps.round()).abs() < 1e-3
    });
    let exact: Vec<bool> = tiles.iter().map(fits).collect();
    let exact_grid = exact.iter().all(|&e| e);
    if !exact_grid {
        let off: Vec<&str> = tiles.iter().zip(&exact).filter(|(_, &e)| !e).map(|(t, _)| t.name.as_str()).collect();
        warnings.push(format!("{} tile(s) are on another coordinate grid and are rounded onto the dataset's ({}); exported tiles keep their own coordinates", off.len(), off.join(", ")));
    }
    let inv_scale = [1.0 / scale[0], 1.0 / scale[1], 1.0 / scale[2]];
    let inv_cell = [
        GRID_SIZE as f64 / (bbox.max[0] - bbox.min[0]).max(1e-9),
        GRID_SIZE as f64 / (bbox.max[1] - bbox.min[1]).max(1e-9),
        GRID_SIZE as f64 / (bbox.max[2] - bbox.min[2]).max(1e-9),
    ];

    // 3. The columns, the same for every file.
    let tree_name = opts.tree_id_extra_name.trim();
    let sem_name = opts.semantic_extra_name.trim();
    let mut plans = Vec::with_capacity(tiles.len());
    let mut tree_dims = Vec::with_capacity(tiles.len());
    let mut sem_dims = Vec::with_capacity(tiles.len());
    for t in &tiles {
        let plan = plan_for(t, &opts.extra_names, opts.include_deadwood,
            opts.standing_deadwood_extra_name.trim(), opts.laying_deadwood_extra_name.trim())?;
        let find = |what: &str, name: &str| -> Result<Option<LasExtraDim>, String> {
            if name.is_empty() { return Ok(None); }
            let w = name.to_lowercase();
            match t.dims.iter().find(|d| d.name_lower == w) {
                None => Err(format!("{}: {what} column '{name}' is not an Extra-Bytes dimension in this file", t.name)),
                Some(d) if !extra_dim_is_scalar(d.data_type) => Err(format!("{}: {what} column '{name}' has unsupported LAS type {}", t.name, d.data_type)),
                Some(d) => Ok(Some(d.clone())),
            }
        };
        tree_dims.push(find("tree_id", tree_name)?);
        sem_dims.push(find("semantic", sem_name)?);
        plans.push(plan);
    }
    let cols: Vec<ExtraCol> = {
        let mut out = Vec::new();
        let mut off = BASE_POINT_BYTES;
        for (i, (name, _, _)) in plans[0].iter().enumerate() {
            // A column an f32 holds in one tile and only an f64 in
            // another is kept as the f64, so no tile's values are cut.
            let kind = if plans.iter().any(|p| p[i].2 == ExtraKind::F64) { ExtraKind::F64 } else { ExtraKind::F32 };
            out.push(ExtraCol { name: name.clone(), kind, offset: off });
            off += kind.width();
        }
        out
    };
    let stride = layout_stride(&cols);
    let n_extras = cols.len();

    // 4. Overlaps: for each tile, the earlier tiles it meets (where its
    //    points may be copies) and whether any later one meets it (where
    //    its points go into the lookup table).
    let eps = scale[0].max(scale[1]) * 0.5 + 1e-3;
    let dedupe = opts.overlap == Overlap::Dedupe && tiles.len() > 1;
    let crop = opts.overlap == Overlap::Core && tiles.len() > 1;
    let mut earlier: Vec<Vec<(usize, [f64; 4])>> = vec![Vec::new(); tiles.len()];
    let mut later: Vec<Vec<[f64; 4]>> = vec![Vec::new(); tiles.len()];
    let mut last_partner: Vec<usize> = (0..tiles.len()).collect();
    // overlap "core": each tile's square, and the squares of the tiles it meets
    let names: Vec<String> = tiles.iter().map(|t| t.name.clone()).collect();
    let squares: Vec<Square> = if crop {
        tile_squares(&tiles.iter().map(|t| t.bounds).collect::<Vec<_>>(), &names, opts.tile_size, opts.grid_origin)?
    } else { vec![Square::default(); tiles.len()] };
    let mut neighbours: Vec<Vec<Square>> = vec![Vec::new(); tiles.len()];
    if dedupe || crop {
        for t in 0..tiles.len() {
            for s in 0..t {
                if let Some(r) = overlap_rect(&tiles[s].bounds, &tiles[t].bounds, eps) {
                    if dedupe {
                        earlier[t].push((s, r));
                        later[s].push(r);
                        last_partner[s] = last_partner[s].max(t);
                    } else {
                        neighbours[t].push(squares[s]);
                        neighbours[s].push(squares[t]);
                    }
                }
            }
        }
    }
    if crop && squares.iter().all(|s| *s == Square::default()) {
        warnings.push("no two tiles meet in a buffer: nothing was cropped (give the tile size if the tiles have no overlap)".into());
    }
    // Tree ids per tile: each tile's ids above the tiles' before it. The
    // copies left out (duplicates, buffers) keep their own tile's id as
    // evidence of which tree they are on the other side of the seam.
    let per_tile_ids = opts.tree_ids_per_tile && !tree_name.is_empty();
    if opts.tree_ids_per_tile && tree_name.is_empty() {
        warnings.push("tree ids per tile asked for, but no tree id column chosen: nothing to make distinct".into());
    }
    let mut id_offsets = vec![0i64; tiles.len()];
    let mut next_offset: i64 = 0;
    // 10 cm voxel → (tile, id) of left-out copies with a tree id
    let mut evidence: FxHashMap<[i32; 3], Vec<(u32, i32)>> = FxHashMap::default();
    let ev_inv = 10.0; // 1 / 0.1 m
    let twins_dir = out_path.join(TWINS_DIR);
    let _ = std::fs::remove_dir_all(&twins_dir);
    let _ = std::fs::remove_file(out_path.join(MANIFEST_FILE));
    let mut twin_writers: FxHashMap<usize, BufWriter<File>> = FxHashMap::default();

    // 5. Bin every file into the shared chunks.
    let source_points: u64 = tiles.iter().map(|t| t.total).sum();
    let mut sink = ChunkSink::new(out_path.join(".chunks_tmp"), source_points.saturating_mul(stride as u64))?;
    let num_threads = rayon::current_num_threads().clamp(1, 32);
    const BATCH_POINTS: usize = 25_000_000;
    let mut extras_minmax: Vec<(f64, f64)> = vec![(f64::INFINITY, f64::NEG_INFINITY); n_extras];
    let mut tree_id_minmax: (i32, i32) = (i32::MAX, i32::MIN);
    let mut tree_id_seen: u64 = 0;
    let mut intensity_minmax: (u16, u16) = (u16::MAX, 0);
    // Per tile: its kept points in an overlap with a later tile, by grid position.
    let mut tables: Vec<Option<FxHashMap<[i32; 3], u64>>> = (0..tiles.len()).map(|_| None).collect();
    let mut dup_counts = vec![0u64; tiles.len()];
    let mut crop_counts = vec![0u64; tiles.len()];
    let mut done_points: u64 = 0;

    for (ti, t) in tiles.iter().enumerate() {
        if cancel.is_some_and(crate::commands::cancel::stopped) {
            return Err(super::IMPORT_STOPPED.to_string());
        }
        let tile_no = (ti + 1) as u32;
        let plan = &plans[ti];
        let tree_dim = tree_dims[ti].as_ref();
        let sem_dim = sem_dims[ti].as_ref();
        let (point_size, base_size, format_id) = (t.point_size, t.base_size, t.format_id);
        let (las_scale, las_offset) = (t.las_scale, t.las_offset);
        if !later[ti].is_empty() { tables[ti] = Some(FxHashMap::default()); }
        let id_off = if per_tile_ids { next_offset } else { 0 };
        id_offsets[ti] = id_off;
        let mut tile_raw_max: i64 = 0;
        let square = squares[ti];
        let near: &[Square] = &neighbours[ti];
        let open_seeked = || -> Result<BufReader<File>, String> {
            let mut f = File::open(&t.path).map_err(|e| format!("reopen {}: {e}", t.path.display()))?;
            f.seek(SeekFrom::Start(t.offset_to_point_data)).map_err(|e| format!("{}: seek to point data: {e}", t.name))?;
            Ok(BufReader::with_capacity(4 * 1024 * 1024, f))
        };
        let mut decompressor = match &t.laz_vlr {
            Some(d) => {
                let vlr = LazVlr::from_buffer(d).map_err(|e| format!("{}: parse LASzip VLR: {e}", t.name))?;
                Some(ParLasZipDecompressor::new(open_seeked()?, vlr).map_err(|e| format!("{}: init decompressor: {e}", t.name))?)
            }
            None => None,
        };
        let mut plain = if decompressor.is_none() { Some(open_seeked()?) } else { None };
        let batch_cap = (t.total as usize).clamp(1, BATCH_POINTS);
        let mut raw_buf = vec![0u8; batch_cap * point_size];
        let mut processed: u64 = 0;
        while processed < t.total {
            let take = (t.total - processed).min(BATCH_POINTS as u64) as usize;
            let bytes = take * point_size;
            if let Some(d) = decompressor.as_mut() {
                d.decompress_many(&mut raw_buf[..bytes]).map_err(|e| format!("{}: decompress: {e}", t.name))?;
            } else if let Some(r) = plain.as_mut() {
                r.read_exact(&mut raw_buf[..bytes]).map_err(|e| format!("{}: read points: {e}", t.name))?;
            }
            let tables_ref = &tables;
            let earlier_ref = &earlier[ti];
            let later_ref = &later[ti];
            let raw = &raw_buf;
            let cols_ref = &cols;
            // the left-out copies' tree ids by 10 cm voxel, the points cropped, the largest raw id
            type Extra = (Vec<([i32; 3], i32)>, u64, i64);
            type Out = (Vec<Vec<u8>>, Vec<(f64, f64)>, (i32, i32, u64), (u16, u16), Vec<(u64, usize, u64)>, Vec<([i32; 3], u64)>, Extra);
            let per_thread: Vec<Out> = (0..num_threads).into_par_iter().map(|tid| {
                let per = take / num_threads;
                let start = tid * per;
                let end = if tid + 1 == num_threads { take } else { (tid + 1) * per };
                let mut chunks: Vec<Vec<u8>> = (0..GRID_CUBED).map(|_| Vec::new()).collect();
                let mut packed = vec![0u8; stride];
                let mut mm = vec![(f64::INFINITY, f64::NEG_INFINITY); n_extras];
                let (mut tmin, mut tmax, mut tseen) = (i32::MAX, i32::MIN, 0u64);
                let (mut imin, mut imax) = (u16::MAX, 0u16);
                let mut dups: Vec<(u64, usize, u64)> = Vec::new();
                let mut inserts: Vec<([i32; 3], u64)> = Vec::new();
                let mut ev: Vec<([i32; 3], i32)> = Vec::new();
                let mut cropped = 0u64;
                let mut raw_max = 0i64;
                for i in start..end {
                    let o = i * point_size;
                    let pbuf = &raw[o..o + point_size];
                    let index = processed + i as u64;
                    let xi = i32::from_le_bytes(pbuf[0..4].try_into().unwrap());
                    let yi = i32::from_le_bytes(pbuf[4..8].try_into().unwrap());
                    let zi = i32::from_le_bytes(pbuf[8..12].try_into().unwrap());
                    let wx = xi as f64 * las_scale[0] + las_offset[0];
                    let wy = yi as f64 * las_scale[1] + las_offset[1];
                    let wz = zi as f64 * las_scale[2] + las_offset[2];
                    let q = [
                        ((wx - offset[0]) * inv_scale[0]).round() as i32,
                        ((wy - offset[1]) * inv_scale[1]).round() as i32,
                        ((wz - offset[2]) * inv_scale[2]).round() as i32,
                    ];
                    // The tile's own tree id, above the tiles' before it when they are per tile.
                    let raw_tree = tree_dim.map(|d| read_extra_as_i32(pbuf, d, point_size, base_size)).unwrap_or(0);
                    let tree_id = if raw_tree > 0 && id_off > 0 {
                        raw_max = raw_max.max(raw_tree as i64);
                        (raw_tree as i64 + id_off).min(i32::MAX as i64) as i32
                    } else {
                        if raw_tree > 0 { raw_max = raw_max.max(raw_tree as i64); }
                        raw_tree
                    };
                    let ev_key = || [(wx * ev_inv).floor() as i32, (wy * ev_inv).floor() as i32, (wz * ev_inv).floor() as i32];
                    // A copy of an earlier tile's point: left out, its twin noted.
                    if !earlier_ref.is_empty() {
                        let twin = earlier_ref.iter().find_map(|(s, r)| {
                            if !in_rect(wx, wy, r) { return None; }
                            tables_ref[*s].as_ref().and_then(|m| m.get(&q)).map(|&j| (*s, j))
                        });
                        if let Some((s, j)) = twin {
                            dups.push((index, s, j));
                            if per_tile_ids && tree_id > 0 { ev.push((ev_key(), tree_id)); }
                            continue;
                        }
                    }
                    // Past the tile's own square, where a neighbour's begins: the neighbour's.
                    if crop && !square.holds(wx, wy) && near.iter().any(|n| n.holds(wx, wy)) {
                        cropped += 1;
                        if per_tile_ids && tree_id > 0 { ev.push((ev_key(), tree_id)); }
                        continue;
                    }
                    if later_ref.iter().any(|r| in_rect(wx, wy, r)) { inserts.push((q, index)); }
                    let intensity = u16::from_le_bytes(pbuf[12..14].try_into().unwrap());
                    imin = imin.min(intensity);
                    imax = imax.max(intensity);
                    let (ret_num, n_ret, cls) = if format_id <= 5 {
                        (pbuf[14] & 0x07, (pbuf[14] >> 3) & 0x07, pbuf[15] & 0x1F)
                    } else {
                        (pbuf[14] & 0x0F, (pbuf[14] >> 4) & 0x0F, pbuf[16])
                    };
                    let semantic = sem_dim.map(|d| read_extra_as_semantic_u8(pbuf, d, point_size, base_size)).unwrap_or(0);
                    if tree_dim.is_some() {
                        tmin = tmin.min(tree_id);
                        tmax = tmax.max(tree_id);
                        tseen += 1;
                    }
                    let cx = (((wx - bbox.min[0]) * inv_cell[0]) as usize).min(GRID_SIZE - 1);
                    let cy = (((wy - bbox.min[1]) * inv_cell[1]) as usize).min(GRID_SIZE - 1);
                    let cz = (((wz - bbox.min[2]) * inv_cell[2]) as usize).min(GRID_SIZE - 1);
                    let idx = (cz * GRID_SIZE + cy) * GRID_SIZE + cx;
                    packed[0..4].copy_from_slice(&q[0].to_le_bytes());
                    packed[4..8].copy_from_slice(&q[1].to_le_bytes());
                    packed[8..12].copy_from_slice(&q[2].to_le_bytes());
                    packed[12..16].copy_from_slice(&tree_id.to_le_bytes());
                    packed[16..18].copy_from_slice(&intensity.to_le_bytes());
                    packed[18] = cls;
                    packed[19] = (ret_num & 0x0F) | ((n_ret & 0x0F) << 4);
                    packed[20] = semantic;
                    for (k, ((_, src, _), col)) in plan.iter().zip(cols_ref.iter()).enumerate() {
                        let v = match src {
                            Src::Tile => tile_no as f64,
                            Src::Index => index as f64,
                            Src::Col(ColSource::Dim(d)) => read_extra_raw_f64(pbuf, d, point_size, base_size),
                            Src::Col(ColSource::Std(sf)) => sf.read(pbuf, format_id),
                            Src::Col(ColSource::Deadwood(Some(d))) => read_extra_as_i32(pbuf, d, point_size, base_size) as f64,
                            Src::Col(ColSource::Deadwood(None)) => 0.0,
                        };
                        col.write(&mut packed, v);
                        minmax_fold(&mut mm[k], v);
                    }
                    chunks[idx].extend_from_slice(&packed);
                }
                (chunks, mm, (tmin, tmax, tseen), (imin, imax), dups, inserts, (ev, cropped, raw_max))
            }).collect();

            for (chunks, mm, (lo, hi, seen), (imin, imax), dups, inserts, (ev, cropped, raw_max)) in per_thread {
                crop_counts[ti] += cropped;
                tile_raw_max = tile_raw_max.max(raw_max);
                for (k, id) in ev {
                    let v = evidence.entry(k).or_default();
                    if !v.contains(&(tile_no, id)) { v.push((tile_no, id)); }
                }
                for (i, c) in chunks.into_iter().enumerate() { sink.append(i, &c)?; }
                for (k, (a, b)) in mm.into_iter().enumerate() {
                    if a.is_finite() && a < extras_minmax[k].0 { extras_minmax[k].0 = a; }
                    if b.is_finite() && b > extras_minmax[k].1 { extras_minmax[k].1 = b; }
                }
                if seen > 0 {
                    tree_id_minmax.0 = tree_id_minmax.0.min(lo);
                    tree_id_minmax.1 = tree_id_minmax.1.max(hi);
                    tree_id_seen += seen;
                }
                intensity_minmax.0 = intensity_minmax.0.min(imin);
                intensity_minmax.1 = intensity_minmax.1.max(imax);
                if let Some(table) = tables[ti].as_mut() {
                    for (q, index) in inserts { table.entry(q).or_insert(index); }
                }
                dup_counts[ti] += dups.len() as u64;
                for (index, s, j) in dups {
                    let w = match twin_writers.entry(s) {
                        std::collections::hash_map::Entry::Occupied(o) => o.into_mut(),
                        std::collections::hash_map::Entry::Vacant(v) => {
                            create_dir_all(&twins_dir).map_err(|e| format!("create {TWINS_DIR}: {e}"))?;
                            let f = File::create(twins_path(&out_path, (s + 1) as u32)).map_err(|e| format!("create twins file: {e}"))?;
                            v.insert(BufWriter::with_capacity(1 << 20, f))
                        }
                    };
                    let mut rec = [0u8; TWIN_REC];
                    rec[0..8].copy_from_slice(&j.to_le_bytes());
                    rec[8..12].copy_from_slice(&tile_no.to_le_bytes());
                    rec[12..20].copy_from_slice(&index.to_le_bytes());
                    w.write_all(&rec).map_err(|e| format!("write twins file: {e}"))?;
                }
            }
            processed += take as u64;
            done_points += take as u64;
            if source_points > 0 { progress("bin", 0.55 * (done_points as f32 / source_points as f32)); }
        }
        if per_tile_ids {
            next_offset = next_offset.max(id_off + tile_raw_max);
            if next_offset > i32::MAX as i64 {
                return Err(format!("the tiles' tree ids, made distinct, pass {} at {}: too many to number one after another", i32::MAX, t.name));
            }
        }
        // A tile's table is done with once no later tile can meet it.
        for s in 0..=ti {
            if last_partner[s] <= ti { tables[s] = None; }
        }
    }
    for (_, mut w) in twin_writers.drain() { w.flush().map_err(|e| format!("write twins file: {e}"))?; }
    progress("bin", 0.55);

    let extras_report: Vec<ExtraColumnReport> = cols.iter().zip(extras_minmax).map(|(c, (lo, hi))| {
        let (lo, hi) = minmax_report(lo, hi);
        ExtraColumnReport { name: c.name.clone(), min: lo, max: hi, kind: c.kind }
    }).collect();
    let tree_id_range = (tree_id_seen > 0 && tree_id_minmax.0 <= tree_id_minmax.1).then_some(tree_id_minmax);
    let intensity_range = (intensity_minmax.0 < intensity_minmax.1).then_some(intensity_minmax);

    // 6. The octree, as every import builds it.
    let cube_size = bbox.max[0] - bbox.min[0];
    let root_spacing = if root_spacing > 0.0 { root_spacing } else { (ACCEL_GRID * cube_size / TARGET_NODE_CELLS).max(1e-6) };
    // From here the directory is rebuilt: a dataset that was there is
    // gone even if the build is stopped (phase23 clears its sidecars).
    *building = true;
    let (octree_tiles, _) = super::phase23_build_write_with(
        sink.into_source()?, bbox, scale, offset, root_spacing, max_depth, stride, &out_path, progress,
        super::build_groups::build_budget(), cancel,
    )?;
    let stored: u64 = octree_tiles.iter().map(|t| t.point_count).sum();
    write_metadata(
        &out_path, name, stored, bbox, scale, offset, root_spacing, max_depth, scanner_type, &octree_tiles,
        &extras_report, intensity_range, declared.as_ref(),
    ).map_err(|e| format!("write metadata: {e}"))?;
    record_source_grid(&out_path, &src_grid)?;
    if plans[0].iter().any(|(_, s, _)| matches!(s, Src::Col(ColSource::Std(StdField::GpsTime)))) {
        record_gps_time_type(&out_path, if tiles[0].gps_standard { "standard" } else { "week" })?;
    }

    let duplicates: u64 = dup_counts.iter().sum();
    let cropped: u64 = crop_counts.iter().sum();
    let lost = (source_points - duplicates - cropped).saturating_sub(stored);
    // Trees a seam cut in two: joined where a left-out copy's id met the kept one's.
    let seam_merges = if per_tile_ids && !evidence.is_empty() {
        progress("seams", 0.97);
        let (merges, remap) = seam_merges_from(&out_path, &evidence, ev_inv)?;
        if !remap.is_empty() {
            let map: std::collections::BTreeMap<String, i32> = remap.iter().map(|(k, v)| (k.to_string(), *v)).collect();
            write_file_atomic(&out_path.join("treemap.json"), &serde_json::to_vec_pretty(&map).map_err(|e| e.to_string())?, "treemap.json")?;
        }
        merges
    } else { Vec::new() };
    drop(evidence);
    if lost > 0 {
        warnings.push(format!("{lost} points did not fit the octree's deepest nodes; the export writes them back without labels"));
    }
    let manifest = SourceTiles {
        version: MANIFEST_VERSION,
        overlap: opts.overlap,
        tiles: tiles.iter().enumerate().map(|(i, t)| SourceTile {
            tile: (i + 1) as u32,
            name: t.name.clone(),
            path: t.path.to_string_lossy().into_owned(),
            points: t.total,
            kept: t.total - dup_counts[i] - crop_counts[i],
            duplicates: dup_counts[i],
            min: t.bounds.min,
            max: t.bounds.max,
            file_size: t.file_size,
            point_format: t.format_id,
            las_version: t.version.clone(),
            exact_grid: exact[i],
            core: crop.then(|| squares[i].rect(&t.bounds)),
            cropped: crop_counts[i],
            tree_id_offset: id_offsets[i],
        }).collect(),
        created_at: std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map(|d| d.as_secs()).unwrap_or(0),
        seam_merges: seam_merges.clone(),
    };
    let text = serde_json::to_vec_pretty(&manifest).map_err(|e| format!("serialise {MANIFEST_FILE}: {e}"))?;
    write_file_atomic(&out_path.join(MANIFEST_FILE), &text, MANIFEST_FILE)?;
    progress("done", 1.0);

    Ok(TileImportResult {
        import: OctreeImportResult {
            out_dir: out_path.to_string_lossy().into_owned(),
            point_count: stored,
            tile_count: octree_tiles.len(),
            bbox_min: bbox.min,
            bbox_max: bbox.max,
            scale,
            offset,
            root_spacing,
            max_depth,
            duration_ms: started.elapsed().as_millis() as u64,
            tree_id_range: tree_id_range.map(|(lo, hi)| [lo, hi]),
        },
        tiles: manifest.tiles,
        source_points,
        duplicates,
        cropped,
        seam_merges,
        lost,
        exact_grid,
        warnings,
    })
}

/// The tree ids the left-out copies (duplicates, cropped buffers) carried,
/// against the ids of the points the dataset kept in the same 10 cm voxels
/// from other tiles. An id `b` joins `a` when at least 5 of its voxels and
/// at least half of those where it met any kept id met `a`. Joined ids go
/// into groups; each group's smallest id is the one the others map to.
fn seam_merges_from(dir: &Path, evidence: &FxHashMap<[i32; 3], Vec<(u32, i32)>>, ev_inv: f64) -> Result<(Vec<SeamMerge>, FxHashMap<i32, i32>), String> {
    let meta: serde_json::Value = serde_json::from_slice(&std::fs::read(dir.join("metadata.json")).map_err(|e| format!("read metadata.json: {e}"))?)
        .map_err(|e| format!("parse metadata.json: {e}"))?;
    let scale = super::json_f64_3(&meta, "scale")?;
    let offset = super::json_f64_3(&meta, "offset")?;
    let stride = point_bytes_of(&meta)?;
    let layout = extra_layout(&meta);
    let tile_col = layout_find(&layout, SOURCE_TILE_COLUMN).cloned().ok_or("no source_tile column")?;
    let hier = std::fs::read(dir.join("hierarchy.bin")).map_err(|e| format!("read hierarchy.bin: {e}"))?;
    // the kept ids per evidence voxel: (tile, id)
    let mut kept: FxHashMap<[i32; 3], Vec<(u32, i32)>> = FxHashMap::default();
    let mut file = BufReader::with_capacity(4 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
    let mut block = Vec::new();
    let mut cur = 0u64;
    for r in 0..hier.len() / 24 {
        let h = &hier[r * 24..r * 24 + 24];
        let off = u64::from_le_bytes(h[8..16].try_into().unwrap());
        let sz = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
        if sz == 0 { continue; }
        if off != cur { file.seek(SeekFrom::Start(off)).map_err(|e| format!("seek octree.bin: {e}"))?; cur = off; }
        block.resize(sz, 0);
        file.read_exact(&mut block).map_err(|e| format!("read octree.bin: {e}"))?;
        cur += sz as u64;
        for p in 0..sz / stride {
            let pt = &block[p * stride..(p + 1) * stride];
            let tree = i32::from_le_bytes(pt[12..16].try_into().unwrap());
            if tree <= 0 { continue; }
            let w = |k: usize| i32::from_le_bytes(pt[4 * k..4 * k + 4].try_into().unwrap()) as f64 * scale[k] + offset[k];
            let key = [(w(0) * ev_inv).floor() as i32, (w(1) * ev_inv).floor() as i32, (w(2) * ev_inv).floor() as i32];
            if !evidence.contains_key(&key) { continue; }
            let tile = tile_col.read(pt).round() as u32;
            let v = kept.entry(key).or_default();
            if !v.contains(&(tile, tree)) { v.push((tile, tree)); }
        }
    }
    // per left-out id: the voxels where it met any kept id, and where it met each
    let mut met: FxHashMap<i32, u32> = FxHashMap::default();
    let mut pairs: FxHashMap<(i32, i32), u32> = FxHashMap::default();
    for (key, left) in evidence {
        let Some(k) = kept.get(key) else { continue };
        for &(lt, b) in left {
            let mut others: Vec<i32> = k.iter().filter(|(kt, a)| *kt != lt && *a != b).map(|(_, a)| *a).collect();
            if others.is_empty() { continue; }
            others.sort_unstable();
            others.dedup();
            *met.entry(b).or_default() += 1;
            for a in others { *pairs.entry((b, a)).or_default() += 1; }
        }
    }
    let mut best: FxHashMap<i32, (i32, u32)> = FxHashMap::default();
    for (&(b, a), &n) in &pairs {
        let e = best.entry(b).or_insert((a, 0));
        if n > e.1 || (n == e.1 && a < e.0) { *e = (a, n); }
    }
    // groups of joined ids, each under its smallest
    let mut parent: FxHashMap<i32, i32> = FxHashMap::default();
    fn root(p: &FxHashMap<i32, i32>, x: i32) -> i32 {
        let mut r = x;
        while let Some(&q) = p.get(&r) { if q == r { break; } r = q; }
        r
    }
    let mut joins: Vec<(i32, i32, u32)> = best.iter()
        .filter(|(b, (_, n))| *n >= 5 && 2 * *n >= met.get(*b).copied().unwrap_or(0))
        .map(|(&b, &(a, n))| (b, a, n)).collect();
    joins.sort_unstable();
    // one entry a pair, whichever side showed it (in "core" both do)
    let mut pair_ev: std::collections::BTreeMap<(i32, i32), u32> = std::collections::BTreeMap::new();
    for (b, a, n) in joins {
        let (rb, ra) = (root(&parent, b), root(&parent, a));
        if rb != ra {
            let (lo, hi) = (rb.min(ra), rb.max(ra));
            parent.insert(hi, lo);
        }
        *pair_ev.entry((b.max(a), b.min(a))).or_default() += n;
    }
    let merges: Vec<SeamMerge> = pair_ev.into_iter().map(|((from, to), evidence)| SeamMerge { from, to, evidence }).collect();
    let ids: Vec<i32> = parent.keys().copied().collect();
    let mut remap = FxHashMap::default();
    for id in ids {
        let r = root(&parent, id);
        if r != id { remap.insert(id, r); }
    }
    Ok((merges, remap))
}

// ---------------------------------------------------------------------
// Export back to the source tiles
// ---------------------------------------------------------------------

/// What `run_export_tiles` writes.
#[derive(Clone, Debug, Deserialize, JsonSchema, Default)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TileExportRequest {
    /// The folder the tiles are written into, under their own names. Not the source files' folder.
    pub out_dir: String,
    /// The tiles to write, by number (1…N) or file name; all when empty.
    #[serde(default)]
    pub tiles: Vec<String>,
    /// "same" (default: each tile as its source was), "las" or "laz".
    #[serde(default)]
    pub format: Option<String>,
    /// Write the dataset's classification into the record (default true).
    #[serde(default)]
    pub classification: Option<bool>,
    /// Write `semantic_class` beside `tree_id` (default true).
    #[serde(default)]
    pub semantic: Option<bool>,
    /// Keep the points deleted in the editor (default false: left out).
    #[serde(default)]
    pub keep_deleted: Option<bool>,
    /// Where the source files are now, when they moved since the import (found there by name).
    #[serde(default)]
    pub source_dir: Option<String>,
    /// Replace files already in the folder (default false).
    #[serde(default)]
    pub overwrite: Option<bool>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TileExportFile {
    pub tile: u32,
    pub name: String,
    pub path: String,
    /// Points in the source file.
    pub source_points: u64,
    /// Points written.
    pub written: u64,
    /// Points left out because they were deleted in the editor.
    pub deleted: u64,
    /// Copies left out at import, written with their twin's labels.
    pub twins: u64,
    /// Points the dataset does not hold, written without labels.
    pub missing: u64,
    /// Buffer points past the tile's own square (overlap "core"), written
    /// with the labels of the nearest point the dataset holds (within 30 cm).
    pub nearest: u64,
    /// Classes the file's point format has no code for; those points
    /// keep their own. Zero since a tile whose classes do not fit LAS 1.2
    /// is written as LAS 1.4 (`las14_because`).
    pub class_kept: u64,
    /// Set when the tile was written as LAS 1.4 though its source is LAS
    /// 1.2 — what needed it. Everything else in the record is as it was.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub las14_because: Option<String>,
    /// Set when the file's own tree_id (or semantic_class) column could
    /// not hold the dataset's values: that column stays, byte for byte,
    /// under this name, and the values go in a new i32 (u8) column.
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub renamed_columns: Vec<String>,
}

#[derive(Clone, Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TileExportReport {
    pub out_dir: String,
    pub files: Vec<TileExportFile>,
    pub duration_ms: u64,
}

/// One point's labels on its way to its tile.
const SPILL_REC: usize = 15; // index u64, tree i32, semantic u8, class u8, flags u8
const FLAG_DELETED: u8 = 1;
const ABSENT: i32 = i32::MIN;

fn spill_path(dir: &Path, tile: u32) -> PathBuf {
    dir.join(format!("t{tile:05}.bin"))
}

/// The tiles a request names, as indices into the manifest.
fn select_tiles(m: &SourceTiles, wanted: &[String]) -> Result<Vec<usize>, String> {
    if wanted.iter().all(|w| w.trim().is_empty()) {
        return Ok((0..m.tiles.len()).collect());
    }
    let mut out = Vec::new();
    for w in wanted {
        let w = w.trim();
        if w.is_empty() { continue; }
        let hit = m.tiles.iter().position(|t| t.name.eq_ignore_ascii_case(w))
            .or_else(|| w.parse::<u32>().ok().and_then(|n| m.tiles.iter().position(|t| t.tile == n)))
            .or_else(|| m.tiles.iter().position(|t| Path::new(&t.name).file_stem().map(|s| s.to_string_lossy().eq_ignore_ascii_case(w)).unwrap_or(false)));
        match hit {
            Some(i) => if !out.contains(&i) { out.push(i) },
            None => return Err(format!("no source tile '{w}' in this dataset")),
        }
    }
    out.sort_unstable();
    Ok(out)
}

/// Where a tile's source file is now.
fn locate_source(t: &SourceTile, source_dir: Option<&str>) -> Result<PathBuf, String> {
    let p = match source_dir.filter(|d| !d.trim().is_empty()) {
        Some(d) => Path::new(d).join(&t.name),
        None => PathBuf::from(&t.path),
    };
    if !p.is_file() {
        return Err(format!(
            "the source tile {} is not at {} — give the folder it is in now (sourceDir)",
            t.name, p.display()
        ));
    }
    Ok(p)
}

/// The Extra Bytes the exported tile carries: where tree_id and
/// semantic_class go in each point's extra bytes, and the descriptors.
struct ExtraPlan {
    /// The descriptor (for typed writing) of each target column.
    tree: LasExtraDim,
    sem: Option<LasExtraDim>,
    /// Bytes appended to each point's extra bytes.
    added: usize,
    /// The new Extra Bytes VLR payload (all descriptors), when it changed.
    vlr_payload: Option<Vec<u8>>,
}

fn descriptor(data_type: u8, name: &str, desc: &str) -> Vec<u8> {
    let mut v = vec![0u8; 192];
    write_export_descriptor(&mut v, 0, data_type, name, desc);
    v
}

/// Whether the column `d` holds every one of `values` exactly.
fn dim_holds(d: &LasExtraDim, values: &[f64]) -> bool {
    let mut buf = vec![0u8; d.offset + d.size];
    values.iter().all(|&v| {
        write_extra(&mut buf, d, v);
        read_extra_raw_f64(&buf, d, buf.len(), 0) == v
    })
}

/// `tree_ids` and `sems`: every value the tile will carry, so a column
/// the file already has is used only when it holds them all.
fn extra_plan(header: &las::Header, want_sem: bool, tree_ids: &[f64], sems: &[f64]) -> (ExtraPlan, Vec<String>) {
    let dims = parse_extra_dims(header.vlrs());
    let have = header.point_format().extra_bytes as usize;
    let described: usize = dims.iter().map(|d| d.size).sum();
    let complete = dims.iter().all(|d| d.size > 0);
    let find = |n: &str| dims.iter().find(|d| d.name_lower == n && d.size > 0 && extra_dim_is_scalar(d.data_type)).cloned();
    let mut tree = find("tree_id");
    let mut sem = if want_sem { find("semantic_class") } else { None };
    // A column too narrow for the values is kept as it is, renamed, and
    // a new one takes its name.
    let mut renamed: Vec<(String, String)> = Vec::new();
    if let Some(d) = &tree {
        if !dim_holds(d, tree_ids) { renamed.push((d.name.clone(), "tree_id_in_file".into())); tree = None; }
    }
    if let Some(d) = &sem {
        if !dim_holds(d, sems) { renamed.push((d.name.clone(), "semantic_class_in_file".into())); sem = None; }
    }
    if tree.is_some() && (sem.is_some() || !want_sem) {
        return (ExtraPlan { tree: tree.unwrap(), sem, added: 0, vlr_payload: None }, Vec::new());
    }
    // The descriptors as they are, then what is missing, after every byte
    // the file already has.
    let mut payload: Vec<u8> = Vec::new();
    for v in header.vlrs() {
        if v.user_id == "LASF_Spec" && v.record_id == 4 {
            let n = v.data.len() / 192;
            payload.extend_from_slice(&v.data[..n * 192]);
        }
    }
    for k in 0..payload.len() / 192 {
        let base = k * 192;
        let name: String = payload[base + 4..base + 36].iter().take_while(|&&b| b != 0).map(|&b| b as char).collect();
        if let Some((_, to)) = renamed.iter().find(|(from, _)| from.eq_ignore_ascii_case(&name)) {
            payload[base + 4..base + 36].fill(0);
            payload[base + 4..base + 4 + to.len()].copy_from_slice(to.as_bytes());
        }
    }
    // Bytes no descriptor covers get a u8 column each, so a reader walking
    // the descriptors finds the new ones where they are.
    if complete && described < have {
        for k in described..have {
            payload.extend(descriptor(1, &format!("extra_byte_{}", k + 1), "undescribed extra byte"));
        }
    }
    let start = have;
    let mut added = 0usize;
    if tree.is_none() {
        payload.extend(descriptor(6, "tree_id", "PointCloudLabeler tree instance id"));
        tree = Some(LasExtraDim { name: "tree_id".into(), name_lower: "tree_id".into(), data_type: 6, offset: start + added, size: 4, val_scale: 1.0, val_offset: 0.0 });
        added += 4;
    }
    if want_sem && sem.is_none() {
        payload.extend(descriptor(1, "semantic_class", "PointCloudLabeler semantic class: 0 none, 1 stem, 2 branch, 4 leaf"));
        sem = Some(LasExtraDim { name: "semantic_class".into(), name_lower: "semantic_class".into(), data_type: 1, offset: start + added, size: 1, val_scale: 1.0, val_offset: 0.0 });
        added += 1;
    }
    (ExtraPlan { tree: tree.unwrap(), sem, added, vlr_payload: Some(payload) }, renamed.into_iter().map(|(_, to)| to).collect())
}

/// Write `v` into a point's extra bytes as the descriptor's type, scale and offset say.
fn write_extra(eb: &mut [u8], d: &LasExtraDim, v: f64) {
    let raw = (v - d.val_offset) / d.val_scale;
    let s = &mut eb[d.offset..d.offset + d.size];
    let r = raw.round();
    match d.data_type {
        1 => s[0] = r.clamp(0.0, u8::MAX as f64) as u8,
        2 => s[0] = (r.clamp(i8::MIN as f64, i8::MAX as f64) as i8) as u8,
        3 => s.copy_from_slice(&(r.clamp(0.0, u16::MAX as f64) as u16).to_le_bytes()),
        4 => s.copy_from_slice(&(r.clamp(i16::MIN as f64, i16::MAX as f64) as i16).to_le_bytes()),
        5 => s.copy_from_slice(&(r.clamp(0.0, u32::MAX as f64) as u32).to_le_bytes()),
        6 => s.copy_from_slice(&(r.clamp(i32::MIN as f64, i32::MAX as f64) as i32).to_le_bytes()),
        7 => s.copy_from_slice(&(r.max(0.0) as u64).to_le_bytes()),
        8 => s.copy_from_slice(&(r as i64).to_le_bytes()),
        9 => s.copy_from_slice(&(raw as f32).to_le_bytes()),
        10 => s.copy_from_slice(&raw.to_le_bytes()),
        _ => {}
    }
}

/// The finest coordinate grid every tile lies on — its step the greatest
/// common divisor of the tiles' steps and of the distances between their
/// offsets, its origin on the first tile's grid at or below the cube's
/// corner — or None when there is none the octree's 30 bits of steps can
/// span (offsets apart by no common fraction, or an extent too wide).
fn common_grid(tiles: &[TileSource], bbox: &Aabb) -> Option<([f64; 3], [f64; 3])> {
    fn gcd(a: i128, b: i128) -> i128 { if b == 0 { a.abs() } else { gcd(b, a % b) } }
    let mut scale = [0.0; 3];
    let mut offset = [0.0; 3];
    for a in 0..3 {
        // Lengths as whole multiples of a thousandth of the finest step:
        // fine enough for any grid worth sharing, coarse enough that an
        // offset's last f64 bit (a nanometre at 10⁶ m) is no fraction.
        let finest = tiles.iter().map(|t| t.las_scale[a]).fold(f64::INFINITY, f64::min);
        if !(finest > 0.0 && finest.is_finite()) { return None; }
        let q = finest / 1000.0;
        let units = |v: f64| -> Option<i128> {
            let n = (v / q).round();
            (v.is_finite() && (v / q - n).abs() < 0.05 && n.abs() < 1e18).then_some(n as i128)
        };
        let s0 = tiles[0].las_scale[a];
        let o0 = tiles[0].las_offset[a];
        let s0_u = units(s0).filter(|&u| u > 0)?;
        let mut g = s0_u;
        for t in tiles {
            g = gcd(g, units(t.las_scale[a]).filter(|&u| u > 0)?);
            g = gcd(g, units(t.las_offset[a] - o0)?);
        }
        // The step as the first file's divided by a whole number, so
        // that a grid it already shares is exactly its own.
        let step = s0 / (s0_u / g) as f64;
        let extent = (bbox.max[a] - bbox.min[a]).max(1e-6);
        if extent / step > (1u64 << 30) as f64 { return None; }
        scale[a] = step;
        offset[a] = o0 + ((bbox.min[a] - o0) / step).floor() * step;
    }
    Some((scale, offset))
}

/// The dataset back out as its source tiles — see the module comment.
pub fn run_export_tiles(progress: StagedSink, octree_dir: &str, req: &TileExportRequest) -> Result<TileExportReport, String> {
    let started = std::time::Instant::now();
    let cancel = crate::commands::cancel::token("export");
    let _guard = lock_dataset(octree_dir)?;
    let dir = Path::new(octree_dir);
    let manifest = read_manifest(dir)?.ok_or_else(|| {
        "this dataset was not imported from tiles (no source_tiles.json) — import the tiles with 'tiles', then export them".to_string()
    })?;
    let chosen = select_tiles(&manifest, &req.tiles)?;
    let format = req.format.as_deref().unwrap_or("same").to_ascii_lowercase();
    if !matches!(format.as_str(), "same" | "las" | "laz") {
        return Err(format!("format '{format}': use same, las or laz"));
    }
    let keep_deleted = req.keep_deleted.unwrap_or(false);
    let write_class = req.classification.unwrap_or(true);
    let want_sem = req.semantic.unwrap_or(true);
    let overwrite = req.overwrite.unwrap_or(false);
    let out_dir = PathBuf::from(req.out_dir.trim());
    if req.out_dir.trim().is_empty() { return Err("outDir is empty".into()); }
    create_dir_all(&out_dir).map_err(|e| format!("create {}: {e}", out_dir.display()))?;
    let out_canon = std::fs::canonicalize(&out_dir).unwrap_or_else(|_| out_dir.clone());

    // The files: where they are, that they are still the files imported,
    // and that nothing would be written over a source.
    let mut sources: Vec<Option<PathBuf>> = vec![None; manifest.tiles.len()];
    let mut targets: Vec<Option<PathBuf>> = vec![None; manifest.tiles.len()];
    for &i in &chosen {
        let t = &manifest.tiles[i];
        let src = locate_source(t, req.source_dir.as_deref())?;
        let f = File::open(&src).map_err(|e| format!("open {}: {e}", src.display()))?;
        let h = las::Header::new(BufReader::new(f)).map_err(|e| format!("{}: parse header: {e}", t.name))?;
        if h.number_of_points() != t.points {
            return Err(format!("{} has {} points now, {} at import — not the file this dataset was made from", t.name, h.number_of_points(), t.points));
        }
        let src_dir = std::fs::canonicalize(src.parent().unwrap_or(Path::new("."))).unwrap_or_default();
        if src_dir == out_canon {
            return Err(format!("{} is in {} — write the tiles into another folder, not over their sources", t.name, out_dir.display()));
        }
        let ext = match format.as_str() {
            "las" => "las".to_string(),
            "laz" => "laz".to_string(),
            _ => src.extension().map(|e| e.to_string_lossy().to_ascii_lowercase()).unwrap_or_else(|| "las".into()),
        };
        let stem = Path::new(&t.name).file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| format!("tile_{}", t.tile));
        let target = out_dir.join(format!("{stem}.{ext}"));
        if target.exists() && !overwrite {
            return Err(format!("{} exists — choose an empty folder or allow overwriting", target.display()));
        }
        sources[i] = Some(src);
        targets[i] = Some(target);
    }

    // The tiles whose labels are needed: the chosen, and those holding the
    // twins of the chosen tiles' left-out copies.
    let chosen_set: Vec<bool> = (0..manifest.tiles.len()).map(|i| chosen.contains(&i)).collect();
    let mut needed = chosen_set.clone();
    for s in 0..manifest.tiles.len() {
        if needed[s] { continue; }
        let p = twins_path(dir, manifest.tiles[s].tile);
        if let Ok(bytes) = std::fs::read(&p) {
            if bytes.chunks_exact(TWIN_REC).any(|r| {
                let t = u32::from_le_bytes(r[8..12].try_into().unwrap());
                manifest.tiles.iter().position(|x| x.tile == t).map(|k| chosen_set[k]).unwrap_or(false)
            }) {
                needed[s] = true;
            }
        }
    }
    let by_number: FxHashMap<u32, usize> = manifest.tiles.iter().enumerate().map(|(i, t)| (t.tile, i)).collect();

    // 1. One pass over the octree: every point's labels to its tile's spill.
    progress("labels", 0.0);
    let meta: serde_json::Value = serde_json::from_slice(&std::fs::read(dir.join("metadata.json")).map_err(|e| format!("read metadata.json: {e}"))?)
        .map_err(|e| format!("parse metadata.json: {e}"))?;
    let point_bytes = point_bytes_of(&meta)?;
    let layout = extra_layout(&meta);
    let tile_col = layout_find(&layout, SOURCE_TILE_COLUMN).cloned()
        .ok_or_else(|| format!("the dataset has no '{SOURCE_TILE_COLUMN}' column"))?;
    let index_col = layout_find(&layout, SOURCE_INDEX_COLUMN).cloned()
        .ok_or_else(|| format!("the dataset has no '{SOURCE_INDEX_COLUMN}' column"))?;
    let has_sem = point_bytes >= 21;
    let patches = parse_export_patches_full(&dir.join("patches.bin"))?.main;
    let remap = parse_remap(&dir.join("treemap.json"))?;
    let hier = std::fs::read(dir.join("hierarchy.bin")).map_err(|e| format!("read hierarchy.bin: {e}"))?;
    if hier.len() % 24 != 0 { return Err("hierarchy.bin is damaged".into()); }
    let tmp = out_dir.join(".tiles_export_tmp");
    let _ = std::fs::remove_dir_all(&tmp);
    create_dir_all(&tmp).map_err(|e| format!("create {}: {e}", tmp.display()))?;
    let cleanup = scopeguard_dir(tmp.clone());
    // Overlap "core": a chosen tile's buffer points are not in the dataset;
    // the points of other tiles inside its extent are what they are labelled
    // from (its ring). For each tile, the chosen tiles whose extent it meets.
    let core_mode = manifest.overlap == Overlap::Core;
    let extent = |t: &SourceTile| Aabb { min: t.min, max: t.max };
    let mut ring_of: Vec<Vec<(usize, [f64; 4])>> = vec![Vec::new(); manifest.tiles.len()];
    if core_mode {
        for &k in &chosen {
            for (i, t) in manifest.tiles.iter().enumerate() {
                if i == k { continue; }
                if overlap_rect(&extent(t), &extent(&manifest.tiles[k]), 1e-3).is_some() {
                    let e = &manifest.tiles[k];
                    ring_of[i].push((k, [e.min[0] - 1e-3, e.min[1] - 1e-3, e.max[0] + 1e-3, e.max[1] + 1e-3]));
                }
            }
        }
    }
    let ds_scale = super::json_f64_3(&meta, "scale")?;
    let ds_offset = super::json_f64_3(&meta, "offset")?;
    let mut rings: FxHashMap<usize, BufWriter<File>> = FxHashMap::default();
    if core_mode {
        for &k in &chosen {
            let f = File::create(ring_path(&tmp, manifest.tiles[k].tile)).map_err(|e| format!("create ring: {e}"))?;
            rings.insert(k, BufWriter::with_capacity(1 << 20, f));
        }
    }
    let mut spills: FxHashMap<usize, BufWriter<File>> = FxHashMap::default();
    for (i, &n) in needed.iter().enumerate() {
        if n {
            let f = File::create(spill_path(&tmp, manifest.tiles[i].tile)).map_err(|e| format!("create spill: {e}"))?;
            spills.insert(i, BufWriter::with_capacity(1 << 20, f));
        }
    }
    let mut bin = BufReader::with_capacity(4 << 20, File::open(dir.join("octree.bin")).map_err(|e| format!("open octree.bin: {e}"))?);
    let n_records = hier.len() / 24;
    // Records in batches of about 64 MB, decoded in parallel.
    let mut r0 = 0usize;
    let mut block: Vec<u8> = Vec::new();
    let mut cur_pos = 0u64;
    while r0 < n_records {
        if crate::commands::cancel::stopped(&cancel) { return Err("Stopped — nothing was written.".into()); }
        let mut spans: Vec<(usize, usize, usize)> = Vec::new(); // record, start in block, size
        block.clear();
        let mut r = r0;
        while r < n_records && (block.len() < 64 << 20 || spans.is_empty()) {
            let h = &hier[r * 24..r * 24 + 24];
            let off = u64::from_le_bytes(h[8..16].try_into().unwrap());
            let size = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
            if size > 0 {
                if off != cur_pos { bin.seek(SeekFrom::Start(off)).map_err(|e| format!("seek octree.bin: {e}"))?; cur_pos = off; }
                let start = block.len();
                block.resize(start + size, 0);
                bin.read_exact(&mut block[start..]).map_err(|e| format!("read octree.bin: {e}"))?;
                cur_pos += size as u64;
                spans.push((r, start, size));
            }
            r += 1;
        }
        let blk = &block;
        let ring_of = &ring_of;
        let parts: Vec<(FxHashMap<usize, Vec<u8>>, FxHashMap<usize, Vec<u8>>)> = spans.par_iter().map(|&(rec, start, size)| {
            let mut out: FxHashMap<usize, Vec<u8>> = FxHashMap::default();
            let mut ring_out: FxHashMap<usize, Vec<u8>> = FxHashMap::default();
            for p in 0..size / point_bytes {
                let o = start + p * point_bytes;
                let pt = &blk[o..o + point_bytes];
                let tile = tile_col.read(pt).round() as u32;
                let Some(&ti) = by_number.get(&tile) else { continue };
                if !needed[ti] && ring_of[ti].is_empty() { continue; }
                let index = index_col.read(pt).round() as u64;
                let mut tree = i32::from_le_bytes(pt[12..16].try_into().unwrap());
                let cls = pt[18];
                let mut sem = if has_sem { pt[20] } else { 0 };
                let mut flags = 0u8;
                if let Some(&(p_tree, p_sem, p_del)) = patches.get(&(rec as u32, p as u32)) {
                    if p_del == 1 { flags |= FLAG_DELETED; }
                    if p_tree >= 0 { tree = p_tree; }
                    if p_sem != 0 { sem = if p_sem == 3 { 0 } else { p_sem }; }
                }
                if let Some(&to) = remap.get(&tree) { tree = to; }
                let sem = if matches!(sem, 1 | 2 | 4) { sem } else { 0 };
                if flags & FLAG_DELETED == 0 && !ring_of[ti].is_empty() {
                    let x = i32::from_le_bytes(pt[0..4].try_into().unwrap()) as f64 * ds_scale[0] + ds_offset[0];
                    let y = i32::from_le_bytes(pt[4..8].try_into().unwrap()) as f64 * ds_scale[1] + ds_offset[1];
                    for (k, r) in &ring_of[ti] {
                        if in_rect(x, y, r) {
                            let v = ring_out.entry(*k).or_default();
                            v.extend_from_slice(&pt[0..12]);
                            v.extend_from_slice(&tree.to_le_bytes());
                            v.push(sem);
                            v.push(cls);
                        }
                    }
                }
                if !needed[ti] { continue; }
                let v = out.entry(ti).or_default();
                v.extend_from_slice(&index.to_le_bytes());
                v.extend_from_slice(&tree.to_le_bytes());
                v.push(sem);
                v.push(cls);
                v.push(flags);
            }
            (out, ring_out)
        }).collect();
        for (part, ring_part) in parts {
            for (ti, bytes) in part {
                if let Some(w) = spills.get_mut(&ti) { w.write_all(&bytes).map_err(|e| format!("write spill: {e}"))?; }
            }
            for (k, bytes) in ring_part {
                if let Some(w) = rings.get_mut(&k) { w.write_all(&bytes).map_err(|e| format!("write ring: {e}"))?; }
            }
        }
        r0 = r;
        progress("labels", 0.4 * (r0 as f32 / n_records.max(1) as f32));
    }
    for (_, mut w) in spills.drain() { w.flush().map_err(|e| format!("write spill: {e}"))?; }
    for (_, mut w) in rings.drain() { w.flush().map_err(|e| format!("write ring: {e}"))?; }

    // 2. Tile by tile in order: its labels, its twins' labels handed on to
    //    the later tiles that left copies out, and, when chosen, its file.
    let mut files = Vec::new();
    let n_needed = needed.iter().filter(|&&n| n).count().max(1);
    let mut k_done = 0usize;
    for i in 0..manifest.tiles.len() {
        if !needed[i] { continue; }
        if crate::commands::cancel::stopped(&cancel) { return Err("Stopped — the tiles written so far are complete; the rest were not written.".into()); }
        let t = &manifest.tiles[i];
        let n = t.points as usize;
        let mut tree = vec![ABSENT; n];
        let mut sem = vec![0u8; n];
        let mut cls = vec![0u8; n];
        let mut flags = vec![0u8; n];
        let mut twins_in = 0u64;
        let sp = spill_path(&tmp, t.tile);
        {
            let mut r = BufReader::with_capacity(1 << 20, File::open(&sp).map_err(|e| format!("open spill: {e}"))?);
            let mut rec = [0u8; SPILL_REC + 1];
            loop {
                match r.read_exact(&mut rec[..SPILL_REC]) {
                    Ok(()) => {}
                    Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => break,
                    Err(e) => return Err(format!("read spill: {e}")),
                }
                let idx = u64::from_le_bytes(rec[0..8].try_into().unwrap()) as usize;
                if idx >= n { continue; }
                // A twin's record for a copy this tile left out comes last; flag bit 7 tells.
                if rec[14] & 0x80 != 0 { twins_in += 1; }
                tree[idx] = i32::from_le_bytes(rec[8..12].try_into().unwrap());
                sem[idx] = rec[12];
                cls[idx] = rec[13];
                flags[idx] = rec[14] & 0x7F;
            }
        }
        let _ = std::fs::remove_file(&sp);
        // Hand the labels on to the copies later tiles left out.
        if let Ok(bytes) = std::fs::read(twins_path(dir, t.tile)) {
            let mut outs: FxHashMap<usize, BufWriter<File>> = FxHashMap::default();
            for r in bytes.chunks_exact(TWIN_REC) {
                let j = u64::from_le_bytes(r[0..8].try_into().unwrap()) as usize;
                let to = u32::from_le_bytes(r[8..12].try_into().unwrap());
                let at = u64::from_le_bytes(r[12..20].try_into().unwrap());
                let Some(&k) = by_number.get(&to) else { continue };
                if !needed[k] || j >= n || tree[j] == ABSENT { continue; }
                let w = match outs.entry(k) {
                    std::collections::hash_map::Entry::Occupied(o) => o.into_mut(),
                    std::collections::hash_map::Entry::Vacant(v) => {
                        let f = std::fs::OpenOptions::new().append(true).create(true).open(spill_path(&tmp, to))
                            .map_err(|e| format!("open spill: {e}"))?;
                        v.insert(BufWriter::new(f))
                    }
                };
                let mut rec = [0u8; SPILL_REC];
                rec[0..8].copy_from_slice(&at.to_le_bytes());
                rec[8..12].copy_from_slice(&tree[j].to_le_bytes());
                rec[12] = sem[j];
                rec[13] = cls[j];
                rec[14] = flags[j] | 0x80;
                w.write_all(&rec).map_err(|e| format!("write spill: {e}"))?;
            }
            for (_, mut w) in outs.drain() { w.flush().map_err(|e| format!("write spill: {e}"))?; }
        }
        if chosen_set[i] {
            let src = sources[i].as_ref().expect("located above");
            let target = targets[i].as_ref().expect("named above");
            let base = 0.4 + 0.6 * (k_done as f32 / n_needed as f32);
            let span = 0.6 / n_needed as f32;
            let ring = if core_mode { Some(Ring::read(&ring_path(&tmp, t.tile), ds_scale, ds_offset)?) } else { None };
            let file = write_tile(src, target, &tree, &sem, &cls, &flags, write_class, want_sem, keep_deleted, ring.as_ref(), &|f| progress("write", base + span * f))
                .map_err(|e| { let _ = std::fs::remove_file(target); format!("{}: {e}", t.name) })?;
            files.push(TileExportFile { tile: t.tile, name: target.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default(), path: target.to_string_lossy().into_owned(), twins: twins_in, ..file });
        }
        k_done += 1;
    }
    drop(cleanup);
    progress("done", 1.0);
    Ok(TileExportReport { out_dir: out_dir.to_string_lossy().into_owned(), files, duration_ms: started.elapsed().as_millis() as u64 })
}

fn ring_path(dir: &Path, tile: u32) -> PathBuf {
    dir.join(format!("r{tile:05}.bin"))
}

/// A tile's ring: the points of other tiles inside its extent, with their
/// labels, in 30 cm cells for the nearest one.
struct Ring {
    pts: Vec<([f64; 3], i32, u8, u8)>,
    cells: FxHashMap<[i32; 3], Vec<u32>>,
}

const RING_CELL: f64 = 0.3;
const RING_REC: usize = 18;

impl Ring {
    fn read(path: &Path, scale: [f64; 3], offset: [f64; 3]) -> Result<Ring, String> {
        let bytes = std::fs::read(path).map_err(|e| format!("read ring: {e}"))?;
        let mut pts = Vec::with_capacity(bytes.len() / RING_REC);
        let mut cells: FxHashMap<[i32; 3], Vec<u32>> = FxHashMap::default();
        for r in bytes.chunks_exact(RING_REC) {
            let c = |k: usize| i32::from_le_bytes(r[4 * k..4 * k + 4].try_into().unwrap()) as f64 * scale[k] + offset[k];
            let p = [c(0), c(1), c(2)];
            let key = [(p[0] / RING_CELL).floor() as i32, (p[1] / RING_CELL).floor() as i32, (p[2] / RING_CELL).floor() as i32];
            cells.entry(key).or_default().push(pts.len() as u32);
            pts.push((p, i32::from_le_bytes(r[12..16].try_into().unwrap()), r[16], r[17]));
        }
        Ok(Ring { pts, cells })
    }

    /// The labels (tree, semantic, class) of the nearest ring point within one cell.
    fn nearest(&self, x: f64, y: f64, z: f64) -> Option<(i32, u8, u8)> {
        let k = [(x / RING_CELL).floor() as i32, (y / RING_CELL).floor() as i32, (z / RING_CELL).floor() as i32];
        let mut best: Option<(f64, usize)> = None;
        for dx in -1..=1 { for dy in -1..=1 { for dz in -1..=1 {
            let Some(ix) = self.cells.get(&[k[0] + dx, k[1] + dy, k[2] + dz]) else { continue };
            for &i in ix {
                let p = self.pts[i as usize].0;
                let d = (p[0] - x).powi(2) + (p[1] - y).powi(2) + (p[2] - z).powi(2);
                if d <= RING_CELL * RING_CELL && best.map_or(true, |b| d < b.0) { best = Some((d, i as usize)); }
            }
        }}}
        best.map(|(_, i)| { let p = &self.pts[i]; (p.1, p.2, p.3) })
    }
}

/// Removes a folder when dropped (the export's spill folder, on every return).
struct DirGuard(PathBuf);
impl Drop for DirGuard {
    fn drop(&mut self) { let _ = std::fs::remove_dir_all(&self.0); }
}
fn scopeguard_dir(p: PathBuf) -> DirGuard { DirGuard(p) }

/// One source file again, point for point, with the labels.
#[allow(clippy::too_many_arguments)]
fn write_tile(
    src: &Path,
    target: &Path,
    tree: &[i32],
    sem: &[u8],
    cls: &[u8],
    flags: &[u8],
    write_class: bool,
    want_sem: bool,
    keep_deleted: bool,
    ring: Option<&Ring>,
    progress: &dyn Fn(f32),
) -> Result<TileExportFile, String> {
    let file = File::open(src).map_err(|e| format!("open {}: {e}", src.display()))?;
    let mut reader = las::Reader::with_options(
        BufReader::with_capacity(4 << 20, file),
        las::ReaderOptions::default().with_laz_parallelism(las::LazParallelism::Yes),
    ).map_err(|e| format!("read: {e}"))?;
    let header = reader.header().clone();
    let total = header.number_of_points();
    // Every label the tile will carry, its own and its nearest
    // neighbours': the columns must hold them, and the format the classes.
    let mut ids: std::collections::BTreeSet<i32> = tree.iter().copied().filter(|&t| t != ABSENT).collect();
    let mut sems: std::collections::BTreeSet<u8> = sem.iter().copied().collect();
    let mut max_class = tree.iter().zip(cls).filter(|(t, _)| **t != ABSENT).map(|(_, &c)| c).max().unwrap_or(0);
    if let Some(r) = ring {
        for p in &r.pts { ids.insert(p.1); sems.insert(p.2); max_class = max_class.max(p.3); }
    }
    ids.insert(0);
    sems.insert(0);
    let ids: Vec<f64> = ids.into_iter().map(|v| v as f64).collect();
    let sems: Vec<f64> = sems.into_iter().map(|v| v as f64).collect();
    let (plan, renamed_columns) = extra_plan(&header, want_sem, &ids, &sems);
    let src_legacy = !header.point_format().is_extended;
    // LAS 1.2 has five bits of class: a tile with a class above 31 is
    // written as LAS 1.4 rather than lose it.
    let upgrade = src_legacy && write_class && max_class > 31;
    let legacy = src_legacy && !upgrade;
    let mut b = las::Builder::from(header);
    if upgrade {
        let old = b.point_format;
        let mut f = las::point::Format::new(if old.has_color { 7 } else { 6 }).map_err(|e| format!("format: {e}"))?;
        f.extra_bytes = old.extra_bytes;
        b.point_format = f;
        b.version = las::Version::new(1, 4);
    }
    b.vlrs.retain(|v| !las::laz::is_laszip_vlr(v));
    if let Some(payload) = &plan.vlr_payload {
        b.vlrs.retain(|v| !(v.user_id == "LASF_Spec" && v.record_id == 4));
        b.vlrs.push(las::Vlr { user_id: "LASF_Spec".into(), record_id: 4, description: "Extra Bytes".into(), data: payload.clone() });
    }
    b.point_format.extra_bytes += plan.added as u16;
    let compress = target.extension().map(|e| e.eq_ignore_ascii_case("laz")).unwrap_or(false);
    b.point_format.is_compressed = compress;
    let header = b.into_header().map_err(|e| format!("header: {e}"))?;
    let out = File::create(target).map_err(|e| format!("create {}: {e}", target.display()))?;
    let mut writer = las::Writer::with_options(
        BufWriter::with_capacity(4 << 20, out),
        header,
        las::WriterOptions::default().with_laz_parallelism(las::LazParallelism::Yes),
    ).map_err(|e| format!("write header: {e}"))?;
    let mut report = TileExportFile {
        tile: 0, name: String::new(), path: String::new(), source_points: total,
        written: 0, deleted: 0, twins: 0, missing: 0, nearest: 0, class_kept: 0,
        las14_because: upgrade.then(|| format!("written as LAS 1.4: LAS 1.2 cannot hold class {max_class}")),
        renamed_columns,
    };
    const BATCH: u64 = 1_000_000;
    let mut points: Vec<las::Point> = Vec::with_capacity(BATCH as usize);
    let mut index = 0usize;
    loop {
        points.clear();
        let got = reader.read_points_into(BATCH, &mut points).map_err(|e| format!("read points: {e}"))?;
        if got == 0 { break; }
        let mut kept: Vec<las::Point> = Vec::with_capacity(points.len());
        for mut p in points.drain(..) {
            let i = index;
            index += 1;
            let mut have = i < tree.len() && tree[i] != ABSENT;
            // a buffer point past the square: the nearest point the dataset holds
            let near = if !have { ring.and_then(|r| r.nearest(p.x, p.y, p.z)) } else { None };
            if near.is_some() { have = true; }
            if have && flags[i] & FLAG_DELETED != 0 && !keep_deleted {
                report.deleted += 1;
                continue;
            }
            p.extra_bytes.resize(p.extra_bytes.len() + plan.added, 0);
            if upgrade && p.gps_time.is_none() { p.gps_time = Some(0.0); }
            if have {
                let (t_i, s_i, c_i) = match near {
                    Some(k) => { report.nearest += 1; k }
                    None => (tree[i], sem[i], cls[i]),
                };
                write_extra(&mut p.extra_bytes, &plan.tree, t_i as f64);
                if let Some(d) = &plan.sem { write_extra(&mut p.extra_bytes, d, s_i as f64); }
                if write_class {
                    let c = c_i;
                    if legacy {
                        // Five bits of class; class 12 is how the 1.2
                        // formats say overlap, which las-rs keeps as a flag.
                        if c > 31 {
                            report.class_kept += 1;
                        } else if c == 12 {
                            p.is_overlap = true;
                        } else if let Ok(k) = las::point::Classification::new(c) {
                            p.classification = k;
                            p.is_overlap = false;
                        }
                    } else if c == 12 {
                        // In LAS 1.4 too, overlap is a flag, not a class.
                        p.is_overlap = true;
                    } else {
                        match las::point::Classification::new(c) {
                            Ok(k) => { p.classification = k; p.is_overlap = false; }
                            Err(_) => report.class_kept += 1,
                        }
                    }
                }
            } else {
                report.missing += 1;
                write_extra(&mut p.extra_bytes, &plan.tree, 0.0);
                if let Some(d) = &plan.sem { write_extra(&mut p.extra_bytes, d, 0.0); }
            }
            kept.push(p);
        }
        report.written += kept.len() as u64;
        writer.write_points(&kept).map_err(|e| format!("write points: {e}"))?;
        if total > 0 { progress(index as f32 / total as f32); }
    }
    writer.close().map_err(|e| format!("close: {e}"))?;
    Ok(report)
}

// ---------------------------------------------------------------------
// The desktop application's commands
// ---------------------------------------------------------------------

/// Tiles into one dataset, with the import dialog's choices.
#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
#[allow(clippy::too_many_arguments)]
pub async fn octree_import_tiles(
    state: tauri::State<'_, crate::state::AppState>,
    window: tauri::Window,
    src_paths: Vec<String>,
    out_dir: String,
    name: String,
    scanner_type: String,
    tree_id_extra_name: Option<String>,
    semantic_extra_name: Option<String>,
    standing_deadwood_extra_name: Option<String>,
    laying_deadwood_extra_name: Option<String>,
    extra_names: Option<Vec<String>>,
    include_deadwood: Option<bool>,
    overlap: Option<Overlap>,
    tile_size: Option<f64>,
    grid_origin: Option<[f64; 2]>,
    tree_ids_per_tile: Option<bool>,
    // As octree_import_las: "refuse" (the default, DATASET_EXISTS),
    // "keep" (keep both) or "replace". See import_target.
    if_exists: Option<String>,
) -> Result<TileImportResult, String> {
    let out_dir = state.authorise_path(&out_dir).map_err(|e| e.to_string())?.to_string_lossy().into_owned();
    let (out_dir, name) = super::import_target(&out_dir, &name, super::IfExists::parse(if_exists.as_deref())?)?;
    // One conversion at a time; its Stop is the "import" stage.
    let run = crate::commands::cancel::try_begin(super::IMPORT_STAGE)
        .ok_or_else(|| "a conversion is already running — wait for it, or stop it first".to_string())?;
    let cancel = crate::commands::cancel::token(super::IMPORT_STAGE);
    let progress = crate::progress::Progress::window(window, "octree-progress");
    let opts = TileImportOptions {
        tree_id_extra_name: tree_id_extra_name.unwrap_or_default(),
        semantic_extra_name: semantic_extra_name.unwrap_or_default(),
        standing_deadwood_extra_name: standing_deadwood_extra_name.unwrap_or_default(),
        laying_deadwood_extra_name: laying_deadwood_extra_name.unwrap_or_default(),
        extra_names: extra_names.unwrap_or_default(),
        include_deadwood: include_deadwood.unwrap_or(true),
        overlap: overlap.unwrap_or_default(),
        tile_size: tile_size.filter(|s| *s > 0.0),
        grid_origin,
        tree_ids_per_tile: tree_ids_per_tile.unwrap_or(false),
    };
    crate::rt::spawn_blocking(move || {
        let _run = run;
        run_convert_tiles_stoppable(&|stage, p| super::emit_progress(&progress, stage, p), &src_paths, &out_dir, &name, &scanner_type, 0.0, 14, &opts, &cancel)
    })
    .await
    .map_err(|e| format!("join error: {e}"))?
}

/// The dataset's source tiles, or null. Async, off the main thread: a
/// synchronous command waits behind whatever the window's thread is
/// doing — streaming the view — and the export dialog's choice of
/// "back to the source tiles" came seconds after the dialog.
#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub async fn octree_source_tiles(octree_dir: String) -> Result<Option<SourceTiles>, String> {
    crate::rt::spawn_blocking(move || read_manifest(&crate::fsgrant::os_path(&octree_dir)))
        .await
        .map_err(|e| format!("join error: {e}"))?
}

/// The dataset back out as its source tiles, into a folder the user chose.
#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub async fn octree_export_tiles(
    state: tauri::State<'_, crate::state::AppState>,
    window: tauri::Window,
    octree_dir: String,
    mut request: TileExportRequest,
) -> Result<TileExportReport, String> {
    request.out_dir = state.authorise_path(&request.out_dir).map_err(|e| e.to_string())?.to_string_lossy().into_owned();
    if let Some(d) = request.source_dir.as_deref().filter(|d| !d.trim().is_empty()) {
        request.source_dir = Some(state.authorise_path(d).map_err(|e| e.to_string())?.to_string_lossy().into_owned());
    }
    let progress = crate::progress::Progress::window(window, "octree-progress");
    crate::rt::spawn_blocking(move || {
        run_export_tiles(&|stage, p| super::emit_progress(&progress, stage, p), &octree_dir, &request)
    })
    .await
    .map_err(|e| format!("join error: {e}"))?
}

#[cfg(test)]
mod tests;
