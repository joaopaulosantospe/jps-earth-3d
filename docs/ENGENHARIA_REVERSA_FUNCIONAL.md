# Engenharia Reversa Funcional — JPS EARTH 3D

**Desenvolvedor:** JPSNEXO Digital Solutions  
**Produto:** JPS EARTH 3D (Windows 11 Desktop)  
**Metodologia:** Engenharia Reversa Funcional — observação exclusiva de comportamentos públicos e interfaces de usuário, com reprodução independente via tecnologias abertas e APIs autorizadas.

---

## 1. Documentação por Módulo

### Módulo 1: Motor Terrestre 3D (`src/modules/globe/CesiumGlobe.tsx`)
1. **Funcionalidade pública observada:** Globo 3D interativo com rotação contínua, zoom suave, inclinação (tilt), bússola com retorno ao norte, botão de posição inicial e atalhos de teclado.
2. **Comportamento esperado:** Navegação fluida em 60 FPS, transição suave `flyTo` entre continentes e locais pesquisados, ajuste dinâmico de resolução conforme perfil gráfico.
3. **Tecnologia independente escolhida:** CesiumJS (`cesium`) com WebGL2 + React `forwardRef` (`GlobeHandle`).
4. **Estratégia de implementação:** Instanciação única de `Cesium.Viewer` sem widgets padrão redundantes, acoplada a controles personalizados no `TopBar` e atalhos (`H`, `R`, `+`, `-`, `F11`, `Esc`).
5. **Critérios de aceitação:** Rotação, zoom, inclinação, retorno ao norte e atalhos funcionais sem vazamento de memória WebGL.
6. **Resultado dos testes:** Compilado e validado via `tsc && vite build` (zero erros de tipagem e bundle CesiumStatic copiado).

### Módulo 2: Sistema de Imagens de Satélite (`src/services/imagery/providers.ts`)
1. **Funcionalidade pública observada:** Exibição progressiva de imagens reais de satélite com múltiplos níveis de detalhe (LOD), atribuição visível e troca de camadas base.
2. **Comportamento esperado:** Carregamento progressivo de tiles, indicador de fila de carregamento, tratamento de erros de rede e respeito estrito às resoluções máximas de cada provedor.
3. **Tecnologia independente escolhida:** Padrão Adapter (`createImageryAdapter`) sobre `UrlTemplateImageryProvider`, `OpenStreetMapImageryProvider` e `IonImageryProvider`.
4. **Estratégia de implementação:** Registro declarativo em `SATELLITE_PROVIDERS` + `providers.config.json`, separando o núcleo do globo dos serviços ESRI World Imagery, NASA GIBS Blue Marble, OSM, CARTO Dark e Cesium Ion (opcional).
5. **Critérios de aceitação:** Troca de provedor sem recriar o globo, exibição correta de atribuição e indicação honesta da resolução (ex.: NASA GIBS limitado ao nível 8).
6. **Resultado dos testes:** Validado por build e inspeção de adaptadores.

### Módulo 3: Navegação Geográfica e Busca (`src/services/geocoding/geocodingService.ts`)
1. **Funcionalidade pública observada:** Busca unificada por países, estados, cidades, bairros, ruas, CEPs e coordenadas geográficas, com voo automático e histórico.
2. **Comportamento esperado:** Interpretação local imediata de coordenadas decimais/DMS, resolução de CEP brasileiro e geocodificação global com histórico e favoritos persistentes.
3. **Tecnologia independente escolhida:** Parser local (`parseCoordinatesInput`) + ViaCEP (CEPs BR) + OpenStreetMap Nominatim (`searchGeographic`).
4. **Estratégia de implementação:** Pipeline em cascata: coordenadas -> CEP -> Nominatim, gravando automaticamente no SQLite (`search_history` / `favorites`).
5. **Critérios de aceitação:** Coordenadas decimais e DMS reconhecidas offline; resultados exibidos com coordenadas e botão de favoritar.
6. **Resultado dos testes:** Parser de coordenadas validado em `src/utils/__tests__/geodesy.test.ts`.

