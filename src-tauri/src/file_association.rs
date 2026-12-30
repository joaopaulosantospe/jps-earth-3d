//! Associação do tipo de arquivo `.jpsproj` ao JPS EARTH 3D no Windows.
//!
//! O instalador registra a associação, mas o aplicativo também garante o
//! registro em `HKCU\Software\Classes` ao iniciar (por exemplo, quando é
//! executado diretamente sem instalação ou após uma atualização), sempre com o
//! ícone de documento exclusivo do projeto.

use std::path::Path;

#[cfg(target_os = "windows")]
const PROJECT_ICON_BYTES: &[u8] = include_bytes!("../icons/jpsproj.ico");
#[cfg(target_os = "windows")]
const PROG_ID: &str = "JpsEarth3D.jpsproj";
#[cfg(target_os = "windows")]
const EXT_KEY: &str = r"HKCU\Software\Classes\.jpsproj";
#[cfg(target_os = "windows")]
const PROG_KEY: &str = r"HKCU\Software\Classes\JpsEarth3D.jpsproj";
#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;

/// Garante a associação `.jpsproj` → JPS EARTH 3D e o ícone de documento.
///
/// `icon_path` é onde o `.ico` exclusivo será gravado (pasta gravável do app) e
/// `exe_path` é o executável usado para abrir o arquivo com duplo clique.
pub fn ensure_project_file_association(icon_path: &Path, exe_path: &Path) {
    #[cfg(not(target_os = "windows"))]
    {
        let _ = (icon_path, exe_path);
    }

    #[cfg(target_os = "windows")]
    {
        // Se outro aplicativo já é dono explícito da extensão, respeita a escolha.
        if let Some(current) = reg_query_default(EXT_KEY) {
            if !current.eq_ignore_ascii_case(PROG_ID) {
                return;
            }
        }

        // Garante o arquivo do ícone exclusivo (folha de documento com globo).
        if let Some(parent) = icon_path.parent() {
            let _ = std::fs::create_dir_all(parent);
        }
        let icon_ok = std::fs::read(icon_path)
            .map(|bytes| bytes == PROJECT_ICON_BYTES)
            .unwrap_or(false);
        if !icon_ok {
            let _ = std::fs::write(icon_path, PROJECT_ICON_BYTES);
        }

        let icon_value = format!("{},0", icon_path.display());
        let command_value = format!("\"{}\" \"%1\"", exe_path.display());
        let default_icon_key = format!("{PROG_KEY}\\DefaultIcon");
        let command_key = format!("{PROG_KEY}\\shell\\open\\command");

        let already_ok = icon_ok
            && reg_query_default(EXT_KEY).as_deref() == Some(PROG_ID)
            && reg_query_default(&default_icon_key).as_deref() == Some(icon_value.as_str())
            && reg_query_default(&command_key).as_deref() == Some(command_value.as_str());
        if already_ok {
            return;
        }

        let mut changed = false;
        changed |= reg_add(EXT_KEY, None, PROG_ID);
        changed |= reg_add(
            EXT_KEY,
            Some("Content Type"),
            "application/x-jps-earth-3d-project",
        );
        changed |= reg_add(EXT_KEY, Some("PerceivedType"), "document");
        changed |= reg_add(PROG_KEY, None, "Projeto JPS EARTH 3D");
        changed |= reg_add(PROG_KEY, Some("FriendlyTypeName"), "Projeto JPS EARTH 3D");
        changed |= reg_add(&default_icon_key, None, &icon_value);
        changed |= reg_add(&command_key, None, &command_value);

        if changed {
            notify_shell_association_changed();
        }
    }
}

#[cfg(target_os = "windows")]
fn reg(args: &[&str]) -> Option<std::process::Output> {
    use std::os::windows::process::CommandExt;
    std::process::Command::new("reg")
        .args(args)
        .creation_flags(CREATE_NO_WINDOW)
        .output()
        .ok()
}

#[cfg(target_os = "windows")]
fn reg_add(key: &str, name: Option<&str>, data: &str) -> bool {
    let mut args: Vec<&str> = vec!["add", key];
    if let Some(value_name) = name {
        args.push("/v");
        args.push(value_name);
    } else {
        args.push("/ve");
    }
    args.extend(["/t", "REG_SZ", "/d", data, "/f"]);
    reg(&args)
        .map(|output| output.status.success())
        .unwrap_or(false)
}

#[cfg(target_os = "windows")]
fn reg_query_default(key: &str) -> Option<String> {
    let output = reg(&["query", key, "/ve"])?;
    if !output.status.success() {
        return None;
    }
    let text = String::from_utf8_lossy(&output.stdout);
    for line in text.lines() {
        if let Some((_, value)) = line.split_once("REG_SZ") {
            let value = value.trim();
            if !value.is_empty() {
                return Some(value.to_string());
            }
        }
    }
    None
}

#[cfg(target_os = "windows")]
fn notify_shell_association_changed() {
    use std::ffi::c_void;

    #[link(name = "shell32")]
    extern "system" {
        #[allow(non_snake_case)]
        fn SHChangeNotify(
            w_event_id: i32,
            u_flags: u32,
            item1: *const c_void,
            item2: *const c_void,
        );
    }

    const SHCNE_ASSOCCHANGED: i32 = 0x0800_0000;
    const SHCNF_IDLIST: u32 = 0x0000;
    unsafe {
        SHChangeNotify(
            SHCNE_ASSOCCHANGED,
            SHCNF_IDLIST,
            std::ptr::null(),
            std::ptr::null(),
        );
    }
}
