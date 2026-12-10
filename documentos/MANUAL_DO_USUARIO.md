# Manual do Usuário — Análise e Gestão de Marketplaces

Bem-vindo ao guia prático do sistema **Análise e Gestão de Marketplaces**.  
Este manual explica, de forma simples e direta, **como usar cada ferramenta do menu** e **exatamente quais planilhas baixar e subir** em cada etapa.

> **Importante sobre seus dados:** o sistema funciona direto no navegador e **não envia suas planilhas para nenhum servidor externo**. Tudo fica salvo apenas no seu computador. Por isso, lembre-se de baixar um **Backup** regularmente em **Configurações**.

---

## 1. Primeiros passos (comece por aqui)

1. **Abra o sistema:** dê um duplo clique no arquivo `index.html` (abre no Chrome ou Edge).
2. **Cadastre seu cliente e suas lojas:**
   - No menu lateral esquerdo, clique em **Selecionar cliente → Gerenciar clientes e lojas** (ou vá em **Configurações**).
   - Cadastre o **Nome do cliente** (ex.: *Casa Pereira*) e adicione cada **Loja** escolhendo o marketplace (**Shopee**, **Mercado Livre**, **TikTok Shop**, etc.).
3. **Escolha o cliente no topo do menu lateral** antes de trabalhar — assim cada análise, curva ABC e base de anúncios fica organizada no cliente certo.
4. **Tema Claro / Escuro:** você pode alternar entre modo claro e escuro pelo botão no topo do menu lateral.

---

## 2. Guia rápido: qual planilha subir em cada ferramenta?

Use esta tabela como consulta rápida no dia a dia:

| Ferramenta | Shopee | Mercado Livre | TikTok Shop |
| --- | --- | --- | --- |
| **Curva ABC** | Relatório de desempenho de produtos (`parentskudetail` — aba *Produto Pago*) | Relatório de vendas (`Vendas BR` / Mercado Livre) | *Product data* / exportação de vendas por produto (GMV) |
| **Estoque** | Planilha de estoque/produtos da loja + **Curva ABC** (atual ou exportada) | Planilha de anúncios/estoque do ML + **Curva ABC** (atual ou exportada) | *Indisponível para estoque* |
| **Relatórios** | **Vendas:** `parentskudetail` (ou resumo diário *Produto Pago*)<br>**Ads:** *Dados Gerais de Anúncios* | **Vendas:** *Vendas BR / Mercado Livre e Mercado Shops*<br>**Ads:** *Product Ads* (anúncios patrocinados) | **Vendas:** *Shop Analytics · Key metrics*<br>**Ads:** *Campaign overview data* (GMV Max) |
| **Relatório Mensal** *(complementos opcionais)* | *Visão Geral de Vendas* (Pedidos, Ticket Médio, Conversão) + Ads por produto (*Dados Gerais* / *Grupo de Anúncios*) | *Desempenho das Publicações* (Visitas, Conversão, Qtd. Anúncios) + *Product Ads* | *Shop Analytics · Key metrics* + *Desempenho de Produtos* |
| **Planejador de Ads** | **Curva ABC** (atual ou arquivo Excel exportado pelo programa) | **Curva ABC** (atual ou arquivo Excel exportado pelo programa) | — |
| **Base da loja** | Base de anúncios (aba *Anúncios*) + planilhas de promoções ativas (`discount_nominate`) | Base de dados ML (aba *Anúncios*, *SKUs e Custos*, *Custos - Cliente*) | Planilha de catálogo (aba *Anúncios*) |
| **Planilhas (Central)** | Qualquer base antiga + exportação nova do marketplace para atualizar, conferir SKUs ou comparar | Qualquer base antiga + exportação nova do marketplace | Qualquer base antiga + exportação nova |
| **Precificação em massa** | *(Em breve)* | **Base de Dados ML** (*Anúncios*, *SKUs e Custos*, *Custos - Cliente*, *Dimensões dos Anúncios*, *Tabela_Faixas*) ou planilha simples com SKU, Custo e Peso | *(Em breve)* |
| **Oferta Relâmpago** | **1.** `parentskudetail` (desempenho)<br>**2.** Planilhas de promoções ativas (`discount_nominate` ou aba *Produto Pago*) | *(Exclusivo Shopee)* | *(Exclusivo Shopee)* |

