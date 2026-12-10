# CHANGELOG — Gestão Marketplace

Histórico de alterações do projeto, organizado a partir do README original contido no ZIP de referência. As datas indicadas são as datas registradas na documentação ou, quando explicitado, na inspeção do pacote; não foram reconstruídas a partir de commits (o ZIP não contém histórico Git).

## Não publicado

Reserve esta seção para alterações ainda não associadas a uma versão. Em futuras entregas, registre **Adicionado**, **Alterado**, **Corrigido**, **Removido** e **Segurança**, conforme aplicável. Não atribua uma versão ou data de release sem confirmação.

### Alterado — Formatação visual da planilha exportada da Base da Loja (`Base_da_loja.xlsx`)

- `BaseFinance.workbook` em `js/core/catalog-engine.js` agora configura automaticamente larguras de coluna, AutoFilter, proteção de IDs/SKUs como texto (`@`), formatos numéricos (`"R$"#,##0.00`, `0.00%` para margem/taxas de configuração e `0.0%` para `Tarifa de Venda` / `Taxa Shopee`) e metadados `!baseStyle` nas abas exportadas (`Anúncios`/`Base`, `Configuração`, `SKUs e Custos` e `Tabela_Faixas`), preservando todas as fórmulas existentes.
- `ABCXlsxStyles.serialize` em `js/core/abc-engine.js` passou a suportar o padrão `!baseStyle`: cabeçalho verde escuro (`#356854`) com texto branco em negrito e linha superior congelada; colunas financeiras (`Preço de Custo Total`, `Lucro Atual`, `Lucro Atual (%)`) em verde escuro (`#356854`) com texto branco; colunas de envio e tarifa (`Forma de Envio`, `Tarifa de Venda` / `Taxa Shopee`, `Custo de Envio` / `Frete`) em azul claro (`#B4C6E7`) com texto preto; demais colunas em fundo branco, alinhamento centralizado e bordas cinza claras (`#D9D9D9`).
- A exportação da aba **Base da loja** (`js/ui/catalog-ui.js`, botão `#storeBaseExport`) passou a gerar `Base_da_loja.xlsx` via `ABCXlsxStyles.serialize` quando `JSZip` está disponível (mantendo fallback síncrono para `XLSX.writeFile` em ambientes de teste sem `JSZip`).
- Teste de regressão adicionado em `tests/test_base_export_styles.js` e validado via Edge headless junto com `tests/test_ml_base_import.js` e regressão de estilos da Curva ABC (`node` não instalado no ambiente; não houve abertura visual interativa no Excel).

### Adicionado — Criação automática da Base da Loja a partir da planilha de anúncios do Mercado Livre (`Anuncios-...xlsx`)

- `MarketplaceImports` em `js/core/catalog-engine.js` ganhou `isMlCatalog(X, w)` e `buildMlBase(X, w, savedTable, options)` para reconhecer e importar diretamente a planilha de edição em massa do Mercado Livre (aba `Anúncios` com 6 linhas de cabeçalho/ajuda, linhas pai + variações, fórmulas `="     "&F7` e `IF(INDIRECT(...))` de tarifa).
- A aba **Base da loja** (`js/ui/catalog-ui.js`) agora detecta automaticamente a planilha de produtos do Mercado Livre quando a loja ativa é Mercado Livre, monta a base financeira padronizada com 20 colunas (`Código do Anúncio`, `Número do Produto`, `Número da Variação`, `Código do Produto (SKU)`, `SKU Interno`, `Nome da Variação`, `Curva ABC`, `Produto`, `Preço de Cadastro`, `Preço de Venda`, `Preço de Custo Total`, `Lucro Atual`, `Lucro Atual (%)`, `Forma de Envio`, `Tarifa de Venda`, `Custo de Envio` e dimensões/peso), limpa SKUs `"Gerar automaticamente"` e preserva `SKU Interno`, `Curva ABC`, `Custo de Envio`, custos e taxas já salvos ao reimportar.
- `SheetCenter.detect` em `js/core/catalog-engine.js` passou a reconhecer `Código do Anúncio` e `Número da Variação` nativamente.
- Teste de regressão adicionado em `tests/test_ml_base_import.js` e validado via Edge headless com a planilha real `Anuncios-2026_12_09-08_26.xlsx` (703 anúncios / 1.533 linhas/variações, 0 pendências; `node` não instalado no ambiente; não houve validação visual interativa no navegador).

### Alterado — Centralização de importações na aba Relatórios (Relatório Mensal somente leitura)

- Criado o módulo compartilhado `js/core/monthly-complements.js` (`window.MonthlyComplements`) concentrando os parsers e a persistência de planilhas complementares (Shopee Visão Geral, Mercado Livre Desempenho das Publicações, TikTok Key Metrics / Produtos), conversão manual e Ads por produto / Curva ABC.
- A aba **Relatórios** (`index.html` + `js/ui/analysis-ui.js`) passou a oferecer a seção recolhível opcional **Dados complementares para o Relatório Mensal** (planilhas de tráfego/desempenho, Ads extras por produto / Curva ABC e conversão manual) vinculada à loja ativa. Além disso, ao gerar um relatório com arquivos de *Product Ads* (ML) ou *Dados Gerais de Anúncios* (Shopee), o detalhamento de Ads por produto é extraído e salvo automaticamente para alimentar a tabela de Ads por Curva ABC, e arquivos de vendas do TikTok (*Key metrics*) ou Shopee (*Visão Geral / Produto Pago*) também salvam visitas/conversão automaticamente.
- A aba **Relatório Mensal** (`index.html` + `js/ui/monthly-report.js`) deixou de exigir uploads próprios e passou a apenas consumir os dados já salvos (`ClientResultsStore` + `MonthlyComplements`), exibindo um resumo compacto de cobertura das fontes e um botão de atalho **Importar / complementar em Relatórios**.
- Corrigida precedência/separador em `parseDateToYm` (`ymd` antes de `dmy` com separador consistente) para evitar falso match em ranges de nome de arquivo como `2026_10_01-2026_10_31`.
- Testes `tests/test_ml_sales_packages.js` e `tests/test_monthly_ml_conversion.js` atualizados e validados via Edge headless junto às 4 planilhas reais de outubro e novembro/2026 do Mercado Livre (`node` não instalado no ambiente; não houve validação visual interativa no navegador).

### Corrigido — Vendas em pacotes do Mercado Livre (`Vendas BR`) no Relatório Geral e Dashboard

- `ResultsReports.read` em `js/core/reports-engine.js` agora computa os itens individuais de **pacotes de diversos produtos** (`Pacote de diversos produtos = "Sim"` com `Receita por produtos (BRL)` em branco) usando `Unidades × Preço unitário de venda do anúncio (BRL)`, mantendo a linha-resumo do pacote (sem `# de anúncio` e `SKU`) ignorada para evitar duplicidade. Antes, a linha-resumo era descartada por não ter anúncio/SKU e todas as linhas filhas eram descartadas por estarem com `Receita por produtos (BRL)` vazia, apagando 100% das vendas de pacotes do faturamento, unidades, pedidos e Curva ABC.
- Itens cancelados ou devolvidos dentro de pacotes também passam a ser contabilizados em `cancelledAmount` e `grossRevenue`, fechando a conciliação de 100% (diferença `R$ 0,00`) entre o faturamento bruto e a soma integral da coluna `Receita por produtos (BRL)` da planilha `Vendas BR`.
- Eliminados falsos alertas de `Unidades: contagem inválida` gerados nas linhas-resumo de pacotes sem anúncio/SKU.
- Teste de regressão adicionado em `tests/test_ml_sales_packages.js` e validado via Edge headless com as planilhas reais de outubro e novembro/2026 (`node` não instalado no ambiente; não houve validação visual interativa no navegador).

### Corrigido — Taxa de conversão e comparativo do Mercado Livre no Relatório Mensal

- `parseDateToYm` em `js/ui/monthly-report.js` agora reconhece datas por extenso em português (`1 de outubro de 2026`, `1 de novembro de 2026`, `março`, etc.) presentes no cabeçalho da planilha *Métricas de desempenho dos seus anúncios* do Mercado Livre, além de datas com underscore no nome do arquivo (`2026_10_01`), evitando que meses diferentes se sobrescrevam no mesmo mês selecionado e deixem o comparativo como *Sem comparativo*.
- `parseMlComplementWorkbook` em `js/ui/monthly-report.js` agora pontua e escolhe a linha real de cabeçalho de colunas (`ID do anúncio`, `Visitas únicas`, `Quantidade de vendas`, `Conversão de visitas em vendas`) em vez da linha mesclada de grupo acima dela (`Informações do anúncio`, `Visitas`, `Vendas`).
- Deduplicação de `Visitas únicas` por `ID do anúncio` (o Mercado Livre repete o total de visitas do anúncio em cada linha de variação enquanto divide as vendas por variação), reconhecimento de IDs numéricos do ML sem prefixo `MLB` para contagem de anúncios (`Qtd. de Anúncios`), e suporte a separador de milhar pt-BR sem decimais em `parseNumberFlex` (ex.: `"1.483"` visitas → `1483`).
- Resumo copiado do Relatório Mensal passa a incluir a variação da Taxa de Conversão em pontos percentuais (`p.p.`).
- Teste de regressão adicionado em `tests/test_monthly_ml_conversion.js` e validado via Edge headless com as planilhas reais de outubro e novembro/2026 do Mercado Livre (`node` não instalado no ambiente; não houve validação visual interativa no navegador).

### Adicionado — Precificação em massa (Mercado Livre 2026)

- Nova aba **Precificação em massa** (`#panel-mass-pricing`) no menu lateral sob *Operação comercial*.
- Motor `js/core/mass-pricing-core.js` com a matriz operacional 2026 do Mercado Livre (30 faixas de peso × 8 faixas de preço), cálculo de peso cubado `(Altura × Largura × Comprimento) / 6000` (usando o maior entre real e cubado), resolução sem erro circular entre faixas, cálculo de Preço de Cadastro com desconto promocional (`/ 0,85`, `/ 0,75`, etc.), suporte a multiplicador de reputação para faixas `>= R$ 79` e detecção automática de **zona de salto de faixa** com sugestão e aplicação em um clique do preço de teto (ex.: `R$ 78,99`).
- Leitura nativa do modelo de base de dados Mercado Livre (abas `Anúncios`, `SKUs e Custos`, `Custos - Cliente`, `Dimensões dos Anúncios` e `Tabela_Faixas`), com inferência opcional da faixa de peso pelo frete atual quando `Dimensões dos Anúncios` estiver vazia, além de suporte a planilhas tabulares `.xlsx`/`.xls`/`.csv` e planilha modelo para download.
- Interface `js/ui/mass-pricing-ui.js` com KPIs clicáveis, busca, filtros por status, agrupamento por variação/anúncio/SKU, edição inline de custo/peso/comissão, visualização da tabela 2026 e exportação em Excel (`.xlsx`) preservando IDs (`Código do Anúncio` e `SKU Interno`) como texto.
- Suíte de testes `tests/test_mass_pricing.js` (9 casos executados e aprovados via Edge headless com `vendor/xlsx.full.min.js`, além de validação na planilha real de 498 linhas; `node` não estava instalado no ambiente). Não houve validação visual interativa da tela no navegador nesta entrega.

### Corrigido — Comparação mensal no dashboard

- Meses completos comparam o mês civil anterior, mesmo com durações diferentes.
- A visão mensal parcial compara apenas intervalos equivalentes, desde o dia 1 e com registros originais disponíveis para todas as lojas selecionadas.
- Cards exibem valores anteriores e variações; motivo e intervalo de comparação aparecem na visão geral. ROAS de atribuições diferentes não é comparado.
- Testes de regressão em `test_month_comparison.js` e `test_client_dashboard.js`. Sem alterações de persistência ou versão. 12 scripts de testes selecionados passaram; `test_reports_ui.js` ficou bloqueado por ausência da planilha original `parentskudetail.20261001_20261031.xlsx`. A validação visual no Chromium ficou bloqueada pela política de acesso ao servidor local.

### Documentação — 01/12/2026

- Reorganização do README para descrever o estado atual e a execução do projeto.
- Criação de `AGENTS.md` e `ARCHITECTURE.md` para manutenção, regras e arquitetura.
- Migração integral da documentação histórica do README anterior para este changelog.
- Verificação de 14 testes Node selecionados, todos com código de saída 0 (lista em ARCHITECTURE.md). Nenhum código da aplicação foi alterado; não houve validação visual em navegador nesta entrega.

## Resumo das versões registradas

