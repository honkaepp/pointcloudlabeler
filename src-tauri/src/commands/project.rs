use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
#[cfg(feature = "gui")]
use tauri::{AppHandle, State};

use crate::error::{AppError, AppResult};
use crate::state::{
    open_db, AppState, CoordinateSystem, OpenProject, ProjectMeta, CLOUDS_DIR, PROJECT_FILE,
};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProjectState {
    pub folder: String,
    pub meta: ProjectMeta,
    /// Set when the project was opened from a folder other than
    /// the one it was last opened from (renamed, moved or copied), so the
    /// renderer moves its per-project storage keys too.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub relocated: Option<crate::commands::project_rename::Relocation>,
}

#[derive(Debug, Deserialize)]
pub struct CreateOptions {
    pub folder: String,
    pub name: String,
    #[serde(default, rename = "coordinateSystem")]
    pub coordinate_system: Option<CoordinateSystem>,
    #[serde(default, rename = "defaultCloudFormat")]
    pub default_cloud_format: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct MetaPatch {
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default, rename = "coordinateSystem")]
    pub coordinate_system: Option<CoordinateSystem>,
    #[serde(default, rename = "defaultCloudFormat")]
    pub default_cloud_format: Option<String>,
    #[serde(default)]
    pub notes: Option<String>,
}

#[derive(Debug, Serialize)]
pub struct RecentProject {
    pub folder: String,
    pub name: String,
    #[serde(rename = "updatedAt")]
    pub updated_at: i64,
    pub exists: bool,
}

const RECENT_PROJECTS_FILE: &str = "recentProjects.json";
const RECENT_MAX: usize = 12;

// These helpers are pub(crate) for commands/project_rename.rs
pub(crate) fn read_meta(folder: &std::path::Path) -> AppResult<ProjectMeta> {
    let raw = fs::read_to_string(folder.join(PROJECT_FILE))
        .map_err(|e| AppError::msg(format!("read project.json: {e}")))?;
    let meta: ProjectMeta = serde_json::from_str(&raw)
        .map_err(|e| AppError::msg(format!("parse project.json: {e}")))?;
    Ok(meta)
}

/// Write project.json atomically: stage to a temp file, then rename.
///
/// project.json is what makes a folder a project at all — `is_project_folder`
/// tests for it and `read_meta` must parse it. A crash mid-write therefore
/// does not damage one dataset, it makes the entire project unopenable. The
/// window is small because the file is tiny, but the blast radius is not, and
/// the tmp+rename pattern is already used everywhere else in this codebase.
pub(crate) fn write_meta(folder: &std::path::Path, meta: &ProjectMeta) -> AppResult<()> {
    let s = serde_json::to_string_pretty(meta)?;
    let path = folder.join(PROJECT_FILE);
    let tmp = folder.join(format!("{PROJECT_FILE}.tmp"));
    fs::write(&tmp, s)?;
    fs::rename(&tmp, &path)?;
    Ok(())
}

fn is_project_folder(folder: &std::path::Path) -> bool {
    folder.join(PROJECT_FILE).is_file()
}

pub(crate) fn now_ms() -> i64 {
    use std::time::{SystemTime, UNIX_EPOCH};
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as i64)
        .unwrap_or(0)
}

fn ensure_clouds_dir(folder: &std::path::Path) -> AppResult<()> {
    let dir = folder.join(CLOUDS_DIR);
    if !dir.exists() {
        fs::create_dir_all(&dir)?;
    }
    Ok(())
}

fn payload(proj: &OpenProject) -> ProjectState {
    ProjectState {
        folder: proj.folder.to_string_lossy().to_string(),
        meta: proj.meta.clone(),
        relocated: proj.relocated.clone(),
    }
}

/// Where the recent-project list lives: the application's own config
/// directory (`app_id::config_dir`), the same place the settings and the
/// crash log go. Tauri's `app_config_dir()` resolves to that directory
/// too, so the desktop and the headless surfaces share one list.
fn recent_projects_path() -> AppResult<PathBuf> {
    let dir = crate::app_id::config_dir()
        .ok_or_else(|| AppError::msg("no application data directory"))?;
    fs::create_dir_all(&dir)?;
    Ok(dir.join(RECENT_PROJECTS_FILE))
}

pub(crate) fn load_recent() -> Vec<String> {
    let Ok(p) = recent_projects_path() else {
        return Vec::new();
    };
    let Ok(text) = fs::read_to_string(&p) else {
        return Vec::new();
    };
    serde_json::from_str::<Vec<String>>(&text)
        .map(|mut v| {
            v.truncate(RECENT_MAX);
            v
        })
        .unwrap_or_default()
}

pub(crate) fn save_recent(list: &[String]) {
    if let Ok(p) = recent_projects_path() {
        if let Ok(text) = serde_json::to_string(list) {
            let _ = fs::write(p, text);
        }
    }
}

