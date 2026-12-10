# Gestão Marketplace

Aplicação web local para organizar e analisar a operação de sellers, revendedores, produtores e analistas de marketplace. Centraliza dados de lojas, resultados, catálogo, custos, precificação, estoque, promoções e rotinas de trabalho.

**Versão de referência:** 1.19.1, com as atualizações posteriores documentadas até 01/12/2026. O ZIP recebido se chama `Marketplace-v1.2.zip`, mas sua pasta interna e a documentação identificam a linha 1.19.1. Não há manifesto de versão ou histórico Git incluído que confirme uma nova numeração.

## Funcionalidades

| Área | Recursos |
| --- | --- |
| Dashboard | Seleção de cliente e loja, indicadores consolidados, comparação mensal, histórico, calendário e participação de faturamento. |
| Analista | Tarefas, recorrências, calendário, Kanban, gestão de contas, pendências, aprovações, histórico e feedback. |
| Relatórios | Importação de vendas e Ads, comparação de períodos, métricas e exportação. |
| Curva ABC | Classificação por faturamento, anúncios e SKUs, comparação mensal e entre lojas, identificação de itens sem vendas e exportação Excel. |
| Estoque | Cruzamento de saldo e Curva ABC, filtros e exportação de produtos para revisão. |
| Base da loja | Catálogo independente por loja, SKU interno, custos, taxas, preços, lucro, margem e edição em lote. |
| Central de planilhas | Atualização de base, conferência de SKUs, comparação de arquivos e revisão antes da exportação. |
| Rotinas comerciais | Planejamento de preços e promoções em lote; oferta relâmpago Shopee. |
| Planejador de Ads | Análise e planejamento de investimento a partir dos dados importados. |
| Calculadora e cadastro | Precificação, margem real, perfis de taxas, geração de conteúdo de anúncios e recebimento de arquivos de fornecedores. |
| Configurações | Cadastro de clientes e lojas, backup, restauração e gestão do banco local. |

### Cobertura por marketplace

| Recurso | Shopee | Mercado Livre | TikTok Shop |
| --- | --- | --- | --- |
| Dashboard e relatórios de vendas | Sim | Sim | Sim |
| Relatórios de Ads | Sim | Sim | GMV Max diário |
| Curva ABC e comparações | Sim | Sim | Sim |
| Base e importações específicas de catálogo/preços | Sim | Sim | Não equiparadas às de Shopee/ML |
| Estoque | Relatório de estoque compatível | Exportação de estoque do depósito, conforme fonte | Não assumir compatibilidade com templates vazios |
| Oferta relâmpago | Sim | — | — |

Amazon e Magalu também aparecem nos perfis da calculadora e no cadastro de marketplaces; isso não implica suporte aos mesmos importadores e relatórios especializados. Para cada ferramenta, confira os formatos disponíveis na interface.

## Requisitos e execução

- Navegador moderno com JavaScript, IndexedDB e armazenamento local habilitados.
- Servidor HTTP estático local ou hospedagem estática. Python é uma opção para servir arquivos, não uma dependência da aplicação.
- Node.js apenas para os testes automatizados; Node 22 foi usado na verificação documental de 01/12/2026.

Não existe etapa de build, `npm install`, backend ou banco de dados remoto necessários à execução atual. As bibliotecas de planilhas e ZIP acompanham o projeto.

1. Extraia o ZIP e abra o terminal na pasta que contém `index.html`.
2. Execute um dos comandos abaixo:

```bash
# Linux/macOS (ou Windows com python disponível)
python3 -m http.server 8000
# Windows, alternativa
py -m http.server 8000
```

