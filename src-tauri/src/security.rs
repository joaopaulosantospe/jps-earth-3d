use std::fs;
use std::path::{Path, PathBuf};

const MAX_GEO_FILE_BYTES: u64 = 50 * 1024 * 1024; // 50 MB
const MAX_PROJECT_FILE_BYTES: u64 = 50 * 1024 * 1024; // 50 MB
const ALLOWED_GEO_EXTENSIONS: &[&str] = &["kml", "kmz", "geojson", "json", "gpx"];
const PROJECT_FILE_EXTENSION: &str = "jpsproj";

#[derive(Debug, thiserror::Error)]
pub enum SecurityError {
    #[error("Extensão de arquivo não permitida: {0}. Permitidas: kml, kmz, geojson, json, gpx")]
    InvalidExtension(String),
    #[error("Extensão de arquivo de projeto não permitida: {0}. Use .jpsproj")]
    InvalidProjectExtension(String),
    #[error("Arquivo excede o limite máximo de 50 MB")]
    FileTooLarge,
    #[error("Caminho de arquivo inválido ou inacessível: {0}")]
    InvalidPath(String),
    #[error("Conteúdo do arquivo inválido ou corrompido: {0}")]
    InvalidContent(String),
    #[error("Erro de E/S: {0}")]
    Io(#[from] std::io::Error),
}

pub fn validate_geo_extension(path: &Path) -> Result<String, SecurityError> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    if !ALLOWED_GEO_EXTENSIONS.contains(&ext.as_str()) {
        return Err(SecurityError::InvalidExtension(ext));
    }
    Ok(ext)
}

pub fn validate_existing_geo_path(raw_path: &str) -> Result<(PathBuf, String), SecurityError> {
    let path = PathBuf::from(raw_path);
    let canonical = path
        .canonicalize()
        .map_err(|_| SecurityError::InvalidPath(raw_path.to_string()))?;

    if !canonical.is_file() {
        return Err(SecurityError::InvalidPath(raw_path.to_string()));
    }

    let ext = validate_geo_extension(&canonical)?;
    let meta = fs::metadata(&canonical)?;
    if meta.len() > MAX_GEO_FILE_BYTES {
        return Err(SecurityError::FileTooLarge);
    }

    Ok((canonical, ext))
}

pub fn validate_text_geo_payload(ext: &str, bytes: &[u8]) -> Result<(), SecurityError> {
    if ext == "kmz" {
        // ZIP magic bytes: PK\x03\x04 or empty archive PK\x05\x06
        if bytes.len() < 4 || !(bytes[0] == 0x50 && bytes[1] == 0x4B) {
            return Err(SecurityError::InvalidContent(
                "Arquivo KMZ não possui cabeçalho ZIP válido".into(),
            ));
        }
        return Ok(());
    }

    let text = std::str::from_utf8(bytes)
        .map_err(|_| SecurityError::InvalidContent("Codificação UTF-8 inválida".into()))?;
    let trimmed = text.trim_start_matches('\u{feff}').trim();

    if ext == "geojson" || ext == "json" {
        if !(trimmed.starts_with('{') || trimmed.starts_with('[')) {
            return Err(SecurityError::InvalidContent(
                "GeoJSON deve iniciar com '{' ou '['".into(),
            ));
        }
    } else if ext == "kml" || ext == "gpx" {
        if !trimmed.starts_with('<') {
            return Err(SecurityError::InvalidContent(
                "Arquivo XML geográfico inválido".into(),
            ));
        }
        let lower = trimmed.to_lowercase();
        if lower.contains("<!entity") || lower.contains("<!doctype") {
            return Err(SecurityError::InvalidContent(
                "Declarações DOCTYPE/ENTITY não são permitidas por segurança (XXE)".into(),
            ));
        }
    }

    Ok(())
}

/// Valida a extensão de um arquivo de projeto do JPS EARTH 3D (`.jpsproj`).
pub fn validate_project_extension(path: &Path) -> Result<String, SecurityError> {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    if ext != PROJECT_FILE_EXTENSION {
        return Err(SecurityError::InvalidProjectExtension(ext));
    }
    Ok(ext)
}

/// Valida um arquivo de projeto existente para leitura (caminho canônico, tipo e tamanho).
pub fn validate_existing_project_path(raw_path: &str) -> Result<(PathBuf, String), SecurityError> {
    let path = PathBuf::from(raw_path);
    let canonical = path
        .canonicalize()
        .map_err(|_| SecurityError::InvalidPath(raw_path.to_string()))?;

    if !canonical.is_file() {
        return Err(SecurityError::InvalidPath(raw_path.to_string()));
    }

    let ext = validate_project_extension(&canonical)?;
    let meta = fs::metadata(&canonical)?;
    if meta.len() > MAX_PROJECT_FILE_BYTES {
        return Err(SecurityError::FileTooLarge);
    }

    Ok((canonical, ext))
}

/// Valida o conteúdo textual de um projeto: UTF-8, limite de 50 MB e objeto JSON.
pub fn validate_project_text_payload(bytes: &[u8]) -> Result<(), SecurityError> {
    if bytes.len() as u64 > MAX_PROJECT_FILE_BYTES {
        return Err(SecurityError::FileTooLarge);
    }
    let text = std::str::from_utf8(bytes)
        .map_err(|_| SecurityError::InvalidContent("Codificação UTF-8 inválida".into()))?;
    let trimmed = text.trim_start_matches('\u{feff}').trim();
    if !trimmed.starts_with('{') {
        return Err(SecurityError::InvalidContent(
            "Arquivo de projeto deve iniciar com '{'".into(),
        ));
    }
    Ok(())
}

pub fn validate_sqlite_file(path: &Path) -> Result<(), SecurityError> {
    let meta = fs::metadata(path)?;
    if meta.len() < 100 || meta.len() > 500 * 1024 * 1024 {
        return Err(SecurityError::InvalidContent(
            "Tamanho de arquivo de backup SQLite inválido".into(),
        ));
    }
    let header = fs::read(path)?;
    if !header.starts_with(b"SQLite format 3\0") {
        return Err(SecurityError::InvalidContent(
            "Arquivo selecionado não é um banco SQLite válido".into(),
        ));
    }
    Ok(())
}