---

## 3. Como usar cada ferramenta (passo a passo)

### Visão geral

#### Painel
**Para que serve:** mostrar em uma única tela os resultados consolidados do cliente selecionado (faturamento, investimento em Ads, ROAS, TACOS, participação de cada loja e calendário de relatórios salvos).

- **Quais planilhas subir:** nenhuma diretamente — ele é preenchido automaticamente quando você gera e salva análises em **Relatórios** ou **Curva ABC**.
- **Como usar:**
  1. Escolha a **Loja** (ou *Todas as lojas*) e o **Período** no topo.
  2. Na aba **Analista** (dentro do Painel), compare dois períodos salvos para ver quais produtos mais subiram ou caíram no faturamento.
  3. Na aba **Geral**, use os atalhos rápidos para ir direto às tarefas mais comuns e conferir pendências da loja.

---

### Organização

#### Analista
**Para que serve:** organizar a rotina operacional de **todas as contas** em um só lugar (tarefas diárias, entregas, pendências e acompanhamento do cliente).

- **Quais planilhas subir:** nenhuma.
- **Como usar:**
  1. Use as abas internas (**Visão geral**, **Minha rotina**, **Calendário**, **Kanban**, **Gestão de contas**, **Pendências**, **Histórico** e **Feedback**).
  2. Clique em **+ Nova tarefa** para cadastrar entregas ou use **Rotinas** para criar tarefas recorrentes a partir de modelos prontos.

---

### Análises

#### Curva ABC
**Para que serve:** descobrir quais anúncios trazem a maior parte do faturamento (por padrão: **Classe A** até 80%, **Classe B** até 95%, **Classe C** restante) para priorizar estoque, preço e Ads.

- **Quais planilhas subir:**
  - **Shopee:** `parentskudetail` (vendas pagas).
  - **Mercado Livre:** relatório de vendas (`Vendas BR`).
  - **TikTok Shop:** relatório de vendas por produto (GMV).
  - **Outro / genérico:** qualquer `.xlsx` ou `.csv` que tenha uma coluna de **ID do anúncio** e uma coluna de **Faturamento**.
- **Como usar:**
  1. Informe o **Período (mês)** e o **Marketplace**.
  2. Arraste ou selecione uma ou mais planilhas de vendas.
  3. Clique em **Gerar Curva ABC**.
  4. Clique em **Salvar análise** (para guardar no histórico e reutilizar em Estoque e Ads) ou baixe em Excel (**Baixar ABC por ID** ou **Baixar ABC com variações**).
- **Recursos extras no final da tela:**
  - **Comparar produtos entre lojas:** suba a *ABC por ID* exportada pelo programa de 2 ou 3 lojas do mesmo mês para ver sobreposição de Classe A.
  - **Comparar períodos da Curva ABC:** escolha duas análises salvas (ou suba duas *ABC por ID* de meses diferentes) para ver crescimento, queda e mudança de classe.

#### Estoque
**Para que serve:** cruzar o saldo atual de estoque com a **Curva ABC** para saber exatamente quais produtos Classe A e B estão zerados ou acabando.

- **Quais planilhas subir:**
  1. **Planilha de estoque** da loja (exportação com ID/SKU e quantidade disponível — Shopee ou Mercado Livre).
  2. **Curva ABC** (clique em **Usar análise atual** ou envie o arquivo *ABC por ID* exportado pelo programa).
- **Como usar:**
  1. Defina o limite de **Estoque baixo** (ex.: até `5` unidades).
  2. Filtre por **Somente zerados**, **Estoque baixo** ou por classe (**A, B, C**).
  3. Clique em **Baixar Contagem Estoque** para gerar o Excel pronto para reposição.