| Versão ou atualização | Alteração principal |
| --- | --- |
| Sobre 1.19.1 (sem nova versão declarada) | Formato Excel da ABC Mercado Livre; dashboard Analista; Base Shopee com SKU interno e promoções ativas. |
| 1.19.1 | Banco local no menu lateral. |
| 1.19.0 | Identidade escura com referência Orven. |
| 1.18.0 | Workspace monocromático e navegação. |
| 1.17.1 / 1.17.0 | Unificação visual de ferramentas e dashboard inspirado no ContablyTask. |
| 1.16.1 / 1.16.0 | Layout clean, azul ardósia e ajustes de dashboard. |
| 1.15.0 | Layout em tela inteira e importações por loja. |
| 1.14.1 / 1.14.0 | Identidade visual das ferramentas e layout do dashboard. |
| 1.13.0 | Faturamento, histórico e resultados por loja no dashboard. |
| 1.12.2 / 1.12.1 / 1.12.0 | Visualização da base, discount_nominate na oferta relâmpago e base financeira por loja. |
| 1.11.0 | Base independente por loja e agrupamento mensal. |
| 1.10.2 / 1.10.1 / 1.10.0 | Correção de períodos, período personalizado e banco local compactado. |
| 1.9.0 | Guias de arquivos e exportações ABC separadas. |
| 1.8.1 / 1.8.0 | Complemento de Ads e oferta relâmpago Shopee. |
| 1.7.0 | Importações nativas por marketplace. |
| 1.6.1 / 1.6.0 | Exclusão de seller e dashboard por cliente. |
| 1.5.0 | Visões Analista e Geral do dashboard (distintas do módulo de tarefas posterior). |
| 1.4.0 | Dashboard e navegação organizada. |
| 1.3.1 / 1.3.0 | Promoções em lote e rotinas comerciais. |
| 1.2.1 / 1.2.0 — 26/10/2026 | Correções e introdução da Central de planilhas. |
| 1.1.1 — 22/10/2026 | Formatação da Curva ABC. |
| 1.1.0 — 20/10/2026 | Atualizações de precificação e taxas, entre outras melhorias registradas. |
| Histórico anterior | Calculadora, importações, ABC, estoque, perfis, Ads e relatórios. |

## Arquivo histórico integral

A seguir está o conteúdo integral do README anterior, preservado para rastreabilidade, inclusive instruções, testes históricos e descrições de versões. **Não use o arquivo histórico como manual vigente:** partes antigas descrevem localStorage, backups JSON, suporte anterior de TikTok e layouts que foram substituídos. Para o comportamento atual, consulte README.md e ARCHITECTURE.md; em caso de divergência, confirme no código. As afirmações de testes abaixo são registros históricos do projeto, não novas execuções desta entrega.

---

# Curva ABC do Mercado Livre — formato do modelo Alice MELI

As exportações por anúncio e por SKU usam os cabeçalhos, larguras, cabeçalho azul-escuro, bordas cinza e cores A/B/C do modelo fornecido. Incluem total de unidades e faturamento, filtro sem a linha de total e primeira linha congelada. Os downloads por ID e por variação continuam separados. Shopee e TikTok mantêm o padrão anterior.

A coluna Tarifas de envio (BRL) preserva o valor da coluna homônima na fonte quando não há conflito por anúncio/SKU. Campos ausentes ou conflitantes ficam vazios; a linha final mostra a média dos valores disponíveis. Não estima frete nem soma tarifas por pedido. A aba Reposição Full do modelo não faz parte desta alteração de formatação da Curva ABC. Os cálculos e limites ABC existentes são preservados. Teste: `node test_abc_ml_format.js`.

# Dashboard Analista — atualização sobre 1.19.1

Nova aba **Analista** no menu lateral: tarefas, recorrência diária/semanal/mensal, calendário, Kanban, gestão de contas, aprovações, histórico e feedback. Configuração inicial com cinco lojas, oito contas e 40 inspeções semanais previstas. Dados incluídos no banco local e no backup geral. Consulte [ANALISTA.md](ANALISTA.md) para configuração, regras e testes.

# Promoções ativas na Base da Loja Shopee

Carregue o catálogo e uma ou mais planilhas discount_nominate. A prévia usa o preço de desconto nas variações encontradas e o preço de cadastro nas demais. SKUs internos e custos existentes são preservados. Veja [SHOPEE_BASE.md](SHOPEE_BASE.md) para o fluxo completo e os testes.

# Base da Loja Shopee — atualização sobre 1.19.1

Prévia de catálogo, geração de SKU Interno em quatro blocos e manutenção segura por loja. Consulte [SHOPEE_BASE.md](SHOPEE_BASE.md) para uso, preservação de dados e testes.

# Atualização 1.19.1 — Banco local no menu lateral

O painel de espaço utilizado, salvamento, retenção e backup de emergência fica no rodapé do menu lateral, recolhido por padrão. Os alertas de armazenamento continuam visíveis quando necessário.

# Atualização 1.19.0 — Painel escuro com referência Orven

O painel segue a composição da referência AI CFO Platform: menu lateral com seleção de cliente, cartões no topo, barras de faturamento e tabela de resultados abaixo. O cartão de cobertura indica quantas lojas têm vendas e Ads completos para o período. A participação de cada loja, o calendário, os relatórios recentes e a análise detalhada continuam disponíveis. As ferramentas usam a mesma identidade escura. Verde, amarelo e vermelho são reservados para estados, variações e alertas.

# Atualização 1.18.0 — Espaço de trabalho monocromático

A navegação agora fica no topo, organizada por área de trabalho, com o cliente ativo no cabeçalho. No painel, os quatro indicadores aparecem em uma faixa, seguidos pelo faturamento e pelos relatórios. O calendário e os registros recentes continuam filtrados por cliente e loja. Nas ferramentas, o novo visual usa títulos, abas, etapas e cartões com a mesma hierarquia.

Branco, preto e cinza são usados na interface. Verde, amarelo e vermelho indicam estados, desempenho e alertas. As regras, os dados locais e os modelos de planilha permanecem compatíveis com a versão anterior.

# Atualização 1.17.1 — Visual unificado das ferramentas

Curva ABC, Estoque, Relatórios, Planejador de Ads, Base da loja, Central de planilhas, Rotinas comerciais, Oferta Relâmpago, Calculadora e Configurações seguem os cabeçalhos e cartões do dashboard. O contexto da loja aparece no mesmo lugar nas ferramentas que usam uma loja ativa. Estoque separa arquivos, filtros e resultados; Relatórios separa preparação e conferência; Oferta Relâmpago separa a seleção dos produtos do ajuste de preços. Nenhum formato de planilha ou regra de cálculo foi alterado.

# Atualização 1.17.0 — Dashboard inspirado no ContablyTask

A interface usa menu lateral claro com ícones, seletor de cliente no topo e quatro cartões de indicadores. O painel principal mostra resultados por loja, participação no faturamento e evolução pelos períodos salvos. À direita, o calendário marca a data final de cobertura dos relatórios e a lista de recentes mostra os últimos registros salvos nesse cliente ou loja. As marcações do calendário abrem a lista de períodos da data; os itens da lista e os relatórios recentes aplicam o período no painel.

# Atualização 1.16.1 — Layout da prévia clean

A seleção do cliente fica na faixa de contexto e o menu lateral usa rótulos simples. O Início tem quatro indicadores compactos, uma linha de evolução do faturamento a partir dos períodos salvos, participação das lojas e tabela de resultados. A Base da loja tem ação de importação no cabeçalho, abas sublinhadas e busca no cabeçalho da tabela. A paleta azul ardósia e grafite foi mantida.

# Atualização 1.16.0 — Azul ardósia e dashboard mais limpo

Os filtros de loja e período ficam acima dos quatro indicadores. O histórico e a participação das lojas dividem uma linha, e a tabela de resultados por loja ocupa toda a largura abaixo. A interface usa azul ardósia para ações, grafite para textos de apoio e superfícies claras em todas as ferramentas.

# Atualização 1.15.0 — Tela inteira e importações por loja

O dashboard ocupa toda a janela, e as ferramentas usam a mesma estrutura visual. Abra Base da loja → Importações para revisar arquivos da Shopee ou do Mercado Livre antes de aplicar mudanças.

# Atualização 1.14.1 — Identidade visual das ferramentas

Corrige o contraste da tabela de resultados e organiza a calculadora em cartões claros, com o preço sugerido em destaque. Análise, catálogo, preços e promoções usam a paleta do dashboard. Em Rotinas comerciais, o upload e as regras de um lote ficam lado a lado em telas largas e empilhados em telas estreitas.

# Atualização 1.14.0 — Layout do dashboard

A composição segue a referência visual enviada: moldura clara, navegação lateral com seletor de cliente, três blocos de resumo no topo, histórico e atalhos no meio, e resultados por loja, participação e filtros na última faixa. Os tons verde-escuro e verde-lima seguem a referência. As barras de Ads aparecem abaixo do eixo para distinguir as séries; o investimento é exibido em reais como valor positivo.

# Atualização 1.13.0 — Dashboard

O faturamento ganhou destaque no resumo do cliente. O gráfico de faturamento e Ads permite abrir os períodos salvos para a loja ou consolidação selecionada. Períodos podem ter coberturas diferentes; dados parciais ficam identificados. A tabela de lojas reúne os indicadores e permite consultar as fontes por linha. A participação das lojas e as visões Analista/Geral continuam disponíveis.

# Atualização 1.12.2 — Visualização da base da loja

A base tem três áreas: **Anúncios**, **Custos e despesas** e **Preços em lote**. Em Anúncios, use a busca por nome, SKU ou ID, escolha as colunas e clique em Editar para abrir o formulário. Custos e despesas são apresentados automaticamente quando o modelo financeiro é carregado. Aplique as edições e clique em **Salvar base nesta loja** para guardar as mudanças.

# Atualização 1.12.1 — Oferta relâmpago Shopee

O planejador também aceita arquivos discount_nominate com preço original e preço de desconto. Quando o arquivo inclui IDs de variação, o cruzamento usa produto e variação. Confirme se os preços de referência estão vigentes antes de exportar.

# Atualização 1.12.0 — Base financeira por loja

Carregue a aba **Anúncios** dos modelos Shopee ou Mercado Livre. Custos são vinculados por SKU interno; lucro e margem são recalculados. Custos ausentes/duplicados deixam o resultado pendente. Não atualiza regras oficiais de taxas: utiliza o modelo importado.

Em **Custos e despesas**, os dados importados aparecem automaticamente. Edite os percentuais ou busque e edite um custo por SKU, aplique e salve. Na grade, taxas percentuais são decimais: 0,14 significa 14%. O frete Shopee usa o peso fixo 1 do modelo. Mercado Livre mantém os valores de tarifa e envio por anúncio.

**Alterar preços em bloco** aceita vários SKUs internos, valor fixo, percentual ou acréscimo/redução em reais. Gere a prévia, desmarque exceções e aplique. Preços de venda e cadastro são independentes. Alterações são locais e precisam ser salvas; nada é enviado ao marketplace.

A exportação cria Anúncios, Configuração, SKUs e Custos e a tabela de frete Shopee, com fórmulas financeiras. Não replica abas históricas, estilos ou scripts do Google Sheets. Scripts de atualização e demonstrativos financeiros permanecem pendentes. Mantenha os arquivos originais.

Validação: testes automatizados e DOM simulado; sem verificação visual em navegador nesta versão.

## Atualização 1.11.0 — Base da loja e agrupamento mensal

### Base independente
No dashboard, use Criar ou carregar base da loja (também disponível no menu Base da loja). Selecione a loja pelo fluxo do dashboard. É possível criar uma base em branco com ID do produto, nome, ID de variação e SKU, adicionar/editar registros e salvar; ou carregar um único XLSX/XLS/CSV/TSV, escolher aba e cabeçalho, revisar e salvar. Não exige segundo arquivo nem comparação. Colunas de ID ou SKU precisam ser reconhecidas. As demais colunas e valores da aba são mantidos; fórmulas e formatação original não são preservadas. IDs numéricos sem precisão ou em notação científica são rejeitados.

Há uma base atual por loja. Salvar sobre uma base existente pede confirmação. É possível reabrir e exportar Excel. O cadastro não preenche automaticamente vendas/Ads: esses dados seguem no fluxo de Relatórios. A base fica compactada no IndexedDB e incluída nos backups; exclusão do seller remove somente as bases vinculadas às suas lojas. Troca de loja/fechamento avisa sobre edição não salva. Para comparar dois arquivos, a Central de planilhas continua disponível.

### Regra mensal solicitada
Intervalos com mais de 20 dias corridos (contagem inclusiva) dentro do mesmo mês aparecem no grupo do mês completo do dashboard. Exemplo: 01/10–21/10 aparece junto de 01/10–31/10. Intervalos de exatamente 20 dias ou menos e os que atravessam meses mantêm o grupo das datas exatas.

As datas efetivas dos dados são preservadas no banco e mostradas nos cards. O filtro informa cobertura parcial. Não há preenchimento de dias ausentes, extrapolação de faturamento ou soma de sobreposições. Se houver várias importações da mesma loja no grupo mensal, usa-se a de maior cobertura, e a mais recente em caso de empate; mês completo tem prioridade sobre parcial. Cada loja entra uma única vez na soma. Os outros registros continuam preservados como fonte no banco, mas não geram novos períodos mensais no filtro. Comparações automáticas de meses parciais ficam indisponíveis para evitar média diária calculada com duração incorreta; use Relatórios com intervalos reais iguais para comparar.

48 testes automatizados aprovados: criação/importação única, edição, persistência, reabertura, exportação, backup, exclusão isolada, limites de 20/21 dias, mês único, cobertura e não duplicação. Interface em DOM simulado; sem validação visual em navegador real.

## Atualização 1.10.2 — Ajustar períodos salvos no dashboard

O filtro mantém intervalos reais distintos: 01/10–31/10 e 02/10–31/10 não são automaticamente equivalentes. Agora identifica mês completo ou personalizado e avisa quando há intervalos diferentes no mesmo mês.

Para corrigir um intervalo salvo a partir da primeira/última venda, use **Ajustar período salvo** no dashboard:
1. Escolha o registro da loja (por exemplo, Mercado Livre 02/10 a 31/10).
2. Escolha o mesmo mês de referência.
3. Confirme na origem que os dias acrescentados não tiveram vendas, pedidos, unidades, gasto nem receita atribuída de Ads, e que os valores já salvos correspondem ao total mensal.
4. Confirme a correção. O registro muda para o mês completo, mantendo todos os valores, sem soma, duplicação ou estimativa. A seleção do dashboard passa ao mês completo e pode reunir as lojas que agora usam exatamente o mesmo período.

