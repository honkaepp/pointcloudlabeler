//! The forest pass in blocks and in a region, on a synthetic 30 × 30 m plot
//! of nine trees on a 10 m lattice: blocks of 8 m put a border through
//! every row of crowns.

use std::path::{Path, PathBuf};

use serde_json::json;

use super::*;
use crate::ops::{run, OpContext};

const X0: f64 = 500_000.0;
const Y0: f64 = 6_800_000.0;

fn scratch(tag: &str) -> PathBuf {
    let dir = std::env::temp_dir().join(format!("tp-blocks-{tag}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

/// The trees' stems: (x, y), on a 10 m lattice from 5 m.
fn stems() -> Vec<(f64, f64)> {
    let mut v = Vec::new();
    for tx in 0..3 { for ty in 0..3 { v.push((X0 + 5.0 + tx as f64 * 10.0, Y0 + 5.0 + ty as f64 * 10.0)); } }
    v
}

/// Ground every 0.5 m and nine trees: a stem of rings every 5 cm to 60 % of
/// the height, a cone of crown (3 m radius) above (as ops/e2e_tests.rs).
fn plot(path: &Path) {
    use las::{Builder, Point as LasPoint, Transform, Vector, Writer};
    let mut b = Builder::from((1, 2));
    b.point_format = las::point::Format::new(0).unwrap();
    b.transforms = Vector {
        x: Transform { scale: 0.001, offset: X0 },
        y: Transform { scale: 0.001, offset: Y0 },
        z: Transform { scale: 0.001, offset: 100.0 },
    };
    let mut w = Writer::from_path(path, b.into_header().unwrap()).unwrap();
    let mut put = |x: f64, y: f64, z: f64| { w.write_point(LasPoint { x, y, z, intensity: 100, ..Default::default() }).unwrap(); };
    let mut i = 0usize;
    for gx in 0..=60 { for gy in 0..=60 {
        put(X0 + gx as f64 * 0.5, Y0 + gy as f64 * 0.5, 100.0 + gx as f64 * 0.01 + ((i % 7) as f64) * 0.004);
        i += 1;
    }}
    let mut k = 0usize;
    for (n, &(cx, cy)) in stems().iter().enumerate() {
        let ground = 100.0 + (cx - X0) / 0.5 * 0.01;
        let height = 14.0 + n as f64 * 0.7;
        let radius = 0.12 + (n % 3) as f64 * 0.01;
        let mut hz = 0.05;
        while hz < height * 0.6 {
            for a in 0..16 {
                let ang = a as f64 / 16.0 * std::f64::consts::TAU + k as f64 * 0.1;
                put(cx + radius * ang.cos(), cy + radius * ang.sin(), ground + hz);
            }
            hz += 0.05;
            k += 1;
        }
        let mut cz = height * 0.6;
        while cz <= height {
            let r_here = 3.0 * (1.0 - (cz - height * 0.6) / (height * 0.4));
            let rings = 2 + (r_here * 4.0) as usize;
            for ring in 0..rings {
                let rr = r_here * (ring as f64 + 0.5) / rings as f64;
                let m = 6 + ring * 6;
                for a in 0..m {
                    let ang = a as f64 / m as f64 * std::f64::consts::TAU + cz;
                    put(cx + rr * ang.cos(), cy + rr * ang.sin(), ground + cz + (a % 3) as f64 * 0.05);
                }
            }
            cz += 0.4;
        }
    }
    w.close().unwrap();
}

/// A ground-classified dataset of the plot.
fn dataset(dir: &Path, name: &str) -> String {
    let las = dir.join(format!("{name}.las"));
    plot(&las);
    let ctx = OpContext::silent();
    let ds = dir.join(name);
    run("dataset.import", json!({ "srcPath": las.to_string_lossy(), "outDir": ds.to_string_lossy(), "scannerType": "mls" }), &ctx).unwrap();
    run("ground.classify", json!({ "octreeDir": ds.to_string_lossy() }), &ctx).unwrap();
    ds.to_string_lossy().into_owned()
}

/// Every point: (x, y, z, tree id).
fn points(ds: &str) -> Vec<(f64, f64, f64, i32)> {
    let d = Path::new(ds);
    let meta: serde_json::Value = serde_json::from_slice(&std::fs::read(d.join("metadata.json")).unwrap()).unwrap();
    let scale: Vec<f64> = meta["scale"].as_array().unwrap().iter().map(|v| v.as_f64().unwrap()).collect();
    let offset: Vec<f64> = meta["offset"].as_array().unwrap().iter().map(|v| v.as_f64().unwrap()).collect();
    let pb = meta["pointBytes"].as_u64().unwrap() as usize;
    let hier = std::fs::read(d.join("hierarchy.bin")).unwrap();
    let bin = std::fs::read(d.join("octree.bin")).unwrap();
    let mut out = Vec::new();
    for r in 0..hier.len() / 24 {
        let h = &hier[r * 24..r * 24 + 24];
        let off = u64::from_le_bytes(h[8..16].try_into().unwrap()) as usize;
        let size = u64::from_le_bytes(h[16..24].try_into().unwrap()) as usize;
        for p in 0..size / pb {
            let o = off + p * pb;
            let i = |k: usize| i32::from_le_bytes(bin[o + 4 * k..o + 4 * k + 4].try_into().unwrap());
            out.push((i(0) as f64 * scale[0] + offset[0], i(1) as f64 * scale[1] + offset[1], i(2) as f64 * scale[2] + offset[2], i(3)));
        }
    }
    out
}

/// Per planted tree, the most common id of its crown points and its share.
fn crown_ids(pts: &[(f64, f64, f64, i32)]) -> Vec<(i32, f64)> {
    stems().iter().map(|&(cx, cy)| {
        let mut counts: FxHashMap<i32, usize> = FxHashMap::default();
        let mut n = 0;
        for q in pts {
            let d = ((q.0 - cx).powi(2) + (q.1 - cy).powi(2)).sqrt();
            if d > 0.5 && d < 2.5 && q.2 > 100.0 + 9.0 {
                n += 1;
                *counts.entry(q.3).or_default() += 1;
            }
        }
        let (id, c) = counts.into_iter().max_by_key(|&(_, c)| c).unwrap_or((0, 0));
        (id, c as f64 / n.max(1) as f64)
    }).collect()
}

fn forest(ds: &str, extra: serde_json::Value) -> serde_json::Value {
    let mut p = json!({ "octreeDir": ds });
    for (k, v) in extra.as_object().unwrap() { p[k] = v.clone(); }
    run("segment.forest", p, &OpContext::silent()).unwrap()
}

#[test]
fn blocks_give_a_tree_one_id_across_the_block_borders() {
    let dir = scratch("grid");
    let whole = dataset(&dir, "whole");
    let blocked = dataset(&dir, "blocked");
    let w = forest(&whole, json!({}));
    let b = forest(&blocked, json!({ "blockSize": 8.0, "margin": 5.0 }));
    assert_eq!(w["blocks"], 0);
    assert!(b["blocks"].as_u64().unwrap() >= 16, "{b}");
    let (wi, bi) = (crown_ids(&points(&whole)), crown_ids(&points(&blocked)));
    // every planted tree is one tree, its crown on both sides of a border
    for (k, &(id, share)) in bi.iter().enumerate() {
        assert!(id > 0, "tree {k} has an id");
        assert!(share > 0.9, "tree {k}: {share} of its crown has its id (whole run: {})", wi[k].1);
    }
    let mut ids: Vec<i32> = bi.iter().map(|t| t.0).collect();
    ids.sort_unstable();
    ids.dedup();
    assert_eq!(ids.len(), 9, "nine trees, nine ids: {bi:?}");
    assert_eq!(b["treeCount"].as_u64().unwrap(), w["treeCount"].as_u64().unwrap(), "{b}\n{w}");
    // no block key left behind, and every id is a tree of trees.json
    let trees: serde_json::Value = serde_json::from_slice(&std::fs::read(Path::new(&blocked).join("forest/trees.json")).unwrap()).unwrap();
    let listed: std::collections::HashSet<i64> = trees["trees"].as_array().unwrap().iter().map(|t| t["tree"].as_i64().unwrap()).collect();
    for q in points(&blocked) {
        assert!(q.3 <= LOCAL_MASK, "a key left: {}", q.3);
        if q.3 > 0 { assert!(listed.contains(&(q.3 as i64)), "id {} not in trees.json", q.3); }
    }
    // the seeds file names the same trees
    let seeds = read_seeds(Path::new(&blocked)).unwrap().unwrap();
    assert!(seeds.seeds.iter().all(|s| listed.contains(&(s.tree as i64))));
}

#[test]
fn too_many_working_points_for_one_run_goes_in_blocks() {
    let dir = scratch("auto");
    let ds = dataset(&dir, "auto");
    let probe = dataset(&dir, "probe");
    let w = forest(&probe, json!({}));
    let working = w["workingPoints"].as_u64().unwrap() as usize;
    // a cap of half the plot's working points: one run does not hold it
    let req = ForestRequest { margin: Some(4.0), max_working: Some(working / 2), ..ForestRequest::default() };
    let r = super::super::forest::run_segment_forest(&Progress::silent(), &ds, &req).unwrap();
    assert!(r.blocks > 1, "{r:?}");
    assert!(r.working_points as usize <= working / 2);
    let ids = crown_ids(&points(&ds));
    let mut distinct: Vec<i32> = ids.iter().map(|t| t.0).filter(|&t| t > 0).collect();
    distinct.sort_unstable();
    distinct.dedup();
    assert_eq!(distinct.len(), 9, "{ids:?}");
}

/// The left column of trees (stems at x = 5 m) grown again as a region:
/// they keep their ids, and nothing outside the region changes.
#[test]
fn a_region_is_grown_again_and_the_rest_kept() {
    let dir = scratch("region");
    let ds = dataset(&dir, "region");
    forest(&ds, json!({}));
    let before = points(&ds);
    let ids_before = crown_ids(&before);
    let region = [X0 - 1.0, Y0 - 1.0, X0 + 9.0, Y0 + 31.0];
    let r = forest(&ds, json!({ "region": [region], "margin": 5.0 }));
    assert_eq!(r["blocks"], 1);
    let after = points(&ds);
    assert_eq!(before.len(), after.len());
    let mut changed_outside = 0;
    for (a, b) in before.iter().zip(&after) {
        assert_eq!((a.0, a.1, a.2), (b.0, b.1, b.2), "the points do not move");
        if !holds(&region, a.0, a.1) && a.3 != b.3 { changed_outside += 1; }
    }
    assert_eq!(changed_outside, 0, "nothing outside the region changes");
    let ids_after = crown_ids(&after);
    for k in 0..3 {
        assert_eq!(ids_after[k].0, ids_before[k].0, "tree {k} in the region keeps its id");
        assert!(ids_after[k].1 > 0.9);
    }
    // the files keep the trees outside, and the ones inside once each
    let seeds = read_seeds(Path::new(&ds)).unwrap().unwrap();
    let mut trees: Vec<u32> = seeds.seeds.iter().map(|s| s.tree).collect();
    trees.sort_unstable();
    trees.dedup();
    for t in &ids_before { assert!(trees.contains(&(t.0 as u32)), "{t:?} in seeds.json"); }
}

#[test]
fn the_edits_in_a_region_go_and_the_rest_stay() {
    let dir = scratch("patches");
    let ds = dataset(&dir, "patches");
    let pts = points(&ds);
    // two edits: one point inside x < 10 m, one outside
    let d = Path::new(&ds);
    let hier = std::fs::read(d.join("hierarchy.bin")).unwrap();
    let meta: serde_json::Value = serde_json::from_slice(&std::fs::read(d.join("metadata.json")).unwrap()).unwrap();
    let pb = meta["pointBytes"].as_u64().unwrap() as usize;
    let (mut inside, mut outside) = (None, None);
    let mut at = 0usize;
    for r in 0..hier.len() / 24 {
        let n = u64::from_le_bytes(hier[r * 24 + 16..r * 24 + 24].try_into().unwrap()) as usize / pb;
        for p in 0..n {
            let q = pts[at];
            at += 1;
            if q.0 < X0 + 10.0 && inside.is_none() { inside = Some((r as u32, p as u32)); }
            if q.0 > X0 + 20.0 && outside.is_none() { outside = Some((r as u32, p as u32)); }
        }
    }
    let rec = |(r, p): (u32, u32)| {
        let mut v = vec![0u8; super::super::PATCHES_REC_V2];
        v[4..8].copy_from_slice(&r.to_le_bytes());
        v[8..12].copy_from_slice(&p.to_le_bytes());
        v[12..16].copy_from_slice(&42i32.to_le_bytes());
        v[16] = 2;
        v[20..24].copy_from_slice(&(-1i32).to_le_bytes());
        v[24..28].copy_from_slice(&(-1i32).to_le_bytes());
        v
    };
    let mut bytes = super::super::PATCHES_MAGIC.to_vec();
    bytes.extend_from_slice(&super::super::PATCHES_VERSION_V2.to_le_bytes());
    bytes.extend(rec(inside.unwrap()));
    bytes.extend(rec(outside.unwrap()));
    std::fs::write(d.join("patches.bin"), &bytes).unwrap();
    let n = clear_patches_in(&ds, &[[X0 - 1.0, Y0 - 1.0, X0 + 10.0, Y0 + 31.0]], true).unwrap();
    assert_eq!(n, 2, "the tree id and the label of the one inside");
    let after = std::fs::read(d.join("patches.bin")).unwrap();
    let body = &after[8..];
    let r0 = &body[..super::super::PATCHES_REC_V2];
    let r1 = &body[super::super::PATCHES_REC_V2..];
    assert_eq!(i32::from_le_bytes(r0[12..16].try_into().unwrap()), -1);
    assert_eq!(r0[16], 0);
    assert_eq!(i32::from_le_bytes(r1[12..16].try_into().unwrap()), 42, "the edit outside stays");
    assert_eq!(r1[16], 2);
}

#[test]
fn the_grid_plan_takes_the_largest_blocks_the_budget_allows() {
    let mut counts: FxHashMap<(i64, i64), u64> = FxHashMap::default();
    // 100 × 100 m, 1000 points in every 10 m cell
    for i in 0..10 { for j in 0..10 { counts.insert((i, j), 1000); } }
    let s = Survey { boxes: Vec::new(), counts, extent: Some([0.0, 0.0, 99.0, 99.0]) };
    // budget 1.5 × 20 000 = 30 000 points a block with its margin
    let b = plan_grid(&s, 5.0, 20_000, None);
    let side = b[0].core[2] - b[0].core[0];
    assert_eq!(side, 30.0, "a 30 m block with its margin meets 25 cells (25 000 points), a 40 m one 36: {}", side);
    let fixed = plan_grid(&s, 5.0, 20_000, Some(50.0));
    assert_eq!(fixed.len(), 4);
}
