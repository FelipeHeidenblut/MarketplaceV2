'use strict';
(function(){

  const C=window.AnalystCore,root=document.getElementById('panel-analyst');
  if(!C||!root)return;
  const $=id=>document.getElementById(id),esc=escapeHtml;
  const names={
    overview:'Visão geral',routine:'Minha rotina',calendar:'Calendário',kanban:'Kanban',accounts:'Gestão de contas',pending:'Pendências',history:'Histórico',feedback:'Feedback'
  };
  let state=null,busy=false,view='overview',page=0,formDirty=false,returnFocus=null,calendarDate=C.today(),calendarMode='month',selectedDay='',routineDate=C.today(),lastDate='',message='';
  const range=C.week(C.today());
  let filters={
    portfolioId:'',store:'',marketplace:'',priority:'',status:'',search:'',from:range.from,to:range.to
  };
  const btn=(label,action,extra='',primary=false)=>'<button type="button" class="button button-'+(primary?'primary':'secondary')+'" data-action="'+action+'" '+extra+'>'+esc(label)+'</button>';
  const opt=(value,label,selected)=>'<option value="'+esc(value)+'"'+(String(value)===String(selected)?' selected':'')+'>'+esc(label)+'</option>';
  const options=(values,current)=>values.map(v=>Array.isArray(v)?opt(v[0],v[1],current):opt(v,v,current)).join('');
  const field=(label,html,wide=false)=>'<label'+(wide?' class="an-wide"':'')+'>'+esc(label)+html+'</label>';
  const input=(name,value,type='text',extra='')=>'<input name="'+name+'" type="'+type+'" value="'+esc(value??'')+'" '+extra+'>';
  const select=(name,values,current,extra='')=>'<select name="'+name+'" '+extra+'>'+options(values,current)+'</select>';
  const dateLabel=s=>C.validDate(s)?s.split('-').reverse().join('/'):'—';
  const datetime=s=>s?new Date(s).toLocaleString('pt-BR'):'—';
  const market=s=>C.MARKETS[s]||s;
  const allAccounts=()=>state.settings.accounts;
  function status(message,error=false){
    $('analystMessage').textContent=message;
    $('analystMessage').classList.toggle('an-error',error);
  }
  function active(){
    return root.classList.contains('active');
  }
  function read(){
    const raw=(window.LocalDatabase?.storage||localStorage).getItem(C.KEY);
    if(!raw)return C.initial();
    const data=JSON.parse(raw);
    if(data&&typeof data==='object'&&!Array.isArray(data)&&!Object.keys(data).length)return C.initial();
    if(!data?.workspace)throw Error('Não foi possível ler o workspace do Analista. Restaure um backup.');
    return C.validate(data.workspace);
  }
  async function write(next,notice='Alterações salvas no banco local.'){

    if(busy)return false;
    busy=true;
    root.setAttribute('aria-busy','true');
    const controls=[...root.querySelectorAll('button,input,select,textarea'),...$('analystDialog').querySelectorAll('button,input,select,textarea')];
    const disabled=controls.map(el=>el.disabled);
    controls.forEach(el=>el.disabled=true);
    try{
      C.validate(next);
      const value=JSON.stringify({
        workspace:next
      });
      if(window.LocalDatabase)await LocalDatabase.transaction([[C.KEY,value]]);
      else AppStorage.set(C.KEY,value);
      state=next;
      message=notice;
      return true;
    } catch(e){
      status('Não foi possível salvar: '+e.message,true);
      $('analystFormError').textContent=e.message;
      return false;
    } finally{
      busy=false;
      root.removeAttribute('aria-busy');
      controls.forEach((el,i)=>el.disabled=disabled[i]);
    }

  }
  async function refresh(){

    if(busy)return;
    try{
      const first=!state;
      if(first)state=read();
      const date=C.today(),result=C.sync(state,date);
      if(result.changed){
        if(!await write(result.state,result.created?result.created+' tarefas de rotina registradas.':'Rotinas conferidas.')){
          if(first){
            const err=$('analystMessage').textContent;
            render();
            status(err,true);
          }
          return;
        }

      }
      const changed=first||result.changed||lastDate!==date;
      lastDate=date;
      if(changed)render();
    } catch(e){
      status(e.message,true);
    }

  }
  function scoped(ignoreDates=false){
    return C.filter(state.tasks,ignoreDates?{
      ...filters,from:'',to:''
    }:filters);
  }
  function badge(t){
    return '<span class="an-badge '+(t.status==='Concluída'?'an-green':t.status.startsWith('Aguardando')?'an-yellow':'')+'">'+esc(t.status)+'</span>'+(C.late(t)?'<span class="an-badge an-red">Atrasada</span>':'');
  }
  function taskTable(tasks,{
    projected=false,paginate=true
  }
  ={}){

    const sorted=[...tasks].sort((a,b)=>Number(C.closed(a))-Number(C.closed(b))||a.due.localeCompare(b.due)||a.priority.localeCompare(b.priority)||a.store.localeCompare(b.store));
    if(!sorted.length)return '<div class="an-empty"><strong>Nenhuma tarefa nesta seleção</strong><p>Altere os filtros ou cadastre uma nova atividade.</p></div>';
    const pages=Math.ceil(sorted.length/40);
    if(page>=pages)page=0;
    const list=paginate?sorted.slice(page*40,(page+1)*40):sorted;
    return '<div class="an-table-wrap"><table class="an-table"><thead><tr><th>Atividade / conta</th><th>Prioridade</th><th>Prazo</th><th>Status</th><th>Ação</th></tr></thead><tbody>'+list.map(t=>'<tr><td><strong>'+esc(t.activity)+'</strong><small>'+esc(t.store)+' · '+esc(market(t.marketplace))+' · '+esc(t.portfolio)+'</small>'+(t.templateId?'<small>Recorrente · '+esc(t.frequency)+'</small>':'')+'</td><td><span class="an-badge">'+esc(t.priority)+'</span></td><td>'+dateLabel(t.due)+'</td><td>'+(t.projected?'<span class="an-badge">Prevista</span>':badge(t))+'</td><td>'+(t.projected?'<small>Registro no dia do ciclo</small>':btn('Abrir','edit-task','data-id="'+esc(t.id)+'"')+(!C.closed(t)&&(!t.approvalRequired||t.approval==='Aprovada')?btn('Concluir','complete','data-id="'+esc(t.id)+'" aria-label="Concluir '+esc(t.activity+' — '+t.store+' '+market(t.marketplace))+'"'):''))+'</td></tr>').join('')+'</tbody></table></div>'+(paginate&&pages>1?'<div class="an-pagination">'+btn('Anterior','page-prev',page===0?'disabled':'')+'<span>Página '+(page+1)+' de '+pages+' · '+sorted.length+' tarefas</span>'+btn('Próxima','page-next',page>=pages-1?'disabled':'')+'</div>':'');
  }
  function panel(title,body,action=''){
    return '<section class="an-card"><div class="an-card-head"><h3>'+esc(title)+'</h3>'+action+'</div>'+body+'</section>';
  }
  function metric(label,value,note='',tone=''){
    return '<article class="an-metric '+tone+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(note)+'</small></article>';
  }
  function weeklySchedule(){
    return '<div class="an-schedule">'+state.settings.workdays.slice().sort((a,b)=>(a||7)-(b||7)).map(d=>'<div class="an-schedule-day'+(d===C.day(C.today())?' an-today':'')+'"><h4>'+C.DAYS[d]+'</h4>'+allAccounts().filter(a=>a.active&&a.weekday===d).map(a=>'<p><strong>'+esc(a.store)+'</strong><small>'+esc(market(a.marketplace))+'</small></p>').join('')+'</div>').join('')+'</div>';
  }
  function overview(){
    const p=C.planning(state),m=C.metrics(scoped()),over=C.filter(state.tasks,{
      ...filters,from:'',to:'',status:'Atrasada'
    });
    return '<div class="an-metrics an-context">'+metric('Carteiras',p.portfolios,state.settings.portfolios.map(p=>p.name).join(' / '))+metric('Lojas gerenciadas',p.stores,'Lojas distintas e ativas')+metric('Contas de marketplace',p.accounts,'Contas ativas no planejamento')+metric('Inspeções semanais',p.inspections,p.accounts+' contas × '+state.settings.workdays.length+' dias úteis')+'</div><div class="an-card-head"><h3>Produtividade no período</h3><small>Por prazo da tarefa · filtros abaixo</small></div><div class="an-metrics an-productivity">'+metric('Programadas',m.total,'Registros já gerados')+metric('Concluídas',m.completed,'Entregas registradas','an-green')+metric('Pendentes',m.pending,'Todas as tarefas em aberto')+metric('Atrasadas',m.overdue,'Também incluídas nas pendentes',m.overdue?'an-red':'')+metric('Aguardando aprovação',m.approval,'Aprovação pendente ou recusada',m.approval?'an-yellow':'')+metric('Taxa de conclusão',m.rate===null?'—':m.rate.toFixed(0)+'%','Canceladas fora do denominador')+'</div>'+panel('Foco da semana',weeklySchedule(),btn('Configurar','config'))+'<div class="an-columns">'+panel('Atenção aos prazos','<p class="an-note">'+over.length+' tarefas atrasadas, incluindo prazos anteriores ao período filtrado.</p>'+taskTable(over.slice(0,5),{
      paginate:false
    }),btn('Ver pendências','pending'))+panel('Distribuição do expediente','<ol class="an-timeline">'+state.settings.slots.map(s=>'<li><span>'+s.start+' – '+s.end+'</span><strong>'+esc(s.activity)+'</strong></li>').join('')+'</ol>')+'</div>'+panel('Tarefas do período',taskTable(scoped()));
  }
  function routine(){
    const tasks=C.filter(state.tasks,{
      ...filters,from:'',to:''
    }).filter(t=>t.due===routineDate||(!C.closed(t)&&t.due<routineDate));
    return panel('Minha rotina','<div class="an-toolbar">'+field('Dia de trabalho','<input type="date" id="analystRoutineDate" value="'+routineDate+'">')+'<p class="an-note">Tarefas com prazo no dia e pendências anteriores. Os demais filtros continuam aplicados.</p></div>'+taskTable(tasks));
  }
  function calendar(){

    const r=calendarMode==='week'?C.week(calendarDate):{
      from:calendarDate.slice(0,8)+'01',to:C.monthEnd(calendarDate)
    };
    const first=C.week(r.from).from,last=calendarMode==='week'?r.to:C.week(r.to).to;
    const tasks=C.filter([...state.tasks,...C.project(state,r.from,r.to)],{
      ...filters,from:r.from,to:r.to
    });
    let days='';
    for(let d=first;d<=last;d=C.addDays(d,1)){
      const items=tasks.filter(t=>t.due===d),outside=d<r.from||d>r.to;
      days+='<button type="button" class="an-calendar-day'+(d===C.today()?' an-today':'')+(d===selectedDay?' an-selected':'')+'" data-action="calendar-day" data-date="'+d+'" '+(outside?'disabled':'')+' aria-label="'+dateLabel(d)+' · '+items.length+' tarefas"><strong>'+d.slice(8)+'</strong><span>'+C.DAYS[C.day(d)].slice(0,3)+'</span>'+(items.length?'<small>'+items.length+' tarefas</small>'+items.slice(0,2).map(t=>'<em>'+esc(t.store)+'</em>').join(''):'')+'</button>';
    }
    const selected=selectedDay>=r.from&&selectedDay<=r.to?selectedDay:'';
    return panel('Calendário','<div class="an-toolbar">'+btn('←','calendar-prev','aria-label="Período anterior"')+field('Referência','<input id="analystCalendarDate" type="date" value="'+calendarDate+'">')+btn('→','calendar-next','aria-label="Próximo período"')+field('Visualização','<select id="analystCalendarMode">'+options([['month','Mensal'],['week','Semanal']],calendarMode)+'</select>')+btn('Hoje','calendar-today')+'</div><p class="an-note">'+dateLabel(r.from)+' a '+dateLabel(r.to)+'. Recorrências futuras são previsões; recebem registros próprios no dia do ciclo. O calendário usa seu próprio período.</p><div class="an-calendar">'+days+'</div>')+panel(selected?'Tarefas de '+dateLabel(selected):'Tarefas e previsões do calendário',taskTable(selected?tasks.filter(t=>t.due===selected):tasks));
  }
  function kanban(){
    const tasks=scoped();
    return '<p class="an-note">O atraso aparece em vermelho sem mudar o status da tarefa. Abra o cartão para mover, registrar evidências ou concluir.</p><div class="an-kanban">'+C.STATUS.map(s=>{
      const list=tasks.filter(t=>t.status===s);
      return '<section class="an-lane"><h3>'+esc(s)+' <span>'+list.length+'</span></h3>'+list.slice(0,60).map(t=>'<button type="button" class="an-task-card" data-action="edit-task" data-id="'+esc(t.id)+'"><span class="an-badge">'+esc(t.priority)+'</span><strong>'+esc(t.activity)+'</strong><small>'+esc(t.store)+' · '+esc(market(t.marketplace))+'</small><small>Prazo '+dateLabel(t.due)+'</small>'+(C.late(t)?'<span class="an-badge an-red">Atrasada</span>':'')+'</button>').join('')+(list.length>60?'<p>Mostrando 60 de '+list.length+'. Refine os filtros para acessar as demais.</p>':'')+(!list.length?'<p class="an-note">Nenhuma tarefa</p>':'')+'</section>';
    }).join('')+'</div>';
  }
  function accounts(){
    const accounts=allAccounts().filter(a=>(!filters.portfolioId||(filters.portfolioId==='none'?!a.portfolioId:a.portfolioId===filters.portfolioId))&&(!filters.store||a.store===filters.store)&&(!filters.marketplace||a.marketplace===filters.marketplace));
    return panel('Contas acompanhadas','<p class="an-note">Cadastro de planejamento do Analista. Vincular uma loja existente não altera suas bases, preços ou relatórios.</p><div class="an-account-grid">'+accounts.map(a=>{
      const m=C.metrics(scoped().filter(t=>t.accountId===a.id));
      return '<article class="an-account"><h4>'+esc(a.store)+'</h4><p>'+market(a.marketplace)+' · '+C.DAYS[a.weekday]+'</p><small>'+esc(state.settings.portfolios.find(p=>p.id===a.portfolioId)?.name||'Carteira não definida')+(a.active?'':' · Inativa')+'</small><div class="an-account-stats"><span><b>'+m.completed+'</b> concluídas</span><span><b>'+m.pending+'</b> pendentes</span><span><b>'+m.overdue+'</b> atrasadas</span></div>'+btn('Nova tarefa','new-account-task','data-id="'+esc(a.id)+'" '+(!a.active?'disabled':''))+btn('Editar conta','edit-account','data-id="'+esc(a.id)+'"')+'</article>';
    }).join('')+'</div>',btn('Adicionar conta','new-account'));
  }
  function pending(){
    const tasks=scoped(true).filter(t=>!C.closed(t)&&(C.late(t)||t.status.startsWith('Aguardando')||(t.approvalRequired&&t.approval!=='Aprovada')));
    return panel('Pendências e aprovações','<p class="an-note">Prazos vencidos e dependências de terceiros de todas as datas. Abra a tarefa para registrar retorno, autorização e resolução. A autorização é um registro manual, sem login do gestor.</p>'+taskTable(tasks));
  }
  function history(){
    const ids=new Set(scoped(true).map(t=>t.id)),tasks=new Map(state.tasks.map(t=>[t.id,t]));
    const events=state.events.filter(e=>ids.has(e.taskId)&&(!filters.from||C.today(new Date(e.at))>=filters.from)&&(!filters.to||C.today(new Date(e.at))<=filters.to)).slice().reverse();
    const count=Math.ceil(events.length/50);
    if(page>=count)page=0;
    return panel('Histórico de atividades','<p class="an-note">'+events.length+' registros no período do evento. Alterações de prazo e status não apagam os registros anteriores.</p>'+(events.length?'<ol class="an-history">'+events.slice(page*50,(page+1)*50).map(e=>{
      const t=tasks.get(e.taskId);
      return '<li><div><strong>'+esc(e.action)+'</strong><time>'+datetime(e.at)+'</time></div><p>'+esc(t.activity)+' · '+esc(t.store)+' · '+market(t.marketplace)+'</p>'+(e.detail?'<details><summary>Detalhes da alteração</summary><pre>'+esc(e.detail)+'</pre></details>':'')+btn('Ver tarefa','edit-task','data-id="'+esc(t.id)+'"')+'</li>';
    }).join('')+'</ol>':'<div class="an-empty">Nenhuma atividade registrada neste período.</div>')+(count>1?'<div class="an-pagination">'+btn('Anterior','page-prev',page===0?'disabled':'')+'<span>'+ (page+1)+' / '+count+'</span>'+btn('Próxima','page-next',page>=count-1?'disabled':'')+'</div>':''));
  }
  function feedback(){
    const from=filters.from||filters.to||C.today(),to=filters.to||filters.from||C.today();
    return panel('Resumo para o gestor','<div class="an-toolbar">'+btn('Hoje','feedback-day')+btn('Esta semana','feedback-week')+btn('Copiar resumo','copy-feedback')+btn('Baixar .txt','download-feedback')+'</div><p class="an-note">Usa carteira, loja, marketplace, prioridade, busca e período selecionados. O status é ignorado para incluir entregas e pendências. Você pode complementar o texto antes de copiar ou baixar.</p><textarea id="analystFeedback" aria-label="Resumo de atividades" rows="24">'+esc(C.feedback(state,from,to,filters))+'</textarea>');
  }
  function templates(){
    return panel('Rotinas recorrentes','<p class="an-note">Rotinas diárias, semanais e mensais geram um registro por conta e ciclo. O histórico começa na ativação. Promoções começam como semanais no dia de foco; ajuste para diária se necessário. Atividades contínuas ou por ocorrência ficam disponíveis para criar sob demanda.</p><div class="an-table-wrap"><table class="an-table"><thead><tr><th>Atividade</th><th>Frequência</th><th>Conta</th><th>Situação</th><th>Ações</th></tr></thead><tbody>'+state.templates.map(t=>'<tr><td><strong>'+esc(t.activity)+'</strong><small>'+esc(t.priority)+' · '+esc(t.category)+'</small></td><td>'+esc(t.frequency)+'</td><td>'+esc(t.accountId==='*'?'Todas as contas ativas':allAccounts().find(a=>a.id===t.accountId)?.store||'Conta arquivada')+'</td><td>'+ (t.active?'Ativa':'Sob demanda / pausada')+'</td><td>'+btn('Editar','edit-template','data-id="'+esc(t.id)+'"')+btn('Criar tarefa','from-template','data-id="'+esc(t.id)+'"')+'</td></tr>').join('')+'</tbody></table></div>',btn('Nova rotina','new-template'));
  }
  function config(){
    const s=state.settings;
    return panel('Parâmetros do planejamento','<p class="an-note">Mudanças valem para os próximos ciclos. Tarefas já registradas mantêm seus prazos e a identificação da conta na época.</p><div class="an-toolbar">'+btn('Editar expediente e dias úteis','edit-schedule')+btn('Rotinas e recorrência','templates')+btn('Adicionar carteira','new-portfolio')+btn('Adicionar conta','new-account')+'</div><h4>Carteiras</h4><div class="an-toolbar">'+s.portfolios.map(p=>btn(p.name,'edit-portfolio','data-id="'+esc(p.id)+'"')).join('')+'</div><h4>Expediente</h4><p>'+s.dayStart+' às '+s.dayEnd+' · '+s.workdays.map(d=>C.DAYS[d]).join(', ')+'</p><p class="an-note">'+allAccounts().filter(a=>a.active&&!a.portfolioId).length+' contas ativas sem carteira definida. Atribua a carteira ao editar cada conta.</p>')+accounts();
  }
  function renderFilters(){
    const stores=[...new Set([...allAccounts().map(a=>a.store),...state.tasks.map(t=>t.store)])].sort();
    $('analystFilters').innerHTML=field('Carteira',select('portfolioId',[['','Todas'],['none','Sem carteira'],...state.settings.portfolios.map(p=>[p.id,p.name])],filters.portfolioId))+field('Loja',select('store',[['','Todas'],...stores],filters.store))+field('Marketplace',select('marketplace',[['','Todos'],...Object.entries(C.MARKETS)],filters.marketplace))+field('Prioridade',select('priority',[['','Todas'],...C.PRIORITIES],filters.priority))+field('Status',select('status',[['','Todos'],...C.STATUS,'Atrasada'],filters.status))+field('De',input('from',filters.from,'date'))+field('Até',input('to',filters.to,'date'))+field('Buscar atividade ou conta',input('search',filters.search,'search','placeholder="Atividade, loja, evidência…"'))+btn('Limpar filtros','reset-filters');
  }
  function render(){
    if(!state)return;
    root.querySelectorAll('[data-view]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===view)));
    $('analystToday').textContent=new Date().toLocaleDateString('pt-BR',{
      weekday:'long',day:'numeric',month:'long'
    });
    renderFilters();
    $('analystFilterBlock').hidden=['config','templates'].includes(view);
    $('analystContent').innerHTML=({
      overview,routine,calendar,kanban,accounts,pending,history,feedback,config,templates
    }
    [view]||overview)();
    status(message);
  }
  function switchView(next){
    clearTimeout(searchTimer);
    view=next;
    page=0;
    render();
  }
  function accountOptions(includeAll=false){
    return [...(includeAll?[['*','Todas as contas ativas']]:[]),...allAccounts().map(a=>[a.id,a.store+' · '+market(a.marketplace)+(a.active?'':' (inativa)')])];
  }
  function openDialog(title,kind,id,body){
    returnFocus=document.activeElement;
    $('analystDialogTitle').textContent=title;
    const form=$('analystForm');
    form.dataset.kind=kind;
    form.dataset.id=id||'';
    $('analystFormFields').innerHTML=body;
    $('analystFormError').textContent='';
    formDirty=false;
    $('analystDialog').showModal();
    $('analystFormFields').querySelector('input,select,textarea')?.focus();
  }
  function openTask(task={},accountId=''){

    const a=task.accountId||accountId||allAccounts().find(a=>a.active)?.id||'';
    openDialog(task.id?'Editar tarefa':'Nova tarefa','task',task.id,
    field('Conta',select('accountId',accountOptions(),a,'required'))+field('Categoria',select('category',C.CATEGORIES,task.category||'Operacional'))+field('Atividade',input('activity',task.activity,'text','required maxlength="500"'),true)+field('Frequência informada',select('frequency',C.FREQUENCIES,task.frequency||'Pontual'))+field('Prioridade',select('priority',C.PRIORITIES,task.priority||'P3'))+field('Status',select('status',C.STATUS,task.status||'Pendente'))+field('Prazo',input('due',task.due||C.today(),'date','required'))+
    '<p class="an-note an-wide">Este formulário edita somente esta tarefa. Configure a repetição automática em “Rotinas”.'+(task.templateId?' Ciclo original: '+dateLabel(task.cycle)+'.':'')+'</p>'+
    '<label class="an-check an-wide"><input name="approvalRequired" type="checkbox" '+(task.approvalRequired?'checked':'')+'> Exige aprovação do gestor</label>'+field('Aprovação registrada',select('approval',['Não necessária','Pendente','Aprovada','Recusada'],task.approval||'Não necessária'))+field('Gestor que autorizou',input('approvedBy',task.approvedBy,'text','maxlength="120"'))+field('Observação da aprovação','<textarea name="approvalNote" rows="2" maxlength="1500">'+esc(task.approvalNote||'')+'</textarea>',true)+field('Evidência — link, ID do anúncio ou relatório',input('evidence',task.evidence,'text','maxlength="2000"'),true)+field('Observações — ocorrência e resolução','<textarea name="notes" rows="4" maxlength="5000">'+esc(task.notes||'')+'</textarea>',true)+'<p class="an-note an-wide">Carteira: '+esc(task.portfolio||state.settings.portfolios.find(p=>p.id===allAccounts().find(x=>x.id===a)?.portfolioId)?.name||'Sem carteira')+' · Criação: '+datetime(task.createdAt)+' · Conclusão: '+datetime(task.completedAt)+'</p>');
  }
  function openTemplate(t={}){
    openDialog(t.id?'Editar rotina':'Nova rotina','template',t.id,
    field('Atividade',input('activity',t.activity,'text','required maxlength="500"'),true)+field('Conta',select('accountId',accountOptions(true),t.accountId||'*'))+field('Categoria',select('category',C.CATEGORIES,t.category||'Operacional'))+field('Frequência',select('frequency',C.FREQUENCIES,t.frequency||'Semanal'))+field('Prioridade',select('priority',C.PRIORITIES,t.priority||'P3'))+field('Início',input('start',t.start||C.today(),'date','required'))+field('Fim (opcional)',input('end',t.end,'date'))+field('Dia semanal',select('weekday',[[-1,'Dia de foco de cada conta'],...C.DAYS.map((d,i)=>[i,d])],t.weekday??-1))+field('Dia do mês',input('monthDay',t.monthDay||1,'number','min="1" max="31" required'))+'<p class="an-note an-wide">Diária usa os dias de trabalho. Mensal usa o dia escolhido (ou último dia do mês) e antecipa para o dia útil anterior dentro do mês. Rotinas por ocorrência ficam desativadas e são criadas sob demanda.</p><label class="an-check"><input type="checkbox" name="active" '+(t.active?'checked':'')+'> Gerar automaticamente</label><label class="an-check"><input type="checkbox" name="approvalRequired" '+(t.approvalRequired?'checked':'')+'> Exigir aprovação</label>'+field('Observações padrão','<textarea name="notes" maxlength="5000">'+esc(t.notes||'')+'</textarea>',true));
  }
  function linkedStores(){
    return (window.AccountProfiles?.clients?.()||[]).flatMap(c=>(AccountProfiles.stores(c.id)||[]).map(s=>[s.id,c.name+' / '+s.account+' / '+market(s.marketplace)]));
  }
  function openAccount(a={}){
    openDialog(a.id?'Editar conta':'Adicionar conta','account',a.id,field('Nome da loja',input('store',a.store,'text','required maxlength="100"'))+field('Marketplace',select('marketplace',Object.entries(C.MARKETS),a.marketplace||'shopee'))+field('Carteira',select('portfolioId',[['','Sem carteira'],...state.settings.portfolios.map(p=>[p.id,p.name])],a.portfolioId||''))+field('Dia de foco semanal',select('weekday',state.settings.workdays.map(d=>[d,C.DAYS[d]]),a.weekday??state.settings.workdays[0]))+field('Vínculo com loja já cadastrada (opcional)',select('linkedStoreId',[['','Sem vínculo'],...linkedStores()],a.linkedStoreId||''),true)+'<label class="an-check an-wide"><input name="active" type="checkbox" '+(a.active!==false?'checked':'')+'> Conta ativa no planejamento</label><p class="an-note an-wide">Desativar interrompe os próximos ciclos; tarefas e histórico permanecem. A carteira das tarefas já criadas é preservada.</p>');
  }
  function openSchedule(){
    const s=state.settings;
    openDialog('Expediente e dias de trabalho','schedule','',field('Início do expediente',input('dayStart',s.dayStart,'time','required'))+field('Fim do expediente',input('dayEnd',s.dayEnd,'time','required'))+'<fieldset class="an-wide"><legend>Dias de trabalho</legend><div class="an-toolbar">'+C.DAYS.map((d,i)=>'<label class="an-check"><input type="checkbox" name="workday" value="'+i+'" '+(s.workdays.includes(i)?'checked':'')+'> '+d+'</label>').join('')+'</div></fieldset>'+field('Blocos do expediente — um por linha: início | fim | atividade','<textarea name="slots" rows="12" required>'+esc(s.slots.map(x=>[x.start,x.end,x.activity].join(' | ')).join('\n'))+'</textarea>',true)+'<p class="an-note an-wide">Exemplo: 08:00 | 09:00 | Inspeção de todas as contas. Se remover um dia de trabalho, redistribua antes as contas e rotinas desse dia.</p>');
  }
  function openPortfolio(p={}){
    openDialog('Carteira','portfolio',p.id,field('Nome da carteira',input('name',p.name,'text','required maxlength="100"'),true));
  }
  function closeDialog(force=false){
    if(busy)return;
    if(!force&&formDirty&&!confirm('Descartar as alterações não salvas deste formulário?'))return;
    $('analystDialog').close();
    formDirty=false;
    if(returnFocus?.isConnected)returnFocus.focus();
    else root.querySelector('[data-action=new-task]')?.focus();
  }
  async function saveForm(event){
    event.preventDefault();
    if(busy||!state)return;
    const form=event.target,data=Object.fromEntries(new FormData(form));
    data.id=form.dataset.id||undefined;
    let next;
    try{

      if(form.dataset.kind==='task'){
        data.approvalRequired=!!data.approvalRequired;
        next=C.saveTask(state,data);
      } else if(form.dataset.kind==='template'){
        data.active=!!data.active;
        data.approvalRequired=!!data.approvalRequired;
        next=C.saveTemplate(state,data);
      } else {
        const settings=C.clone(state.settings);
        if(form.dataset.kind==='account'){
          const existing=settings.accounts.find(a=>a.id===data.id);
          const account={
            id:data.id||C.uid('account'),store:data.store.trim(),marketplace:data.marketplace,portfolioId:data.portfolioId,weekday:Number(data.weekday),active:!!data.active,linkedStoreId:data.linkedStoreId||''
          };
          if(existing)settings.accounts[settings.accounts.indexOf(existing)]=account;
          else settings.accounts.push(account);
        }
        if(form.dataset.kind==='portfolio'){
          const p=settings.portfolios.find(p=>p.id===data.id);
          if(settings.portfolios.some(p=>p.id!==data.id&&p.name.toLowerCase()===data.name.trim().toLowerCase()))throw Error('Já existe uma carteira com esse nome.');
          if(p)p.name=data.name.trim();
          else settings.portfolios.push({
            id:C.uid('portfolio'),name:data.name.trim()
          });
        }
        if(form.dataset.kind==='schedule'){
          settings.workdays=new FormData(form).getAll('workday').map(Number);
          settings.dayStart=data.dayStart;
          settings.dayEnd=data.dayEnd;
          settings.slots=data.slots.split('\n').filter(line=>line.trim()).map(line=>{
            const parts=line.split('|').map(x=>x.trim());
            if(parts.length!==3)throw Error('Use início | fim | atividade em cada linha do expediente.');
            return {
              start:parts[0],end:parts[1],activity:parts[2]
            };
          });
        }
        next=C.saveSettings(state,settings);
      }
      if(await write(next)){
        render();
        closeDialog(true);
      }

    } catch(e){
      $('analystFormError').textContent=e.message;
    }

  }
  async function complete(id){
    const t=state.tasks.find(t=>t.id===id);
    if(!t)return;
    try{
      if(await write(C.saveTask(state,{
        ...t,status:'Concluída'
      }),'Tarefa concluída. O próximo ciclo terá seu próprio registro.'))render();
    } catch(e){
      status(e.message,true);
    }

  }
  function downloadFeedback(){
    const blob=new Blob([$('analystFeedback').value],{
      type:'text/plain;charset=utf-8'
    }),url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;
    a.download='feedback-analista-'+C.today()+'.txt';
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  async function action(e){
    const b=e.target.closest('button');
    if(!b||busy)return;
    if(b.dataset.view){
      switchView(b.dataset.view);
      return;
    }
    const a=b.dataset.action,id=b.dataset.id;
    if(!a)return;
    try{

      if(names[a]||['config','templates'].includes(a)){
        switchView(a);
        return;
      }
      if(a==='new-task')openTask();
      if(a==='edit-task')openTask(state.tasks.find(t=>t.id===id));
      if(a==='new-account-task')openTask({},id);
      if(a==='complete')await complete(id);
      if(a==='new-template')openTemplate();
      if(a==='edit-template')openTemplate(state.templates.find(t=>t.id===id));
      if(a==='from-template'){
        const t=state.templates.find(t=>t.id===id);
        openTask({
          ...t,id:undefined,accountId:t.accountId==='*'?'':t.accountId,status:t.approvalRequired?'Aguardando aprovação':'Pendente'
        });
      }
      if(a==='new-account')openAccount();
      if(a==='edit-account')openAccount(allAccounts().find(t=>t.id===id));
      if(a==='edit-schedule')openSchedule();
      if(a==='new-portfolio')openPortfolio();
      if(a==='edit-portfolio')openPortfolio(state.settings.portfolios.find(t=>t.id===id));
      if(a==='page-prev'){
        page=Math.max(0,page-1);
        render();
      }
      if(a==='page-next'){
        page++;
        render();
      }
      if(a==='reset-filters'){
        filters={
          portfolioId:'',store:'',marketplace:'',priority:'',status:'',search:'',...C.week(C.today())
        };
        page=0;
        render();
      }
      if(a==='calendar-day'){
        selectedDay=b.dataset.date;
        page=0;
        render();
      }
      if(a==='calendar-prev'||a==='calendar-next'){
        const step=a==='calendar-prev'?-1:1;
        calendarDate=calendarMode==='week'?C.addDays(calendarDate,step*7):step===1?C.addDays(C.monthEnd(calendarDate),1):C.addDays(calendarDate.slice(0,8)+'01',-1);
        selectedDay='';
        page=0;
        render();
      }
      if(a==='calendar-today'){
        calendarDate=C.today();
        selectedDay=C.today();
        page=0;
        render();
      }
      if(a==='feedback-day'||a==='feedback-week'){
        Object.assign(filters,a==='feedback-day'?{
          from:C.today(),to:C.today()
        }:C.week(C.today()));
        render();
      }
      if(a==='copy-feedback'){
        try{
          await navigator.clipboard.writeText($('analystFeedback').value);
          status('Resumo copiado.');
        } catch{
          $('analystFeedback').focus();
          $('analystFeedback').select();
          status('Selecione e copie o resumo com Ctrl+C.');
        }

      }
      if(a==='download-feedback')downloadFeedback();
    } catch(err){
      status(err.message,true);
    }

  }
  root.addEventListener('click',action);
  $('analystFilters').addEventListener('change',e=>{
    if(!e.target.name)return;
    const next={
      ...filters,[e.target.name]:e.target.value
    };
    if(next.from&&next.to&&next.from>next.to){
      status('A data inicial deve ser anterior à final.',true);
      return;
    }
    filters=next;
    page=0;
    render();
  });
  let searchTimer;
  $('analystFilters').addEventListener('input',e=>{
    if(e.target.name!=='search')return;
    clearTimeout(searchTimer);
    const value=e.target.value;
    filters.search=value;
    searchTimer=setTimeout(()=>{
      if(!state)return;
      filters.search=value;
      page=0;
      $('analystContent').innerHTML=({
        overview,routine,calendar,kanban,accounts,pending,history,feedback
      }
      [view]||overview)();
    },180);
  });
  $('analystContent').addEventListener('change',e=>{
    if(e.target.id==='analystCalendarDate'&&C.validDate(e.target.value)){
      calendarDate=e.target.value;
      selectedDay='';
      page=0;
      render();
    }
    if(e.target.id==='analystCalendarMode'){
      calendarMode=e.target.value;
      page=0;
      render();
    }
    if(e.target.id==='analystRoutineDate'&&C.validDate(e.target.value)){
      routineDate=e.target.value;
      page=0;
      render();
    }

  });
  $('analystForm').addEventListener('submit',saveForm);
  $('analystForm').addEventListener('input',()=>formDirty=true);
  $('analystForm').addEventListener('change',()=>formDirty=true);
  $('analystDialogClose').onclick=()=>closeDialog();
  $('analystDialogCancel').onclick=()=>closeDialog();
  $('analystDialog').addEventListener('cancel',e=>{
    e.preventDefault();
    closeDialog();
  });
  window.addEventListener('workspace-panel-changed',e=>{
    if(e.detail==='analyst')refresh();
  });
  window.addEventListener('backup-restored',()=>{
    clearTimeout(searchTimer);
    state=null;
    closeDialog(true);
    if(active())refresh();
  });
  // Reconcile on focus and date rollover. No background jobs while the local app is closed.
  window.addEventListener('focus',()=>{
    if(active()&&!$('analystDialog').open)refresh();
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden&&active()&&!$('analystDialog').open)refresh();
  });
  setInterval(()=>{
    if(active()&&!$('analystDialog').open&&lastDate!==C.today()){
      routineDate=C.today();
      refresh();
    }

  },60000);
  window.AnalystWorkspace={
    pending:()=>formDirty||busy,refresh,snapshot:()=>state?C.clone(state):null
  };
  if(active())refresh();
})();