A operação é transacional no banco local, mantém a origem da correção no registro e atualiza referências de comparação da mesma loja que apontavam para o intervalo corrigido. Não altera outros clientes/lojas. Se a loja já tiver um resultado para o mês completo, a correção é bloqueada; não sobrescreve nem soma os registros. Só permite ampliar dentro do mesmo mês. Se houve movimento nos dias faltantes, importe novamente o período completo, pois a correção não recupera valores ausentes.

46 testes automatizados aprovados, incluindo consolidação após ajuste, valores preservados, ausência de duplicação, confirmação, colisão, referências, falha de transação, isolamento e interface com DOM simulado. Sem conferência visual em navegador real.

## Atualização 1.10.1 — Período personalizado e dias sem vendas

Em Relatórios de resultados, a opção Personalizado permite escolher datas inicial e final. Alterar manualmente a data final também seleciona Personalizado. A sugestão de comparação anterior usa um intervalo imediatamente anterior de mesma duração, inclusive em mudanças de mês/ano bissexto. Os períodos podem ser revistos nos campos anteriores antes de gerar.

O relatório Mercado Livre por transação informa as datas das vendas que ocorreram, não necessariamente os limites da exportação. Por isso, a primeira venda no dia 2 (ou a ausência de vendas no último dia) não bloqueia mais o mês inteiro. A abrangência da exportação deve ser confirmada na caixa de conferência do arquivo. As linhas são filtradas pelas datas selecionadas; não são criadas transações ou receitas fictícias para dias sem venda. A distinção aparece nos critérios do relatório.

Datas personalizadas não são substituídas automaticamente ao carregar arquivo ou mudar a aba. Para permitir reconhecimento automático das datas, escolha outra opção de período antes do upload. Relatórios transacionais de um único mês sugerem esse mês completo.

Relatórios com período declarado continuam respeitando a cobertura da fonte. Ads agregado (por exemplo, Product Ads mensal) exige o intervalo integral do arquivo; não é dividido entre semanas ou dias. Resumos diários GMV Max continuam validando dias ausentes e valores inválidos, pois ausência de linha nesses arquivos não comprova gasto zero.

44 testes automatizados aprovados, incluindo arquivo real de vendas do Mercado Livre sem transações nos extremos do mês, escolha personalizada preservada no upload, comparação anterior, datas inválidas, bissextos e proteção do Ads mensal. Interface testada com DOM simulado; sem validação visual em navegador real.

## Atualização 1.10.0 — Banco local compactado

### Instalação e migração
Antes de trocar a versão, baixe um backup na versão atual. Feche as outras abas do programa. Substitua os arquivos na mesma pasta/endereço e use o mesmo navegador/perfil para que a nova versão encontre o armazenamento existente. Não abra uma cópia em outra origem esperando que ela encontre automaticamente os dados; nesse caso restaure o backup.

O banco local usa IndexedDB do navegador, sem servidor ou banco externo. Na primeira abertura, os cadastros, catálogo, fornecedores, histórico, correspondências, análises e resultados são copiados para o banco em uma transação, compactados com DEFLATE e relidos para conferência. O armazenamento antigo é liberado somente depois dessa conferência. Preferências pequenas de navegação continuam no armazenamento tradicional. Dados corrompidos ou divergentes interrompem a abertura; não são silenciosamente substituídos por uma base vazia.

### Espaço e salvamento
Abra Banco local e espaço utilizado, no topo. O painel informa tamanho compactado e equivalente JSON, uso/cota estimados pelo navegador, retenção, nova tentativa de salvamento e backup de emergência. O banco guarda os dados necessários às ferramentas e análises; os arquivos Excel originais não são arquivados pelo programa. A compactação é sem perda de informações. Gravações idênticas são ignoradas e atualizações pendentes da mesma coleção são agrupadas.

O salvamento é assíncrono: aguarde o status Salvo no banco local antes de fechar. Há aviso ao sair com pendências e a troca de conta espera a gravação terminar. Falhas mantêm o conteúdo pendente na sessão, oferecem nova tentativa e permitem backup de emergência sem esperar a gravação. Fechamento forçado do navegador/sistema pode perder alterações ainda pendentes. As transações de restauração/exclusão confirmam antes de atualizar a interface.

Edição concorrente é impedida por Web Locks quando disponíveis. Há também revisão transacional e notificação entre abas para impedir que uma base desatualizada sobrescreva o banco. Continue em apenas uma aba. A retenção pode ser solicitada ao navegador, mas não substitui backup: apagar dados do site, mudar de perfil/origem ou políticas do navegador pode remover os dados.

### Backups
Os novos backups são ZIP com backup.json compactado e preservam a estrutura dos backups anteriores. A restauração aceita ZIP e JSON legado. Para emergência, o backup inclui o conteúdo da sessão mesmo se o banco não conseguiu gravar. Armazene backups fora do navegador.

### Validação
42 testes automatizados aprovados (incluindo adaptador IndexedDB simulado). Migração, conferência, corrupção, quota, reabertura, coalescência, transações, concorrência, recuperação, bootstrap e backups ZIP/JSON foram testados. Em um conjunto sintético repetitivo de 768908 bytes, o registro compactado ocupou 49391 bytes (cerca de 93.6% menos); a economia varia conforme a base. Os módulos anteriores de análises, exportação e Oferta Relâmpago seguem incluídos.

Não houve teste em navegador real nesta atualização. Recomenda-se conferir cadastros e análises após migrar e manter o backup anterior até essa conferência.

## Atualização 1.9.0 — Arquivos necessários e exportação ABC separada

As orientações dos arquivos de Vendas e Ads ficam ao lado de cada upload e mudam com o marketplace selecionado. A Curva ABC também informa a fonte indicada e a disponibilidade de variações. Comparação mensal, comparação entre lojas e reposição orientam o uso do arquivo ABC por ID.

Na Curva ABC há dois downloads independentes:
- **Baixar ABC por ID** → curva_abc_por_id_DATA.xlsx, com a aba Curva ABC ID (sem a aba das variações).
- **Baixar ABC com variações** → curva_abc_variacoes_DATA.xlsx, com a aba Curva ABC (sem a aba por ID), incluindo as variações sem vendas presentes na fonte.

Os dois arquivos mantêm Resumo, Conferência e Inconsistências para auditoria, além da formatação já aprovada (fontes, tabelas, cores ABC, alinhamento e números). Se a origem não tiver detalhes de variação, o segundo download informa essa ausência. Não são criadas variações fictícias. Comparadores continuam aceitando arquivos antigos com a aba Curva ABC ID e os novos arquivos separados por ID.

Validação: 38 testes automatizados aprovados, incluindo separação de abas, comparação por ID, serialização com estilos, base real com 160 IDs e 1042 variações, inclusive sem vendas, e guias por marketplace. Interface não verificada visualmente em navegador.

## Atualização 1.8.1 — Complementar Ads e preservar dados salvos

Em Relatórios de resultados, use “Atualizar dados já salvos”:
- Para acrescentar o Ads depois, selecione a mesma loja e datas, marque Usar vendas já salvas e carregue o arquivo de Ads. No TikTok é Campaign overview data; Key metrics contém as vendas, pedidos e unidades, mas não o investimento de publicidade.
- Ao gerar vendas sem novo arquivo de Ads, a opção Manter Ads já salvo vem marcada. O reaproveitamento exige a mesma loja, cliente e período exato. Para remover os indicadores, desmarque a opção e gere sem arquivo de Ads.
- A tela informa se vendas/Ads vieram de arquivo novo ou do consolidado. O card da loja identifica Ads ausente. Dados recuperados são resumos; as linhas originais não ficam disponíveis nesta sessão. Cliques/impressões ausentes em registros antigos continuam indisponíveis.

Correção do fluxo anterior: gerar novamente só as vendas podia substituir o resultado completo por outro sem Ads. Agora é possível complementar Ads em outra sessão e preservar os indicadores na reimportação de vendas. Não é possível reconstruir investimento ausente a partir de Key metrics: importe Campaign overview para preencher os dados.

Teste com arquivos reais, interface em DOM simulado e persistência: faturamento 1898.38, pedidos 47, unidades 51, investimento 200.20, receita GMV Max diária 1013.08. A linha de total do Ads informa 1013.09; a diferença de 0.01 vem da soma dos valores diários exportados. Testados recarga, Ads posterior, preservação, remoção explícita e isolamento por loja/período. Sem validação visual em navegador.

## Atualização 1.8.0 — Planejador de Oferta Relâmpago Shopee

Abra **Oferta Relâmpago** no menu de ferramentas ou pelo atalho do dashboard, com uma loja Shopee aplicada.

1. Carregue parentskudetail e selecione juntas uma ou várias planilhas de promoções da mesma loja.
2. Gere até 15 comprovados e 5 testes. O mínimo de visitantes começa em 30 e pode ser alterado. Comprovados usam ranking relativo de faturamento pago (45%), pedidos de produto (35%) e conversão pedidos/visitantes (20%); testes usam visitantes (65%) e adições ao carrinho (35%) entre os demais. A ABC por faturamento aparece para apoiar a revisão. Pedidos por produto não são pedidos únicos da loja.
3. Revise a seleção de no máximo 20 produtos; é possível substituir sugestões. Alterações na seleção ou no mínimo de visitantes refazem os ajustes de preços.
4. Confira variações e promoções. A união usa ID do produto + nome normalizado da variação. Nomes ambíguos deixam o ID pendente, sem adivinhação. Variações sem preço ficam excluídas até serem preenchidas e incluídas manualmente. Preços idênticos de diferentes arquivos são consolidados; preços diferentes exigem escolha e confirmação de revisão.
5. O ajuste padrão reduz R$ 0,01 do preço promocional. É possível definir preço final, redução adicional em reais ou desconto total sobre o preço original, em lote ou individualmente. Valores são calculados em centavos. A exportação exige preço positivo, inferior ao promocional e desconto total de pelo menos 1% sobre o original. Estoque continua manual na Shopee.
6. Confirme loja, preços vigentes e seleção e exporte. O arquivo tem a aba Sheet e exatamente ID do produto, ID de variação e Preço de desconto; IDs são texto, preços numéricos com duas casas. Não é feito upload automático na Shopee. Preços ausentes, conflitos não revisados e pares de IDs duplicados bloqueiam as variações incluídas.

O planejamento fica nesta sessão. Exporte antes de recarregar; ao trocar de loja há aviso e o contexto é recarregado. O relatório de promoções contém um ranking do período e pode omitir produtos/variações. Usamos apenas a aba Produto Pago para preços; não somamos suas vendas com a aba Pedido Feito. Confirme se os preços ainda estão vigentes.

Testes desta atualização: base real com 160 produtos e 1042 variações; promoção real com 20 linhas de preços. **Os IDs desses dois arquivos não coincidem**, portanto o teste real comprovou a seleção e a sinalização da ausência de correspondências; a união de preços e a exportação foram testadas com dados controlados, incluindo múltiplos arquivos e conflitos. O cabeçalho de saída foi comparado ao modelo Shopee fornecido. Testes de interface usam DOM simulado, sem validação visual em navegador ou envio à Shopee.

## Atualização 1.7.0 — Importações por marketplace

Reconhecimento dos arquivos originais de Shopee, Mercado Livre e TikTok Shop para vendas e Ads. Consulte “Quais arquivos enviar em cada marketplace?” em Relatórios de resultados. Mantenha os arquivos originais e confira a loja selecionada.

- Shopee: parentskudetail com vendas pagas e totais dos anúncios; CSV Dados Gerais de Anúncios com Despesas e GMV. Pedidos únicos e ticket não são inferidos de relatórios por produto. Não some as outras abas do parentskudetail.
- Mercado Livre: Vendas BR por transação, com receita dos produtos e Data de venda; totais de pacotes sem anúncio ficam fora da soma. O filtro de status continua visível e pode alterar o faturamento conforme cancelamentos/devoluções. Product Ads usa Investimento e Receita (moeda local), incluindo receitas diretas e indiretas. Só é aceito o período agregado completo do arquivo de Ads.
- TikTok: Key metrics diário e Campaign overview data diário do GMV Max. Total final não é somado novamente; moeda BRL, datas e cobertura diária são validadas. Receita diária pode diferir em centavos do total publicado por arredondamento. Custo representa as campanhas exportadas: inclua todas as campanhas da loja. Product data não é aceito como investimento completo.
- ROI GMV Max identificado no relatório e no painel, com receita paga e orgânica. ROAS consolidado de bases de atribuição diferentes fica indisponível; TACOS continua calculado com investimento/faturamento quando as bases estão completas.
- Reimportação da mesma loja/período substitui o snapshot anterior. Não há banco de dados externo.

Validação: arquivos reais fornecidos pelo usuário, testes de leitura, fluxo de interface com DOM simulado, exportação e persistência. A interface não foi validada visualmente em navegador nesta atualização. Os arquivos originais de teste não estão incluídos no pacote; para os testes native, configure MARKETPLACE_FIXTURES apontando para a pasta desses arquivos.

## Atualização 1.6.1 — Exclusão de seller

Em Configurações, selecione o cliente do cadastro e clique em **Excluir seller inteiro**. A confirmação mostra o impacto. A exclusão remove todas as lojas do seller, análises, rascunhos, resultados e associações de produtos vinculados. O catálogo geral, fornecedores e outros sellers são preservados. Faça um backup antes de excluir se precisar recuperar os dados.