### Módulo 4: Terrenos e Elevações (`src/services/elevation/elevationService.ts`)
1. **Funcionalidade pública observada:** Visualização de relevo 3D, consulta de altitude pontual e ajuste de exagero vertical.
2. **Comportamento esperado:** Consulta de elevação real em metros e multiplicador de exagero vertical no globo 3D.
3. **Tecnologia independente escolhida:** OpenTopoData SRTM 90m (`fetchPointElevation`) + `Cesium.createWorldTerrainAsync` (quando token Ion é fornecido) + `scene.verticalExaggeration`.
4. **Estratégia de implementação:** Ferramenta "Consultar Ponto" consulta SRTM 90m sob demanda e exibe no Inspetor Direito.
5. **Critérios de aceitação:** Exibição de altitude real ou fallback claro quando offline/sem dados.
6. **Resultado dos testes:** Validado via TypeScript strict check.

### Módulo 5: Ferramentas Geográficas e Medições (`src/utils/geodesy.ts`, `CesiumGlobe.tsx`)
1. **Funcionalidade pública observada:** Criação de marcadores, pontos, linhas, polígonos, rotas e medição geodésica de distâncias, perímetros e áreas.
2. **Comportamento esperado:** Feedback em tempo real durante o desenho sobre o globo e persistência das feições com edição de nome, descrição e cor.
3. **Tecnologia independente escolhida:** Fórmulas geodésicas WGS84 (Haversine + área esférica de Girard) + entidades dinâmicas Cesium.
4. **Estratégia de implementação:** Rascunho visual (`__draft_*`) atualizado a cada clique e convertido em `GeoFeature` persistido no SQLite ao concluir.
5. **Critérios de aceitação:** Precisão geodésica validada para distâncias continentais e áreas de polígonos.
6. **Resultado dos testes:** Coberto pelos testes unitários em `src/utils/__tests__/geodesy.test.ts`.

### Módulo 6: Importação/Exportação e Persistência Local (`src/utils/geoFormats.ts`, `src-tauri/src/db.rs`)
1. **Funcionalidade pública observada:** Importação/exportação de arquivos KML, KMZ, GeoJSON e GPX, organização em projetos/camadas e backup local.
2. **Comportamento esperado:** Validação de segurança antes da leitura, renderização direta no globo e armazenamento transacional local.
3. **Tecnologia independente escolhida:** `JSZip` + `DOMParser` + `rusqlite` (SQLite bundled em Rust) + `security.rs` (limite 50 MB, anti-XXE, validação de cabeçalho ZIP/SQLite).
4. **Estratégia de implementação:** Comandos Tauri tipados (`db_*`, `read_geo_file`, `write_geo_file`, `db_backup`, `db_restore`) com esquema relacional completo.
5. **Critérios de aceitação:** Round-trip fiel para GeoJSON, KML e KMZ; importação GPX funcional; backup/restauração SQLite validados.
6. **Resultado dos testes:** Coberto pelos testes unitários em `src/utils/__tests__/geoFormats.test.ts`.

---

## 2. Matriz Comparativa: Google Earth vs. JPS EARTH 3D

| Capacidade | Experiência Google Earth (Referência Pública) | JPS EARTH 3D (JPSNEXO Digital Solutions) |
| :--- | :--- | :--- |
| **Motor 3D** | Motor proprietário C++/OpenGL | CesiumJS WebGL2 + Tauri 2 (Rust) |
| **Imagens de Satélite** | Acervo proprietário fechado | Arquitetura de Adaptadores (ESRI World Imagery, NASA GIBS, OSM, CARTO, Cesium Ion opcional) |
| **Terreno e Relevo** | Elevação global integrada | SRTM 90m (OpenTopoData) + Cesium World Terrain (via token opcional) + Exagero Vertical |
| **Busca Geográfica** | Google Places / Geocoding | Coordenadas locais (Dec/DMS) + ViaCEP + OSM Nominatim |
| **Medições** | Régua de distância e área | Medição geodésica WGS84 em tempo real (distância, perímetro, área) |
| **Formatos Geográficos** | KML / KMZ | KML, KMZ, GeoJSON e GPX (Importação) / KML, KMZ, GeoJSON (Exportação) |
| **Banco Local** | Arquivo `myplaces.kml` | SQLite relacional (`rusqlite`) com Backup e Restauração validados |
| **Perfis de GPU** | Configurações básicas de renderização | Perfis Econômico, Equilibrado e Alto Desempenho |
| **Identidade Visual** | Tema claro/padrão antigo | Tema Escuro, Azul Elétrico (`#00A3FF`), painéis recolhíveis e redimensionáveis |
