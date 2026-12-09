//! Tiles in and back out: two synthetic tiles with a metre of buffer each,
//! one LAS and one LAZ, a tree growing across the border between them.

use std::path::{Path, PathBuf};

use serde_json::json;

use super::*;
use crate::ops::{run, OpContext};

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("tp-tiles-{tag}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

/// A point of the synthetic plot: x, y, z and its number (written as GPS time).
type P = (f64, f64, f64, f64);

const X0: f64 = 500_000.0;
const Y0: f64 = 6_800_000.0;
/// The border between the tiles, and how far each tile reaches past it.
const BORDER: f64 = X0 + 15.0;
const BUFFER: f64 = 1.0;
/// The tree across the border: its stem half a metre east of it.
const CROSS: (f64, f64) = (BORDER + 0.5, Y0 + 10.0);

/// 30 × 20 m: ground every 0.5 m, and three trees in a row along y = 10 m —
/// one in each tile and one standing on the border with its crown (3 m
/// radius) in both. Rounded to the millimetre, as the files store them.
fn plot() -> Vec<P> {
    let mut pts = Vec::new();
    let r = |v: f64| (v * 1000.0).round() / 1000.0;
    let mut put = |x: f64, y: f64, z: f64| {
        let n = pts.len() as f64;
        pts.push((r(x), r(y), r(z), n));
    };
    for gx in 0..=60 {
        for gy in 0..=40 {
            put(X0 + gx as f64 * 0.5 + 0.13, Y0 + gy as f64 * 0.5 + 0.07, 100.0 + ((gx * 7 + gy * 3) % 5) as f64 * 0.004);
        }
    }
    for (k, &(cx, cy)) in [(X0 + 6.0, Y0 + 10.0), CROSS, (X0 + 24.0, Y0 + 10.0)].iter().enumerate() {
        let height = 14.0 + k as f64;
        let radius = 0.13;
        let mut hz = 0.05;
        let mut ring = 0usize;
        while hz < height * 0.6 {
            for a in 0..16 {
                let ang = a as f64 / 16.0 * std::f64::consts::TAU + ring as f64 * 0.1;
                put(cx + radius * ang.cos(), cy + radius * ang.sin(), 100.0 + hz);
            }
            hz += 0.05;
            ring += 1;
        }
        let mut cz = height * 0.6;
        while cz <= height {
            let r_here = 3.0 * (1.0 - (cz - height * 0.6) / (height * 0.4));
            let rings = 2 + (r_here * 4.0) as usize;
            for ring in 0..rings {
                let rr = r_here * (ring as f64 + 0.5) / rings as f64;
                let n = 6 + ring * 6;
                for a in 0..n {
                    let ang = a as f64 / n as f64 * std::f64::consts::TAU + cz;
                    put(cx + rr * ang.cos(), cy + rr * ang.sin(), 100.0 + cz + (a % 3) as f64 * 0.05);
                }
            }
            cz += 0.4;
        }
    }
    pts
}

/// One tile file: point format 1 (GPS time carries the point's number),
/// millimetres, the offset at the tile's own corner.
fn write_tile(path: &Path, pts: &[P], offset_x: f64) {
    use las::{Builder, Point as LasPoint, Transform, Vector, Writer};
    let mut b = Builder::from((1, 2));
    b.point_format = las::point::Format::new(1).unwrap();
    b.transforms = Vector {
        x: Transform { scale: 0.001, offset: offset_x },
        y: Transform { scale: 0.001, offset: Y0 },
        z: Transform { scale: 0.001, offset: 0.0 },
    };
    let mut w = Writer::from_path(path, b.into_header().unwrap()).unwrap();
    for &(x, y, z, n) in pts {
        let p = LasPoint { x, y, z, intensity: 100 + (n as u16 % 50), gps_time: Some(n), classification: las::point::Classification::Unclassified, ..Default::default() };
        w.write_point(p).unwrap();
    }
    w.close().unwrap();
}

/// The two tiles: west (LAS, offset at x0) and east (LAZ, offset at the
/// border), each a metre past the border. The east tile's points go in
/// reverse, so an order that survives is the file's, not the plot's.
fn tiles(dir: &Path) -> (PathBuf, PathBuf, Vec<P>, Vec<P>) {
    let all = plot();
    let west: Vec<P> = all.iter().copied().filter(|p| p.0 < BORDER + BUFFER).collect();
    let mut east: Vec<P> = all.iter().copied().filter(|p| p.0 >= BORDER - BUFFER).collect();
    east.reverse();
    let src = dir.join("src");
    std::fs::create_dir_all(&src).unwrap();
    let w = src.join("tile_w.las");
    let e = src.join("tile_e.laz");
    write_tile(&w, &west, X0);
    write_tile(&e, &east, BORDER);
    (w, e, west, east)
}

/// A file's points in order, with their tree_id and semantic_class.
fn read_back(path: &Path) -> Vec<(f64, f64, f64, f64, i32, u8)> {
    let mut r = las::Reader::from_path(path).unwrap();
    let dims = parse_extra_dims(r.header().vlrs());
    let tree = dims.iter().find(|d| d.name_lower == "tree_id").expect("tree_id written").clone();
    let sem = dims.iter().find(|d| d.name_lower == "semantic_class").expect("semantic_class written").clone();
    r.points().map(|p| {
        let p = p.unwrap();
        let eb = &p.extra_bytes;
        let t = read_extra_raw_f64(eb, &tree, eb.len(), 0) as i32;
        let s = read_extra_raw_f64(eb, &sem, eb.len(), 0) as u8;
        (p.x, p.y, p.z, p.gps_time.unwrap_or(-1.0), t, s)
    }).collect()
}

/// A file's points in order as the file stores them: x, y, z, GPS time.
fn read_xyz(path: &Path) -> Vec<(f64, f64, f64, f64)> {
    let mut r = las::Reader::from_path(path).unwrap();
    r.points().map(|p| { let p = p.unwrap(); (p.x, p.y, p.z, p.gps_time.unwrap_or(-1.0)) }).collect()
}

fn silent() -> impl Fn(&str, f32) { |_: &str, _: f32| {} }

fn import(sources: &[&Path], out: &Path, overlap: Overlap) -> TileImportResult {
    let srcs: Vec<String> = sources.iter().map(|p| p.to_string_lossy().into_owned()).collect();
    let opts = TileImportOptions { extra_names: vec!["gps_time".into()], overlap, ..Default::default() };
    run_convert_tiles(&silent(), &srcs, &out.to_string_lossy(), "tiles", "tls", 0.0, 14, &opts).unwrap()
}

fn export(dataset: &Path, out: &Path, tiles: &[&str]) -> TileExportReport {
    let req = TileExportRequest { out_dir: out.to_string_lossy().into_owned(), tiles: tiles.iter().map(|s| s.to_string()).collect(), ..Default::default() };
    run_export_tiles(&silent(), &dataset.to_string_lossy(), &req).unwrap()
}

/// The most common non-zero tree id among `ids`.
fn mode(ids: impl Iterator<Item = i32>) -> Option<(i32, usize, usize)> {
    let mut counts: FxHashMap<i32, usize> = FxHashMap::default();
    let mut n = 0;
    for t in ids { n += 1; if t > 0 { *counts.entry(t).or_default() += 1; } }
    counts.into_iter().max_by_key(|&(_, c)| c).map(|(t, c)| (t, c, n))
}

#[test]
fn a_tree_across_the_border_is_one_tree_in_both_exported_tiles() {
    let dir = scratch("cross");
    let (w, e, west, east) = tiles(&dir);
    let ds = dir.join("dataset");
    let got = import(&[&e, &w], &ds, Overlap::Dedupe);
    // Numbered by name: tile_e first, so the west tile's buffer is what goes.
    assert_eq!(got.tiles.len(), 2);
    assert_eq!(got.tiles[0].name, "tile_e.laz");
    assert_eq!(got.tiles[1].name, "tile_w.las");
    let shared = west.iter().filter(|p| p.0 >= BORDER - BUFFER).count() as u64;
    assert!(shared > 1000, "the buffers share {shared} points");
    assert_eq!(got.source_points, (west.len() + east.len()) as u64);
    assert_eq!(got.duplicates, shared, "every shared point is found once");
    assert_eq!(got.tiles[1].duplicates, shared);
    assert_eq!(got.import.point_count, got.source_points - shared, "one copy of each point");
    assert!(got.exact_grid, "{:?}", got.warnings);
    assert_eq!(got.lost, 0);
    let m = read_manifest(&ds).unwrap().unwrap();
    assert_eq!(m.tiles[1].kept, west.len() as u64 - shared);

    // Segment the whole as one cloud.
    let ctx = OpContext::silent();
    let ds_s = ds.to_string_lossy().into_owned();
    run("ground.classify", json!({ "octreeDir": ds_s }), &ctx).unwrap();
    run("segment.forest", json!({ "octreeDir": ds_s }), &ctx).unwrap();

    let out = dir.join("out");
    let rep = export(&ds, &out, &[]);
    assert_eq!(rep.files.len(), 2);
    let e_out = read_back(&out.join("tile_e.laz"));
    let w_out = read_back(&out.join("tile_w.las"));

    // Every point of each file, in the file's order, at its coordinates.
    assert_eq!(e_out.len(), east.len());
    assert_eq!(w_out.len(), west.len());
    for (a, b) in read_xyz(&e).iter().zip(&e_out) {
        assert_eq!(*a, (b.0, b.1, b.2, b.3));
    }
    for (a, b) in read_xyz(&w).iter().zip(&w_out) {
        assert_eq!(*a, (b.0, b.1, b.2, b.3));
    }
    let w_file = rep.files.iter().find(|f| f.name == "tile_w.las").unwrap();
    assert_eq!(w_file.twins, shared, "the west tile's buffer is written from its twins");
    assert_eq!(w_file.missing, 0);

    // The crown of the tree on the border: the west tile's part (outside
    // both buffers) and the east tile's part carry one tree id.
    let crown = |q: &(f64, f64, f64, f64, i32, u8)| {
        let d = ((q.0 - CROSS.0).powi(2) + (q.1 - CROSS.1).powi(2)).sqrt();
        q.2 > 100.0 + 10.0 && d < 2.6 && d > 0.6
    };
    let (w_id, w_n, w_all) = mode(w_out.iter().filter(|q| crown(q) && q.0 < BORDER - BUFFER).map(|q| q.4)).expect("the crown reaches into the west tile");
    let (e_id, e_n, e_all) = mode(e_out.iter().filter(|q| crown(q) && q.0 > BORDER + BUFFER).map(|q| q.4)).expect("the crown in the east tile");
    assert!(w_all > 50 && e_all > 50, "{w_all} / {e_all} crown points");
    assert_eq!(w_id, e_id, "one tree on both sides of the border");
    assert!(w_n * 10 >= w_all * 8 && e_n * 10 >= e_all * 8, "mostly that tree: {w_n}/{w_all}, {e_n}/{e_all}");
    // …and it is the tree of the stem, which stands in the east tile.
    let (stem_id, _, _) = mode(e_out.iter().filter(|q| {
        let d = ((q.0 - CROSS.0).powi(2) + (q.1 - CROSS.1).powi(2)).sqrt();
        d < 0.2 && q.2 > 101.0 && q.2 < 105.0
    }).map(|q| q.4)).unwrap();
    assert_eq!(stem_id, e_id);

    // A buffer point carries in both files what its twin got.
    let mut by_pos: FxHashMap<(i64, i64, i64), (i32, u8)> = FxHashMap::default();
    for q in &e_out { by_pos.insert(((q.0 * 1000.0).round() as i64, (q.1 * 1000.0).round() as i64, (q.2 * 1000.0).round() as i64), (q.4, q.5)); }
    let mut checked = 0;
    for q in w_out.iter().filter(|q| q.0 >= BORDER - BUFFER) {
        let k = ((q.0 * 1000.0).round() as i64, (q.1 * 1000.0).round() as i64, (q.2 * 1000.0).round() as i64);
        assert_eq!(by_pos.get(&k), Some(&(q.4, q.5)), "twin labels at {:?}", (q.0, q.1, q.2));
        checked += 1;
    }
    assert_eq!(checked, shared);

    // Writing over the sources is refused, and so is an occupied folder.
    let req = TileExportRequest { out_dir: dir.join("src").to_string_lossy().into_owned(), ..Default::default() };
    assert!(run_export_tiles(&silent(), &ds.to_string_lossy(), &req).unwrap_err().contains("not over their sources"));
    let req = TileExportRequest { out_dir: out.to_string_lossy().into_owned(), ..Default::default() };
    assert!(run_export_tiles(&silent(), &ds.to_string_lossy(), &req).unwrap_err().contains("exists"));
}

#[test]
fn one_tile_exports_alone_and_a_single_tile_is_a_dataset_of_its_own() {
    let dir = scratch("single");
    let (w, e, west, east) = tiles(&dir);
    let ds = dir.join("dataset");
    let got = import(&[&w, &e], &ds, Overlap::Dedupe);
    let shared = got.duplicates;
    // Only the west tile, by its name without the extension. It is tile 2
    // (by name), so its buffer was left out at import and comes from the
    // east tile's twins, which are read but not written.
    let out = dir.join("one");
    let rep = export(&ds, &out, &["tile_w"]);
    assert_eq!(rep.files.len(), 1);
    assert!(out.join("tile_w.las").is_file() && !out.join("tile_e.laz").exists());
    assert_eq!(rep.files[0].twins, shared);
    let got = read_back(&out.join("tile_w.las"));
    assert_eq!(got.len(), west.len());
    for (a, b) in read_xyz(&w).iter().zip(&got) {
        assert_eq!(*a, (b.0, b.1, b.2, b.3));
    }
    // The east tile alone, by number.
    let out2 = dir.join("two");
    let rep = export(&ds, &out2, &["1"]);
    assert_eq!(rep.files.len(), 1);
    assert_eq!(rep.files[0].name, "tile_e.laz");
    assert_eq!(rep.files[0].written, east.len() as u64);
    assert_eq!(rep.files[0].missing + rep.files[0].twins, 0);
    // An unknown tile is named in the error.
    let req = TileExportRequest { out_dir: dir.join("x").to_string_lossy().into_owned(), tiles: vec!["nope".into()], ..Default::default() };
    assert!(run_export_tiles(&silent(), &ds.to_string_lossy(), &req).unwrap_err().contains("nope"));

    // One tile as a dataset of its own: processed alone, back as the same file.
    let solo = dir.join("solo");
    let got = import(&[&e], &solo, Overlap::Dedupe);
    assert_eq!(got.tiles.len(), 1);
    assert_eq!(got.import.point_count, east.len() as u64);
    let out3 = dir.join("solo_out");
    export(&solo, &out3, &[]);
    let back = read_back(&out3.join("tile_e.laz"));
    assert_eq!(back.len(), east.len());
    for (a, b) in read_xyz(&e).iter().zip(&back) {
        assert_eq!(*a, (b.0, b.1, b.2, b.3));
        assert_eq!(b.4, 0, "nothing segmented yet");
    }
}

#[test]
fn keep_holds_every_copy_and_the_files_come_back_whole() {
    let dir = scratch("keep");
    let (w, e, west, east) = tiles(&dir);
    let ds = dir.join("dataset");
    let got = import(&[&w, &e], &ds, Overlap::Keep);
    assert_eq!(got.duplicates, 0);
    assert_eq!(got.import.point_count, (west.len() + east.len()) as u64);
    assert!(!ds.join(TWINS_DIR).exists());
    let out = dir.join("out");
    let rep = export(&ds, &out, &[]);
    let n: u64 = rep.files.iter().map(|f| f.written).sum();
    assert_eq!(n, (west.len() + east.len()) as u64);
    assert!(rep.files.iter().all(|f| f.twins == 0 && f.missing == 0));
}

#[test]
fn tiles_must_share_a_coordinate_system_and_have_distinct_names() {
    let dir = scratch("names");
    let (w, _, _, _) = tiles(&dir);
    let other = dir.join("other");
    std::fs::create_dir_all(&other).unwrap();
    let w2 = other.join("tile_w.las");
    std::fs::copy(&w, &w2).unwrap();
    let srcs = vec![w.to_string_lossy().into_owned(), w2.to_string_lossy().into_owned()];
    let err = run_convert_tiles(&silent(), &srcs, &dir.join("d").to_string_lossy(), "d", "tls", 0.0, 14, &TileImportOptions::default()).err().unwrap();
    assert!(err.contains("both named"), "{err}");
    // A folder is its LAS/LAZ files.
    let got = expand_sources(&[dir.join("src").to_string_lossy().into_owned()]).unwrap();
    assert_eq!(got.len(), 2);
    assert!(expand_sources(&[dir.join("missing").to_string_lossy().into_owned()]).is_err());
}

#[test]
fn a_dataset_without_tiles_says_so_on_export() {
    let dir = scratch("plain");
    let (w, _, _, _) = tiles(&dir);
    let ctx = OpContext::silent();
    let ds = dir.join("plain");
    run("dataset.import", json!({ "srcPath": w.to_string_lossy(), "outDir": ds.to_string_lossy() }), &ctx).unwrap();
    let req = TileExportRequest { out_dir: dir.join("o").to_string_lossy().into_owned(), ..Default::default() };
    assert!(run_export_tiles(&silent(), &ds.to_string_lossy(), &req).unwrap_err().contains("not imported from tiles"));
}

/// A tile segmented elsewhere: a tree_id column already in its Extra Bytes,
/// read in as the tree id and written back into the same column, with
/// semantic_class added after it and the other column kept.
#[test]
fn a_tree_id_column_already_in_the_tile_is_read_and_written_back_into() {
    use las::{Builder, Point as LasPoint, Transform, Vector, Writer};
    let dir = scratch("pre");
    let path = dir.join("pre.las");
    let mut b = Builder::from((1, 2));
    b.point_format = las::point::Format::new(0).unwrap();
    b.point_format.extra_bytes = 6;
    let mut payload = descriptor(9, "height", "");
    payload.extend(descriptor(4, "tree_id", ""));
    b.vlrs.push(las::Vlr { user_id: "LASF_Spec".into(), record_id: 4, description: "Extra Bytes".into(), data: payload });
    b.transforms = Vector {
        x: Transform { scale: 0.001, offset: X0 },
        y: Transform { scale: 0.001, offset: Y0 },
        z: Transform { scale: 0.001, offset: 0.0 },
    };
    let mut w = Writer::from_path(&path, b.into_header().unwrap()).unwrap();
    for i in 0..500 {
        let mut eb = (i as f32 * 0.5).to_le_bytes().to_vec();
        eb.extend_from_slice(&((i / 100) as i16 + 7).to_le_bytes());
        w.write_point(LasPoint { x: X0 + i as f64 * 0.01, y: Y0, z: 100.0, extra_bytes: eb, ..Default::default() }).unwrap();
    }
    w.close().unwrap();
    let ds = dir.join("ds");
    let opts = TileImportOptions { tree_id_extra_name: "tree_id".into(), ..Default::default() };
    let got = run_convert_tiles(&silent(), &[path.to_string_lossy().into_owned()], &ds.to_string_lossy(), "pre", "tls", 0.0, 14, &opts).unwrap();
    assert_eq!(got.import.tree_id_range, Some([7, 11]));
    let out = dir.join("out");
    export(&ds, &out, &[]);
    let r = las::Reader::from_path(out.join("pre.las")).unwrap();
    let dims = parse_extra_dims(r.header().vlrs());
    let names: Vec<&str> = dims.iter().map(|d| d.name.as_str()).collect();
    assert_eq!(names, ["height", "tree_id", "semantic_class"], "one tree_id, the old one");
    assert_eq!(r.header().point_format().extra_bytes, 7);
    let back = read_back(&out.join("pre.las"));
    let mut r = las::Reader::from_path(out.join("pre.las")).unwrap();
    for (i, (p, q)) in r.points().zip(&back).enumerate() {
        let p = p.unwrap();
        assert_eq!(f32::from_le_bytes(p.extra_bytes[0..4].try_into().unwrap()), i as f32 * 0.5, "the other column as it was");
        assert_eq!(i16::from_le_bytes(p.extra_bytes[4..6].try_into().unwrap()), (i / 100) as i16 + 7);
        assert_eq!(q.4, (i / 100) as i32 + 7);
    }
}

/// The export never cuts a label to fit the file: a tree_id column of
/// the file's own too narrow for the dataset's ids stays as it is,
/// renamed, beside a new i32 tree_id; a class LAS 1.2 cannot hold makes
/// that tile LAS 1.4.
#[test]
fn a_column_too_narrow_or_a_class_too_large_loses_nothing() {
    use las::{Builder, Point as LasPoint, Transform, Vector, Writer};
    let dir = scratch("narrow");
    // Two tiles side by side, no buffers, each with u8 tree ids 200..=249
    // numbered on its own: the second tile's ids are raised past 249.
    let write = |path: &Path, x0: f64| {
        let mut b = Builder::from((1, 2));
        b.point_format = las::point::Format::new(0).unwrap();
        b.point_format.extra_bytes = 1;
        b.vlrs.push(las::Vlr { user_id: "LASF_Spec".into(), record_id: 4, description: "Extra Bytes".into(), data: descriptor(1, "tree_id", "") });
        b.transforms = Vector {
            x: Transform { scale: 0.001, offset: x0 },
            y: Transform { scale: 0.001, offset: Y0 },
            z: Transform { scale: 0.001, offset: 0.0 },
        };
        let mut w = Writer::from_path(path, b.into_header().unwrap()).unwrap();
        for i in 0..500u32 {
            w.write_point(LasPoint {
                x: x0 + (i % 50) as f64 * 0.1, y: Y0 + (i / 50) as f64 * 0.1, z: 100.0,
                extra_bytes: vec![200 + (i % 50) as u8],
                classification: las::point::Classification::Ground,
                ..Default::default()
            }).unwrap();
        }
        w.close().unwrap();
    };
    let a = dir.join("a.las");
    let b = dir.join("b.las");
    write(&a, X0);
    write(&b, X0 + 10.0);
    let ds = dir.join("ds");
    let opts = TileImportOptions { tree_id_extra_name: "tree_id".into(), tree_ids_per_tile: true, ..Default::default() };
    let got = import_with(&[&a, &b], &ds, opts);
    let max_id = got.import.tree_id_range.unwrap()[1];
    assert!(max_id > 255, "the second tile's ids are past what a u8 holds: {max_id}");
    // Tile a's points classified 64 in the dataset — a class only the
    // editor can give a LAS 1.2 tile's points.
    let meta: serde_json::Value = serde_json::from_slice(&std::fs::read(ds.join("metadata.json")).unwrap()).unwrap();
    let stride = point_bytes_of(&meta).unwrap();
    let col = layout_find(&extra_layout(&meta), SOURCE_TILE_COLUMN).cloned().unwrap();
    let mut bin = std::fs::read(ds.join("octree.bin")).unwrap();
    for rec in bin.chunks_exact_mut(stride) {
        if col.read(rec) == 1.0 { rec[18] = 64; }
    }
    std::fs::write(ds.join("octree.bin"), bin).unwrap();
    let out = dir.join("out");
    let rep = export(&ds, &out, &[]);

    // Tile a: its ids fit the u8, but class 64 does not fit LAS 1.2.
    let fa = rep.files.iter().find(|f| f.name == "a.las").unwrap();
    assert_eq!(fa.las14_because.as_deref(), Some("written as LAS 1.4: LAS 1.2 cannot hold class 64"));
    assert!(fa.renamed_columns.is_empty());
    assert_eq!(fa.class_kept, 0);
    let mut ra = las::Reader::from_path(out.join("a.las")).unwrap();
    assert_eq!(ra.header().version(), las::Version::new(1, 4));
    let classes: Vec<u8> = ra.points().map(|p| u8::from(p.unwrap().classification)).collect();
    assert_eq!(classes.len(), 500);
    assert!(classes.iter().all(|&c| c == 64), "the class, whole");

    // Tile b: its ids do not fit the u8 — the file's own column stays,
    // byte for byte, as tree_id_in_file, and the ids go in a new i32.
    let fb = rep.files.iter().find(|f| f.name == "b.las").unwrap();
    assert_eq!(fb.renamed_columns, ["tree_id_in_file"]);
    assert_eq!(fb.las14_because, None);
    let rb = las::Reader::from_path(out.join("b.las")).unwrap();
    assert_eq!(rb.header().version(), las::Version::new(1, 2), "b's classes fit LAS 1.2: it stays as it was");
    let dims = parse_extra_dims(rb.header().vlrs());
    let names: Vec<&str> = dims.iter().map(|d| d.name.as_str()).collect();
    assert_eq!(names, ["tree_id_in_file", "tree_id", "semantic_class"]);
    let back = read_back(&out.join("b.las"));
    let mut rb = las::Reader::from_path(out.join("b.las")).unwrap();
    for (i, (p, q)) in rb.points().zip(&back).enumerate() {
        let p = p.unwrap();
        assert_eq!(p.extra_bytes[0], 200 + (i % 50) as u8, "the file's own column as it was");
        assert!(q.4 > 249, "the dataset's id, whole: {}", q.4);
    }
}

/// Tiles on grids half a millimetre apart: none is rounded onto the
/// other's. The dataset takes the finest grid both lie on, and its export
/// gives back every point exactly where its file had it.
#[test]
fn tiles_on_different_grids_are_kept_exactly() {
    let dir = scratch("grids");
    let all = plot();
    let west: Vec<P> = all.iter().copied().filter(|p| p.0 < BORDER).collect();
    let east: Vec<P> = all.iter().copied().filter(|p| p.0 >= BORDER).collect();
    let w = dir.join("w.las");
    let e = dir.join("e.las");
    write_tile(&w, &west, X0);
    write_tile(&e, &east, BORDER + 0.0005);
    let mut want: Vec<(f64, f64, f64)> = read_xyz(&w).into_iter().chain(read_xyz(&e)).map(|p| (p.0, p.1, p.2)).collect();
    assert!(want.iter().any(|p| ((p.0 - X0) * 1000.0 - ((p.0 - X0) * 1000.0).round()).abs() > 0.4), "the east file is off the west one's grid");
    let ds = dir.join("ds");
    let got = import(&[&w, &e], &ds, Overlap::Keep);
    assert!(got.exact_grid, "{:?}", got.warnings);
    assert!(got.warnings.iter().all(|m| !m.contains("rounded")), "{:?}", got.warnings);
    let out = dir.join("all.las");
    crate::commands::octree::run_export_request(&|_| {}, &ds.to_string_lossy(), &out.to_string_lossy(), Default::default()).unwrap();
    let mut back: Vec<(f64, f64, f64)> = read_xyz(&out).into_iter().map(|p| (p.0, p.1, p.2)).collect();
    let key = |a: &(f64, f64, f64), b: &(f64, f64, f64)| a.partial_cmp(b).unwrap();
    want.sort_by(key);
    back.sort_by(key);
    assert_eq!(back.len(), want.len());
    for (b, w) in back.iter().zip(&want) {
        assert!((b.0 - w.0).abs() < 1e-7 && (b.1 - w.1).abs() < 1e-7 && (b.2 - w.2).abs() < 1e-7, "{b:?} vs {w:?}");
    }
}

fn test_source() -> TileSource {
    TileSource {
        path: PathBuf::new(), name: String::new(), total: 0, format_id: 0, point_size: 20, base_size: 20,
        las_scale: [0.001; 3], las_offset: [0.0; 3], bounds: Aabb { min: [0.0; 3], max: [1.0; 3] },
        declared: None, dims: Vec::new(), laz_vlr: None, offset_to_point_data: 0, file_size: 0,
        version: String::new(), gps_standard: false,
    }
}

/// common_grid: the shared step of steps and offsets, or None.
#[test]
fn the_common_grid_is_the_divisor_of_steps_and_offsets() {
    let t = |scale: f64, off: f64| TileSource { las_scale: [scale; 3], las_offset: [off; 3], ..test_source() };
    let bbox = Aabb { min: [0.0; 3], max: [100.0; 3] };
    let (s, o) = common_grid(&[t(0.001, 10.0), t(0.001, 20.0)], &bbox).unwrap();
    assert_eq!(s[0], 0.001, "the same grid is the file's own step, exactly");
    assert!((o[0] - 0.0).abs() < 1e-12, "{o:?}");
    let (s, _) = common_grid(&[t(0.01, 10.0), t(0.001, 20.0)], &bbox).unwrap();
    assert!((s[0] - 0.001).abs() < 1e-15);
    let (s, _) = common_grid(&[t(0.001, 10.0), t(0.001, 20.0005)], &bbox).unwrap();
    assert!((s[0] - 0.0005).abs() < 1e-15);
    assert!(common_grid(&[t(0.001, 10.0), t(0.001, 20.000_333_3)], &bbox).is_none(), "offsets a third of a step apart share no grid");
}

#[test]
fn write_extra_honours_the_descriptor_type() {
    // A descriptor for tree_id already in the file (u16, scaled): the export writes into it.
    let mut d = descriptor(3, "tree_id", "");
    d[3] |= 0x08;
    d[112..120].copy_from_slice(&1.0f64.to_le_bytes());
    let dims = {
        let v = las::Vlr { user_id: "LASF_Spec".into(), record_id: 4, description: String::new(), data: d.clone() };
        parse_extra_dims(&[v])
    };
    let mut eb = vec![0u8; 2];
    write_extra(&mut eb, &dims[0], 4321.0);
    assert_eq!(u16::from_le_bytes([eb[0], eb[1]]), 4321);
    write_extra(&mut eb, &dims[0], -5.0);
    assert_eq!(u16::from_le_bytes([eb[0], eb[1]]), 0, "clamped into the type");
}

/// The catalogue's three operations, with the parameters the command line
/// and the API send: a folder in, the list back, one tile out.
#[test]
fn the_operations_take_a_folder_and_name_a_tile() {
    let dir = scratch("ops");
    let (_, _, _, east) = tiles(&dir);
    let ctx = OpContext::silent();
    let ds = dir.join("ds");
    let got = run("dataset.importTiles", json!({ "srcPaths": [dir.join("src").to_string_lossy()], "outDir": ds.to_string_lossy(), "overlap": "dedupe" }), &ctx).unwrap();
    assert_eq!(got["tiles"].as_array().unwrap().len(), 2);
    assert!(got["duplicates"].as_u64().unwrap() > 0);
    let listed = run("dataset.tiles", json!({ "octreeDir": ds.to_string_lossy() }), &ctx).unwrap();
    assert_eq!(listed["tiles"][0]["name"], "tile_e.laz");
    assert_eq!(listed["overlap"], "dedupe");
    let out = dir.join("out");
    let rep = run("export.tiles", json!({ "octreeDir": ds.to_string_lossy(), "outDir": out.to_string_lossy(), "tiles": ["tile_e.laz"], "format": "las" }), &ctx).unwrap();
    assert_eq!(rep["files"][0]["name"], "tile_e.las");
    assert_eq!(rep["files"][0]["written"].as_u64().unwrap(), east.len() as u64);
    assert!(out.join("tile_e.las").is_file());
    let none = run("dataset.tiles", json!({ "octreeDir": dir.join("src").to_string_lossy() }), &ctx).unwrap();
    assert!(none.is_null());
}

/// Tiles never go over a dataset that is there unless told, as a single
/// file's import does: refused by default (DATASET_EXISTS), beside it with
/// keep, over it with replace. A Stop leaves no partial dataset.
#[test]
fn tiles_never_replace_a_dataset_unasked_and_a_stop_leaves_nothing() {
    let dir = scratch("exists");
    let (w, e, _, _) = tiles(&dir);
    let ctx = OpContext::silent();
    let ds = dir.join("ds");
    let src = json!([w.to_string_lossy(), e.to_string_lossy()]);
    run("dataset.importTiles", json!({ "srcPaths": src, "outDir": ds.to_string_lossy() }), &ctx).unwrap();
    let err = run("dataset.importTiles", json!({ "srcPaths": src, "outDir": ds.to_string_lossy() }), &ctx).unwrap_err();
    assert!(err.starts_with(crate::commands::octree::DATASET_EXISTS), "{err}");
    run("dataset.importTiles", json!({ "srcPaths": src, "outDir": ds.to_string_lossy(), "ifExists": "keep" }), &ctx).unwrap();
    assert!(dir.join("ds_2").join("metadata.json").is_file(), "kept beside it");
    run("dataset.importTiles", json!({ "srcPaths": src, "outDir": ds.to_string_lossy(), "ifExists": "replace" }), &ctx).unwrap();

    let stopped = std::sync::atomic::AtomicBool::new(true);
    let fresh = dir.join("fresh");
    let srcs = [w.to_string_lossy().into_owned(), e.to_string_lossy().into_owned()];
    let err = run_convert_tiles_stoppable(&silent(), &srcs, &fresh.to_string_lossy(), "f", "tls", 0.0, 14, &TileImportOptions::default(), &stopped).err().unwrap();
    assert!(err.starts_with(crate::commands::octree::IMPORT_STOPPED), "{err}");
    assert!(!fresh.exists(), "no partial dataset");
    let err = run_convert_tiles_stoppable(&silent(), &srcs, &ds.to_string_lossy(), "d", "tls", 0.0, 14, &TileImportOptions::default(), &stopped).err().unwrap();
    assert!(err.contains("unchanged"), "{err}");
    assert!(ds.join("metadata.json").is_file(), "the dataset there stays");
}

/// A new grid: 10 m cells with a metre of buffer over the 30 × 20 m plot
/// after the forest pass. Every point is in each file whose buffered square
/// holds it, the tree on the border keeps one id across the files, and a
/// point deleted in the editor is in none of them.
#[test]
fn a_grid_export_writes_every_cell_with_its_buffer() {
    let dir = scratch("grid");
    let (w, e, _, _) = tiles(&dir);
    let ctx = OpContext::silent();
    let ds = dir.join("ds");
    run("dataset.importTiles", json!({ "srcPaths": [w.to_string_lossy(), e.to_string_lossy()], "outDir": ds.to_string_lossy() }), &ctx).unwrap();
    let ds_s = ds.to_string_lossy().into_owned();
    run("ground.classify", json!({ "octreeDir": ds_s }), &ctx).unwrap();
    run("segment.forest", json!({ "octreeDir": ds_s }), &ctx).unwrap();
    let unique: u64 = read_manifest(&ds).unwrap().unwrap().tiles.iter().map(|t| t.kept).sum();

    let out = dir.join("grid");
    let rep = run("export.grid", json!({
        "octreeDir": ds_s, "outDir": out.to_string_lossy(), "tileSize": 10.0, "origin": [X0, Y0], "buffer": 1.0,
        "format": "las", "namePattern": "g_{col}_{row}", "includeTreeId": true
    }), &ctx).unwrap();
    let files = rep["files"].as_array().unwrap();
    // a file for every cell with points in its own square (the plot's ground
    // reaches a few centimetres past 30 and 20 m), none for a buffer alone
    let mut want: Vec<(i64, i64)> = plot().iter().map(|p| (((p.0 - X0) / 10.0).floor() as i64, ((p.1 - Y0) / 10.0).floor() as i64)).collect();
    want.sort_unstable();
    want.dedup();
    let mut got: Vec<(i64, i64)> = files.iter().map(|f| (f["col"].as_i64().unwrap(), f["row"].as_i64().unwrap())).collect();
    got.sort_unstable();
    assert_eq!(got, want);
    let mut total = 0u64;
    let mut all: Vec<(f64, f64, f64, i32)> = Vec::new();
    for f in files {
        let sq: Vec<f64> = f["square"].as_array().unwrap().iter().map(|v| v.as_f64().unwrap()).collect();
        let pts = read_back(Path::new(f["path"].as_str().unwrap()));
        assert_eq!(pts.len() as u64, f["points"].as_u64().unwrap());
        assert!(!pts.is_empty());
        for q in &pts {
            assert!(q.0 >= sq[0] - 1.0 - 1e-6 && q.0 < sq[2] + 1.0 && q.1 >= sq[1] - 1.0 - 1e-6 && q.1 < sq[3] + 1.0,
                "{:?} outside the buffered square {sq:?} of {}", (q.0, q.1), f["name"]);
        }
        total += pts.len() as u64;
        all.extend(pts.iter().filter(|q| q.0 >= sq[0] && q.0 < sq[2] && q.1 >= sq[1] && q.1 < sq[3]).map(|q| (q.0, q.1, q.2, q.4)));
    }
    assert_eq!(all.len() as u64, unique, "every point once in its own square");
    assert!(total > unique, "the buffers hold points twice: {total} vs {unique}");
    assert!(out.join("g_1_0.las").is_file() && out.join("g_2_1.las").is_file());
    // The tree on the border (in the cells at col 1 and 2) has one id.
    let crown = |q: &(f64, f64, f64, i32)| {
        let d = ((q.0 - CROSS.0).powi(2) + (q.1 - CROSS.1).powi(2)).sqrt();
        q.2 > 110.0 && d < 2.6 && d > 0.6
    };
    let (left, _, _) = mode(all.iter().filter(|q| crown(q) && q.0 < X0 + 14.0).map(|q| q.3)).unwrap();
    let (right, _, _) = mode(all.iter().filter(|q| crown(q) && q.0 > X0 + 17.0).map(|q| q.3)).unwrap();
    assert_eq!(left, right);
    assert!(!out.join(".grid_export_tmp").exists(), "the temporary folder is gone");
    // An occupied name stops it before it writes anything.
    let err = run("export.grid", json!({ "octreeDir": ds_s, "outDir": out.to_string_lossy(), "tileSize": 10.0, "origin": [X0, Y0], "format": "las", "namePattern": "g_{col}_{row}" }), &ctx).unwrap_err();
    assert!(err.contains("exists"), "{err}");
    // A pattern that names every cell the same is refused.
    let err = run("export.grid", json!({ "octreeDir": ds_s, "outDir": dir.join("g2").to_string_lossy(), "tileSize": 10.0, "namePattern": "same" }), &ctx).unwrap_err();
    assert!(err.contains("does not tell the cells apart"), "{err}");
}

// ---------------------------------------------------------------------
// overlap "core" and tree ids per tile

/// Which tree of the plot a point is (0 for the ground): 1 west, 2 on the
/// border, 3 east.
fn tree_of(p: &P) -> i32 {
    if p.2 < 100.04 { return 0; }
    for (k, (cx, cy)) in [(X0 + 6.0, Y0 + 10.0), CROSS, (X0 + 24.0, Y0 + 10.0)].iter().enumerate() {
        if ((p.0 - cx).powi(2) + (p.1 - cy).powi(2)).sqrt() <= 3.05 { return k as i32 + 1; }
    }
    0
}

/// A tile as `write_tile` writes it, its buffer points raised by `dz` (a
/// buffer from other processing: near, not the same) and, when `ids` says,
/// a tree_id Extra Bytes column (a tile segmented on its own).
fn write_tile_with(path: &Path, pts: &[P], offset_x: f64, dz_buffer: f64, ids: Option<&dyn Fn(&P) -> i32>) {
    use las::{Builder, Point as LasPoint, Transform, Vector, Writer};
    let mut b = Builder::from((1, 2));
    b.point_format = las::point::Format::new(1).unwrap();
    if ids.is_some() {
        b.point_format.extra_bytes = 4;
        b.vlrs.push(las::Vlr { user_id: "LASF_Spec".into(), record_id: 4, description: "Extra Bytes".into(), data: descriptor(6, "tree_id", "") });
    }
    b.transforms = Vector {
        x: Transform { scale: 0.001, offset: offset_x },
        y: Transform { scale: 0.001, offset: Y0 },
        z: Transform { scale: 0.001, offset: 0.0 },
    };
    let mut w = Writer::from_path(path, b.into_header().unwrap()).unwrap();
    for p in pts {
        let buffer = (p.0 - BORDER).abs() < BUFFER;
        let z = if buffer { p.2 + dz_buffer } else { p.2 };
        let extra_bytes = ids.map(|f| f(p).to_le_bytes().to_vec()).unwrap_or_default();
        w.write_point(LasPoint { x: p.0, y: p.1, z, intensity: 100, gps_time: Some(p.3), extra_bytes, ..Default::default() }).unwrap();
    }
    w.close().unwrap();
}

/// The two tiles again: the west one's buffer raised `dz`, ids when asked
/// (west: its trees 1 and 2; east: 1 for the border tree, 2 for its own).
fn tiles_with(dir: &Path, dz: f64, with_ids: bool) -> (PathBuf, PathBuf, Vec<P>, Vec<P>) {
    let all = plot();
    let west: Vec<P> = all.iter().copied().filter(|p| p.0 < BORDER + BUFFER).collect();
    let mut east: Vec<P> = all.iter().copied().filter(|p| p.0 >= BORDER - BUFFER).collect();
    east.reverse();
    let src = dir.join("src");
    std::fs::create_dir_all(&src).unwrap();
    let w = src.join("tile_w.las");
    let e = src.join("tile_e.laz");
    let west_ids = |p: &P| match tree_of(p) { 1 => 1, 2 => 2, _ => 0 };
    let east_ids = |p: &P| match tree_of(p) { 2 => 1, 3 => 2, _ => 0 };
    write_tile_with(&w, &west, X0, dz, if with_ids { Some(&west_ids) } else { None });
    write_tile_with(&e, &east, BORDER, 0.0, if with_ids { Some(&east_ids) } else { None });
    (w, e, west, east)
}

fn import_with(sources: &[&Path], out: &Path, opts: TileImportOptions) -> TileImportResult {
    let srcs: Vec<String> = sources.iter().map(|p| p.to_string_lossy().into_owned()).collect();
    run_convert_tiles(&silent(), &srcs, &out.to_string_lossy(), "tiles", "tls", 0.0, 14, &opts).unwrap()
}

#[test]
fn squares_come_from_the_middle_of_the_buffers_or_from_a_grid() {
    let b = |x0: f64, x1: f64| Aabb { min: [x0, 0.0, 0.0], max: [x1, 10.0, 1.0] };
    let names = vec!["a".to_string(), "b".to_string(), "c".to_string()];
    // three tiles in a row, a metre of buffer each side of each border
    let sq = tile_squares(&[b(0.0, 11.0), b(9.0, 21.0), b(19.0, 30.0)], &names, None, None).unwrap();
    assert_eq!(sq[0].lo, [None, None]);
    assert_eq!(sq[0].hi, [Some(10.0), None]);
    assert_eq!(sq[1].lo, [Some(10.0), None]);
    assert_eq!(sq[1].hi, [Some(20.0), None]);
    assert_eq!(sq[2].lo[0], Some(20.0));
    assert!(sq[1].holds(10.0, 5.0) && !sq[0].holds(10.0, 5.0), "a square owns its lower side");
    assert!(sq[0].holds(-5.0, 50.0), "an open side reaches as far as the file");
    // on a grid of 10 m: the cells of the tiles' middles
    let sq = tile_squares(&[b(0.0, 11.0), b(9.0, 21.0), b(19.0, 30.0)], &names, Some(10.0), Some([0.0, 0.0])).unwrap();
    assert_eq!(sq[1].lo, [Some(10.0), None]);
    assert_eq!(sq[1].hi, [Some(20.0), None]);
    assert_eq!(sq[0].lo, [None, None], "no tile west of the first");
    // two files of one area are not tiles of a grid
    let err = tile_squares(&[b(0.0, 10.0), b(0.5, 10.5)], &names[..2], None, None).unwrap_err();
    assert!(err.contains("much the same area"), "{err}");
    let err = tile_squares(&[b(0.0, 10.0), b(1.0, 10.5)], &names[..2], Some(20.0), None).unwrap_err();
    assert!(err.contains("one 20 m cell"), "{err}");
}

/// Buffers that are not copies (raised 2 mm in the west tile): "core" keeps
/// each tile's square only, so every point of the plot is in the dataset
/// once; the export writes the west tile's buffer back with the labels of
/// the east tile's points beside them.
#[test]
fn core_keeps_each_square_and_labels_the_buffer_from_its_neighbour() {
    let dir = scratch("core");
    let (w, e, west, east) = tiles_with(&dir, 0.002, false);
    let ds = dir.join("ds");
    // as dedupe, nothing matches: the buffers would be in twice
    let dd = import_with(&[&w, &e], &dir.join("dd"), TileImportOptions::default());
    assert!(dd.duplicates < 10, "a raised copy is not a copy: {}", dd.duplicates);
    let got = import_with(&[&w, &e], &ds, TileImportOptions { overlap: Overlap::Core, ..Default::default() });
    let plot_n = plot().len() as u64;
    assert_eq!(got.duplicates, 0);
    assert_eq!(got.import.point_count, plot_n, "each point of the plot once");
    assert_eq!(got.cropped, (west.len() + east.len()) as u64 - plot_n);
    let m = read_manifest(&ds).unwrap().unwrap();
    let (ce, cw) = (m.tiles[0].core.unwrap(), m.tiles[1].core.unwrap());
    assert!((cw[2] - BORDER).abs() < 0.2, "the west square ends near the border: {cw:?}");
    assert_eq!(cw[2], ce[0], "where the east one begins");

    let ctx = OpContext::silent();
    let ds_s = ds.to_string_lossy().into_owned();
    run("ground.classify", json!({ "octreeDir": ds_s }), &ctx).unwrap();
    run("segment.forest", json!({ "octreeDir": ds_s }), &ctx).unwrap();
    let out = dir.join("out");
    let rep = export(&ds, &out, &[]);
    let wf = rep.files.iter().find(|f| f.name == "tile_w.las").unwrap();
    let ef = rep.files.iter().find(|f| f.name == "tile_e.laz").unwrap();
    assert_eq!(wf.written, west.len() as u64);
    assert_eq!(ef.written, east.len() as u64);
    assert_eq!(wf.nearest + ef.nearest, got.cropped, "every cropped point labelled from its neighbour");
    assert_eq!(wf.missing + ef.missing, got.lost, "{wf:?} {ef:?} lost {}", got.lost);
    // the west file's buffer past the border carries what the east file has there
    let e_out = read_back(&out.join("tile_e.laz"));
    // the same spot in the east file: the same x and y, 2 mm lower
    let mut by_xy: FxHashMap<(i64, i64), Vec<(f64, i32)>> = FxHashMap::default();
    for q in &e_out { by_xy.entry(((q.0 * 1000.0).round() as i64, (q.1 * 1000.0).round() as i64)).or_default().push((q.2, q.4)); }
    let w_out = read_back(&out.join("tile_w.las"));
    let mut same = 0;
    let mut checked = 0;
    for q in w_out.iter().filter(|q| q.0 > cw[2] + 0.05) {
        let Some(v) = by_xy.get(&((q.0 * 1000.0).round() as i64, (q.1 * 1000.0).round() as i64)) else { continue };
        if let Some(&(_, t)) = v.iter().find(|(z, _)| (q.2 - 0.002 - z).abs() < 0.0005) {
            checked += 1;
            if t == q.4 { same += 1; }
        }
    }
    assert!(checked > 500, "{checked}");
    assert_eq!(same, checked, "every buffer point carries its neighbour's id");
    // and the border tree is one tree in both files
    let crown = |q: &(f64, f64, f64, f64, i32, u8)| {
        let d = ((q.0 - CROSS.0).powi(2) + (q.1 - CROSS.1).powi(2)).sqrt();
        q.2 > 110.0 && d < 2.6 && d > 0.6
    };
    let (wi, _, _) = mode(w_out.iter().filter(|q| crown(q) && q.0 < BORDER - BUFFER).map(|q| q.4)).unwrap();
    let (ei, _, _) = mode(e_out.iter().filter(|q| crown(q) && q.0 > BORDER + BUFFER).map(|q| q.4)).unwrap();
    assert_eq!(wi, ei);
}

#[test]
fn core_on_a_grid_splits_at_the_cell_border() {
    let dir = scratch("coregrid");
    let (w, e, west, _) = tiles_with(&dir, 0.0, false);
    let got = import_with(&[&w, &e], &dir.join("ds"), TileImportOptions {
        overlap: Overlap::Core, tile_size: Some(15.0), grid_origin: Some([X0, Y0]), ..Default::default()
    });
    let cw = got.tiles[1].core.unwrap();
    assert_eq!(cw[2], BORDER);
    let w_cropped = west.iter().filter(|p| p.0 >= BORDER).count() as u64;
    assert_eq!(got.tiles[1].cropped, w_cropped);
    assert_eq!(got.import.point_count, plot().len() as u64);
}

/// Tiles segmented each on their own: the east tile calls the border tree
/// 1, the west tile 2. Per tile, the west tile's ids go above the east
/// tile's (2 → 4), and the buffers, where both copies sit, join 4 to 1.
#[test]
fn tree_ids_per_tile_are_made_distinct_and_joined_across_the_seam() {
    for (tag, overlap, dz) in [("ids", Overlap::Dedupe, 0.0), ("idscore", Overlap::Core, 0.002)] {
        let dir = scratch(tag);
        let (w, e, _, _) = tiles_with(&dir, dz, true);
        let ds = dir.join("ds");
        let got = import_with(&[&w, &e], &ds, TileImportOptions {
            overlap, tree_id_extra_name: "tree_id".into(), tree_ids_per_tile: true, ..Default::default()
        });
        assert_eq!(got.tiles[0].tree_id_offset, 0);
        assert_eq!(got.tiles[1].tree_id_offset, 2, "{tag}");
        assert_eq!(got.import.tree_id_range, Some([0, 4]), "{tag}");
        let joins: Vec<(i32, i32)> = got.seam_merges.iter().map(|m| (m.from, m.to)).collect();
        assert_eq!(joins, vec![(4, 1)], "{tag}: {:?}", got.seam_merges);
        let tm: serde_json::Value = serde_json::from_slice(&std::fs::read(ds.join("treemap.json")).unwrap()).unwrap();
        assert_eq!(tm, json!({ "4": 1 }), "{tag}");
        assert_eq!(read_manifest(&ds).unwrap().unwrap().seam_merges.len(), 1);
        // the export folds the merge: the west tile's border tree comes back as 1
        let out = dir.join("out");
        export(&ds, &out, &["tile_w"]);
        let w_out = read_back(&out.join("tile_w.las"));
        let ids: std::collections::BTreeSet<i32> = w_out.iter().map(|q| q.4).collect();
        assert_eq!(ids, [0, 1, 3].into_iter().collect(), "{tag}");
        // a forest pass numbers every tree anew and sets the merges aside
        let ctx = OpContext::silent();
        let ds_s = ds.to_string_lossy().into_owned();
        run("ground.classify", json!({ "octreeDir": ds_s }), &ctx).unwrap();
        let res = run("segment.forest", json!({ "octreeDir": ds_s }), &ctx).unwrap();
        assert_eq!(res["mergesCleared"], true, "{tag}");
        assert_eq!(std::fs::read(ds.join("treemap.json")).unwrap(), b"{}");
        assert!(ds.join("forest/treemap_before.json").is_file());
    }
}

#[test]
fn ids_per_tile_without_a_tree_column_is_said() {
    let dir = scratch("noids");
    let (w, e, _, _) = tiles_with(&dir, 0.0, false);
    let got = import_with(&[&w, &e], &dir.join("ds"), TileImportOptions { tree_ids_per_tile: true, ..Default::default() });
    assert!(got.warnings.iter().any(|w| w.contains("no tree id column")), "{:?}", got.warnings);
    assert!(got.seam_merges.is_empty());
}
