# Base da Loja — catálogo Shopee e SKU Interno

Atualização aplicada sobre Marketplace-v1.19.1. A aplicação continua em HTML/CSS/JS puro, com scripts UMD, identidade escura e persistência local na chave `marketplace-store-bases-v1`.

## Uso

1. Selecione a loja Shopee e abra **Base da loja → Importar planilha**.
2. Selecione o arquivo `mass_update_sales` de informações de vendas e a aba do catálogo. O cabeçalho é reconhecido automaticamente, inclusive com instruções `sales_info`.
3. Em **Promoções ativas da Shopee**, selecione juntas todas as planilhas `discount_nominate` vigentes da loja. É possível carregar várias promoções.
4. Clique em **Carregar para revisão**. Confira os contadores, os preços de cadastro/venda, a origem de cada preço, filtre por situação e busque produto, ID ou SKU.
5. Edite o **SKU Interno** na própria tabela. Ao sair do campo ou pressionar Enter, a mudança é aplicada a todas as cores do mesmo anúncio, tamanho e material, inclusive linhas fora da página/filtro atual.
6. Clique em **Confirmar / Salvar base nesta loja**. Uma base existente só é substituída após a confirmação. A prévia sozinha não grava dados.

O SKU usa quatro blocos em maiúsculas: quantidade, produto, tamanho e material. As cores são ignoradas. Dimensões são normalizadas em centímetros, com o maior lado primeiro. `PAD` indica tamanho não identificado; `GER`, material não identificado. Quando ambos aparecem, o registro recebe `Revisar`. Uma edição válida confirma a revisão do grupo; o status de registros anteriores continua `Existente`.

Os contadores de SKUs referem-se às linhas/variações, não à quantidade de códigos distintos. Cores podem compartilhar o mesmo SKU. O grupo é determinado pelos dados de produto/variação e permanece estável durante a edição.

## Preservação de dados

- Correspondência por ID de anúncio + ID de variação, com validação de precisão e bloqueio de IDs científicos.
- Reimportação mantém SKU Interno, custos, taxas, frete, regras e registros ausentes do novo arquivo. Com planilhas de promoções, os preços de venda são atualizados por ID de anúncio + ID de variação: preço de desconto para os presentes, preço de cadastro para os ausentes. Isso também atualiza registros já salvos e remove preços de promoções antigas ausentes da seleção atual.
- Sem arquivos de promoções, preços de venda já salvos são mantidos; novos produtos usam o cadastro. Para retornar toda a loja ao cadastro, marque **Sem promoções ativas**. Essa opção limpa a seleção de arquivos.
- A coluna opcional de preço original do discount_nominate não substitui o preço de cadastro do catálogo. Preços diferentes por cor são mantidos, mesmo quando as cores compartilham SKU Interno.
- Planilhas repetidas com o mesmo preço são deduplicadas. IDs inseguros, preços inválidos e descontos conflitantes impedem a atualização. Se nenhuma variação corresponder à base, o fluxo é bloqueado; correspondências parciais exibem os itens não encontrados na prévia, sem criar registros incompletos.
- Alterar as planilhas de promoções invalida a prévia anterior: clique novamente em **Carregar para revisão** antes de salvar.
- Atualiza os dados de catálogo e preço de cadastro quando não protegidos. SKU da Shopee vazio não apaga o anterior.
- As 13 colunas canônicas vêm primeiro. Colunas adicionais de bases anteriores e suas proteções são preservadas.
- Variações novas recebem preço de cadastro do catálogo e venda da promoção quando presente (caso contrário, do cadastro); custo, lucro, margem, taxa e frete começam pendentes (`null`). A base nova usa `finance.costs: []`.
- Edição de SKU em grupo preserva o vínculo de custos compatíveis, mantendo os custos originais disponíveis. Custos divergentes impedem a edição para revisão.
- A prévia cruza a **base salva**. Alterações anteriores não salvas exigem confirmação de descarte antes de carregar outra prévia.
- Mudanças na base salva após a geração da prévia exigem nova revisão. Falha de armazenamento preserva a prévia para nova tentativa.
- O importador anterior de modelos financeiros Shopee (Anúncios, SKUs e Custos, Custos - Cliente) e o fluxo do Mercado Livre permanecem disponíveis. Os modelos financeiros Shopee também aceitam as promoções selecionadas; itens sem correspondência precisam ser revisados pelo fluxo mass_update_sales.

## Código

- `shopee-sku-core.js`: geração, parser, leitura/adaptação, upsert, edição por grupo e conversão para tabela.
- `marketplace-imports-core.js`: expõe os leitores existentes como `lerFonteShopee` e `lerDescontosShopee`, reutilizados pelos adaptadores; as rotinas anteriores não foram alteradas.
- `store-base.js`, `store-base.css`, `index.html`: prévia, controles, integração e salvamento na transação existente. Nenhuma dependência de produção adicionada.

## Validação executada

```bash
node test_shopee_sku.js
node test_shopee_promotions.js
node test_shopee_sku_ui.js
node test_core.js
node test_base_finance.js
node test_marketplace_imports.js
node test_marketplace_imports_ui.js
node test_db_browser_adapter.js
```

Todos passaram. O teste financeiro existente foi executado com as duas planilhas originais esperadas pelo próprio teste em `../../upload`. Essas planilhas privadas não estão incluídas no pacote. Os novos testes de núcleo e interface em Node são autossuficientes; o teste de interface também utiliza opcionalmente o catálogo real quando disponível.

Teste adicional com `mass_update_sales_info_485569855_20261126194040-alice.xlsx`: 304 anúncios, 3.268 variações, 3.006 sugestões geradas e 262 itens para revisão. A reimportação preservou os 3.268 SKUs existentes.

Correção de promoções: testado com o arquivo anexado `discount_nominate_2026-11-26-alice(1).xlsx`. As 1.358 variações tiveram correspondência no catálogo; 1.358 preços de venda foram obtidos das promoções e 1.910 usaram o cadastro. Nenhum desconto ficou sem correspondência. Reimportar o mesmo conjunto não gerou novas alterações de preços.

Os oito testes Node listados acima passaram, incluindo alterações de fonte após a prévia, leitura assíncrona durante troca de loja, falha de salvamento, múltiplas promoções e preservação de custos/SKUs.

`test_shopee_sku_browser.js` contém o cenário de navegador com Playwright. Não foi executado até o fim neste ambiente: o Chromium não estava instalado e o download foi bloqueado pela rede (HTTP 403). A validação de interface concluída foi a integração em Node, sem inspeção visual de desktop/mobile. Para executar em ambiente com Playwright e Chromium:

```bash
node test_shopee_sku_browser.js
# Ou com navegador já instalado:
CHROMIUM_EXECUTABLE=/caminho/para/chromium node test_shopee_sku_browser.js
```
