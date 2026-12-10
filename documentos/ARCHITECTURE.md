# Arquitetura — Gestão Marketplace

Referência técnica do código presente no pacote de 01/12/2026, identificado internamente como 1.19.1 com atualizações posteriores. Este documento descreve a implementação existente, não uma arquitetura SaaS já implantada.

## 1. Visão geral

Aplicação estática, local-first, executada integralmente no navegador. HTML/CSS/JavaScript vanilla, módulos de domínio em UMD (exportação CommonJS para testes e objetos globais no navegador), sem bundler, servidor de aplicação ou API remota de marketplace. Os dados de negócio são importados de arquivos e armazenados localmente.

```mermaid
flowchart TD
    U[Usuário e arquivos locais] --> UI[index.html + controladores JS + CSS]
    UI --> CORE[Núcleos de domínio]
    UI --> IO[Importadores e exportadores]
    IO --> LIB[SheetJS XLSX e JSZip]
    CORE --> UI
    UI --> STORE[AppStorage e stores de domínio]
    STORE --> DB[LocalDatabase / LocalDBCore]
    DB --> IDB[(IndexedDB compactado)]
    DB --> LEG[(localStorage legado e preferências)]
    STORE --> BACKUP[Backup ZIP / JSON]
    BACKUP --> U
    IO --> U
```

As setas são uma representação conceitual; alguns módulos acessam `LocalDatabase.storage` diretamente e não passam por todos os componentes do diagrama. Não há uma camada formal de serviços ou repositórios uniforme em todo o código.

## 2. Estrutura do código

O ZIP utiliza uma estrutura plana: os arquivos abaixo ficam na mesma pasta de `index.html`. Os grupos desta tabela são lógicos, não diretórios físicos.

| Camada ou domínio | Arquivos principais | Responsabilidade |
| --- | --- | --- |
| Entrada e navegação | `index.html`, `app.js`, `workspace.js` | Estrutura DOM, interação geral, cadastro, sessões e navegação. |
| Bootstrap | `db-boot.js`, `db-core.js`, `local-db.js` | Inicialização, migração, armazenamento, carregamento ordenado. |
| Persistência e histórico | `storage.js`, `database-controls.js`, `analysis-history.js`, `portfolio-store.js` | Backup, restauração, controle de armazenamento e registros salvos. |
| Clientes e lojas | `accounts.js`, `stores-core.js`, `stores.js` | Cadastro, seleção de contexto e correspondência de produtos entre lojas. |
| Dashboard | `dashboard-core.js`, `dashboard-signals.js`, `dashboard.js`, `client-dashboard.js`, `portfolio-core.js`, `period-manager.js` | Indicadores, consolidação, períodos, cobertura, comparação e ajustes. |
| Desempenho | `performance-core.js`, `performance.js`, `performance-export.js` | Análise de desempenho e exportação. |
| Analista | `analyst-core.js`, `analyst.js`, `analyst.css` | Recorrências, tarefas, aprovações, estados, agenda e feedback. |
| Relatórios | `reports-core.js`, `reports.js`, `reports-export.js`, `file-guides.js` | Leitura de fontes de vendas/Ads, métricas, períodos, relatórios e guias de entrada. |
| Curva ABC | `abc-core.js`, `abc.js`, `abc-export.js`, `abc-xlsx-styles.js`, `abc-compare-core.js`, `abc-compare.js` | Normalização, agregação, classificação, comparação e formatação Excel. |
| Estoque | `stock-core.js`, `stock.js` | Leitura de saldos, cruzamento com a ABC, filtros e exportação. |
| Base financeira | `store-base.js`, `base-finance.js` | Cadastro por loja, custos vinculados a SKU, preços, fórmulas e edição em lote. |
| Importações por marketplace | `marketplace-imports-core.js`, `marketplace-imports-ui.js`, `shopee-sku-core.js` | Leitores e planos de atualização, demonstrativos, SKU Shopee e promoções. |
| Central de planilhas | `sheets-core.js`, `sheets-center.js` | Atualização, comparação e conferência de arquivos. |
| Rotinas comerciais | `operations-core.js`, `operations.js`, `flash-core.js`, `flash.js` | Planejamento comercial e oferta relâmpago Shopee. |
| Ads | `ads-core.js`, `ads.js` | Planejamento de publicidade. |
| Precificação e anúncios | `core.js`, `calculator.js`, `bulk.js`, `importer.js` | Cálculos, perfis de taxas, conteúdo, importação e operações em massa. |
| Fornecedores | `supplier-core.js`, `intake.js`, `archive-worker.js` | Recebimento, normalização de documentos, arquivos compactados e fichas. |
| Bibliotecas | `xlsx.full.min.js`, `jszip.min.js` | Leitura/escrita de planilhas e compactação ZIP. |
| Apresentação | `styles.css`, `workspace*.css`, `orven-workspace.css`, `analyst.css` e CSS de ferramentas | Layout, responsividade, temas e componentes. |
| Testes | 64 arquivos `test_*.js` | Núcleo, integrações, DOM simulado, fixtures e navegador. |

