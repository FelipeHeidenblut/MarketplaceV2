# Dashboard Analista

Atualização sobre Marketplace-v1.19.1. Acesse **Analista**, no menu lateral. O painel é global: acompanha todas as contas do planejamento, sem depender do cliente selecionado no painel de vendas.

## Primeiro uso

1. Em **Configurar**, confira as contas e associe cada uma à carteira **Laura e Thais** ou **Gracieli**. As associações começam em branco porque essa divisão ainda não foi informada.
2. Confira os dias de foco e o expediente. As cinco lojas e oito contas já vêm cadastradas como planejamento, sem criar ou alterar sellers no cadastro financeiro.
3. Em **Rotinas**, ajuste a frequência, o início, o fim e as contas de cada atividade. As inspeções, os grupos e as penalidades começam como diárias. Promoções e manutenção dos dados começam como semanais, no dia de foco de cada conta.
4. Use **Nova tarefa** para demandas avulsas ou **Criar tarefa** no catálogo de rotinas. Para repetição automática, cadastre ou edite uma rotina em **Rotinas**.
5. Abra uma tarefa para editar status, prazo, evidência, observações e aprovação. É possível concluir diretamente na tabela quando a aprovação já está resolvida.

## Planejamento inicial

| Dia | Loja | Marketplaces |
| --- | --- | --- |
| Segunda | Alice Decorações | Shopee e Mercado Livre |
| Terça | CR Enxovais | Shopee |
| Quarta | Enxovais Laura | Shopee |
| Quinta | Lola Enxovais | Shopee, Mercado Livre e TikTok Shop |
| Sexta | Marisa House | Mercado Livre |

O indicador de inspeções semanais é calculado como contas ativas × dias de trabalho: inicialmente 8 × 5 = 40. Não é uma contagem fixa nem uma afirmação de inspeções já realizadas. O expediente inicial vai das 08h às 17h, com os nove blocos sugeridos, incluindo almoço. Dias, horários, blocos, contas e carteiras são configuráveis.

## Visões e filtros

- **Visão geral:** estrutura da carteira, produtividade por prazo, cronograma semanal, expediente e atrasos anteriores ao período.
- **Minha rotina:** tarefas do dia escolhido e pendências anteriores. Não aplica as datas globais; os demais filtros continuam ativos.
- **Calendário:** visão semanal/mensal, escolha do dia e prévia dos próximos ciclos. Usa o período exibido no calendário.
- **Kanban:** colunas por status; abra um cartão para mudar seu status. Não depende de arrastar cartões.
- **Gestão de contas:** acompanhamento de entregas, pendências e atrasos de cada conta. Contas podem ser desativadas, preservando seus registros.
- **Pendências:** atrasos, espera pelo seller e aprovações de todas as datas, respeitando os filtros de conta, prioridade, busca e status.
- **Histórico:** criação, geração automática e alterações, com data e detalhes. O período filtra a data do evento.
- **Feedback:** resumo diário, semanal ou por período personalizado. Pode ser complementado, copiado e baixado em TXT. Nenhuma mensagem é enviada automaticamente.

Os filtros incluem carteira, loja, marketplace, prioridade, status, período e busca. A produtividade considera os registros efetivamente criados; as previsões futuras aparecem no calendário. A taxa de conclusão exclui canceladas do denominador. Atrasadas e tarefas aguardando aprovação também fazem parte das pendentes; os indicadores não devem ser somados.

## Recorrência e preservação do histórico

- Cada ciclo recebe uma tarefa independente, com chave única por rotina, conta e data. Abrir o aplicativo novamente não duplica tarefas.
- A geração começa na primeira utilização, sem inventar inspeções anteriores. Novas rotinas devem começar hoje ou no futuro. Demandas antigas podem ser registradas como tarefas pontuais.
- **Diária:** usa os dias de trabalho configurados.
- **Semanal:** usa o dia de foco de cada conta ou um dia útil específico escolhido na rotina.
- **Mensal:** usa o dia escolhido, limitado ao último dia do mês. Se cair em dia não útil, antecipa para o dia de trabalho anterior dentro daquele mês. Para o início do mês sem dia útil anterior, usa o primeiro dia de trabalho do mês.
- **Contínua, após importação, mediante autorização e conforme ocorrência:** ficam no catálogo para criação manual sob demanda. Não são geradas a cada recarga nem disparadas por importações sem confirmação do analista.
- O aplicativo local não executa enquanto está fechado. Ao reabrir a aba Analista, retomar o foco ou virar o dia com ela aberta, ele confere os ciclos decorridos e cria os registros faltantes. Datas futuras são apenas previsões até o dia do ciclo.
- Pausar a rotina interrompe a geração. Reativar não gera retroativamente o intervalo em que esteve pausada.
- Alterar rotina, dia de foco, carteira ou nome da conta afeta os próximos ciclos. Os registros anteriores preservam os dados da época. Editar uma tarefa afeta apenas aquela ocorrência.
- Concluir ou cancelar não exclui registros. Reabrir uma tarefa remove a data de conclusão atual, mas a conclusão anterior continua registrada no histórico de alterações.
- Atraso é calculado pelo prazo, sem substituir “Aguardando aprovação” ou “Aguardando retorno do seller”. “Atrasada” é um filtro/indicador e não um status manual.

## Aprovações

O campo de aprovação é um registro manual do analista; não existe autenticação do gestor nesta aplicação local. Tarefas que exigem aprovação só podem iniciar ou concluir após informar **Aprovada** e o nome de quem autorizou. As rotinas sugeridas de Ads e afiliados já exigem essa aprovação. A evidência pode ser um link, ID de anúncio ou referência a relatório; arquivos anexos não são armazenados.

## Dados locais e compatibilidade

A nova chave `marketplace-analyst-v1` usa a mesma transação e compactação do banco existente. O valor é `{ workspace: ... }`, versionado internamente. Tarefas, rotinas, configurações e histórico entram no backup geral em **Configurações**. Backups antigos que não contêm essa chave continuam aceitos e não apagam tarefas existentes. Restaurar um backup que contém dados do Analista substitui esse conjunto como parte da transação do backup.

A agenda é independente das bases financeiras por loja. Excluir um seller do cadastro financeiro não apaga entregas da agenda do Analista; desative sua conta no planejamento para interromper novos ciclos. O vínculo opcional com uma loja existente é apenas uma referência de cadastro.

A atualização mantém HTML/CSS/JS puro, módulos UMD, carregamento por `data-app-src` e o visual escuro. Não acrescenta servidor, banco externo, bundler ou dependências de produção.

## Verificação

Testes novos, executáveis com Node.js:

```sh
node test_analyst.js
node test_analyst_ui.js
node test_analyst_storage.js
```

Cobrem recorrência idempotente, 40 inspeções por semana, mensalidade/ano bissexto, pausa, conclusão/reabertura, aprovações, filtros, resumo, formulários, erros de gravação, escape de HTML, armazenamento compactado, recarga e backup.

Também foram executados os testes existentes de core, banco, boot, backup, adaptador, contas, dashboard por cliente, importações e Base Shopee. A interface foi verificada com DOM simulado. A revisão visual em navegador real ficou pendente: o executável de Chromium não está disponível neste ambiente, e o download foi bloqueado (HTTP 403).