#### Relatórios
**Para que serve:** juntar vendas e publicidade (Ads) de uma loja em um período (semanal, quinzenal, mensal ou personalizado) para calcular faturamento, investimento, ROAS e TACOS, gerar apresentação em PDF/HTML/Excel e alimentar o **Painel** e o **Relatório Mensal**.

- **Quais planilhas subir:**
  - **Shopee:**
    - *Vendas:* `parentskudetail` (somente totais dos anúncios, aba *Produto Pago*) ou resumo diário *Produto Pago*.
    - *Ads (opcional):* *Dados Gerais de Anúncios* (Despesas e GMV).
  - **Mercado Livre:**
    - *Vendas:* *Vendas BR / Mercado Livre e Mercado Shops*.
    - *Ads (opcional):* *Product Ads* (anúncios patrocinados).
  - **TikTok Shop:**
    - *Vendas:* *Shop Analytics · Key metrics*.
    - *Ads (opcional):* *Campaign overview data* por dia (GMV Max).
- **Como usar:**
  1. Confirme a loja, o marketplace e o período (data inicial e final).
  2. Envie o arquivo de vendas e, se tiver, o arquivo de Ads do mesmo período.
  3. *(Opcional)* Marque **Comparar com um período anterior** para subir também os arquivos do período anterior.
  4. Clique em **Gerar relatório**, escreva suas observações para o cliente e exporte em **PDF**, **HTML** ou **Excel completo**.

#### Relatório Mensal
**Para que serve:** montar automaticamente o resumo consolidado do cliente (mês atual comparado ao mês anterior) pronto para copiar e colar na apresentação mensal.

- **Quais planilhas subir:**
  - Os números principais já vêm dos **Relatórios** mensais salvos.
  - Em **Complementos opcionais**, você pode enviar planilhas extras para enriquecer a apresentação:
    - **Shopee:** *Visão Geral de Vendas* (Pedidos, Ticket Médio e Conversão) + Ads por produto (*Dados Gerais de Anúncios* + *Grupo de Anúncios*).
    - **Mercado Livre:** *Desempenho das Publicações* (Visitas, Conversão e Qtd. de Anúncios) + *Product Ads*.
    - **TikTok Shop:** *Shop Analytics · Key metrics* (Visitantes e Conversão) + *Desempenho de Produtos* (Qtd. de Anúncios, Produtos com Venda e Top 5).
- **Como usar:**
  1. Escolha o **Mês de referência** (o cliente ativo já aparece preenchido).
  2. Se quiser incluir visitas, conversão e Ads por Curva A/B/C, abra **Complementos opcionais** e envie as planilhas da loja.
  3. Clique em **Copiar números** para levar o resumo pronto para sua apresentação.

#### Planejador de Ads
**Para que serve:** sugerir quais produtos impulsionar na semana e como dividir sua verba de Ads com segurança, respeitando a margem do produto.

- **Quais planilhas subir:** apenas a **Curva ABC** da loja (clique em **Usar Curva ABC atual** ou envie o arquivo *ABC por ID* exportado pelo programa).
- **Como usar:**
  1. Carregue a Curva ABC e confirme conta e mês.
  2. Informe o **Máximo disponível por semana (R$)**, quantos produtos quer impulsionar, o **Objetivo** (priorizar vendas ou testar itens menores) e a **Margem estimada antes de Ads (%)**.
  3. Clique em **Sugerir plano semanal**, revise os produtos selecionados, confirme que têm estoque e clique em **Baixar plano semanal**.

---

### Catálogo

#### Base da loja
**Para que serve:** manter o cadastro organizado dos anúncios da loja, seus **SKUs internos**, **custos de compra/produção**, **despesas da loja** (Ads, Impostos, Outras despesas) e atualizar preços em lote.

