mod db;
mod file_association;
mod security;

use db::{
    FavoriteItem, GeoFeatureRecord, LayerItem, ProjectItem, SearchHistoryItem,
};
use rusqlite::Connection;
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use tauri::{Listener, Manager, State};

pub struct AppState {
    pub db: Mutex<Connection>,
    pub db_path: PathBuf,
    pub app_data_dir: PathBuf,
}

/// Exibe a janela principal e fecha a janela de splash (se existirem).
fn show_main_and_close_splash(app: &tauri::AppHandle) {
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
    if let Some(splash) = app.get_webview_window("splash") {
        let _ = splash.close();
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GeoFileReadResult {
    pub file_name: String,
    pub extension: String,
    pub is_binary: bool,
    pub content_utf8: Option<String>,
    pub bytes_base64: Option<String>,
}

fn base64_encode(data: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity((data.len() + 2) / 3 * 4);
    for chunk in data.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 63) as usize] as char);
        out.push(TABLE[((n >> 12) & 63) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((n >> 6) & 63) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(n & 63) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

fn base64_decode(input: &str) -> Result<Vec<u8>, String> {
    let clean: Vec<u8> = input.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    if clean.len() % 4 != 0 {
        return Err("Comprimento base64 inválido".into());
    }
    let mut out = Vec::with_capacity(clean.len() / 4 * 3);
    let val = |c: u8| -> Result<u32, String> {
        match c {
            b'A'..=b'Z' => Ok((c - b'A') as u32),
            b'a'..=b'z' => Ok((c - b'a' + 26) as u32),
            b'0'..=b'9' => Ok((c - b'0' + 52) as u32),
            b'+' => Ok(62),
            b'/' => Ok(63),
            _ => Err("Caractere base64 inválido".into()),
        }
    };
    for chunk in clean.chunks(4) {
        let a = val(chunk[0])?;
        let b = val(chunk[1])?;
        let c = if chunk[2] == b'=' { 0 } else { val(chunk[2])? };
        let d = if chunk[3] == b'=' { 0 } else { val(chunk[3])? };
        let n = (a << 18) | (b << 12) | (c << 6) | d;
        out.push(((n >> 16) & 255) as u8);
        if chunk[2] != b'=' {
            out.push(((n >> 8) & 255) as u8);
        }
        if chunk[3] != b'=' {
            out.push((n & 255) as u8);
        }
    }
    Ok(out)
}

#[tauri::command]
fn db_get_setting(state: State<AppState>, key: String) -> Result<Option<String>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::get_setting(&conn, &key).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_set_setting(state: State<AppState>, key: String, value: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::set_setting(&conn, &key, &value).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_history(state: State<AppState>, limit: Option<i64>) -> Result<Vec<SearchHistoryItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_search_history(&conn, limit.unwrap_or(50)).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_add_history(
    state: State<AppState>,
    query: String,
    display_name: String,
    lat: f64,
    lon: f64,
    category: Option<String>,
) -> Result<SearchHistoryItem, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::add_search_history(&conn, &query, &display_name, lat, lon, category).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_clear_history(state: State<AppState>) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::clear_search_history(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_favorites(state: State<AppState>) -> Result<Vec<FavoriteItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_favorites(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_add_favorite(
    state: State<AppState>,
    name: String,
    description: Option<String>,
    lat: f64,
    lon: f64,
    altitude: f64,
    heading: f64,
    pitch: f64,
) -> Result<FavoriteItem, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::add_favorite(&conn, &name, description, lat, lon, altitude, heading, pitch)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn db_delete_favorite(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_favorite(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_projects(state: State<AppState>) -> Result<Vec<ProjectItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_projects(&conn).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_create_project(
    state: State<AppState>,
    name: String,
    description: Option<String>,
) -> Result<ProjectItem, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::create_project(&conn, &name, description).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_delete_project(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_project(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_layers(state: State<AppState>, project_id: String) -> Result<Vec<LayerItem>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_layers(&conn, &project_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_create_layer(
    state: State<AppState>,
    project_id: String,
    name: String,
    layer_type: String,
    source_format: Option<String>,
) -> Result<LayerItem, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::create_layer(&conn, &project_id, &name, &layer_type, source_format)
        .map_err(|e| e.to_string())
}

#[tauri::command]
fn db_update_layer(
    state: State<AppState>,
    id: String,
    visible: bool,
    opacity: f64,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::update_layer_visibility(&conn, &id, visible, opacity).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_delete_layer(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_layer(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_features(
    state: State<AppState>,
    project_id: String,
) -> Result<Vec<GeoFeatureRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_features(&conn, &project_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_upsert_feature(state: State<AppState>, feature: GeoFeatureRecord) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_feature(&conn, &feature).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_upsert_features(
    state: State<AppState>,
    features: Vec<GeoFeatureRecord>,
) -> Result<(), String> {
    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    db::upsert_features(&mut conn, &features).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_delete_feature(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::delete_feature(&conn, &id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_save_asset(state: State<AppState>, id: String, data_url: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::save_asset(&conn, &id, &data_url).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_list_assets(state: State<AppState>) -> Result<Vec<db::AssetRecord>, String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    db::list_assets(&conn).map_err(|e| e.to_string())
}

fn decode_windows_1252(bytes: &[u8]) -> String {
    const HIGH: [char; 32] = [
        '\u{20AC}', '\u{0081}', '\u{201A}', '\u{0192}', '\u{201E}', '\u{2026}', '\u{2020}', '\u{2021}',
        '\u{02C6}', '\u{2030}', '\u{0160}', '\u{2039}', '\u{0152}', '\u{008D}', '\u{017D}', '\u{008F}',
        '\u{0090}', '\u{2018}', '\u{2019}', '\u{201C}', '\u{201D}', '\u{2022}', '\u{2013}', '\u{2014}',
        '\u{02DC}', '\u{2122}', '\u{0161}', '\u{203A}', '\u{0153}', '\u{009D}', '\u{017E}', '\u{0178}',
    ];
    bytes
        .iter()
        .map(|&b| {
            if (0x80..0xA0).contains(&b) {
                HIGH[(b - 0x80) as usize]
            } else {
                b as char
            }
        })
        .collect()
}

fn decode_geo_text(bytes: &[u8]) -> String {
    if bytes.starts_with(&[0xEF, 0xBB, 0xBF]) {
        return String::from_utf8_lossy(&bytes[3..]).into_owned();
    }
    if bytes.starts_with(&[0xFF, 0xFE]) || bytes.starts_with(&[0xFE, 0xFF]) {
        let little_endian = bytes[0] == 0xFF;
        let units = bytes[2..].chunks_exact(2).map(|pair| {
            if little_endian {
                u16::from_le_bytes([pair[0], pair[1]])
            } else {
                u16::from_be_bytes([pair[0], pair[1]])
            }
        });
        return char::decode_utf16(units)
            .map(|r| r.unwrap_or('\u{FFFD}'))
            .collect();
    }
    match std::str::from_utf8(bytes) {
        Ok(text) => text.to_string(),
        Err(_) => decode_windows_1252(bytes),
    }
}

#[tauri::command]
fn get_startup_geo_file() -> Option<String> {
    std::env::args().skip(1).find_map(|arg| {
        if arg.starts_with('-') {
            return None;
        }
        let path = PathBuf::from(&arg);
        let ext = security::validate_geo_extension(&path).ok()?;
        if ext.is_empty() || !path.is_file() {
            return None;
        }
        Some(arg)
    })
}

/// Caminho de um arquivo `.jpsproj` aberto via associação no Windows (duplo clique).
#[tauri::command]
fn get_startup_project_file() -> Option<String> {
    std::env::args().skip(1).find_map(|arg| {
        if arg.starts_with('-') {
            return None;
        }
        let path = PathBuf::from(&arg);
        security::validate_project_extension(&path).ok()?;
        let canonical = path.canonicalize().ok()?;
        if !canonical.is_file() {
            return None;
        }
        Some(canonical.to_string_lossy().to_string())
    })
}

#[tauri::command]
fn read_geo_file(path: String) -> Result<GeoFileReadResult, String> {
    let (canonical, ext) = security::validate_existing_geo_path(&path).map_err(|e| e.to_string())?;
    let bytes = fs::read(&canonical).map_err(|e| e.to_string())?;
    security::validate_text_geo_payload(&ext, &bytes).map_err(|e| e.to_string())?;

    let file_name = canonical
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("arquivo")
        .to_string();

    if ext == "kmz" {
        Ok(GeoFileReadResult {
            file_name,
            extension: ext,
            is_binary: true,
            content_utf8: None,
            bytes_base64: Some(base64_encode(&bytes)),
        })
    } else {
        let content_utf8 = decode_geo_text(&bytes);
        Ok(GeoFileReadResult {
            file_name,
            extension: ext,
            is_binary: false,
            content_utf8: Some(content_utf8),
            bytes_base64: None,
        })
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GeoResourceItem {
    pub href: String,
    pub data_url: String,
}

fn image_mime_from_name(name: &str) -> Option<&'static str> {
    let ext = Path::new(name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())?;
    match ext.as_str() {
        "png" => Some("image/png"),
        "jpg" | "jpeg" => Some("image/jpeg"),
        "gif" => Some("image/gif"),
        "bmp" => Some("image/bmp"),
        "svg" => Some("image/svg+xml"),
        "webp" => Some("image/webp"),
        "ico" => Some("image/x-icon"),
        _ => None,
    }
}

fn hex_value(byte: u8) -> Option<u8> {
    match byte {
        b'0'..=b'9' => Some(byte - b'0'),
        b'a'..=b'f' => Some(byte - b'a' + 10),
        b'A'..=b'F' => Some(byte - b'A' + 10),
        _ => None,
    }
}

fn percent_decode(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let (Some(hi), Some(lo)) = (hex_value(bytes[i + 1]), hex_value(bytes[i + 2])) {
                out.push((hi << 4) | lo);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// Lê ícones locais referenciados por um KML avulso (arquivos irmãos/pasta `images/`).
#[tauri::command]
fn read_geo_icon_resources(
    kml_path: String,
    hrefs: Vec<String>,
) -> Result<Vec<GeoResourceItem>, String> {
    let (kml_canonical, ext) =
        security::validate_existing_geo_path(&kml_path).map_err(|e| e.to_string())?;
    if ext != "kml" {
        return Ok(Vec::new());
    }
    let base_dir = match kml_canonical.parent() {
        Some(dir) => dir.to_path_buf(),
        None => return Ok(Vec::new()),
    };

    let mut out = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for raw_href in hrefs {
        let href = raw_href.trim().to_string();
        let lower = href.to_ascii_lowercase();
        if href.is_empty()
            || href.starts_with("//")
            || lower.starts_with("http://")
            || lower.starts_with("https://")
            || lower.starts_with("data:")
            || lower.starts_with("file:")
        {
            continue;
        }
        let clean = href
            .split(|c| c == '#' || c == '?')
            .next()
            .unwrap_or("")
            .replace('\\', "/");
        let clean = clean.trim_start_matches("./").trim_start_matches('/');
        let decoded = percent_decode(clean);
        if decoded.is_empty() || decoded.contains("..") {
            continue;
        }
        let candidate = base_dir.join(&decoded);
        let canonical = match candidate.canonicalize() {
            Ok(path) => path,
            Err(_) => continue,
        };
        if !canonical.starts_with(&base_dir) || !canonical.is_file() {
            continue;
        }
        let mime = match image_mime_from_name(&decoded) {
            Some(m) => m,
            None => continue,
        };
        let bytes = match fs::read(&canonical) {
            Ok(b) => b,
            Err(_) => continue,
        };
        if bytes.is_empty() || bytes.len() > 8 * 1024 * 1024 {
            continue;
        }
        if !seen.insert(decoded.to_lowercase()) {
            continue;
        }
        out.push(GeoResourceItem {
            href: raw_href,
            data_url: format!("data:{};base64,{}", mime, base64_encode(&bytes)),
        });
    }
    Ok(out)
}

#[tauri::command]
fn write_geo_file(path: String, content: String, is_base64: bool) -> Result<(), String> {
    let pb = PathBuf::from(&path);
    let ext = security::validate_geo_extension(&pb).map_err(|e| e.to_string())?;
    let bytes = if is_base64 {
        base64_decode(&content)?
    } else {
        content.into_bytes()
    };
    if bytes.len() > 50 * 1024 * 1024 {
        return Err("Arquivo excede 50 MB".into());
    }
    security::validate_text_geo_payload(&ext, &bytes).map_err(|e| e.to_string())?;
    fs::write(&pb, &bytes).map_err(|e| e.to_string())
}

/// Lê um arquivo de projeto `.jpsproj` (JSON UTF-8) escolhido pelo usuário.
#[tauri::command]
fn read_project_file(path: String) -> Result<String, String> {
    let (canonical, _) =
        security::validate_existing_project_path(&path).map_err(|e| e.to_string())?;
    let bytes = fs::read(&canonical).map_err(|e| e.to_string())?;
    security::validate_project_text_payload(&bytes).map_err(|e| e.to_string())?;
    Ok(decode_geo_text(&bytes))
}

/// Grava um arquivo de projeto `.jpsproj` (JSON UTF-8, limite de 50 MB).
#[tauri::command]
fn write_project_file(path: String, content: String) -> Result<(), String> {
    let pb = PathBuf::from(&path);
    security::validate_project_extension(&pb).map_err(|e| e.to_string())?;
    let bytes = content.into_bytes();
    security::validate_project_text_payload(&bytes).map_err(|e| e.to_string())?;
    fs::write(&pb, &bytes).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_backup(state: State<AppState>, dest_path: String) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let dest = PathBuf::from(&dest_path);
    db::backup_database(&conn, &dest).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_restore(state: State<AppState>, src_path: String) -> Result<(), String> {
    let src = PathBuf::from(&src_path);
    security::validate_sqlite_file(&src).map_err(|e| e.to_string())?;

    // Verify required tables exist in backup before replacing active DB
    {
        let check_conn = Connection::open(&src).map_err(|e| e.to_string())?;
        let count: i64 = check_conn
            .query_row(
                "SELECT COUNT(*) FROM sqlite_master WHERE type='table' AND name IN ('projects','layers','features','favorites')",
                [],
                |r| r.get(0),
            )
            .map_err(|e| e.to_string())?;
        if count < 4 {
            return Err("Arquivo de backup não contém o esquema esperado do JPS EARTH 3D".into());
        }
    }

    let mut conn = state.db.lock().map_err(|e| e.to_string())?;
    // Replace active connection by copying backup into db_path
    let src_conn = Connection::open(&src).map_err(|e| e.to_string())?;
    {
        let backup = rusqlite::backup::Backup::new(&src_conn, &mut *conn).map_err(|e| e.to_string())?;
        backup
            .run_to_completion(100, std::time::Duration::from_millis(10), None)
            .map_err(|e| e.to_string())?;
    }
    db::init_schema(&conn).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn get_app_data_dir(state: State<AppState>) -> String {
    state.app_data_dir.to_string_lossy().to_string()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app
                .path()
                .app_data_dir()
                .expect("Falha ao resolver diretório de dados do aplicativo");
            fs::create_dir_all(&app_data_dir)?;

            let db_path = app_data_dir.join("jps_earth_3d.sqlite");
            let conn = Connection::open(&db_path)?;
            db::init_schema(&conn)?;

            app.manage(AppState {
                db: Mutex::new(conn),
                db_path,
                app_data_dir,
            });

            // Splash screen: o frontend emite "app-ready" quando o React
            // termina de montar; então exibimos a janela principal e fechamos
            // o splash. O fallback garante que o app abra mesmo se o evento
            // nunca chegar (ex.: erro no frontend).
            let listener_handle = app.handle().clone();
            let handler_handle = listener_handle.clone();
            listener_handle.listen("app-ready", move |_| {
                show_main_and_close_splash(&handler_handle);
            });

            let fallback_handle = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(12));
                show_main_and_close_splash(&fallback_handle);
            });

            // Garante a associação `.jpsproj` com o ícone de documento próprio
            // mesmo quando o app é executado sem reinstalar (em segundo plano,
            // para não atrasar a abertura da janela).
            let association_icon = app
                .path()
                .app_local_data_dir()
                .ok()
                .map(|dir| dir.join("icons").join("jpsproj.ico"));
            let association_exe = std::env::current_exe().ok();
            if let (Some(icon_path), Some(exe_path)) = (association_icon, association_exe) {
                std::thread::spawn(move || {
                    file_association::ensure_project_file_association(&icon_path, &exe_path);
                });
            }

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            db_get_setting,
            db_set_setting,
            db_list_history,
            db_add_history,
            db_clear_history,
            db_list_favorites,
            db_add_favorite,
            db_delete_favorite,
            db_list_projects,
            db_create_project,
            db_delete_project,
            db_list_layers,
            db_create_layer,
            db_update_layer,
            db_delete_layer,
            db_list_features,
            db_upsert_feature,
            db_upsert_features,
            db_delete_feature,
            db_save_asset,
            db_list_assets,
            get_startup_geo_file,
            get_startup_project_file,
            read_geo_file,
            read_geo_icon_resources,
            write_geo_file,
            read_project_file,
            write_project_file,
            db_backup,
            db_restore,
            get_app_data_dir,
        ])
        .run(tauri::generate_context!())
        .expect("Erro ao executar JPS EARTH 3D");
}