# Atualização 1.6.0 — Dashboard por cliente

Extraia a pasta inteira e abra `index.html`. Use o backup da versão anterior em **Configurações → Restaurar backup** para trazer os cadastros caso eles não apareçam no novo caminho do arquivo.

## Visual aprovado

Fundo branco puro, títulos pretos, detalhes em cinza claro e botões em laranja terroso. Variações dos indicadores usam verde/vermelho; investimento usa amarelo para indicar movimento de gasto, sem afirmar que gastar mais é necessariamente ruim. Valores sem comparação ficam neutros.

## Cliente no canto superior direito

O menu compacto escolhe o cliente da área de trabalho. O dashboard mostra somente lojas cadastradas para esse cliente. Cadastro e edição ficam em Configurações, separados do seletor de trabalho. Clientes/lojas existentes não são recriados nem apagados.

**Todas as lojas** mostra o consolidado. O filtro de loja restringe os indicadores e os resultados detalhados. A pizza continua mostrando a participação entre todas as lojas do cliente no mesmo período e destaca a loja filtrada; a legenda pode ser usada para filtrar. O gráfico não mede rentabilidade.

## Como preencher o painel

1. Cadastre/importe seus clientes e lojas em Configurações.
2. Selecione o cliente no menu superior.
3. Clique em **Importar dados** e escolha a loja de origem. O programa abre Relatórios com essa loja aplicada.
4. Confira conta, marketplace, colunas e período. Importe vendas e publicidade; inclua período anterior se deseja comparar. Gere o relatório.
5. Repita para as outras lojas, sempre usando o mesmo intervalo.
6. No dashboard escolha o período salvo. Cada loja entra uma única vez no consolidado.

Resultados de **Resumo semanal** também entram no painel ao serem gerados para a loja aplicada, com nome da conta correspondente. Relatórios detalhados têm prioridade sobre resumos semanais para a mesma loja e intervalo. A Curva ABC não é convertida automaticamente em fonte consolidada: seu período pode ser texto livre e ela não fornece todos os indicadores.

## Dados, comparação e cobertura

- Resultados ficam salvos localmente por ID da loja e período exato, inclusive ao trocar de loja ou recarregar. O backup agora inclui esses resultados e resumos de produtos. As planilhas originais completas não são anexadas ao armazenamento.
- Uma nova análise detalhada para a mesma loja/período substitui aquele registro. Não há soma de importações repetidas nem mistura de intervalos sobrepostos.
- ROAS = soma da receita atribuída / soma do investimento. TACOS = soma do investimento / soma do faturamento. Não se faz média de ROAS ou percentuais das lojas.
- Faltando vendas, o faturamento conhecido aparece como parcial. Lojas ausentes não viram zero. A pizza usa o faturamento informado e indica cobertura parcial.
- Faltando Ads, o investimento conhecido é parcial e ROAS/TACOS consolidados ficam indisponíveis. Denominadores zero também não geram divisão inválida.
- Analista e Geral continuam disponíveis. O comparativo Analista exige os mesmos conjuntos de lojas e intervalos atual/anterior completos em vendas. Períodos anteriores incompatíveis entre lojas são sinalizados.
- Produtos de lojas diferentes não são associados por coincidência de ID ou SKU. No consolidado, a identificação inclui a loja. Se uma fonte não tem produtos detalhados, a comparação de produtos fica indisponível para o conjunto, mantendo indicadores gerais.
- As ferramentas que alteram/analisam uma loja exibem claramente **Loja usada nesta ferramenta**. Ao sair do consolidado para uma ferramenta, escolha a loja de destino. Configurações nunca são aplicadas a várias lojas de uma vez.
- O histórico de Curvas ABC em Geral lista o cliente; retomar uma curva aplica a loja proprietária. Pendências da sessão continuam identificadas como da loja aplicada.

As datas e janelas de atribuição de Ads podem diferir entre marketplaces; confira as fontes antes de interpretar os totais. Nada é sincronizado automaticamente. Não há banco dedicado ou dependência nova.

## Limites do armazenamento local

Se o navegador estiver cheio ou bloquear armazenamento, o app avisa que o consolidado não foi salvo. O resultado pode aparecer apenas na sessão; baixe o relatório antes de sair. Esses resultados temporários não entram no backup até serem salvos. Backups antigos sem a nova chave mantêm o comportamento anterior de mesclar configurações existentes.

## Verificação

Testes cobrem consolidação ponderada, cobertura parcial, zero, igualdade de períodos, isolamento por cliente, fontes de produtos, substituição sem dupla contagem, persistência/recarregamento, prioridade de fontes, falha de quota, restauração e navegação do controlador. Regressões das ferramentas existentes e inclusão dos resultados no backup verificadas. A renderização em navegador real não foi validada nesta execução; o ambiente bloqueou a inspeção nas execuções anteriores.

---

# Atualização 1.5.0 — Dashboard Analista e Geral

Extraia a pasta inteira e abra `index.html`.

## Duas visões no dashboard

**Analista** é a visão inicial. **Geral** mantém os indicadores, atalhos, pendências e análises salvas da operação. A última visão escolhida é lembrada neste navegador. As ferramentas continuam disponíveis no mesmo menu.

### Como preparar a análise

1. Selecione cliente e loja no topo.
2. Em **Dashboard → Analista**, clique em **Preparar comparativo**. O programa abre Relatórios e ativa o período anterior.
3. Envie vendas da mesma loja nos períodos atual e anterior. Informe os intervalos, confira colunas, loja e nível dos dados e confirme os arquivos. Inclua publicidade de cada período quando disponível.
4. Gere o relatório e clique em **Ver no dashboard Analista**. A análise é preenchida automaticamente. Se o relatório estiver associado a outra conta/marketplace ou não tiver período anterior, a visão mostra a orientação correspondente.
5. Consulte indicadores, variações, produtos, concentração e critérios. Exporte o Excel ou copie o resumo.

### O que o Analista entrega

- Faturamento, pedidos, unidades, ticket médio, investimento em Ads, ROAS e TACOS: atual, anterior, diferença e variação relativa. TACOS tem diferença em pontos percentuais, além da variação relativa percentual.
- Média diária de faturamento para comparar períodos com durações diferentes.
- Produtos que mais contribuíram para aumentos e reduções, com valores e participação no respectivo sentido. Um aumento que compensa uma queda não é contado como se ambos explicassem a mesma proporção da variação líquida.
- Variação total da conta conciliada com variação identificada e saldo sem associação. Nenhum saldo é atribuído por suposição.
- Filtros de aumentos, reduções, início/fim de vendas e registros sem correspondência; busca e paginação de 50 produtos.
- Concentração nos até cinco maiores produtos, quando as fontes detalhadas conciliam com o faturamento.
- Exportação dos indicadores, todos os produtos, conciliação, concentração, fontes e critérios. A busca e o filtro não limitam a exportação. IDs são texto, valores e percentuais são números.

### Critérios importantes

Produtos são associados por ID exato; sem ID, por SKU exato. ID de um arquivo não é confundido com SKU de outro. Títulos não são usados para inferir correspondência. Dados sem identificação não são associados.

Por padrão, um produto ausente de um arquivo tem valor desconhecido, e não zero. O usuário pode confirmar que os dois arquivos representam o catálogo completo para adotar ausência como zero. A confirmação fica registrada na saída. “Começou / parou de vender” exige zero explícito ou essa confirmação e não comprova criação/exclusão de anúncio.

ROAS = receita atribuída / investimento. TACOS = investimento / faturamento. Sem dados ou denominador zero, o indicador permanece indisponível. Publicidade não é somada ao faturamento. Ausência de Ads não vira investimento zero. A participação de uma redução é calculada sobre a soma das reduções identificadas, e a de um aumento sobre a soma dos aumentos identificados.

Arquivos de totais diários permitem comparar a conta, mas não identificar produtos. A análise destaca movimentos observados; não afirma causas de queda nem inventa tráfego/conversão ausentes. Períodos com durações diferentes geram aviso.

As análises de Relatórios e Analista ficam nesta sessão, sem banco dedicado ou dependência nova. Exporte antes de recarregar/trocar de loja. Curvas ABC previamente salvas continuam disponíveis em Geral.

## Verificação

Testes de cálculos, conciliação, compensação entre aumentos/reduções, zero/ausência, namespace de IDs/SKUs, concentração, exportação e reabertura real do Excel; controlador das duas visões, preferências, filtros, cópia, invalidação e isolamento por loja. Regressões dos módulos anteriores também verificadas. A inspeção visual no navegador continua sem validação neste ambiente, que bloqueou o Chromium nas verificações anteriores.

---

# Atualização 1.4.0 — Dashboard e navegação organizada

Extraia a pasta inteira e abra `index.html`.

## Dashboard

- Contexto com loja ativa, período da fonte selecionada e última importação válida desta sessão.
- Faturamento, investimento em Ads, ROAS e TACOS de um relatório de resultados ou resumo semanal. Na Curva ABC, somente faturamento fica disponível. Indicadores nunca misturam fontes ou períodos.
- Seletor de fonte para conferir análises da sessão e curvas salvas. Conta/marketplace informados em relatórios precisam corresponder à loja ativa; análises incompatíveis são omitidas. Confira a loja de origem dos arquivos: não existe validação automática contra o marketplace.
- Estados sem dados usam traços e orientações. Zero é exibido como zero; divisões por zero continuam indisponíveis. Os dados do botão de exemplo da Curva ABC não entram nos indicadores e ficam identificados no histórico.
- Atalhos para importar vendas, atualizar base, planejar promoções em lote e preparar relatórios.
- Pendências da Central, tabela de custos, promoções e validação de anúncios. Cada revisão tem contagem e origem próprias, sem somar possíveis produtos repetidos. Uma ferramenta não analisada não aparece como livre de problemas. Ao limpar ou invalidar uma revisão, seus alertas são removidos.
- Análises ABC recentes, com opção de retomar, excluir e abrir histórico anterior.

## Organização

Menu dividido em Análises, Catálogo, Preços e promoções e Preferências. Layout com cartões de indicadores, ações e revisão em colunas adaptáveis. Em telas pequenas, a navegação horizontal permanece acessível e as seções se reorganizam.

Dados de relatórios, revisões e importações do dashboard ficam somente na sessão. Ao recarregar, os indicadores podem usar as curvas já salvas; nenhuma taxa é atualizada nem há sincronização em tempo real. A formatação aprovada da Curva ABC e os recursos anteriores permanecem disponíveis. Não há banco de dados ou dependência nova.

## Verificação

Testes do controlador do dashboard cobrem fontes, conta/marketplace, zero/ausência, invalidação, pendências, importações, curva salva e exclusão dos exemplos. Regressões dos módulos anteriores, IDs e referências locais também verificadas. A inspeção visual não pôde ser feita: Chromium bloqueado pelo ambiente e arquivo local recusado pelo navegador de inspeção.

---

# Atualização 1.3.1 — Promoções em lote e padrão visual

Abra `index.html` após extrair a pasta inteira.

## Planejador de promoções

Em **Rotinas comerciais → Promoções**, **Importar planilha** é o fluxo principal. **Simulação rápida** mantém o cálculo individual.

1. Envie XLSX, XLS, CSV ou TSV (até 50 MB). Escolha a aba e a linha do cabeçalho. O modelo de atualização em massa da Shopee usa o cabeçalho da linha 3 e ignora as instruções até a linha 6.
2. Confira SKU, preço atual e custo unitário. Nome, ID do produto e ID da variação são opcionais. Registros continuam separados mesmo se compartilharem SKU.
3. Informe taxas percentuais, tarifa fixa por unidade, margem mínima e desconto padrão. Percentuais são pontos: 20 = 20%. O custo deve incluir as despesas por unidade pertinentes. Taxas e tarifas por faixa são manuais e devem corresponder ao preço da oferta.
4. Revise os produtos. Edite desconto diretamente ou abra **Ajustar condições** para modificar preço, custo, taxas, tarifa e margem mínima de um produto. Ao sair do campo, o resultado é recalculado. Campos de origem não são alterados.
5. Use busca, filtro por situação e paginação para conferir. Os produtos válidos começam selecionados, inclusive os abaixo da margem; desmarque as ofertas que não deseja. Pendentes não podem ser selecionados enquanto os dados estiverem inválidos. Um pendente corrigido passa a ser selecionado.
6. Baixe **Ofertas** selecionadas, **Revisão completa** com todos os produtos, **Pendências** e **Critérios**. Busca/filtro não limitam o download. Os IDs são texto e os valores monetários são números. Verde = dentro da margem, vermelho = abaixo, amarelo = pendente.

Preço promocional arredondado a centavos. Preço mínimo arredondado para cima para respeitar a margem. Lucro = oferta × (1 − taxas/100) − custo − tarifa unitária. Desconto máximo é limitado a zero quando nem o preço atual atende à margem. Essa situação aparece como abaixo da margem.

A ferramenta gera planejamento. Não publica ofertas e o arquivo não é um modelo de importação oficial de marketplace. Sem banco de dados ou dependências novas. Dados e ajustes não são salvos ao fechar, trocar de loja, rotina ou modo de planejamento; baixe antes de sair.

## Organização visual

As seis rotinas agora usam abas, títulos de tarefa, cartões de importação, configuração de colunas, etapas e barra de exportação no mesmo padrão da Central. A grade se adapta a telas pequenas; tabelas mantêm rolagem própria para leitura das colunas. A navegação por abas aceita teclado.