fn add_recent(folder: &str) {
    // The test suite opens projects in temporary directories by the
    // dozen; the list is the user's, in the user's config directory,
    // and a run of `cargo test` on the machine the application is used
    // on filled it with "Synthetic" and "Scene" under AppData\Temp.
    if cfg!(test) { return; }
    let mut list = load_recent();
    list.retain(|p| p != folder);
    list.insert(0, folder.to_string());
    list.truncate(RECENT_MAX);
    save_recent(&list);
}

/// Tell the renderer and the native menu that the open project changed.
/// GUI only: the headless surfaces have no window to tell and no menu.
#[cfg(feature = "gui")]
pub(crate) fn emit_changed(app: &AppHandle, state: &AppState) {
    use tauri::Emitter;
    let payload_value = current_project(state);
    let _ = app.emit("project:changed", payload_value);
    // Rebuild the native menu so File/Project items reflect the new state
    // (Save enabled/disabled, Recent submenu, Close Project enabled, …).
    crate::menu::apply(app);
}

// ---------------------------------------------------------------------------
// The project lifecycle, runtime-free. The Tauri commands below are thin
// wrappers over these; the command line, the console and the API call
// them directly with their own `AppState`.
// ---------------------------------------------------------------------------

/// The open project, if any.
pub fn current_project(state: &AppState) -> Option<ProjectState> {
    let guard = state.current.lock();
    guard.as_ref().map(payload)
}

/// `p` as a full path, without `.` steps: relative to the working
/// directory when it is relative.
pub(crate) fn absolute(p: &std::path::Path) -> PathBuf {
    let joined = if p.is_absolute() {
        p.to_path_buf()
    } else {
        std::env::current_dir().map(|d| d.join(p)).unwrap_or_else(|_| p.to_path_buf())
    };
    joined.components().filter(|c| !matches!(c, std::path::Component::CurDir)).collect()
}

/// Make a project folder (project.json, clouds/, project.db) and open it.
pub fn create_project(state: &AppState, opts: CreateOptions) -> AppResult<ProjectState> {
    if opts.folder.is_empty() {
        return Err(AppError::msg("folder is required"));
    }
    if opts.name.is_empty() {
        return Err(AppError::msg("name is required"));
    }
    let folder = absolute(&crate::fsgrant::os_path(&opts.folder));
    if folder.join(PROJECT_FILE).exists() {
        return Err(AppError::msg(format!(
            "A project already exists in {}",
            folder.display()
        )));
    }
    fs::create_dir_all(&folder)?;
    ensure_clouds_dir(&folder)?;
    let now = now_ms();
    let meta = ProjectMeta {
        version: 1,
        name: opts.name.clone(),
        created_at: now,
        updated_at: now,
        coordinate_system: opts.coordinate_system.unwrap_or(CoordinateSystem {
            epsg: None,
            name: "unknown".into(),
            vertical: None,
        }),
        default_cloud_format: opts.default_cloud_format.unwrap_or_else(|| "txt".into()),
        notes: opts.notes.unwrap_or_default(),
        last_folder: Some(folder.to_string_lossy().into_owned()),
    };
    write_meta(&folder, &meta)?;
    // Initialise DB.
    let db = open_db(&folder)?;
    drop(db);

    // Open it.
    open_project(state, &folder)
}

/// Open the project in `folder`, closing whatever was open, and put it
/// at the top of the recent list.
pub fn open_project(state: &AppState, folder: &std::path::Path) -> AppResult<ProjectState> {
    // A folder given relative to where a command was run is kept, and
    // listed among the recent projects, by its full path: the window
    // started elsewhere could not find `./plot` again.
    let folder_abs = absolute(folder);
    let folder = folder_abs.as_path();
    if !is_project_folder(folder) {
        return Err(AppError::msg(format!(
            "Not a project folder: {}",
            folder.display()
        )));
    }
    // Close existing project first.
    {
        let mut guard = state.current.lock();
        if guard.is_some() {
            *guard = None;
        }
    }
    ensure_clouds_dir(folder)?;
    let mut meta = read_meta(folder)?;
    // A folder renamed, moved or copied outside the application
    // gets its name from the folder and its stored paths moved with it.
    let relocated = crate::commands::project_rename::adopt_folder(folder, &mut meta);
    let db = open_db(folder)?;
    let proj = OpenProject {
        folder: folder.to_path_buf(),
        meta,
        db,
        relocated,
    };
    let snapshot = payload(&proj);
    *state.current.lock() = Some(proj);

    // The entry it was listed under before a move is stale
    if let Some(r) = snapshot.relocated.as_ref().filter(|r| !r.kept) {
        crate::commands::project_rename::forget_recent(&r.from);
    }
    add_recent(&snapshot.folder);
    Ok(snapshot)
}