- **Quais planilhas subir:**
  - **Planilha de base do cliente** (`.xlsx`/`.xls`/`.csv` — nos modelos Shopee e ML, selecione a aba *Anúncios*; custos e despesas são lidos do mesmo arquivo).
  - **Na Shopee (opcional):** você pode anexar juntas todas as planilhas de **Promoções ativas (`discount_nominate`)** para atualizar automaticamente o preço de venda com desconto.
  - Na aba interna **Importações**, você também pode subir planilhas do marketplace para atualizar a base já salva com prévia antes de aplicar.
- **Como usar:**
  1. Em **Carregar ou criar base**, importe a planilha (ou abra uma base já salva).
  2. Confira a prévia de anúncios e **SKU Interno** e clique em **Salvar base nesta loja**.
  3. Use as subabas **Anúncios**, **Custos e despesas**, **Preços em lote** e **Importações** para manter o catálogo sempre atualizado e clique em **Exportar Excel** quando precisar.

#### Planilhas (Central de planilhas)
**Para que serve:** fazer manutenção rápida em planilhas grandes sem perder dados nem estragar o arquivo original. Possui 3 modos:
1. **Atualizar base:** cruza sua base atual com uma nova exportação do marketplace para preencher campos vazios e adicionar anúncios novos.
2. **Conferir SKUs:** identifica SKUs ausentes ou fora do padrão e sugere códigos automáticos.
3. **Comparar arquivos:** compara duas versões de uma planilha para destacar exatamente o que mudou.

- **Quais planilhas subir:**
  - *Atualizar base:* **Arquivo 1** = sua base atual; **Arquivo 2** = nova exportação do marketplace.
  - *Conferir SKUs:* a planilha de catálogo que deseja padronizar.
  - *Comparar arquivos:* **Arquivo 1** = versão anterior; **Arquivo 2** = versão atual.
- **Como usar:** selecione o modo, suba os arquivos, clique em **Revisar**, desmarque o que não quiser aplicar e clique em **Baixar Excel revisado**.

---

### Operação comercial

#### Preços (Calculadora)
**Para que serve:** calcular rapidamente o preço ideal de venda ou descobrir a margem real de **um produto por vez** (Shopee, Mercado Livre, Amazon, Magalu ou Personalizado).

- **Quais planilhas subir:** nenhuma (preenchimento direto na tela).
- **Como usar:**
  1. Escolha o modo (**Precificar Produto** ou **Descobrir Margem**) e o **Marketplace**.
  2. Informe custo, frete/embalagem, imposto (%), comissão (%), Ads (%), promoção (%) e margem desejada.
  3. *(Opcional)* Cole preços de concorrentes para ver a análise de competitividade e compare automaticamente os cenários entre marketplaces.

#### Precificação em massa (Mercado Livre — Matriz 2026)
**Para que serve:** precificar um catálogo inteiro do Mercado Livre de uma vez usando a **matriz 2026 de peso × faixa de preço**, sem erro circular de faixa, calculando tanto o **Preço de Venda** quanto o **Preço de Cadastro** (para a Central de Promoções) e alertando sobre produtos em **zona de salto de faixa** (ex.: `R$ 78,99 → R$ 79,00+`).

- **Quais planilhas subir (duas opções):**
  - **Opção 1 — Base de Dados Mercado Livre (modelo completo):** arquivo `.xlsx` contendo as abas `Anúncios`, `SKUs e Custos`, `Custos - Cliente`, `Dimensões dos Anúncios` e `Tabela_Faixas`. O sistema cruza tudo automaticamente (e, se `Dimensões dos Anúncios` estiver vazia, pode inferir a faixa de peso pelo frete atual).
  - **Opção 2 — Planilha simples (`.xlsx`, `.xls` ou `.csv`):** qualquer tabela com colunas de `SKU`, `Produto`, `Custo`, `Peso (kg)` (e opcionalmente `Altura`, `Largura`, `Comprimento` em cm para cálculo de peso cubado e `Tarifa de Venda %`). Você pode clicar em **Baixar planilha modelo** para pegar um exemplo pronto.