### Convenções de módulos

Os núcleos reutilizáveis tendem a usar uma fábrica UMD: `module.exports` em Node e namespace em `globalThis` no navegador. Exemplos: `LocalDBCore`, `ClientPortfolioCore`, `StockABC`, `AnalystCore`. Controladores de interface acessam DOM, tratam eventos, fazem revisão e chamam os núcleos. Há exceções e dependências globais herdadas: não trate a separação como isolamento completo.

## 3. Inicialização e dependências

1. `index.html` carrega os CSS na ordem declarada, depois SheetJS, JSZip, `db-core.js` e `local-db.js`.
2. `local-db.js` abre IndexedDB, estabelece controle de escrita, prepara o adaptador e executa `LocalDBCore.create(...).init()`.
3. `db-boot.js` mantém a interface bloqueada até `LocalDatabase.ready`.
4. Os scripts com `data-app-src` são inseridos e carregados sequencialmente na ordem do HTML. Núcleos devem anteceder os controladores que dependem deles.
5. Após inicialização, o boot libera a interface, habilita controles do banco e emite `database-app-ready`. Se falhar, mantém o aviso e evita operação em banco não preparado.

Não troque `data-app-src` por scripts assíncronos independentes sem revisar essas dependências. Os testes de boot e adaptador protegem a sequência.

## 4. Persistência

### Banco físico e formato

| Elemento | Implementação |
| --- | --- |
| Banco | IndexedDB `marketplace-local-db`, versão 1 |
| Object store | `records`, chave primária `key` |
| Registros de dados | `key`, `codec`, `bytes`, `rawBytes`, `storedBytes`, `updatedAt` |
| Codec | `zip-json-v1`; ZIP DEFLATE nível 6 com `data.json` |
| Concorrência | Registro `__revision__`, Web Locks quando disponível e BroadcastChannel |
| Cache | `Map` em memória e fila de valores pendentes, com gravação assíncrona |
| Compatibilidade | Adaptador com `getItem`, `setItem`, `removeItem`; chaves não gerenciadas delegadas ao `localStorage` |

Não existe banco relacional, autenticação de usuário ou sincronização entre dispositivos. A origem HTTP e o perfil do navegador delimitam o armazenamento.

### Chaves de dados gerenciadas

| Chave | Conteúdo lógico |
| --- | --- |
| `marketplace-generator-v1` | Produtos, configurações e dados do gerador de anúncios. |
| `marketplace-supplier-profiles-v1` | Perfis de fornecedores. |
| `marketplace-supplier-mappings-v1` | Mapeamentos de colunas. |
| `marketplace-import-history-v1` | Histórico de importação. |
| `marketplace-account-profiles-v1` | Clientes e lojas/contas. |
| `marketplace-store-matches-v1` | Correspondências entre lojas. |
| `marketplace-analysis-store-v1` | Histórico e rascunhos de análises. |
| `marketplace-client-results-v1` | Resultados de lojas por período. |
| `marketplace-store-bases-v1` | Bases de catálogo e dados financeiros por loja. |
| `marketplace-analyst-v1` | Workspace do Analista, versionado internamente. |

As chaves estão declaradas em `db-core.js` e `storage.js`. Alterações exigem compatibilidade de ambos e revisão dos backups.

### Gravação, migração e recuperação