## Verificação

Testes dos cálculos em lote, arredondamento na margem, campos ausentes, custo zero, regras individuais, seleção, filtros, exportação/reabertura real do XLSX, IDs de texto e regressões das outras rotinas. O ambiente bloqueou o Chromium e a sessão de inspeção visual; a aparência no navegador não foi verificada nesta execução.

---

# Atualização 1.3.0 — Rotinas comerciais

Abra `index.html` após extrair a pasta inteira. Continua sem instalação, servidor ou banco dedicado. Os novos arquivos de trabalho ficam somente na sessão; exporte antes de trocar de loja ou fechar a página.

## Novas ferramentas

Em **Rotinas comerciais**, escolha uma das seis tarefas. Arquivos XLSX, XLS, CSV ou TSV até 50 MB. Selecione aba, cabeçalho e confira cada coluna. Revise o resultado paginado antes de baixar o Excel completo. A busca filtra apenas a prévia, não o download.

- **Promoções:** calcula preço da oferta, lucro, margem, preço mínimo e desconto máximo a partir de custo, taxa percentual, tarifa por unidade e margem mínima. As taxas são explícitas e manuais. Para tarifas com faixas, informe o valor aplicável ao preço da oferta e recalcule. Não consulta campanhas ou tarifas online.
- **Custos por SKU:** cruza SKU exato após remover espaços externos e ignorar caixa. Atualiza somente o custo escolhido e as alterações selecionadas. SKUs ambíguos na tabela de custos, valores inválidos e ausentes ficam em Pendências. Zero é aceito se informado. O mesmo SKU pode existir em vários anúncios da base. Não recalcula lucro. Base com fórmulas exige autorização de cópia somente de valores, e resultados salvos no arquivo de origem.
- **Rentabilidade:** lucro estimado = faturamento × (1 − taxas) − unidades × (custo unitário + tarifa unitária). Margem = lucro / faturamento. Inclua despesas e impostos no percentual/custo apropriado. Linhas inválidas não viram zero. Cada linha precisa representar vendas sem duplicação de totais de pedido.
- **Reposição:** usa vendas / dias para obter demanda diária. Cobertura = estoque / demanda diária. Sugestão = teto(demanda diária × (prazo + segurança) − estoque), limitada a zero. Sem vendas, cobertura não disponível e reposição zero. SKUs repetidos ficam pendentes; consolide vendas e estoque primeiro. Não considera sazonalidade ou pedidos a caminho.
- **Resumo semanal:** importa faturamento de vendas e investimento/receita atribuída de Ads. ROAS = receita atribuída / investimento. TACOS = investimento / faturamento. Denominador zero mostra Não disponível. Informe loja e datas; o programa não filtra registros por data. Arquivos devem estar previamente no mesmo intervalo e sem totais/subtotais. Permite copiar o texto padronizado e baixar Excel.
- **Validação:** identifica SKU/título vazio, título fora do limite configurado (padrão 80–100), preço inválido/zerado e variação vazia quando essa coluna é selecionada. São conferências locais, sem validar políticas online do marketplace.

## Central de planilhas

Associação de colunas fica aberta ao atualizar. O preço da Shopee precisa ser associado explicitamente a Preço de Cadastro ou Preço de Venda. Novos registros mostram campos incompletos na revisão e na aba Campos incompletos da exportação. Não inventa custos, preços ou classes ABC.

## Limites e verificação

A saída gera um novo arquivo somente com valores. Não preserva fórmulas, estilos originais, outras abas, macros ou imagens. O original permanece intacto. Taxas não foram pesquisadas novamente nesta versão; confira a referência existente na calculadora.

Validação: testes de cálculos e de fluxos do controlador (importação, mapeamento, autorização de fórmulas, seleção de custos, exportação, métricas e invalidação), além dos testes da Central e módulos existentes. O ambiente desta atualização bloqueou a inicialização do Chromium; a renderização no navegador não pôde ser verificada aqui.

---

# Marketplace v1.2.1 — correções da Central de planilhas (26/10/2026)

## O que foi corrigido

- A validação de cabeçalhos distingue valores monetários de percentuais. Por exemplo, “Lucro Atual” e “Lucro Atual (%)” são colunas diferentes e válidas.
- Quando há nomes realmente repetidos, a mensagem identifica os nomes e os números das colunas envolvidas.
- O modelo de atualização de vendas da Shopee é reconhecido pelo marcador do arquivo. A ferramenta seleciona o cabeçalho visível da linha 3 e lê os produtos a partir da linha 7, ignorando metadados e instruções. A seleção manual do cabeçalho continua disponível.
- O reconhecimento inclui cabeçalhos como “ID de Anúnciol”, “ID de Variação”, “Código do Produto (SKU)” e “Variante Identificador”, além da associação entre “Nome da Variação” e o campo “Nome” do modelo Shopee.
- Para bases com fórmulas, é oferecida a opção “Exportar uma cópia somente com valores”. Ela precisa ser marcada para atualizar a base ou aplicar SKUs. O arquivo original permanece intacto. A cópia não preserva fórmulas nem abas auxiliares e não recalcula resultados como lucro/custos depois de alterar preços. Fórmulas sem resultado salvo impedem a exportação; recalcule e salve o arquivo no Excel antes de enviá-lo.

## Como usar

Extraia o ZIP e abra `index.html`. Acesse Central de planilhas → Atualizar base. Envie os arquivos e confira a associação das colunas. Se a base tiver fórmulas e desejar trabalhar com uma cópia estática, marque “Exportar uma cópia somente com valores”. Revise as alterações antes de baixar.

Não há associação automática entre “Preço” da origem e múltiplas colunas de preço da base. Quando houver preço de cadastro e preço de venda, selecione a correspondência desejada em “Revisar associação das demais colunas”.

Duplicidades de cabeçalho e duplicidades de identificação são verificações diferentes: registros com o mesmo ID do produto + ID da variação continuam pendentes mesmo se os SKUs forem diferentes. O usuário pode optar pelo critério produto + SKU, quando esse for o identificador correto para seus dados.

## Verificação

Correção testada com os dois arquivos fornecidos, incluindo revisão e download XLSX reaberto para conferir a saída. Também foram testados cabeçalhos monetários/percentuais, nomes realmente duplicados, associação de colunas e os três fluxos gerais da Central. As planilhas fornecidas não foram alteradas nem incorporadas ao pacote.

Para repetir com seus próprios arquivos: configure `SHEETS_BASE_FILE`, `SHEETS_NEW_FILE` e `CHROMIUM_EXECUTABLE` e rode `node test_sheets_shopee.js` (requer Playwright). Sem os caminhos dos arquivos, o teste específico é ignorado. Os testes anteriores permanecem disponíveis.

---

## Documentação das versões anteriores

# Marketplace v1.2.0 — Central de planilhas (26/10/2026)

Abra `index.html` após extrair o pacote. A nova Central está no menu lateral e na visão geral. Não requer conta online, servidor ou banco de dados. Os arquivos permanecem em memória durante o uso e os resultados são baixados em Excel.

## Três tarefas

### Atualizar base

1. Envie a base atual e a nova exportação.
2. Confira as abas, a linha de cabeçalho e as colunas de identificação detectadas.
3. Por padrão, o programa preenche apenas campos vazios e propõe incluir registros novos. Ative “Permitir substituir campos já preenchidos” quando desejar atualizar preços, estoques ou outros campos existentes.
4. Em “Revisar associação das demais colunas”, ajuste a correspondência dos campos. O critério automático usa ID do produto + ID da variação nos dois arquivos. Quando não há ID da variação nos dois, usa ID do produto + SKU. É possível escolher explicitamente ID da variação, SKU ou somente a chave principal.
5. Revise os valores antes/depois. Desmarque alterações e inclusões que não deseja aplicar.
6. Baixe a base completa. As variações ficam agrupadas pelo ID do produto, mantendo a ordem de primeira ocorrência dos produtos. Produtos ausentes da exportação nova não são removidos.

Campos vazios na exportação nova não apagam dados da base. Chaves vazias, duplicadas, IDs numéricos sem precisão segura e IDs em notação científica são tratados como pendências. Não há associação aproximada por título. As colunas da saída são as da base atual; para incorporar uma coluna adicional, ela deve existir na base. Novos registros recebem valores das colunas associadas e ficam vazios nos campos sem origem.

### Conferir SKUs

Envie uma planilha e mapeie SKU. IDs e nome são opcionais para essa tarefa. O programa identifica códigos vazios, repetidos (sem distinguir maiúsculas/minúsculas) e, se informado, fora do padrão esperado. As sugestões combinam os campos disponíveis segundo um modelo editável, com prefixo configurável. Cada sugestão pode ser editada ou desmarcada antes de aplicar. A exportação bloqueia sugestões vazias, repetidas ou incompatíveis com o padrão informado.

O modelo aceita `{prefixo}`, `{produto}`, `{variacao}` e `{linha}`. Sem IDs disponíveis, a sugestão usa o número da linha. A ferramenta não deduz códigos internos de cores, kits e medidas. O padrão esperado opcional é uma expressão regular e só verifica o formato dos códigos.

### Comparar arquivos

Envie versões anterior e atual. Identifique os registros por ID do produto ou por SKU, com a identificação de variações configurável. Veja registros adicionados, removidos, alterados e sem alteração. Somente colunas associadas são comparadas. Colunas sem associação são informadas na revisão. “Removido” significa ausente do arquivo atual, não excluído da loja.

O filtro e a busca apenas mudam a visualização. O download respeita as caixas de seleção, inclusive registros selecionados em outras páginas ou filtros. O seletor do cabeçalho marca/desmarca somente os 50 registros da página atual.

## Arquivos de saída e limites

- Atualização/SKUs: `Base atualizada`, `Alterações`, `Pendências` e `Critérios`.
- Comparação: `Alterações`, `Pendências` e `Critérios`.
- O relatório de alterações detalha cada campo modificado. Inclusões e remoções incluem os valores do registro. As pendências indicam arquivo, aba, linha e motivo.
- São aceitos XLSX, XLS, CSV e TSV, até 50 MB por arquivo. Cada aba processada pode ter até 100 mil linhas e 2 milhões de células. A linha do cabeçalho pode ser ajustada entre 1 e 100.
- É gerado um novo arquivo com valores. Não são recriadas abas originais, formatação original, imagens, macros ou fórmulas dos arquivos de entrada. Bases com fórmulas são bloqueadas na atualização/aplicação de SKUs; use uma cópia somente com valores. A comparação usa os valores disponíveis no arquivo.
- Os arquivos da Central não entram no backup e precisam ser reenviados ao trocar de loja ou recarregar a página. A troca de loja informa isso antes de continuar.
- A ferramenta não envia alterações aos marketplaces. Confira o resultado antes de usar outro modelo de importação.

## Validação

21 suítes de lógica e regressão passaram. A nova suíte cobre mesclagem conservadora, seleção de alterações, agrupamento de variações, duplicidade, precisão de IDs, comparação, geração e colisões de SKU e preservação das entradas.

Os testes integrados no Chromium cobrem os três fluxos da Central, identificação do cabeçalho após instruções, downloads XLSX reabertos para conferir valores/IDs, invalidação de revisão antiga, edição de SKUs e layout de 390px. O teste integrado das funções anteriores também passou. O teste legado dependente de uma planilha TikTok externa não incluída no pacote continua sem ser executado.

Para repetir: `node test_sheets_core.js` e `node test_sheets_browser.js` (este requer Playwright/Chromium). Os demais testes existentes continuam disponíveis.

---

## Documentação das versões anteriores

# Marketplace v1.1.1 — formatação da Curva ABC (22/10/2026)

A exportação das abas Curva ABC ID e Curva ABC segue o padrão do arquivo de referência “Curva ABC - CR Enxovais - SetembroID”:

- Calibri 11, texto preto nos dados, alinhamento horizontal e vertical centralizado.
- Tabela nativa do Excel com estilo TableStyleMedium9, cabeçalho azul e letras brancas em negrito, conforme a aparência do modelo anexado.
- Classe A: #DBFFC9; B: #FAFCBB; C: #FFD1D1; sem vendas: #C0C0C0. Preenchimento da linha inteira, incluindo campos vazios.
- Altura das linhas: 15 pontos, sem quebra automática de texto.
- Coluna Produto: largura 134. Na aba por ID, as onze larguras são 20, 134, 22, 22, 16, 21, 22, 19, 17, 27 e 27, como no modelo.
- A aba por variação segue o mesmo padrão visual, mantendo as colunas de SKU próprias dela.

Filtros, congelamento do cabeçalho, formatos monetários/percentuais e IDs como texto continuam disponíveis. Dados, classificação e critérios de cálculo não foram alterados. As abas auxiliares mantêm seu cabeçalho azul. O arquivo de referência não foi alterado nem incorporado ao programa.

Extraia o ZIP completo e abra index.html. Para quem usa a versão hospedada, substitua os arquivos do pacote e atualize a página.

## Validação

O teste de estilos verifica cores, fontes, alinhamento, dimensões, campos vazios, filtros, congelamento e preservação integral dos valores depois de exportar e reabrir o Excel. O padrão foi conferido com os estilos e dimensões do anexo.

---

# Marketplace v1.1.0 — atualização de 20/10/2026

Abra `index.html` depois de extrair o ZIP. Todos os recursos continuam funcionando localmente, sem instalação ou servidor obrigatório. Para desenvolvimento, pode servir a pasta com `python -m http.server 8000`.

## O que mudou

