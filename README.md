# JPS EARTH 3D

**Plataforma Desktop de Exploração Geográfica e Satélite 3D para Windows 11**  
Desenvolvido por **JPSNEXO Digital Solutions**.

## Stack Tecnológica
- **Frontend:** React 18, TypeScript, Vite 6, Tailwind CSS
- **Motor 3D:** CesiumJS (WebGL2)
- **Desktop & Segurança:** Tauri 2 + Rust
- **Banco Local:** SQLite (`rusqlite` bundled)
- **Formatos Geográficos:** KML, KMZ, GeoJSON, GPX

## Estrutura do Projeto
```text
src/
  components/         # TopBar, LeftSidebar, RightInspector, StatusFooter, SettingsModal
  modules/globe/      # Motor 3D CesiumJS (CesiumGlobe)
  services/
    imagery/          # Adaptadores de imagens reais de satélite (ESRI, NASA GIBS, OSM, CARTO, Ion)
    geocoding/        # Busca geográfica (Coordenadas, ViaCEP, Nominatim)
    elevation/        # Consulta de altitude SRTM 90m (OpenTopoData)
  database/           # Cliente IPC Tauri/SQLite + fallback web
  types/              # Definições TypeScript
  utils/              # Geodesia WGS84 e parsers/exporters KML/KMZ/GeoJSON/GPX
src-tauri/
  src/                # Backend Rust (db.rs, security.rs, lib.rs, main.rs)
  capabilities/       # Permissões restritas Tauri 2
docs/                 # Engenharia Reversa Funcional, Manual de Instalação e Manual de Uso
```

## Scripts
- `npm run dev` — Servidor de desenvolvimento Vite
- `npm run build` — Verificação TypeScript e build de produção
- `npm test` — Testes unitários (Vitest)
- `npx tauri dev` — Execução desktop Tauri 2
- `npx tauri build` — Geração do instalador Windows 11 (NSIS / MSI)