- `setItem`/`removeItem` alteram cache e registram pendências; `flush()` persiste a fila. As alterações ainda podem estar pendentes depois que uma ação de interface retorna.
- `transaction(entries)` coordena gravações compostas e restauração. Os módulos devem preservar tratamento de falhas e não ocultar pendências.
- Na migração, valores legados são comparados, gravados, relidos e verificados antes da remoção das cópias antigas. Divergências são bloqueadas.
- A revisão transacional detecta gravações concorrentes. Web Locks e BroadcastChannel complementam a proteção; outra aba pode ser bloqueada para escrita.
- O evento `beforeunload` verifica pendências do banco, base da loja e Analista. O controle de armazenamento informa estado e oferece backup de emergência.

### Backup

`app.js` exporta um envelope com `application`, `schemaVersion: 2`, `exportedAt`, `ratesReviewedAt` e `data` (produtos, marketplaces, configurações). O fluxo ZIP contém `backup.json`; JSON legado também é aceito. Restauração valida formato, versões e dados, confirma com o usuário, chama `AppStorage.restore` e emite `backup-restored`. Ausência da chave do Analista em backup antigo não apaga o workspace existente. O backup de emergência pode capturar dados pendentes em memória.

## 5. Modelo de domínio conceitual

```mermaid
flowchart LR
    C[Cliente] -->|1:N| L[Loja / conta / marketplace]
    L -->|1:N| R[Resultado por intervalo]
    L -->|base atual| B[Base da loja]
    B -->|linhas| A[Anúncio + variação]
    A -->|SKU interno| K[Custo por SKU]
    R --> P[Snapshots de métricas e produtos]
    D[Workspace Analista] --> AC[Contas do planejamento]
    D --> RT[Rotinas]
    AC --> T[Tarefas e ocorrências]
    RT --> T
    T --> H[Histórico e aprovação]
    AC -. referência opcional .-> L
```

O diagrama é lógico, não um esquema SQL. As entidades são serializadas em objetos e arrays JSON. O Analista mantém seu próprio cadastro de planejamento; vínculo com loja financeira é opcional e não implica exclusão em cascata.

### Identidades e escopos

- Cliente e loja: identificadores internos, com marketplace associado à loja. Resultados e bases usam o contexto ativo; o dashboard agrega somente registros compatíveis.
- Resultado: loja e intervalo inicial/final; o snapshot inclui `clientId`, `storeId`, métricas, fonte, atribuição, produtos e informações de período.
- Base: uma base atual por loja, com cabeçalhos e linhas e metadados financeiros quando aplicáveis. Anúncio/variação são a identidade de catálogo; SKU interno vincula custos.
- Analista: rotinas e contas geram ocorrências independentes identificadas por rotina, conta e data. Histórico é preservado ao concluir ou reabrir tarefas.

## 6. Fluxos críticos

### Importação e atualização

```mermaid
flowchart TD
    A[Selecionar cliente/loja e arquivo] --> B[Leitura local XLSX/CSV]
    B --> C[Reconhecimento de cabeçalhos e normalização]
    C --> D[Validação de IDs, tipos e contexto]
    D --> E[Plano de atualização / prévia]
    E --> F{Confirmado e atual?}
    F -->|Não| G[Revisar sem persistir]
    F -->|Sim| H[Aplicar alterações locais]
    H --> I[Salvar e conferir pendências]
    E --> J[Exportar revisão quando disponível]
```

O fluxo varia por ferramenta: relatórios salvam snapshots; edição da base exige aplicar/salvar; Central de planilhas pode produzir somente um arquivo de saída. Não existe upload de alterações para os marketplaces.

### Relatórios e dashboard

`reports-core.js` normaliza fontes, calcula métricas e protege intervalos. `portfolio-core.js` cria snapshots compactos e consolida registros por loja e período. `portfolio-store.js` gerencia a persistência. O dashboard apresenta cobertura de vendas e Ads, e pode agrupar intervalos de mais de 20 dias inclusivos do mesmo mês sem alterar o período original armazenado. Comparações exigem períodos e conjunto de lojas coerentes. Para meses completos, a referência é o mês civil anterior, independentemente de 28, 29, 30 ou 31 dias. Na visão mensal agrupada com cobertura parcial, a comparação exige que todas as lojas tenham o mesmo intervalo desde o dia 1 e que exista um registro original exato dos mesmos dias do mês anterior; não soma períodos sobrepostos. Intervalos personalizados e semanais mantêm a regra anterior. Os cards exibem a referência e o valor anterior; quando o comparativo não é possível, a interface informa a causa. Correção de período em `period-manager.js` exige confirmação de ausência de atividade nos dias adicionados.