- Menu lateral no computador e navegação horizontal no celular.
- Visão geral com atalhos e histórico de Curvas ABC da loja selecionada.
- Estoque ganhou uma tela própria e seletor de marketplace.
- Gestão de clientes, lojas e backups reunida em Configurações.
- Importação ABC organizada em três etapas, explicação recolhível e auditoria expansível.
- Ordenação das colunas, contador de resultados, cabeçalho fixo e limpeza de filtros na tabela ABC.
- Histórico de até 20 análises por loja, com período informado pelo usuário, critérios, dados e resultados. Sem loja ativa, o histórico usa um espaço separado identificado como “Sem loja selecionada”.
- “Salvar análise” permite retomar o trabalho após fechar. Na troca de loja, a Curva ABC gerada é salva antes de continuar. Importações ainda não analisadas precisam ser concluídas ou descartadas.
- Rascunho automático da calculadora por loja. Os resultados são recalculados ao retomar.
- Comparação entre análises salvas sem baixar e reenviar Excel.
- Uso direto da Curva ABC atual no Planejador de Ads (Shopee/Mercado Livre).
- Campo de custos por unidade para frete, embalagem e outras despesas.
- Parcelamento Amazon opcional de 1,5% a partir de R$ 40 e categorias adicionais.
- Solução de preços Amazon por intervalos, respeitando comissão mínima e mudanças de tarifa.
- Novos perfis Shopee CNPJ de outubro e identificação explícita das fontes e pendências.

## Atualização e dados existentes

Na versão anterior, baixe o backup. Extraia o novo pacote completo e abra o programa. Se usar hospedagem, publique os arquivos na mesma origem (domínio e protocolo). Os dados anteriores permanecem associados ao navegador e à origem; se mudar a pasta local ou a hospedagem e os dados não aparecerem, use Configurações → Restaurar backup.

A estrutura dos backups anteriores continua aceita. Os novos backups incluem histórico de análises e rascunhos da calculadora. Taxas personalizadas e perfis antigos de lojas existentes foram preservados. Para adotar a referência de outubro da Shopee numa loja existente, selecione o novo perfil na calculadora e atualize as configurações da loja.

Planilhas abertas de Estoque e Relatórios ainda precisam ser reenviadas ao trocar de loja; a interface informa essa condição. Elas não são guardadas no histórico. A calculadora salva os campos; Curvas ABC precisam do botão Salvar análise ou de uma troca de loja concluída. O limite do armazenamento do navegador pode impedir o salvamento de análises muito grandes; o programa informa a falha e mantém a loja atual, permitindo exportar o Excel/backup antes de continuar.

## Taxas pesquisadas

Leia `PESQUISA_TAXAS_2026-10-20.md`. Data de consulta não significa data de vigência. A Shopee tem confirmação direta pendente; o perfil de outubro é uma referência setorial, explicitamente identificada. CPF e campanhas não estão cobertos automaticamente. A calculadora não consulta contratos nem sincroniza taxas online.

## Validação desta versão

20 suítes automatizadas de lógica/importação/exportação/configurações passaram, incluindo os novos testes de precificação. Um teste integrado em Chromium passou cobrindo navegação, ordenação ABC, salvar/retomar, rascunhos, separação de lojas, reutilização em Ads, comparação salva e ausência de transbordamento em telas de 390px.

O teste legado `test_tiktok_results.js` depende de uma planilha externa não incluída no ZIP original e não foi executado. Os testes sintéticos de TikTok/ABC e de relatórios foram executados.

Para repetir os testes lógicos, rode `node test_core.js`, `node test_pricing_update.js` e as outras suítes `test_*.js` desejadas. O teste de navegador usa Playwright: `node test_workspace_browser.js`. Opcionalmente informe o caminho de Chromium em `CHROMIUM_EXECUTABLE`.

---

## Documentação histórica da versão anterior

# Calculadora Marketplace Gratuita

Ferramenta gratuita para pequenos lojistas e revendedores calcularem preços, avaliarem produtos, prepararem anúncios e criarem uma Curva ABC por faturamento para Shopee, Mercado Livre, Amazon e Magalu. Feita somente com HTML, CSS e JavaScript vanilla; não exige Python, servidor, ambiente virtual nem instalação de dependências.

## Como abrir

1. Extraia o arquivo ZIP.
2. Na pasta extraída, execute `python -m http.server 8000` e abra http://localhost:8000.
3. Cadastre um produto, clique em **Carregar exemplo** ou use a aba **Importar**.
4. Na importação, envie arquivos Excel, CSV, TSV ou TXT, relacione as colunas e valide a prévia.
5. Selecione os perfis automáticos de taxas e confirme os canais.
6. Gere os anúncios, confira a pontuação de qualidade e baixe o CSV geral.
7. Na aba **Curva ABC**, envie o relatório de vendas para consolidar anúncios e baixar a classificação em Excel.

Os dados são armazenados no `localStorage` do navegador utilizado. Nenhum dado é enviado para um servidor.

## Backup e restauração

- **Baixar backup:** gera um arquivo JSON com produtos, referências de mercado, taxas, fornecedores, mapeamentos e histórico.
- **Restaurar backup:** valida o JSON, pede confirmação e substitui os dados armazenados no navegador.
- Resultados calculados não são armazenados no backup, pois são gerados novamente a partir dos produtos e configurações.

Recomenda-se baixar um backup periodicamente e antes de limpar os dados do navegador.

## Modos de cálculo

- **Modo simples:** mostra apenas marketplace, custo/valor da fábrica, imposto, promoção, margem, final comercial e referências semelhantes.
- **Modo avançado:** libera comissão, taxa fixa, publicidade, outras despesas, perfil e cálculo reverso de margem.
- **Precificar Produto:** calcula o valor ideal matemático e um preço final comercial (`x,90`, `x,99` ou inteiro). Depois do arredondamento, taxas e margem são recalculadas para garantir que a meta continue protegida.
- **Descobrir Margem:** a partir do preço de venda, calcula Ponto de Equilíbrio, Margem % e Lucro em R$.
- **Comparar marketplaces:** simula o mesmo produto nos quatro canais e apresenta preço sugerido, resultado líquido, lucro, margem e viabilidade.
- **Cenários:** apresenta opções competitiva, recomendada e de maior margem, além do detalhamento do cálculo em reais.
- Na criação em massa, as configurações separam Taxa do Marketplace, Alíquota de Imposto, Comissão, Publicidade e Outras Despesas.

## Perfis automáticos de taxas

Referências públicas revisadas em 13/08/2026:

- **Shopee:** identifica automaticamente a faixa do preço ideal e aplica a comissão de 14% ou 20% e o adicional correspondente de R$ 4 a R$ 26.
- **Mercado Livre:** permite escolher Clássico ou Premium e usa, por segurança, o maior percentual da faixa pública. A tarifa operacional/logística continua editável porque depende de preço, peso, dimensões e conta do seller.
- **Amazon:** preenche a comissão pela categoria escolhida e considera o adicional de R$ 2 por item no plano Individual. Tarifas FBA/DBA podem ser informadas separadamente.
- **Magalu:** oferece os perfis públicos de novo seller e do PAS. Condições comuns de contrato podem ser cadastradas uma vez no perfil personalizado.

Impostos, publicidade, despesas e condições comerciais particulares permanecem editáveis. As configurações são salvas no navegador.

## Avaliação de viabilidade

O sistema mostra dois indicadores independentes por produto e marketplace:

- **Saúde financeira:** viável quando o preço cobre custos e alcança a margem definida; atenção quando há lucro abaixo da meta; inviável quando há prejuízo; não avaliada quando o custo não foi informado.
- **Competitividade:** competitivo quando o preço ideal fica até 5% acima da média pesquisada; atenção entre 5% e 15%; pouco competitivo acima de 15%; não avaliada quando não há preço médio de referência.

As referências de mercado são opcionais e separadas para Shopee, Mercado Livre, Amazon e Magalu. Na calculadora rápida, também é possível colar vários preços: o sistema calcula mínimo, máximo e mediana automaticamente. Pesquisas com mais de 30 dias recebem um aviso de referência desatualizada.

## Variações e qualidade do anúncio

- Um produto pode ter várias combinações de SKU, cor, tamanho e custo próprio. Cada variação gera uma linha por marketplace.
- Títulos respeitam o limite configurado de cada canal e removem repetições.
- A descrição recebe pequenos ajustes de estrutura para Shopee, Mercado Livre, Amazon e Magalu.
- A pontuação de qualidade vai de 0 a 100 e verifica título, marca, categoria, cor, medidas, material, embalagem, descrição, características, benefícios e garantia.

## Curva ABC

- A classificação usa a participação de cada anúncio no faturamento total.
- Por padrão, a classe A vai até 80% da participação acumulada, a B até 95% e a C contém o restante. Os limites são editáveis.
- No Mercado Livre, variações como `MLB5334113522_183238691734` são consolidadas pelo ID-base `MLB5334113522`.
- Na Shopee, o leitor usa `ID do Item`, `Vendas (Pedido pago) (BRL)` e `Unidades (Pedido pago)`. A linha total do produto fornece faturamento e unidades; as linhas de variação servem para reunir os SKUs sem duplicar as vendas.
- O sistema agrupa as linhas do mesmo anúncio e soma faturamento e unidades vendidas; não descarta vendas de variações diferentes.
- Linhas sem faturamento positivo não entram na curva. Linhas com mais de um ID na mesma célula são sinalizadas e ignoradas para evitar atribuir faturamento ao anúncio errado.
- O leitor procura automaticamente o cabeçalho nas primeiras linhas da planilha e reconhece nomes comuns para ID, faturamento, produto, SKU e unidades.
- O resultado pode ser filtrado por classe e exportado em Excel com as abas **Resumo** e **Curva ABC**.
- Use relatórios do mesmo período e evite carregar arquivos com vendas sobrepostas, pois fontes de vendas adicionais, quando confirmadas, são somadas; abas complementares apenas enriquecem nomes e SKUs.

## Arquivos

- `index.html`: estrutura da interface.
- `styles.css`: aparência e responsividade.
- `core.js`: cálculos, títulos e descrições.
- `app.js`: interações, armazenamento e exportação.
- `importer.js` e `bulk.js`: associação de colunas, validação e importação em massa.
- `supplier-core.js`, `intake.js` e `intake.css`: leitura e revisão de pacotes de fornecedores.
- `jszip.min.js`: leitura local de ZIP e DOCX, acompanhada da licença em `LICENSE-JSZIP.txt`.
- `calculator.js` e `calculator.css`: calculadora rápida nos modos de precificação e margem real.
- `abc-core.js`, `abc.js` e `abc.css`: leitura, consolidação, classificação e exportação da Curva ABC.
- `publication.css`: apresentação pública, avisos, área de backup e rodapé.
- `xlsx.full.min.js`: leitor local de planilhas Excel; não exige internet.
- `LICENSE-XLSX.txt`: licença do leitor de planilhas incluído no pacote.

## Importação em massa

- A **Central de recebimento do fornecedor** aceita pastas, ZIPs, documentos `.docx`, planilhas e imagens avulsas.
- Quando o fornecedor usa uma pasta por produto, o sistema lê o Word, associa as imagens daquela pasta e cria uma ficha provisória para revisão.
- Documentos Word são usados para extrair nome, SKU, marca, material, medidas, cores, conteúdo da embalagem, garantia, descrição, características e benefícios.
- Se houver uma planilha no mesmo pacote, os dados são cruzados por SKU ou semelhança do nome para completar preço, categoria e outros campos.
- Imagens recebem uma sugestão de função (principal, galeria ou detalhe) e de cor com base no nome do arquivo. As associações são armazenadas como metadados; mantenha os arquivos originais do fornecedor.
- Produtos incompletos entram em uma fila de pendências. É possível adicionar um produto sem custo e até com um SKU temporário para terminar o cadastro depois.
- Cores e tamanhos encontrados viram variações somente após confirmação explícita.
- Configurações de fornecedor guardam marca, categoria, margem e desconto padrão para reutilização.
- O formato `.doc` antigo não é interpretado; salve como `.docx`. Limites: 50 MB por arquivo, 150 MB de conteúdo descompactado, 2.000 arquivos e 8 MB de XML por Word.
- Aceita vários arquivos de uma vez e lê todas as abas encontradas.
- Reconhece automaticamente nomes comuns como `SKU`, `Código`, `Produto`, `Descrição`, `Preço`, `Valor` e `Custo`.
- Permite corrigir manualmente a associação das colunas.
- Permite salvar a associação como um modelo do fornecedor e reutilizá-la nas próximas planilhas.
- Valida SKU, nome e custo antes da inclusão.
- Permite atualizar, ignorar ou duplicar SKUs que já estejam cadastrados.
- O custo de aquisição é opcional. Para revendedores, o valor cobrado pela fábrica pode ser usado como custo. Quando ele não for informado, o anúncio é gerado normalmente, mas preço ideal, lucro e margem ficam como não calculados.
- O modelo CSV inclui colunas opcionais de preço mínimo, médio, máximo e data da pesquisa para cada marketplace.

## Publicação no Cloudflare Pages

A pasta `interface_marketplace` já contém os arquivos estáticos prontos para publicação.

### Upload direto

1. Acesse **Workers & Pages** no painel da Cloudflare.
2. Crie um projeto do Pages usando **Direct Upload**.
3. Envie a pasta `interface_marketplace` ou um ZIP contendo os arquivos dela.
4. Após a publicação, teste importação, cálculo, backup e restauração no endereço fornecido.

### Integração com Git

