// Tiled point clouds in the catalogue: several LAS/LAZ tiles
// imported as one dataset (or one tile as a dataset of its own), the
// dataset's source tiles listed, and the dataset written back out as those
// tiles, all of them or the ones named. See commands/octree/tiles.rs.

use std::path::Path;

use schemars::JsonSchema;
use serde::Deserialize;

use super::project::safe_output_name;
use super::{non_empty, OpContext, OpDef};
use crate::commands::octree::tiles::{
    expand_sources, read_manifest, run_convert_tiles_stoppable, run_export_tiles, Overlap, SourceTiles, TileExportReport,
    TileExportRequest, TileImportOptions, TileImportResult,
};
use crate::commands::octree::tile_grid::{run_export_grid, GridExportReport, GridSpec};
use crate::commands::octree::{import_target, ExportRequest, IfExists, HARD_MAX_DEPTH, IMPORT_STAGE};

fn f_zero() -> f64 { 0.0 }
fn u_14() -> u32 { 14 }
fn other() -> String { "other".to_string() }

#[derive(Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ImportTilesParams {
    /// The tiles: LAS/LAZ files, or folders of them (their LAS/LAZ files, not recursive). Numbered 1…N by file name; one file makes a dataset of that one tile.
    pub src_paths: Vec<String>,
    /// Dataset name. Defaults to the folder of the tiles (or the file's name for one tile).
    #[serde(default)]
    pub name: Option<String>,
    /// Where the dataset directory goes. Defaults to `<projectFolder>/octrees/<safe name>`.
    #[serde(default)]
    pub out_dir: Option<String>,
    /// The project folder, when `outDir` is not given. Defaults to the open project.
    #[serde(default)]
    pub project_folder: Option<String>,
    /// "tls", "mls", "als", "uls" or "other" (default "other").
    #[serde(default = "other")]
    pub scanner_type: String,
    /// Root node spacing in metres; 0 (the default) lets the converter choose.
    #[serde(default = "f_zero")]
    pub root_spacing: f64,
    /// Octree depth limit (default 14).
    #[serde(default = "u_14")]
    pub max_depth: u32,
    /// When the dataset directory is already taken: "refuse" (the default — nothing is written, and the error says so), "keep" (keep both: the new dataset goes to `<dir>_2`, `<dir>_3`, …) or "replace" (the dataset there is rebuilt, and its edits, review marks, species and branches are lost).
    #[serde(default)]
    pub if_exists: Option<String>,
    /// LAS Extra Bytes dimension to read as the tree id (every tile has it).
    #[serde(default)]
    pub tree_id_extra_name: Option<String>,
    /// LAS Extra Bytes dimension to read as the stem/branch label.
    #[serde(default)]
    pub semantic_extra_name: Option<String>,
    /// LAS Extra Bytes dimension to read as the standing-deadwood id.
    #[serde(default)]
    pub standing_deadwood_extra_name: Option<String>,
    /// LAS Extra Bytes dimension to read as the lying-deadwood id.
    #[serde(default)]
    pub laying_deadwood_extra_name: Option<String>,
    /// Columns to carry into the dataset, as `dataset.import` takes them; every tile must have each.
    #[serde(default)]
    pub extra_names: Vec<String>,
    /// Add the two deadwood columns even when no source dimension fills them.
    #[serde(default)]
    pub include_deadwood: bool,
    /// Where tiles overlap (a buffer around each): "dedupe" (default) keeps one copy of a point two tiles both have and writes the other back from it on export; "keep" keeps every copy; "core" keeps each tile's own square only (for buffers that are not copies), and the export labels the buffer from the nearest point.
    #[serde(default)]
    pub overlap: Overlap,
    /// With "core": the grid the tiles were cut on (side, metres). Without it the borders are the middles of the overlapping buffers.
    #[serde(default)]
    pub tile_size: Option<f64>,
    /// With "core" and `tileSize`: the grid's origin [x, y] (default 0, 0).
    #[serde(default)]
    pub grid_origin: Option<[f64; 2]>,
    /// Tiles segmented each on their own: make their tree ids distinct (each tile's above the ones before it) and join a tree a seam cut in two where the buffers show both ids on one spot (treemap.json).
    #[serde(default)]
    pub tree_ids_per_tile: bool,
}

/// The name a set of tiles gets when none is given.
fn default_name(src_paths: &[String]) -> String {
    let files = expand_sources(src_paths).unwrap_or_default();
    if files.len() == 1 {
        return files[0].file_stem().map(|s| s.to_string_lossy().into_owned()).unwrap_or_else(|| "tiles".into());
    }
    let folder = match src_paths.iter().map(|s| Path::new(s.trim())).find(|p| p.is_dir()) {
        Some(d) => Some(d.to_path_buf()),
        None => files.first().and_then(|f| f.parent().map(|p| p.to_path_buf())),
    };
    folder.and_then(|d| d.file_name().map(|n| n.to_string_lossy().into_owned())).filter(|n| !n.is_empty()).unwrap_or_else(|| "tiles".into())
}

fn project_folder(ctx: &OpContext, given: &Option<String>) -> Result<String, String> {
    if let Some(f) = given.as_deref().filter(|f| !f.trim().is_empty()) {
        return Ok(f.to_string());
    }
    ctx.state
        .project_folder()
        .map(|p| p.to_string_lossy().into_owned())
        .ok_or_else(|| "no project is open — pass projectFolder or run project.open first".to_string())
}

