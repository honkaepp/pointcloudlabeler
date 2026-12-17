// PointCloudLabeler — Tree segmentation, editing and label transfer for close-range forest point clouds
// Copyright (C) 2026 Eppu Honkanen
//
// This program is free software: you can redistribute it and/or modify
// it under the terms of the GNU General Public License as published by
// the Free Software Foundation, either version 3 of the License, or
// (at your option) any later version.
//
// This program is distributed in the hope that it will be useful,
// but WITHOUT ANY WARRANTY; without even the implied warranty of
// MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
// GNU General Public License for more details.
//
// You should have received a copy of the GNU General Public License
// along with this program.  If not, see <https://www.gnu.org/licenses/>.

//! Which breast-height diameters can be a stem.
//!
//! One rule, used wherever a diameter is taken as a tree's: the per-tree
//! metrics (`ops::qc::merge_stem_fits`, and the renderer's
//! `mergeStemFits` in src/metrics/plotStats.ts) and the stem models
//! (`run_tree_qsm`), so a circle that is no stem is in no diameter, no
//! basal area and no volume. `src/testing/qcParity.test.ts` holds the
//! two sides of the rule together.

/// Above this many centimetres of breast-height diameter per metre of
/// height a stem is atypically thick (the slenderness check's bound) …
pub const DBH_REJECT_CM_PER_M: f64 = 4.0;
/// … and with a crown under this many times its diameter across, it is
/// not a stem.
pub const DBH_REJECT_CROWN_TIMES: f64 = 5.0;
/// The crown footprint's grid cell, m: the metrics pass's default.
pub const CROWN_CELL: f64 = 0.25;

/// A breast-height diameter that cannot be a stem: thicker than 4 cm per
/// metre of the tree's height AND wider than a fifth of the crown above
/// it. Either alone happens in a real stand — a short tree with a thick
/// butt, an old open-grown tree — but not both: on a laser plot the two
/// together are a circle drawn at 1.3 m around branches, a shrub or
/// several stems. A tree without a height or a crown is not judged.
pub fn dbh_implausible(dbh: f64, height: f64, crown_diameter: f64) -> bool {
    dbh.is_finite() && dbh > 0.0 && height.is_finite() && height > 0.0
        && crown_diameter.is_finite() && crown_diameter > 0.0
        && (dbh * 100.0) / height > 4.0 && crown_diameter < dbh * 5.0
}

/// The diameter of a circle with the area of `cells` crown cells of
/// `cell` metres, as the metrics pass reports a crown.
pub fn crown_diameter_of(cells: usize, cell: f64) -> f64 {
    let area = cells as f64 * cell * cell;
    2.0 * (area / std::f64::consts::PI).sqrt()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_crown_is_the_circle_of_its_cells_area() {
        // 16 cells of 0.25 m: 1 m², a circle 1.128 m across
        assert!((crown_diameter_of(16, 0.25) - 1.128_379).abs() < 1e-6);
        assert_eq!(crown_diameter_of(0, 0.25), 0.0);
    }
}