3. Acesse [http://localhost:8000](http://localhost:8000) no navegador.
4. Mantenha a mesma origem (protocolo, host e porta) e perfil do navegador ao retornar.

Evite executar por `file://`: o comportamento do armazenamento e do carregamento pode variar entre navegadores. Se mudar de endereço ou computador, exporte um backup antes e restaure na nova origem.

## Primeiros passos

1. Cadastre o cliente e suas lojas em **Gerenciar clientes e lojas**.
2. Selecione o cliente e a loja que deseja trabalhar.
3. Em **Relatórios**, importe vendas e Ads do período correto, revise as fontes e salve os resultados para alimentar o dashboard.
4. Em **Base da loja**, crie uma base ou importe um catálogo/modelo financeiro. Revise antes de aplicar e salve explicitamente na loja.
5. Utilize Curva ABC, Estoque, Central de planilhas e Rotinas comerciais conforme a operação.
6. Configure a aba **Analista** e revise o planejamento inicial de contas, responsáveis e rotinas.
7. Exporte backups regularmente e antes de atualizar a aplicação.

### Arquivos de entrada usuais

| Marketplace | Finalidade | Fonte esperada |
| --- | --- | --- |
| Shopee | Vendas / Curva ABC | `parentskudetail`; relatórios de desempenho de conta conforme o fluxo |
| Shopee | Catálogo e preços | `mass_update_sales` / aba `sales_info` |
| Shopee | Promoções | `discount_nominate` (uma ou várias planilhas vigentes) |
| Mercado Livre | Vendas | Exportação com aba `Vendas BR` |
| Mercado Livre | Catálogo / estoque / dimensões | Exportação de anúncios ou estoque com os cabeçalhos exigidos por cada ferramenta |
| Mercado Livre | Ads | Relatório Product Ads compatível com o período |
| TikTok Shop | Vendas | `Shop Analytics_Key metrics`, linhas diárias |
| TikTok Shop | Ads | `Campaign overview data`, GMV Max diário |
| TikTok Shop | Curva ABC | `product_list` / desempenho de produtos |

Os arquivos aceitos variam por ferramenta. A aplicação trabalha com XLSX/XLS/CSV/TSV em fluxos de importação pertinentes; o recebimento de fornecedores também aceita ZIP, DOCX e imagens. Consulte os guias de upload da interface. Não substitua o relatório original por um template vazio ou dados de outro período.

## Regras e limitações importantes

- A aplicação processa os arquivos localmente e não publica alterações nos marketplaces.
- Valores indisponíveis não devem ser tratados como zero. Custos ausentes ou conflitantes deixam lucro/margem pendentes.
- Métricas consolidadas dependem da cobertura das lojas e da compatibilidade de períodos e atribuição de Ads.
- ROAS = receita atribuída / investimento. TACOS = investimento / faturamento × 100. ROI GMV Max inclui atribuição paga e orgânica e não equivale necessariamente ao ROAS de outros canais.
- A Curva ABC utiliza faturamento acumulado, com limites padrão de 80% e 95% e primeira posição classificada como A. Itens sem vendas são tratados separadamente.
- No Mercado Livre, confira o contexto do estoque: o template de depósito do vendedor não representa o estoque Full. O formato de ABC ML preserva a tarifa de envio disponível na fonte, sem estimá-la.
- Taxas, frete e condições comerciais exigem revisão. Os perfis de precificação são referências configuráveis, não uma consulta oficial em tempo real. Veja [PESQUISA_TAXAS_2026-10-20.md](PESQUISA_TAXAS_2026-10-20.md).
- A agenda do Analista só gera ciclos quando o aplicativo está aberto ou é reaberto. Não há notificações ou execução em servidor.

## Dados e backup

Os principais dados ficam no IndexedDB `marketplace-local-db`, em registros JSON compactados com JSZip. Preferências não migradas podem ficar no `localStorage`. Dados de outra origem/perfil de navegador não são compartilhados automaticamente.

Use **Configurações** ou **Banco local** no menu lateral para baixar backups, restaurar e conferir o estado de gravação. O backup atual é ZIP com `backup.json` (schema 2); backups JSON legados compatíveis também são aceitos. A restauração altera dados existentes após validação e confirmação. Não feche a aba enquanto houver gravações pendentes; em caso de erro, use o backup de emergência.

## Testes

Execute os testes a partir da pasta que contém os scripts:

```bash
node test_core.js
node test_db.js
node test_abc_core.js
node test_abc_ml_format.js
node test_stock_ml.js
node test_shopee_sku.js
node test_shopee_promotions.js
node test_analyst.js
node test_portfolio.js
```

O projeto contém 64 arquivos `test_*.js`, incluindo testes de núcleo, integração com DOM simulado e testes de navegador. Alguns exigem planilhas privadas não incluídas ou Playwright/Chromium. Consulte [AGENTS.md](AGENTS.md) para orientar a validação.

## Publicação

É possível publicar em hospedagem estática, como Cloudflare Pages. Utilize a pasta que contém `index.html` como raiz de publicação, sem comando de build. Preserve a ordem e os caminhos dos scripts, CSS e bibliotecas locais. Teste o carregamento, a importação e o backup na origem publicada. A publicação não converte o aplicativo em SaaS nem sincroniza os dados entre usuários.

## Documentação

- [AGENTS.md](AGENTS.md): instruções de manutenção e regras para agentes de código.
- [ARCHITECTURE.md](ARCHITECTURE.md): arquitetura, módulos, dados e limites técnicos.
- [CHANGELOG.md](CHANGELOG.md): histórico de versões e documentação histórica preservada.
- [ANALISTA.md](ANALISTA.md): configuração e regras do painel Analista.
- [SHOPEE_BASE.md](SHOPEE_BASE.md): importação do catálogo, SKU e promoções Shopee.
- [PESQUISA_TAXAS_2026-10-20.md](PESQUISA_TAXAS_2026-10-20.md): referência histórica de taxas.

As bibliotecas de terceiros têm licenças próprias em `LICENSE-XLSX.txt` e `LICENSE-JSZIP.txt`. O pacote não contém uma licença explícita para o código autoral do projeto; não presumir licença de distribuição.