fn dataset_import_tiles(ctx: &OpContext, p: ImportTilesParams) -> Result<TileImportResult, String> {
    if p.src_paths.iter().all(|s| s.trim().is_empty()) {
        return Err("srcPaths is required: the tile files, or a folder of them".into());
    }
    let name = match p.name.as_deref().filter(|n| !n.trim().is_empty()) {
        Some(n) => n.to_string(),
        None => default_name(&p.src_paths),
    };
    let out_dir = match p.out_dir.as_deref().filter(|d| !d.trim().is_empty()) {
        Some(d) => d.to_string(),
        None => {
            let folder = project_folder(ctx, &p.project_folder)?;
            let safe = safe_output_name(&name);
            if safe.is_empty() {
                return Err(format!("'{name}' leaves no usable directory name — pass outDir"));
            }
            Path::new(&folder).join("octrees").join(safe).to_string_lossy().into_owned()
        }
    };
    let opts = TileImportOptions {
        tree_id_extra_name: p.tree_id_extra_name.unwrap_or_default(),
        semantic_extra_name: p.semantic_extra_name.unwrap_or_default(),
        standing_deadwood_extra_name: p.standing_deadwood_extra_name.unwrap_or_default(),
        laying_deadwood_extra_name: p.laying_deadwood_extra_name.unwrap_or_default(),
        extra_names: p.extra_names,
        include_deadwood: p.include_deadwood,
        overlap: p.overlap,
        tile_size: p.tile_size,
        grid_origin: p.grid_origin,
        tree_ids_per_tile: p.tree_ids_per_tile,
    };
    // Never over a dataset that is there unless told: see import_target.
    let (out_dir, name) = import_target(&out_dir, &name, IfExists::parse(p.if_exists.as_deref())?)?;
    // `run cancel --stage import` stops it, the partial dataset removed.
    let cancel = crate::commands::cancel::token(IMPORT_STAGE);
    let staged = ctx.progress.staged();
    run_convert_tiles_stoppable(&staged, &p.src_paths, &out_dir, &name, &p.scanner_type, p.root_spacing, p.max_depth.min(HARD_MAX_DEPTH), &opts, &cancel)
}

#[derive(Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct TilesParams {
    /// The dataset directory.
    pub octree_dir: String,
}

fn dataset_tiles(_ctx: &OpContext, p: TilesParams) -> Result<Option<SourceTiles>, String> {
    non_empty(&p.octree_dir, "octreeDir")?;
    read_manifest(Path::new(&p.octree_dir))
}

#[derive(Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExportTilesParams {
    /// The dataset directory (imported from tiles).
    pub octree_dir: String,
    /// The folder the tiles are written into, under their own names. Not the source files' folder.
    pub out_dir: String,
    /// The tiles to write, by number (1…N) or file name (with or without the extension); all when empty.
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

fn export_tiles(ctx: &OpContext, p: ExportTilesParams) -> Result<TileExportReport, String> {
    non_empty(&p.octree_dir, "octreeDir")?;
    non_empty(&p.out_dir, "outDir")?;
    let req = TileExportRequest {
        out_dir: p.out_dir,
        tiles: p.tiles,
        format: p.format,
        classification: p.classification,
        semantic: p.semantic,
        keep_deleted: p.keep_deleted,
        source_dir: p.source_dir,
        overwrite: p.overwrite,
    };
    let staged = ctx.progress.staged();
    run_export_tiles(&staged, &p.octree_dir, &req)
}

#[derive(Deserialize, JsonSchema)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExportGridParams {
    /// The dataset directory.
    pub octree_dir: String,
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
    /// The export options of `export.las`, for every tile.
    #[serde(default, flatten)]
    pub options: ExportRequest,
}

fn export_grid(ctx: &OpContext, p: ExportGridParams) -> Result<GridExportReport, String> {
    non_empty(&p.octree_dir, "octreeDir")?;
    non_empty(&p.out_dir, "outDir")?;
    let grid = GridSpec {
        out_dir: p.out_dir,
        tile_size: p.tile_size,
        origin: p.origin,
        buffer: p.buffer,
        name_pattern: p.name_pattern,
        format: p.format,
        overwrite: p.overwrite,
    };
    let staged = ctx.progress.staged();
    run_export_grid(&staged, &p.octree_dir, &grid, &p.options)
}

pub fn ops() -> Vec<OpDef> {
    vec![
        op!("dataset.importTiles", Dataset, mutates: true, stage: Some("import"),
            "Import LAS/LAZ tiles (files or a folder) as one dataset: one grid, a point's tile and its place in the file kept, the copies in overlapping buffers kept once. One file makes a dataset of that one tile.", ImportTilesParams, dataset_import_tiles),
        op!("dataset.tiles", Dataset, mutates: false, stage: None,
            "The source tiles a dataset was imported from (source_tiles.json), or null.", TilesParams, dataset_tiles),
        op!("export.tiles", Export, mutates: false, stage: Some("export"),
            "Write a dataset imported from tiles back out as those tiles — all, or the ones named — each under its own name, in its own point order, every field as it was, with tree_id and semantic_class.", ExportTilesParams, export_tiles),
        op!("export.grid", Export, mutates: false, stage: Some("export"),
            "Write a dataset out as tiles on a grid: square cells of a given size, an optional buffer, one file a cell with points, each exported with the options of export.las.", ExportGridParams, export_grid),
    ]
}