- Framework preset: nenhum.
- Comando de build: deixar vazio.
- Diretório de saída: a própria pasta do projeto.
- Diretório raiz, caso o repositório contenha todo o pacote: `interface_marketplace`.

## Avisos públicos

- As taxas de marketplace exibidas são referências públicas revisadas em 13/08/2026 e podem mudar.
- Os resultados são estimativas e não substituem análise contábil, fiscal ou comercial.
- Planilhas e produtos são processados localmente no navegador.
- O canal público de sugestões está direcionado para `@felipe.social` no Instagram.


## Atualização de confiabilidade — 08/09/2026

- Shopee: faixas inviáveis são descartadas individualmente; a busca continua nas demais.
- Preço de cadastro promocional: lucro e margem são recalculados depois do arredondamento e desconto.
- Títulos: números, medidas, unidades e separadores dimensionais são preservados.
- Fornecedores: apenas um SKU exato permite associação automática. Nomes semelhantes geram candidatos para confirmação, com aviso de SKU conflitante. Campos preenchidos mantêm origem consultável na ficha e no título do campo.
- Revisão em tabela ou fichas, páginas de 20 produtos, edição em massa dos selecionados e indicações de campos pendentes.
- Histórico das últimas cinco importações da central e da importação tradicional. Desfazer retorna o catálogo ao estado anterior; também remove edições posteriores, mediante confirmação.
- Backup v2 inclui produtos, marketplaces, perfis, mapeamentos e histórico. Backups v1 continuam aceitos, preservando configurações que não existiam nesses arquivos. Falhas de gravação são exibidas de forma persistente.
- CSV protege campos textuais com prefixos de fórmula; valores numéricos permanecem numéricos na serialização.
- ZIP e XML do Word são descompactados em um Web Worker local, com cancelamento. Limites: 2.000 arquivos, 50 MB por arquivo, 150 MB de conteúdo total e 8 MB de XML por Word. Tipos não suportados são ignorados antes da descompactação. Planilhas ainda são interpretadas na interface após a leitura.
- Curva ABC: cada aba pode ser Vendas, Complementar ou Ignorar. Apenas uma fonte de vendas é selecionada por padrão. As complementares fornecem nomes e SKUs, sem adicionar receita/unidades. É possível somar fontes de vendas mediante confirmação de ausência de sobreposição. Abas idênticas são ignoradas automaticamente.
- Excel ABC inclui Resumo, Curva ABC, Conferência, Inconsistências e Sem vendas. O grupo Sem vendas representa IDs encontrados sem faturamento positivo nas fontes carregadas; não equivale necessariamente ao catálogo completo.

### Uso local e publicação

O ZIP mantém `index.html` na raiz para publicação como arquivos estáticos. Para testar localmente, extraia o ZIP, abra o terminal nessa pasta e execute:

```sh
python -m http.server 8000
```

Abra http://localhost:8000. A importação em segundo plano requer HTTP/HTTPS; abrir o HTML diretamente por `file://` não é suficiente. Nenhuma planilha é enviada a um servidor externo pelo aplicativo.

### Limites que ainda exigem conferência

As taxas cadastradas não foram atualizadas nesta revisão. Confirme as condições da sua conta na configuração dos marketplaces.
Os relatórios não têm todos o mesmo esquema: confira a coluna de faturamento detectada, o período e a função de cada aba antes de exportar. Não há deduplicação automática de sobreposições parciais sem identificadores de transação. Não houve conexão com contas ou publicação em produção nesta entrega.
As imagens salvas no catálogo/backup continuam sendo metadados, sem os arquivos originais. Guarde a pasta do fornecedor.

### Verificação

Execute com Node.js, na pasta do projeto:

```sh
node test_core.js
node test_importer.js
node test_supplier_core.js
node test_abc_core.js
node test_improvements.js
node test_archives.js
```

Os casos adicionais verificam faixas da Shopee, promoção arredondada, preservação de medidas, conflito de SKUs, separação de fontes ABC, duplicatas, inconsistências, backup completo, rollback de gravação, CSV e limites de descompactação. O teste de navegador separado requer Playwright e Chromium; nesta entrega, o Chromium não estava disponível no ambiente de validação.


## Exportação por produto — modelo Casa Linda

O Excel começa pelos produtos. A aba **Curva ABC** contém uma linha por variação/SKU quando a fonte oferece esse detalhamento, com ID, produto, SKU da variação, SKU principal, unidades, faturamento, participação, classe, visitas, cliques e conversão.
A aba **Curva ABC ID** consolida os anúncios e inclui número de vendas e PEQ quando informados na fonte. Também inclui os IDs encontrados sem vendas. Se a fonte só possui totais por ID, essa é a primeira aba; não são inventadas variações.
Resumo, Conferência e Inconsistências aparecem depois. As métricas ausentes ou conflitantes ficam vazias. Visitas, cliques e conversão são métricas do anúncio e podem aparecer repetidas nas suas variações. PEQ é preservado da origem, sem presumir sua fórmula.

Validação com as referências Casa Linda de agosto: 673 variações, 190 IDs e total de R$ 49.186,35. As participações são recalculadas usando valores completos; pequenas diferenças de arredondamento em relação aos exemplos são possíveis. O teste `node test_abc_export.js` verifica também o arquivo Excel serializado e relido.


## Estoque baixo dentro da Curva ABC

1. Selecione Shopee ou Mercado Livre no campo Marketplace.
2. Gere a Curva ABC dos relatórios de vendas ou use “Curva ABC já exportada” para carregar um Excel do projeto com a aba Curva ABC ID.
3. Em “Estoque baixo e reposição”, envie a planilha de estoque da mesma loja. Para Shopee, é reconhecido o modelo mass_update_sales_info, incluindo seu cabeçalho técnico e a coluna Estoque do Vendedor.
4. Se houver várias abas reconhecidas, escolha a que representa o saldo desejado. As abas de estoque não são somadas.
5. Ajuste o limite (padrão: 5 unidades), filtre zerados, classe ou busque pelo produto/SKU/ID. A curva do anúncio e a da variação aparecem separadas.
6. Baixe “Contagem Estoque”. O Excel possui as cinco colunas do modelo: ID/MLB, nome, variação, unidades em estoque e curva escolhida. O download inclui todos os resultados filtrados, mesmo que a tela mostre apenas uma página. A aba do outro marketplace fica vazia e Conferência registra critérios, fontes, filtros identificados e linhas descartadas.

A classificação do anúncio usa ID exato; a da variação usa ID do anúncio + SKU exatos e únicos. Ausência de correspondência não é convertida para C. Saldos ausentes, inválidos ou fracionários e identificadores duplicados no estoque são excluídos e sinalizados. O saldo representa a exportação carregada, sem consulta à Shopee ou ao Mercado Livre. O formato do Mercado Livre depende de haver colunas reconhecidas de ID/MLB e estoque; não foi validado com relatório real dessa plataforma nesta etapa.

Trocar o marketplace limpa os arquivos de estoque/curva externa. Recarregar ou invalidar a análise acima também invalida o cruzamento que depende dela. Uma curva externa mantém suas classes originais; os limites A/B da calculadora não alteram esse arquivo.

Testes adicionais: `node test_stock.js` e `node test_stock_ui.js` (integração de eventos em DOM simulado). Validação real Shopee: 217 registros, 154 com até 5 unidades, 128 zerados e 56 sem curva do anúncio. Nenhuma publicação em produção foi feita. A avaliação visual em navegador continua pendente neste ambiente.


### Visual da área de estoque

A área de estoque passou a seguir a paleta azul/verde e os componentes da Curva ABC: seleção de arquivos em dois blocos, filtros em grade, cartões de indicadores, etiquetas para classes e paginação com botões padronizados. Layout adaptado para telas estreitas. Os testes de integração de eventos e exportação passaram; a validação visual em navegador continua pendente.


### Ajuste de espaçamento do estoque

Margem interna de 32 px no computador e 20/16 px no celular. Distância de 20 px entre campos, separação antes da tabela e espaço de 24 px antes dos botões inferiores. O arquivo stock-spacing.css também contempla a estrutura anterior do painel de estoque. Publique todos os arquivos do ZIP; as referências de CSS incluem versão para evitar reutilização do estilo antigo em cache.


### Correção do relatório de vendas Mercado Livre — 09/09/2026

Reconhece o cabeçalho após o preâmbulo da aba Vendas BR: # de anúncio, Receita por produtos (BRL), SKU, Título do anúncio e a primeira coluna Unidades (vendas). Não utiliza as colunas de unidades de devoluções/reclamações. Cabeçalhos completos são lidos sem incorporar linhas de produtos. A correspondência parcial não interpreta SKU como ID nem o mês de faturamento como valor vendido.

A Curva ABC utiliza receita bruta positiva por produto, sem deduzir tarifas ou reembolsos; não representa lucro nem receita líquida. Linhas sem ID ou receita positiva seguem para conferência. Os formatos anteriores continuam cobertos pelos testes.

Teste adicional: `node test_abc_ml_sales.js` (aceita como argumento opcional o caminho do novo relatório original).


### Estoque Mercado Livre — formato de edição em massa

Reconhece ITEM_ID, VARIATION_ID e a coluna STORE_STOCK_QUANTITY do depósito. O saldo Full não é somado e essa distinção aparece na tela e na conferência da exportação. Variações herdam o título do anúncio; linhas de anúncio com variações são ignoradas para não duplicar saldos. Sem SKU, o cruzamento usa a curva do anúncio e mantém a curva da variação sem correspondência. Testes: node test_stock_ml.js.


### Menu Ferramentas
As seis áreas ficam em um menu recolhido. A última área é lembrada neste navegador; armazenamento indisponível não impede a navegação. Escape e clique fora fecham o menu. Estoque baixo e reposição é expansível dentro da Curva ABC.


### Cadastro e conteúdo simplificados
Cadastro com identificação, preço e texto livre do fornecedor. Variações, referências e campos históricos em seções opcionais. Resultados priorizam precificação, sem pontuação de qualidade na tela ou CSV. Conteúdo-base comum aos canais, editável por resultado antes de copiar/exportar. Gerar novamente recria as sugestões; edições dos resultados não integram o backup. Dados originais do produto e campos históricos continuam preservados.


### Perfis por cliente e conta
Configure as ferramentas, abra Gerenciar perfis e informe cliente, conta e marketplace (Shopee ou Mercado Livre). Salvar como novo perfil guarda as configurações atuais. Selecione o perfil para aplicar; a troca recarrega a página e limpa arquivos e formulários temporários. Atualizar configurações grava as alterações explicitamente.

Inclui taxas dos marketplaces, margens, promoção, modelos selecionados de importação, configurações de fornecedor, limites ABC e estoque baixo. Modelos precisam estar previamente salvos; o modelo selecionado é aplicado quando a planilha é carregada. Perfis entram no backup; backups antigos continuam aceitos.

Os perfis são configurações locais, não catálogos separados. Produtos salvos permanecem compartilhados. Confira a loja e o período de cada arquivo: não há identificação automática de conta. Edições não salvas nos formulários são descartadas ao trocar de perfil. Comparativo mensal, relatório unificado e processamento em lote não fazem parte desta etapa.

Validação: node test_accounts.js; node test_improvements.js; testes existentes de ABC, estoque e fornecedor.


### Comparação mensal de Curvas ABC
Em Ferramentas → Curva ABC → Comparar períodos, envie dois arquivos exportados pelo programa com a aba Curva ABC ID. Informe cliente/conta, marketplace e meses e confirme a origem. Arquivos antigos não têm metadados confiáveis de conta e período; a confirmação é manual.

Cruzamento por ID exato; títulos podem mudar. Faturamento, unidades, participação e posição são comparados; classes originais são preservadas. Ausência não vira zero. Variação percentual fica sem base quando o valor anterior é zero ou um anúncio está ausente. IDs duplicados e receitas inválidas bloqueiam a leitura para evitar somas ambíguas. Posição é recalculada por faturamento com empates; participação usa o total de cada arquivo. Compare critérios ABC iguais e meses completos; não há normalização por dias.

Filtros: crescimento, queda, mudança de classe e presença em apenas um arquivo. Download exporta todos os registros filtrados, além da conferência com fontes, conta, períodos e critérios. Não compara variações nesta etapa.

Teste: node test_abc_compare.js. Validado também com arquivo real de 190 anúncios; aparência no navegador ainda não verificada.


### Planejador de Ads
Acesse Ferramentas → Planejador de Ads. Importe Curva ABC ID exportada pelo programa, confirme conta e mês e informe teto semanal, quantidade de produtos, objetivo e margem antes de publicidade. Histórico de gasto e receita atribuída é opcional e precisa ser do mesmo período.

Regra de orçamento: sem valor por produto, utiliza até 50% do teto e mantém o restante em reserva, dividindo igualmente entre a quantidade solicitada ou disponível. É uma hipótese de teste editável, não otimização nem previsão de desempenho. Com valor por produto informado, usa essa verba até o teto e reduz a quantidade quando necessário. Somente receitas positivas com classes A/B/C são candidatas. Objetivo de vendas prioriza A/B/C; testes priorizam C/B/A; desempate por faturamento.

Usuário pode mudar produtos e valores; distribuição acima do teto bloqueia download. Margem da loja é estimativa, não margem individual; equilíbrio ROAS = 100/margem percentual. Histórico só contextualiza o risco, não determina verba automaticamente. Estoque é conferido manualmente antes da exportação; não há cruzamento automático nem consulta em tempo real nesta etapa. Média diária é referência semanal dividida por 7, não configuração de campanha.