- **Como usar:**
  1. Clique em **Escolher arquivo** (ou arraste a planilha para a área tracejada).
  2. Ajuste os **Parâmetros globais** (comissão, imposto, Ads, embalagem, meta em **Margem %** ou **Lucro R$**, desconto de cadastro como `15% (/0,85)` ou `25% (/0,75)` e arredondamento `,99` / `,90` / exato).
  3. Revise a tabela na tela:
     - Você pode editar **Custo**, **Peso (kg)** e **Comissão (%)** direto na linha;
     - Nos itens marcados com **Zona de salto de faixa**, clique em **Usar R$ 78,99** (ou use o botão em lote no topo) se quiser travar o preço no teto da faixa anterior;
     - Use o filtro **Pendentes** para localizar rapidamente itens sem custo ou sem peso.
  4. Clique em **Baixar Excel precificado** para gerar a planilha final pronta.

#### Oferta Relâmpago (Shopee)
**Para que serve:** selecionar automaticamente até **20 produtos** (15 comprovados em vendas + 5 para teste), ajustar os preços por variação respeitando as regras de desconto da Shopee e exportar o arquivo pronto para subir na plataforma.

- **Quais planilhas subir:**
  1. **Desempenho dos produtos:** relatório `parentskudetail` da Shopee.
  2. **Preços das promoções:** todas as planilhas de promoções ativas da mesma loja juntas (`discount_nominate` ou relatório de promoção com aba *Produto Pago*).
- **Como usar:**
  1. Selecione uma loja Shopee, suba os arquivos e clique em **Analisar e sugerir 15 + 5**.
  2. Revise os 20 produtos sugeridos (você pode desmarcar e trocar qualquer item).
  3. Ajuste os preços por variação (manualmente ou em lote no topo da tabela).
  4. Marque a caixa de conferência e clique em **Exportar para Shopee**.

#### Rotinas (Rotinas comerciais)
**Para que serve:** reunir 6 rotinas rápidas de conferência operacional em um só lugar:
- **Promoções:** planejar descontos em lote (por planilha ou simulação rápida) conferindo quem fica dentro ou abaixo da margem mínima.
- **Custos por SKU:** atualizar custos em lote na base a partir de uma planilha de custos por SKU.
- **Rentabilidade:** auditar lucro e margem real dos produtos vendidos.
- **Reposição:** conferir necessidade de reposição a partir de vendas e estoque.
- **Resumo semanal:** gerar um resumo rápido da semana para enviar ao cliente (com botão *Copiar resumo*).
- **Validar anúncios:** checar campos ausentes, erros de cadastro e pendências na planilha de anúncios.

- **Quais planilhas subir:** ao clicar em cada uma das 6 subabas, a própria tela indica nos cartões numerados qual planilha enviar (geralmente sua base de anúncios, planilha de custos ou relatório de vendas/estoque do marketplace).

---

### Preferências

#### Configurações
**Para que serve:** cadastrar/editar/excluir clientes e lojas, acompanhar o espaço do banco local e fazer cópias de segurança.

- **Como proteger seus dados (Backup):**
  - Clique em **Baixar backup** regularmente (ex.: uma vez por semana ou após grandes importações) para salvar um arquivo `.json`/`.zip` no seu computador.
  - Se trocar de computador ou limpar o navegador, clique em **Restaurar backup** e selecione o arquivo salvo.

---

## 4. Boas práticas e dúvidas frequentes

- **Custo em branco nunca vira R$ 0:** quando um produto está sem custo cadastrado, o sistema marca o item como **Pendente** em vez de calcular um lucro falso. Preencha o custo para liberar o cálculo.
- **Códigos de anúncios e SKUs (como `MLB...` ou zeros à esquerda):** o sistema preserva IDs como texto nas exportações para evitar que o Excel corte números longos.
- **Arquivos originais nunca são alterados:** toda exportação gera um **novo arquivo Excel**; suas planilhas originais permanecem intactas.
- **Qualidade dos números:** confira sempre se os relatórios de vendas e Ads enviados pertencem à **mesma loja** e ao **mesmo período** antes de gerar relatórios ou comparativos.
