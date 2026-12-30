# Manual de Instalação e Configuração — JPS EARTH 3D

**Desenvolvedor:** JPSNEXO Digital Solutions  
**Sistema Operacional Alvo:** Windows 11 (64-bit)

---

## 1. Requisitos de Sistema (Execução)
- **Sistema Operacional:** Windows 11 (x64)
- **Runtime Web:** Microsoft Edge WebView2 (nativo no Windows 11)
- **Placa de Vídeo:** GPU compatível com WebGL2 (DirectX 11/12)
- **Memória RAM:** Mínimo 4 GB (recomendado 8 GB+ para perfil Alto Desempenho)
- **Conexão:** Acesso à internet para carregamento progressivo de tiles de satélite, geocodificação e elevação SRTM.

## 2. Instalação via Instalador Windows 11
1. Execute o instalador gerado (`JPS-Earth-3D-Setup-1.1.0.exe`, gerado via Inno Setup).
2. Siga o assistente de instalação para o usuário atual.
3. Abra o **JPS EARTH 3D** pelo Menu Iniciar ou atalho da Área de Trabalho.

## 3. Compilação a partir do Código-Fonte (Desenvolvedores)
### Pré-requisitos de Build
- **Node.js** 20+ e **npm**
- **Rust** (`rustup` / `cargo` 1.77+)
- **Visual Studio Build Tools 2022** com workload *"Desenvolvimento para desktop com C++"* (Windows 10/11 SDK e `link.exe` MSVC)

### Comandos
```powershell
cd jps-earth-3d
npm install
npm test
npm run build
npx tauri build
```
Os instaladores Windows 11 (NSIS `.exe` e `.msi`) serão gerados em:
`src-tauri/target/release/bundle/nsis/` e `src-tauri/target/release/bundle/msi/`.

## 4. Configuração de Provedores e Chaves de API
O arquivo `providers.config.json` documenta todos os serviços integrados.

- **Provedores Gratuitos (Sem Chave API):**
  - **ESRI World Imagery:** Imagens reais de satélite (uso padrão imediato).
  - **NASA GIBS Blue Marble:** Mosaico orbital global (domínio público).
  - **OpenStreetMap & CARTO Dark:** Cartografia de ruas e tema noturno.
  - **Nominatim / ViaCEP / OpenTopoData:** Geocodificação e altitude SRTM 90m.

- **Provedor Opcional com Chave Própria (Cesium Ion):**
  - Para ativar **Cesium World Terrain** e **Bing Maps Aerial**, crie uma conta em `ion.cesium.com` (há camada gratuita para uso não comercial/baixo volume e planos pagos conforme consumo de tiles).
  - Nunca insira tokens no código-fonte. Acesse **Configurações (ícone de engrenagem) > Chave Cesium Ion** dentro do aplicativo para salvar seu token no banco SQLite local.