Download Excel inclui plano, fontes, orçamento, critérios e acompanhamento. Arquivos e planos são temporários; baixe o Excel antes de trocar de conta ou fechar. Não configura campanhas.

Testes: node test_ads.js (inclui fluxo com DOM simulado e round-trip XLSX). Aparência no navegador ainda não verificada.


### Comparação de produtos entre lojas
Em Curva ABC → Comparar produtos entre lojas, informe cliente, marketplace e mês e envie duas ou três curvas exportadas pelo programa. Confirme origem e critérios ABC. Revise a correspondência usando o mesmo código de produto equivalente em cada loja. Um anúncio por loja em cada grupo; duplicidade bloqueia a comparação, sem somar classes ou posições.

Sugestão por SKU exato somente quando há um único SKU no anúncio e ele é único na loja, com correspondência em outra loja. A aba Curva ABC fornece os SKUs; sem ela, ou em anúncios com múltiplos SKUs, use associação manual. Não há associação automática pelo título nem por ID entre lojas. Campo vazio fica pendente; um código exclusivo permite marcar um produto encontrado em apenas uma loja.

Confirmar e salvar associações registra cliente + marketplace + nome da loja + ID (sem mês), permitindo reutilização mensal. Preserve esses nomes. As associações entram no backup. Alterar um código ou limpar o campo e salvar atualiza a associação. Catálogo e arquivos originais não são alterados.

Relatório com classes, faturamento, unidades, participação e posição. Filtros para A em várias lojas, A em uma e outras classes nas demais, exclusivos e pendências. Download contém todos os grupos filtrados e conferência. Ausência não vira zero. Sobreposição de produtos e vendas não comprova concorrência entre lojas.

Testes: node test_stores.js; backup e restauração das associações validados. Aparência no navegador ainda não verificada.

## Relatórios de resultados — atualização de 17/09/2026

Abra **Ferramentas → Relatórios de resultados**. Informe cliente/loja, marketplace e período semanal (7 dias), quinzenal (15 dias) ou mensal (mês completo). A data final pode ser ajustada. Envie um Excel/CSV de vendas e um de Ads. Se necessário, escolha a aba, a linha de cabeçalho, o formato numérico e as colunas correspondentes. Confira a prévia antes de confirmar cada arquivo.

- Vendas: selecione receita por produto/linha, não valores totais de pedidos repetidos nem repasse líquido. Na Shopee, use totais dos anúncios OU variações; nunca os dois juntos. Linhas sem ID/SKU em uma fonte com ID mapeado são excluídas como possíveis totais de pacote e listadas na conferência.
- Ads: investimento e receita atribuída são obrigatórios. Cliques, impressões e pedidos atribuídos são opcionais. Se a receita atribuída for zero, a célula deve conter 0; ausência não é tratada como zero. O reconhecimento automático usa nomes conhecidos, com ajuste manual para outros layouts. Validado com o CSV real de Ads Shopee de agosto/2026.
- Datas por linha são filtradas. Arquivos agregados sem datas exigem confirmação de que abrangem exatamente o período escolhido. O seletor de marketplace identifica o relatório; o usuário confirma a origem dos arquivos.
- Pedidos da loja são contados por ID único de pedido/venda. Sem ID, a soma da coluna de pedidos só é habilitada mediante escolha explícita de que as contagens não se sobrepõem. Sem base confiável, pedidos e ticket médio ficam indisponíveis.
- Receita atribuída não é adicionada ao faturamento. ROAS = receita atribuída/investimento; ACOS = investimento/receita atribuída; TACOS = investimento/faturamento. CTR, CPC e conversão de Ads usam os totais do período, não a média dos percentuais das linhas.
- Reembolsos não são abatidos automaticamente. A soma dos valores preenchidos é informada para conferência, com sinal original. O filtro de status pode excluir cancelamentos/devoluções/reembolsos; revise casos parciais.
- Ative a comparação e envie os dois arquivos anteriores. Meses são comparados com o mês anterior; semanas e quinzenas com o intervalo precedente de igual duração. As datas são editáveis. Durações diferentes são avisadas e as médias diárias aparecem na leitura. Produtos são comparados por ID (ou SKU quando não houver ID), sem inferir zero para produtos ausentes.
- A tela apresenta os primeiros 50 produtos. O Excel e o HTML incluem todos: faturamento, unidades disponíveis, participação e ABC. Excel inclui comparativo, critérios, mapeamento das colunas e ocorrências por linha.
- Use **Abrir relatório / Salvar PDF** e, na nova janela, **Imprimir / Salvar como PDF**. O PDF é gerado pela impressão do navegador. Também é possível baixar o HTML completo, que funciona sem internet.
- Os arquivos carregados, resultados e comentários não são persistidos no backup do catálogo. Baixe o relatório antes de sair/recarregar a página. Alterar fontes, datas ou critérios invalida o resultado e exige nova geração.

Validação: `node test_reports.js` e `node test_reports_ui.js`. Foram testados KPIs, limites ABC, períodos, pedidos únicos, ausência de dados, exclusão de totais e pacotes, arquivos reais de vendas Shopee/ML, leitura de Ads com dados controlados e CSV real Shopee, exportação XLSX em memória e fluxo da interface em DOM simulado. Sem validação visual em navegador real neste ambiente.

### Correção de compatibilidade: desempenho da conta e Ads Shopee
- `shopee-shop-stats`: seleciona Produto Pago por padrão e permite Pedido Feito. Lê o cabeçalho diário na linha 4, soma os dias sem repetir o total mensal e conta pedidos por dia. Abas parciais de contribuição não são usadas como catálogo completo. Produtos/ABC e unidades ficam indisponíveis nesse modo.
- CSV CPC Shopee: reconhece cabeçalho na linha 8, números internacionais, GMV, Despesas, Conversões e metadados de período. Data de início da campanha não é tratada como data das vendas.
- O CSV agregado deve corresponder exatamente às datas do relatório. O resumo diário pode ser filtrado para um intervalo contido no arquivo.
- Arquivos reais anexados foram testados no fluxo de upload, cálculo e exportação em DOM simulado: pagos R$32.168,62 / 506 pedidos; realizados R$40.378,19 / 617 pedidos; Ads R$4.162,43, GMV R$36.747,18. Receita atribuída maior que vendas pagas gera explicação sobre bases e janelas distintas.

## Curva ABC TikTok Shop
Selecione **TikTok Shop** em **Ferramentas → Curva ABC** e envie o relatório de desempenho de produtos. Reconhece o cabeçalho em duas linhas (grupo Tudo e nomes das métricas), usa GMV total e itens vendidos, preserva IDs como texto e registra o período original no resumo exportado. IDs numéricos que já perderam precisão são rejeitados; exporte-os como texto na origem.
O GMV dos canais, o cofinanciamento e os reembolsos não são somados/subtraídos dessa base. A tabela na tela mostra produtos com GMV positivo; o Excel inclui também os produtos sem vendas. A coluna monetária se chama GMV no Excel TikTok. Esta etapa adiciona geração e exportação da curva; os demais módulos continuam com seus marketplaces atuais.
Validação: `node test_abc_tiktok.js`. Arquivo real: período 19/08/2026–17/09/2026; GMV R$1.538,30; 44 itens; 15 produtos com vendas e 38 sem vendas. Testados precisão dos IDs após exportação, seleção de métricas Tudo e regressões Shopee/ML. Sem inspeção visual em navegador real.

## Clientes com múltiplas lojas
O cadastro agora tem dois níveis: Cliente e Loja/marketplace. Cadastre o cliente uma vez em Gerenciar clientes e lojas; selecione-o e use Adicionar loja ao cliente para cada loja. São aceitos Shopee, Mercado Livre, TikTok Shop, Amazon, Magalu e Outro. É possível repetir um marketplace com nomes de loja diferentes, ou usar o mesmo nome de loja em marketplaces diferentes. Duplicatas de cliente (ignorando maiúsculas e espaços repetidos) selecionam o cliente existente.
Selecionar o cliente apenas filtra a lista e prepara o cadastro; a mensagem Em uso indica a loja aplicada às ferramentas. Selecionar uma loja aplica suas configurações após confirmação e recarregamento, como antes. Cada loja conserva suas próprias configurações. O catálogo continua compartilhado e arquivos abertos não são salvos no perfil.
Na primeira abertura, os perfis antigos são agrupados por nome do cliente (ignorando maiúsculas e espaços repetidos), preservando IDs das lojas e configurações. Nomes de clientes diferentes não são unidos por aproximação. Clientes e lojas são mantidos no mesmo registro de backup já existente, e backups antigos também passam pelo agrupamento após restauração.
Cadastrar um marketplace não habilita todas as ferramentas para ele: TikTok tem Curva ABC; Amazon e Magalu têm precificação e a opção genérica de ABC; demais módulos conservam os marketplaces suportados. Para TikTok/Outro, taxas de outros marketplaces não são copiadas como configurações próprias; a calculadora fica no modo personalizado para conferência manual.
Validação: test_accounts.js cobre múltiplas lojas/marketplaces, duplicidade, migração de perfis antigos, preservação das configurações, seleção, falha de armazenamento e restauração. Regressões de Curva ABC, Ads, comparativos, backup e relatórios também passaram. Interface verificada estruturalmente e em DOM simulado; sem inspeção visual em navegador real.

## Interface focada em análise e gestão
As telas Importar, Produtos, Taxas e Resultados (preços e anúncios) foram desativadas e retiradas da navegação. Seus dados e controles internos foram preservados para compatibilidade de perfis e backups. Importações específicas de Curva ABC, estoque, relatórios e Ads permanecem disponíveis. O menu contém Calculadora, Curva ABC (com estoque e comparativos), Relatórios de resultados e Planejador de Ads.
A calculadora usa apenas a experiência completa, com precificação e descoberta de margem; não há seletor de modo simplificado. O título público agora é Análise e Gestão de Marketplaces. Ao iniciar com uma última ferramenta desativada ou restaurar um backup, a ferramenta exibida é Curva ABC. Identificadores de armazenamento e o formato dos backups antigos foram preservados.
Validados cálculos, regressões, perfis, TikTok ABC, relatórios, estrutura HTML e navegação. Sem inspeção visual em navegador real.


## TikTok Shop — comparações e resultados
- Curva ABC: importe product_list na ferramenta Curva ABC e exporte o Excel.
- Comparação mensal e entre 2–3 lojas: selecione TikTok Shop e use as curvas exportadas. Cada arquivo deve conter o mês completo selecionado. IDs são preservados como texto; produtos equivalentes entre lojas exigem revisão manual quando não há SKU.
- Relatórios: use Shop Analytics_Key metrics em Vendas. Selecione TikTok Shop, confira as colunas e confirme. O programa usa somente as linhas diárias, com GMV, pedidos e unidades, e permite recortes semanais, quinzenais ou mensais dentro do arquivo.
- Ads é opcional. Sem arquivo, os indicadores ficam indisponíveis, não zerados. TikTok ainda não aceita Ads; Shop Promotion List contém promoções, não investimento em publicidade.
- GMV não é repasse líquido. Reembolsos são apresentados sem abatimento adicional. Ticket é GMV dividido por pedidos e pode diferir do AOV da plataforma. Clientes/visitantes únicos não são somados.
- Para comparar resultados com outro período, envie também o relatório diário daquele período. Percentuais de comparação já presentes no arquivo não são usados para reconstruir valores antigos.
- Templates vazios de edição de produtos não fornecem estoque.
- Validação de interface feita com DOM simulado; não substitui inspeção visual no navegador.


## Excel da Curva ABC formatado
O botão de exportar Excel gera cabeçalho azul-escuro com letras brancas, primeira linha congelada e filtros. Nas abas Curva ABC e Curva ABC ID, a linha inteira recebe verde-claro (A), amarelo-claro (B), vermelho-claro (C) ou cinza (Sem vendas), conforme a classificação da própria aba. Colunas monetárias e percentuais mantêm seus formatos. O componente abc-xlsx-styles.js usa o JSZip já incluído no projeto e funciona localmente.

### Importações locais da Shopee e do Mercado Livre

1. Abra **Base da loja**, selecione a loja e carregue ou abra sua base.
2. Na aba **Importações**, selecione a rotina, carregue o XLSX e gere a prévia.
3. Confira as alterações e pendências. Para guardar as alterações no cadastro local, use **Aplicar à base** e **Salvar base nesta loja**. O Excel da revisão contém todas as linhas da prévia.

- Shopee: cadastro com `mass_update_sales`, atualização de venda com `discount` e Curva ABC ou demonstrativo com `parentskudetail`. Use o nome original de um período de 30 dias para o demonstrativo. Só marque que o discount é completo quando ele cobre todas as promoções ativas.
- Mercado Livre: cadastro, preços/tarifas e dimensões pela aba **Anúncios** da exportação; Curva ABC e demonstrativo pela aba **Vendas BR**. Dimensões ficam em colunas da base local; só são aplicadas a anúncios e variações já cadastrados. O repasse vem de **Total (BRL)**. Rateios de pacote são estimativas.
- **Gerar demonstrativo financeiro** gera um Excel independente com resumo, custos por variação e pendências. Edite os custos e despesas no arquivo; esses ajustes não são importados automaticamente em uma geração futura. Resultado parcial usa somente itens com dados suficientes; não substitui conciliação financeira.
- As rotinas leem arquivos locais. Os originais, anúncios nos marketplaces e planilhas Google não são alterados. Consulta de frete via API e publicação no Google Sheets não fazem parte desta integração local.
