use chrono::Utc;
use rusqlite::{params, Connection, OptionalExtension};
use serde::{Deserialize, Serialize};
use std::path::Path;
use uuid::Uuid;

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SearchHistoryItem {
    pub id: String,
    pub query: String,
    pub display_name: String,
    pub lat: f64,
    pub lon: f64,
    pub category: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct FavoriteItem {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub lat: f64,
    pub lon: f64,
    pub altitude: f64,
    pub heading: f64,
    pub pitch: f64,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct ProjectItem {
    pub id: String,
    pub name: String,
    pub description: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct LayerItem {
    pub id: String,
    pub project_id: String,
    pub name: String,
    pub layer_type: String,
    pub visible: bool,
    pub opacity: f64,
    pub source_format: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct GeoFeatureRecord {
    pub id: String,
    pub project_id: String,
    pub layer_id: String,
    pub name: String,
    pub feature_type: String,
    pub geometry_json: String,
    pub style_json: String,
    pub metrics_json: Option<String>,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AssetRecord {
    pub id: String,
    pub data_url: String,
}

pub fn init_schema(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;
        PRAGMA journal_mode = WAL;

        CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS search_history (
            id TEXT PRIMARY KEY,
            query TEXT NOT NULL,
            display_name TEXT NOT NULL,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            category TEXT,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS favorites (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            lat REAL NOT NULL,
            lon REAL NOT NULL,
            altitude REAL NOT NULL,
            heading REAL NOT NULL DEFAULT 0.0,
            pitch REAL NOT NULL DEFAULT -45.0,
            created_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS projects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            description TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS layers (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            name TEXT NOT NULL,
            layer_type TEXT NOT NULL,
            visible INTEGER NOT NULL DEFAULT 1,
            opacity REAL NOT NULL DEFAULT 1.0,
            source_format TEXT,
            created_at TEXT NOT NULL,
            FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS features (
            id TEXT PRIMARY KEY,
            project_id TEXT NOT NULL,
            layer_id TEXT NOT NULL,
            name TEXT NOT NULL,
            feature_type TEXT NOT NULL,
            geometry_json TEXT NOT NULL,
            style_json TEXT NOT NULL,
            metrics_json TEXT,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
            FOREIGN KEY(layer_id) REFERENCES layers(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS assets (
            id TEXT PRIMARY KEY,
            data_url TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        ",
    )?;

    // Ensure at least one default project & layer exists
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM projects", [], |r| r.get(0))?;
    if count == 0 {
        let now = Utc::now().to_rfc3339();
        let proj_id = "default-project".to_string();
        let layer_id = "default-layer".to_string();
        conn.execute(
            "INSERT INTO projects (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
            params![proj_id, "Projeto Principal", "Espaço de trabalho padrão JPS EARTH 3D", now, now],
        )?;
        conn.execute(
            "INSERT INTO layers (id, project_id, name, layer_type, visible, opacity, source_format, created_at) VALUES (?1, ?2, ?3, ?4, 1, 1.0, NULL, ?5)",
            params![layer_id, proj_id, "Anotações e Medições", "vector", now],
        )?;
    }

    Ok(())
}

pub fn get_setting(conn: &Connection, key: &str) -> rusqlite::Result<Option<String>> {
    conn.query_row("SELECT value FROM settings WHERE key = ?1", params![key], |r| r.get(0))
        .optional()
}

pub fn set_setting(conn: &Connection, key: &str, value: &str) -> rusqlite::Result<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO settings (key, value, updated_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
        params![key, value, now],
    )?;
    Ok(())
}

pub fn list_search_history(conn: &Connection, limit: i64) -> rusqlite::Result<Vec<SearchHistoryItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, query, display_name, lat, lon, category, created_at
         FROM search_history ORDER BY created_at DESC LIMIT ?1",
    )?;
    let rows = stmt.query_map(params![limit], |r| {
        Ok(SearchHistoryItem {
            id: r.get(0)?,
            query: r.get(1)?,
            display_name: r.get(2)?,
            lat: r.get(3)?,
            lon: r.get(4)?,
            category: r.get(5)?,
            created_at: r.get(6)?,
        })
    })?;
    rows.collect()
}

pub fn add_search_history(
    conn: &Connection,
    query: &str,
    display_name: &str,
    lat: f64,
    lon: f64,
    category: Option<String>,
) -> rusqlite::Result<SearchHistoryItem> {
    let item = SearchHistoryItem {
        id: Uuid::new_v4().to_string(),
        query: query.to_string(),
        display_name: display_name.to_string(),
        lat,
        lon,
        category,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO search_history (id, query, display_name, lat, lon, category, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)",
        params![
            item.id,
            item.query,
            item.display_name,
            item.lat,
            item.lon,
            item.category,
            item.created_at
        ],
    )?;
    Ok(item)
}

pub fn clear_search_history(conn: &Connection) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM search_history", [])?;
    Ok(())
}

pub fn list_favorites(conn: &Connection) -> rusqlite::Result<Vec<FavoriteItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, lat, lon, altitude, heading, pitch, created_at
         FROM favorites ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(FavoriteItem {
            id: r.get(0)?,
            name: r.get(1)?,
            description: r.get(2)?,
            lat: r.get(3)?,
            lon: r.get(4)?,
            altitude: r.get(5)?,
            heading: r.get(6)?,
            pitch: r.get(7)?,
            created_at: r.get(8)?,
        })
    })?;
    rows.collect()
}

pub fn add_favorite(
    conn: &Connection,
    name: &str,
    description: Option<String>,
    lat: f64,
    lon: f64,
    altitude: f64,
    heading: f64,
    pitch: f64,
) -> rusqlite::Result<FavoriteItem> {
    let item = FavoriteItem {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        description,
        lat,
        lon,
        altitude,
        heading,
        pitch,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO favorites (id, name, description, lat, lon, altitude, heading, pitch, created_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)",
        params![
            item.id,
            item.name,
            item.description,
            item.lat,
            item.lon,
            item.altitude,
            item.heading,
            item.pitch,
            item.created_at
        ],
    )?;
    Ok(item)
}

pub fn delete_favorite(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM favorites WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn list_projects(conn: &Connection) -> rusqlite::Result<Vec<ProjectItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, name, description, created_at, updated_at FROM projects ORDER BY updated_at DESC",
    )?;
    let rows = stmt.query_map([], |r| {
        Ok(ProjectItem {
            id: r.get(0)?,
            name: r.get(1)?,
            description: r.get(2)?,
            created_at: r.get(3)?,
            updated_at: r.get(4)?,
        })
    })?;
    rows.collect()
}

pub fn create_project(
    conn: &Connection,
    name: &str,
    description: Option<String>,
) -> rusqlite::Result<ProjectItem> {
    let now = Utc::now().to_rfc3339();
    let proj = ProjectItem {
        id: Uuid::new_v4().to_string(),
        name: name.to_string(),
        description,
        created_at: now.clone(),
        updated_at: now.clone(),
    };
    conn.execute(
        "INSERT INTO projects (id, name, description, created_at, updated_at) VALUES (?1, ?2, ?3, ?4, ?5)",
        params![proj.id, proj.name, proj.description, proj.created_at, proj.updated_at],
    )?;
    // Create default vector layer for the new project
    let layer_id = Uuid::new_v4().to_string();
    conn.execute(
        "INSERT INTO layers (id, project_id, name, layer_type, visible, opacity, source_format, created_at)
         VALUES (?1, ?2, ?3, 'vector', 1, 1.0, NULL, ?4)",
        params![layer_id, proj.id, "Camada Principal", now],
    )?;
    Ok(proj)
}

pub fn delete_project(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM projects WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn list_layers(conn: &Connection, project_id: &str) -> rusqlite::Result<Vec<LayerItem>> {
    let mut stmt = conn.prepare(
        "SELECT id, project_id, name, layer_type, visible, opacity, source_format, created_at
         FROM layers WHERE project_id = ?1 ORDER BY created_at ASC",
    )?;
    let rows = stmt.query_map(params![project_id], |r| {
        let vis: i64 = r.get(4)?;
        Ok(LayerItem {
            id: r.get(0)?,
            project_id: r.get(1)?,
            name: r.get(2)?,
            layer_type: r.get(3)?,
            visible: vis != 0,
            opacity: r.get(5)?,
            source_format: r.get(6)?,
            created_at: r.get(7)?,
        })
    })?;
    rows.collect()
}

pub fn create_layer(
    conn: &Connection,
    project_id: &str,
    name: &str,
    layer_type: &str,
    source_format: Option<String>,
) -> rusqlite::Result<LayerItem> {
    let layer = LayerItem {
        id: Uuid::new_v4().to_string(),
        project_id: project_id.to_string(),
        name: name.to_string(),
        layer_type: layer_type.to_string(),
        visible: true,
        opacity: 1.0,
        source_format,
        created_at: Utc::now().to_rfc3339(),
    };
    conn.execute(
        "INSERT INTO layers (id, project_id, name, layer_type, visible, opacity, source_format, created_at)
         VALUES (?1, ?2, ?3, ?4, 1, 1.0, ?5, ?6)",
        params![
            layer.id,
            layer.project_id,
            layer.name,
            layer.layer_type,
            layer.source_format,
            layer.created_at
        ],
    )?;
    Ok(layer)
}

pub fn update_layer_visibility(
    conn: &Connection,
    id: &str,
    visible: bool,
    opacity: f64,
) -> rusqlite::Result<()> {
    conn.execute(
        "UPDATE layers SET visible = ?1, opacity = ?2 WHERE id = ?3",
        params![if visible { 1 } else { 0 }, opacity.clamp(0.0, 1.0), id],
    )?;
    Ok(())
}

pub fn delete_layer(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM layers WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn list_features(conn: &Connection, project_id: &str) -> rusqlite::Result<Vec<GeoFeatureRecord>> {
    let mut stmt = conn.prepare(
        "SELECT id, project_id, layer_id, name, feature_type, geometry_json, style_json, metrics_json, created_at, updated_at
         FROM features WHERE project_id = ?1 ORDER BY created_at DESC",
    )?;
    let rows = stmt.query_map(params![project_id], |r| {
        Ok(GeoFeatureRecord {
            id: r.get(0)?,
            project_id: r.get(1)?,
            layer_id: r.get(2)?,
            name: r.get(3)?,
            feature_type: r.get(4)?,
            geometry_json: r.get(5)?,
            style_json: r.get(6)?,
            metrics_json: r.get(7)?,
            created_at: r.get(8)?,
            updated_at: r.get(9)?,
        })
    })?;
    rows.collect()
}

pub fn upsert_feature(conn: &Connection, f: &GeoFeatureRecord) -> rusqlite::Result<()> {
    conn.execute(
        "INSERT INTO features (id, project_id, layer_id, name, feature_type, geometry_json, style_json, metrics_json, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)
         ON CONFLICT(id) DO UPDATE SET
           layer_id = excluded.layer_id,
           name = excluded.name,
           feature_type = excluded.feature_type,
           geometry_json = excluded.geometry_json,
           style_json = excluded.style_json,
           metrics_json = excluded.metrics_json,
           updated_at = excluded.updated_at",
        params![
            f.id,
            f.project_id,
            f.layer_id,
            f.name,
            f.feature_type,
            f.geometry_json,
            f.style_json,
            f.metrics_json,
            f.created_at,
            f.updated_at
        ],
    )?;
    Ok(())
}

pub fn upsert_features(conn: &mut Connection, features: &[GeoFeatureRecord]) -> rusqlite::Result<()> {
    let tx = conn.transaction()?;
    for feature in features {
        upsert_feature(&tx, feature)?;
    }
    tx.commit()
}

pub fn delete_feature(conn: &Connection, id: &str) -> rusqlite::Result<()> {
    conn.execute("DELETE FROM features WHERE id = ?1", params![id])?;
    Ok(())
}

pub fn save_asset(conn: &Connection, id: &str, data_url: &str) -> rusqlite::Result<()> {
    let now = Utc::now().to_rfc3339();
    conn.execute(
        "INSERT INTO assets (id, data_url, created_at) VALUES (?1, ?2, ?3)
         ON CONFLICT(id) DO UPDATE SET data_url = excluded.data_url",
        params![id, data_url, now],
    )?;
    Ok(())
}

pub fn list_assets(conn: &Connection) -> rusqlite::Result<Vec<AssetRecord>> {
    let mut stmt = conn.prepare("SELECT id, data_url FROM assets ORDER BY created_at ASC")?;
    let rows = stmt.query_map([], |r| {
        Ok(AssetRecord {
            id: r.get(0)?,
            data_url: r.get(1)?,
        })
    })?;
    rows.collect()
}

pub fn backup_database(conn: &Connection, dest_path: &Path) -> rusqlite::Result<()> {
    let mut dst = Connection::open(dest_path)?;
    let backup = rusqlite::backup::Backup::new(conn, &mut dst)?;
    backup.run_to_completion(100, std::time::Duration::from_millis(10), None)?;
    Ok(())
}