/// Close the open project and drop every cloud handle it had.
pub fn close_project(state: &AppState) {
    {
        let mut guard = state.current.lock();
        *guard = None;
    }
    {
        let mut writes = state.cloud_writes.lock();
        writes.clear();
        let mut reads = state.cloud_reads.lock();
        reads.clear();
    }
}

/// Patch the open project's metadata and write project.json.
pub fn save_meta(state: &AppState, patch: MetaPatch) -> AppResult<ProjectMeta> {
    state.with_current(|proj| {
        if let Some(n) = patch.name {
            proj.meta.name = n;
        }
        if let Some(c) = patch.coordinate_system {
            proj.meta.coordinate_system = c;
        }
        if let Some(f) = patch.default_cloud_format {
            proj.meta.default_cloud_format = f;
        }
        if let Some(n) = patch.notes {
            proj.meta.notes = n;
        }
        proj.meta.updated_at = now_ms();
        write_meta(&proj.folder, &proj.meta)?;
        Ok(proj.meta.clone())
    })
}

/// The recent projects, newest first, each checked for still being
/// there. Used by the Recent submenu, the landing view and the console.
pub fn recent_projects() -> Vec<RecentProject> {
    // A project renamed in place outside the application is
    // found again beside where it was, and listed under its new folder
    // and name (commands/project_rename.rs).
    let stored = load_recent();
    let mut list: Vec<String> = Vec::with_capacity(stored.len());
    for folder in stored.iter().take(RECENT_MAX) {
        let path = PathBuf::from(folder);
        let found = if path.join(PROJECT_FILE).is_file() {
            None
        } else {
            crate::commands::project_rename::find_renamed(&path)
        };
        let now = found.map(|p| p.to_string_lossy().into_owned()).unwrap_or_else(|| folder.clone());
        if !list.iter().any(|f| crate::commands::project_rename::same_folder(f, &now)) {
            list.push(now);
        }
    }
    if list != stored.iter().take(RECENT_MAX).cloned().collect::<Vec<_>>() && !cfg!(test) {
        save_recent(&list);
    }
    list.into_iter()
        .map(|folder| {
            let path = PathBuf::from(&folder);
            match read_meta(&path) {
                Ok(meta) => RecentProject {
                    name: crate::commands::project_rename::shown_name(&meta, &path),
                    folder,
                    updated_at: meta.updated_at,
                    exists: true,
                },
                Err(_) => RecentProject {
                    folder: folder.clone(),
                    name: path
                        .file_name()
                        .and_then(|s| s.to_str())
                        .unwrap_or(&folder)
                        .to_string(),
                    updated_at: 0,
                    exists: false,
                },
            }
        })
        .collect()
}

/// Forget one recent project; returns the list that remains.
pub fn remove_recent(folder: &str) -> Vec<String> {
    let mut list = load_recent();
    list.retain(|p| p != folder);
    save_recent(&list);
    list
}

// ---------------------------------------------------------------------------
// Commands (desktop only)
// ---------------------------------------------------------------------------

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_current(state: State<'_, AppState>) -> Option<ProjectState> {
    current_project(&state)
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_create(
    app: AppHandle,
    state: State<'_, AppState>,
    opts: CreateOptions,
) -> AppResult<ProjectState> {
    let snapshot = create_project(&state, opts)?;
    emit_changed(&app, &state);
    Ok(snapshot)
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_open(
    app: AppHandle,
    state: State<'_, AppState>,
    folder: String,
) -> AppResult<ProjectState> {
    let snapshot = open_project(&state, &crate::fsgrant::os_path(&folder))?;
    emit_changed(&app, &state);
    Ok(snapshot)
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_close(app: AppHandle, state: State<'_, AppState>) -> bool {
    close_project(&state);
    emit_changed(&app, &state);
    true
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_save_meta(
    state: State<'_, AppState>,
    patch: MetaPatch,
) -> AppResult<ProjectMeta> {
    save_meta(&state, patch)
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_recent() -> Vec<RecentProject> {
    recent_projects()
}

#[cfg(feature = "gui")]
#[cfg_attr(feature = "gui", tauri::command)]
pub fn project_remove_recent(app: AppHandle, folder: String) -> Vec<String> {
    let list = remove_recent(&folder);
    crate::menu::apply(&app);
    list
}

#[cfg(test)]
mod absolute_path_tests {
    use super::absolute;
    use std::path::Path;

    #[test]
    fn a_relative_project_folder_is_kept_by_its_full_path() {
        let cwd = std::env::current_dir().unwrap();
        assert_eq!(absolute(Path::new("./plot")), cwd.join("plot"));
        assert_eq!(absolute(Path::new("plot")), cwd.join("plot"));
        let abs = cwd.join("a").join("b");
        assert_eq!(absolute(&abs), abs);
        assert!(!absolute(Path::new("./x/./y")).to_string_lossy().contains("/./"));
    }
}
