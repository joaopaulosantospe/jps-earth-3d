# Manual de Utilização — JPS EARTH 3D

**Desenvolvedor:** JPSNEXO Digital Solutions

---

## 1. Visão Geral da Interface
- **Painel Superior:** Logotipo, barra de pesquisa geográfica, barra de ferramentas (Navegar, Marcador, Linha, Polígono, Medir Distância, Medir Área, Rota, Consultar Ponto), controles de câmera (Início, Bússola/Norte, Zoom, Inclinação, Tela Cheia) e Configurações.
- **Menu Esquerdo (Recolhível e Redimensionável):**
  - **Explorar:** Troca de provedor de satélite, controle de Terreno 3D, exagero vertical, grade Lat/Lon e saltos rápidos por continentes.
  - **Pesquisar:** Resultados de busca geográfica com opção de favoritar.
  - **Favoritos:** Salve a vista atual ou locais pesquisados com altitude e ângulo de câmera.
  - **Histórico:** Lista das pesquisas realizadas no banco SQLite local.
  - **Projetos:** Criação e troca de projetos + **Backup e Restauração SQLite**.
  - **Camadas:** Controle de visibilidade, opacidade e lista de feições geográficas.
  - **Arquivos:** Importação (`.kml`, `.kmz`, `.geojson`, `.gpx`) e Exportação (`.kml`, `.kmz`, `.geojson`).
- **Painel Direito (Inspetor Geográfico):** Exibe coordenadas e altitude SRTM do ponto consultado, propriedades editáveis do elemento selecionado (nome, descrição, cor, métricas geodésicas) e metadados da fonte de imagens ativa.
- **Rodapé:** Coordenadas em tempo real, altitude da câmera, elevação, escala aproximada, status de carregamento e fonte cartográfica.
- **Menu Arquivo:** Salvar, Salvar como, Abrir e Finalizar Sistema (além de importação/exportação, captura de tela e backup/restauração SQLite).

## 2. Atalhos de Teclado
- `Ctrl+S` — Salvar o projeto atual no arquivo `.jpsproj`
- `Ctrl+Shift+S` — Salvar o projeto como um novo arquivo `.jpsproj`
- `Ctrl+O` — Abrir um projeto `.jpsproj`
- `Ctrl+Z` — Desfazer a última rota ou ponto
- `H` — Retornar à posição inicial (Home)
- `R` — Alinhar bússola ao Norte verdadeiro
- `+` / `-` — Aproximar / Afastar zoom
- `F11` — Alternar modo Tela Cheia
- `Esc` — Cancelar desenho/medição atual e voltar ao modo Navegar

## 2.1. Salvar, Salvar como, Abrir e Finalizar Sistema
- **Salvar:** grava o projeto ativo (camadas, elementos e ícones) no arquivo `.jpsproj` já associado; se ainda não houver arquivo, pergunta o destino.
- **Salvar como:** sempre pergunta o destino e associa o novo arquivo `.jpsproj` ao projeto ativo.
- **Tipo de arquivo exclusivo (`.jpsproj`):** no diálogo de salvar/abrir, o filtro **Projeto JPS EARTH 3D (*.jpsproj)** garante a extensão exclusiva do aplicativo (adicionada automaticamente se faltar). O instalador associa `.jpsproj` ao JPS EARTH 3D com um **ícone próprio de documento** (folha com dobra e globo, diferente do ícone do aplicativo), exibido no Windows Explorer e nos diálogos de arquivo; o próprio aplicativo também garante essa associação ao iniciar. Um arquivo `.jpsproj` também pode ser aberto com duplo clique no Explorer.
- **Abrir:** carrega um arquivo `.jpsproj` como um novo projeto local e o torna ativo. Se o projeto atual tiver alterações não salvas, o sistema pergunta antes se deseja salvá-las.
- **Finalizar Sistema:** fecha o aplicativo. Ao fechar por esse menu, pelo botão **X** da janela ou por `Alt+F4`, se o projeto atual tiver alterações ainda não salvas no arquivo `.jpsproj`, o JPS EARTH 3D exibe um diálogo personalizado com o nome do projeto e as opções **Salvar**, **Não salvar** e **Cancelar**.

## 3. Como Medir Distâncias e Áreas
1. Selecione **Medir Distância** ou **Medir Área** na barra superior.
2. Clique sobre o globo 3D para adicionar vértices. O HUD superior mostra a distância/área em tempo real.
3. Dê um **duplo clique** ou clique em **Concluir** para finalizar e salvar no projeto ativo.