O TikTok GMV Max utiliza atribuição paga e orgânica. O consolidado não calcula ROAS misturando atribuições incompatíveis. Índices são derivados dos totais elegíveis, preservando ausências.

### Curva ABC e estoque

`abc-core.js` interpreta as fontes, agrega anúncios, ordena faturamento e classifica; `abc-export.js` e `abc-xlsx-styles.js` geram e formatam planilhas. A saída Mercado Livre utiliza padrão próprio, mantendo separação por anúncio e SKU e tarifas de envio somente quando identificadas sem conflito. `stock-core.js` interpreta o estoque e cruza as identificações com a ABC; o template ML de depósito não equivale ao Full.

### Shopee: catálogo e promoções

`marketplace-imports-core.js` fornece leitores de catálogo e desconto. `shopee-sku-core.js` gera SKU em quatro blocos e realiza upsert e aplicação de descontos, com preservação de dados anteriores. `store-base.js` controla a prévia, revisão por grupo e salvamento. `base-finance.js` vincula custos e protege cálculos; custo ausente ou conflitante não vira lucro fictício. A documentação detalhada está em [SHOPEE_BASE.md](SHOPEE_BASE.md).

### Analista

`analyst-core.js` concentra validação, recorrências, status, filtros e métricas. `analyst.js` gerencia visualizações, formulários e persistência. As tarefas são geradas idempotentemente quando o aplicativo está disponível, sem scheduler externo. Aprovação e feedback são registros locais; não existe autenticação de aprovador ou envio automático de mensagens. Consulte [ANALISTA.md](ANALISTA.md).

## 7. Interface e segurança

CSS em cascata com várias camadas históricas. `orven-workspace.css` concentra a identidade de workspace mais recente e `analyst.css` vem depois; a ordem no HTML é parte do comportamento. Ao refatorar, valide seletores, IDs, responsividade e estados de erro. Os controladores dependem de contratos DOM compartilhados.

O processamento local evita envio de dados de operação pelo fluxo atual, mas não constitui controle de acesso multiusuário nem criptografia de dados em repouso. A compressão ZIP não é criptografia. Proteja o perfil do navegador, trate arquivos como dados não confiáveis e mantenha backups em local seguro. Não exponha arquivos reais de operação em hospedagem estática.

## 8. Estratégia de testes e limites

- Núcleo: Node e asserts; testes com dados sintéticos e, em alguns casos, planilhas externas.
- Integração: DOM simulado via `vm` e adaptadores de armazenamento.
- Navegador: scripts específicos `test_*_browser.js` com Playwright/Chromium, conforme requisitos do teste.
- Exportação: reabertura de XLSX/ZIP para conferir IDs, células, fórmulas, totais e estilos.

Em 01/12/2026, foram executados 14 testes Node na preparação desta documentação e todos retornaram código 0: `test_core.js`, `test_db.js`, `test_db_boot.js`, `test_db_backup.js`, `test_abc_core.js`, `test_abc_ml_format.js`, `test_analyst.js`, `test_analyst_storage.js`, `test_shopee_sku.js`, `test_shopee_promotions.js`, `test_stock.js`, `test_stock_ml.js`, `test_portfolio.js`, `test_marketplace_imports.js`. Isso não equivale à validação dos 64 arquivos nem de fixtures privadas, navegação real ou inspeção visual.

## 9. Evolução proposta (não implementada)

A arquitetura atual permite evoluir para SaaS, mas isso constitui um novo projeto de arquitetura. Possível caminho: separar núcleos reutilizáveis dos controladores DOM; definir contratos e esquemas de dados; criar autenticação, autorização por organização/loja, banco remoto com isolamento, migração de backups, processamento e auditoria. Nuxt e Supabase são opções a avaliar, não dependências atuais. Integrações oficiais de marketplace exigiriam autenticação, gestão de tokens, políticas de segurança e tratamento de falhas antes de habilitar escrita remota.

Priorize migração incremental, regressões financeiras e compatibilidade de planilhas. Não substitua o armazenamento local nem introduza serviços externos como efeito colateral de manutenção visual ou operacional.
