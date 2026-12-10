(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AnalystCore=api;
})(globalThis,function(){

  'use strict';
  const KEY='marketplace-analyst-v1';
  const MARKETS={
    'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop'
  };
  const STATUS=['Pendente','Em andamento','Aguardando aprovação','Aguardando retorno do seller','Concluída','Cancelada'];
  const FREQUENCIES=['Diária','Semanal','Mensal','Contínua','Pontual','Após importação','Mediante autorização','Conforme ocorrência'];
  const CATEGORIES=['Operacional','Promoções','Dados','Otimização','Ads'];
  const PRIORITIES=['P1','P2','P3','P4','P5','Transversal'];
  const DAYS=['Domingo','Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado'];
  const ROUTINES=[
  ['Inspeção inicial das contas','Diária','P1','Operacional'],
  ['Verificação de grupos e solicitações','Diária','P1','Operacional'],
  ['Verificação de penalidades e pendências','Diária','P1','Operacional'],
  ['Programação de ofertas-relâmpago','Diária / Semanal','P2','Promoções'],
  ['Programação de campanhas promocionais','Diária / Semanal','P2','Promoções'],
  ['Atualização das bases de dados','Semanal','P3','Dados'],
  ['Atualização da Curva ABC','Semanal','P3','Dados'],
  ['Tratamento dos históricos','Após importação','P3','Dados'],
  ['Conferência de custos e SKUs','Semanal','P3','Dados'],
  ['Revisão de preços e lucratividade','Semanal','P3','Dados'],
  ['Melhoria de fotos da Curva A','Contínua','P4','Otimização'],
  ['Duplicação de anúncios','Contínua','P4','Otimização'],
  ['Criação de anúncios e variações','Contínua','P4','Otimização'],
  ['Otimização de Ads e afiliados','Mediante autorização','P5','Ads'],
  ['Comunicação e feedback ao gestor','Conforme ocorrência','Transversal','Operacional']
  ];
  const clone=value=>JSON.parse(JSON.stringify(value));
  const pad=n=>String(n).padStart(2,'0');
  function today(date=new Date()){
    return date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate());
  }
  function validDate(s){
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
    const d=new Date(s+'T12:00:00Z');
    return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s&&s>='2000-01-01'&&s<='2199-12-31';
  }
  function day(s){
    return new Date(s+'T12:00:00Z').getUTCDay();
  }
  function addDays(s,n){
    const d=new Date(s+'T12:00:00Z');
    d.setUTCDate(d.getUTCDate()+n);
    return d.toISOString().slice(0,10);
  }
  function monthEnd(s){
    const d=new Date(s+'T12:00:00Z');
    d.setUTCMonth(d.getUTCMonth()+1,0);
    return d.toISOString().slice(0,10);
  }
  function week(s){
    const from=addDays(s,-((day(s)+6)%7));
    return {
      from,to:addDays(from,6)
    };
  }
  function uid(prefix='a'){
    return prefix+'-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2));
  }
  function fail(message){
    throw Error(message);
  }
  function text(value,max=500){
    return String(value??'').trim().slice(0,max);
  }
  function closed(t){
    return t.status==='Concluída'||t.status==='Cancelada';
  }
  function late(t,date=today()){
    return !closed(t)&&t.due<date;
  }
  function stamp(state,task,action,at,detail=''){
    state.events.push({
      id:uid('event'),taskId:task.id,at,action,detail
    });
  }
  function initial(date=today()){

    if(!validDate(date))fail('Data inicial inválida.');
    const accounts=[];
    [['Alice Decorações',1,['shopee','mercado-livre']],['CR Enxovais',2,['shopee']],['Enxovais Laura',3,['shopee']],['Lola Enxovais',4,['shopee','mercado-livre','tiktok-shop']],['Marisa House',5,['mercado-livre']]].forEach(([store,weekday,markets],i)=>markets.forEach(m=>accounts.push({
      id:'account-'+i+'-'+m,store,marketplace:m,portfolioId:'',weekday,active:true,linkedStoreId:''
    })));
    const slots=[['08:00','09:00','Inspeção de todas as contas'],['09:00','10:00','Gestão de promoções'],['10:00','12:00','Atualização das bases de dados'],['12:00','13:00','Almoço'],['13:00','14:30','Tratamento de inconsistências'],['14:30','15:30','Otimização de anúncios'],['15:30','16:00','Ads e afiliados'],['16:00','16:30','Demandas extras e pendências'],['16:30','17:00','Fechamento e feedback']].map(([start,end,activity])=>({
      start,end,activity
    }));
    const templates=ROUTINES.map(([activity,frequency,priority,category],i)=>({
      id:'routine-'+i,activity,frequency:frequency==='Diária / Semanal'?'Semanal':frequency,priority,category,accountId:'*',start:date,end:'',weekday:-1,monthDay:1,active:['Diária','Semanal','Diária / Semanal'].includes(frequency),approvalRequired:priority==='P5',evidence:'',notes:'',cursor:''
    }));
    return {
      version:1,createdAt:date,settings:{
        portfolios:[{
          id:'laura-thais',name:'Laura e Thais'
        },{
          id:'gracieli',name:'Gracieli'
        }],accounts,workdays:[1,2,3,4,5],dayStart:'08:00',dayEnd:'17:00',slots
      },templates,tasks:[],events:[]
    };
  }
  function validateSettings(s){

    if(!s||!Array.isArray(s.portfolios)||!Array.isArray(s.accounts)||!Array.isArray(s.workdays)||!s.workdays.length||s.workdays.some(n=>!Number.isInteger(n)||n<0||n>6)||new Set(s.workdays).size!==s.workdays.length)fail('Escolha ao menos um dia de trabalho, sem repetições.');
    if(!/^\d\d:\d\d$/.test(s.dayStart)||!/^\d\d:\d\d$/.test(s.dayEnd)||s.dayStart>=s.dayEnd||s.dayEnd>'23:59'||s.dayStart.slice(3)>'59'||s.dayEnd.slice(3)>'59')fail('Informe um expediente válido, com início antes do fim.');
    const ids=new Set();
    for(const p of s.portfolios){
      if(!p||!text(p.id)||!text(p.name)||ids.has(p.id))fail('Carteiras inválidas ou duplicadas.');
      ids.add(p.id);
    }
    const ac=new Set(),pairs=new Set();
    for(const a of s.accounts){
      if(!a)fail('Conta inválida.');
      const pair=text(a.store).toLocaleLowerCase('pt-BR')+'|'+a.marketplace;
      if(!a||!text(a.id)||!text(a.store)||!MARKETS[a.marketplace]||ac.has(a.id)||pairs.has(pair)||typeof a.active!=='boolean'||!Number.isInteger(a.weekday)||a.weekday<0||a.weekday>6||(a.active&&!s.workdays.includes(a.weekday))||(a.portfolioId&&!ids.has(a.portfolioId)))fail('Confira as contas: nome, carteira, marketplace e dia de foco útil. Não repita loja e marketplace.');
      ac.add(a.id);
      pairs.add(pair);
    }
    if(!Array.isArray(s.slots))fail('Expediente inválido.');
    let previous=s.dayStart;
    for(const slot of s.slots){
      if(!slot||!text(slot.activity)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.end)||slot.start<previous||slot.start>=slot.end||slot.end>s.dayEnd)fail('Os blocos do expediente devem estar em ordem, sem sobreposição e dentro do horário de trabalho.');
      previous=slot.end;
    }
    return s;
  }
  function checkTemplate(state,t){

    if(!text(t.id)||!text(t.activity)||!FREQUENCIES.includes(t.frequency)||!PRIORITIES.includes(t.priority)||!CATEGORIES.includes(t.category)||!validDate(t.start)||(t.end&&(!validDate(t.end)||t.end<t.start))||!Number.isInteger(t.weekday)||t.weekday< -1||t.weekday>6||!Number.isInteger(t.monthDay)||t.monthDay<1||t.monthDay>31||(t.accountId!=='*'&&!state.settings.accounts.some(a=>a.id===t.accountId))||typeof t.active!=='boolean'||typeof t.approvalRequired!=='boolean'||(t.cursor&&!validDate(t.cursor)))fail('Rotina inválida. Confira conta, frequência, datas e dia do ciclo.');
    if(t.active&&!['Diária','Semanal','Mensal'].includes(t.frequency))fail('Rotinas contínuas ou por ocorrência devem ser criadas como tarefas pontuais.');
    if(t.active&&t.frequency==='Semanal'&&t.weekday!==-1&&!state.settings.workdays.includes(t.weekday))fail('O dia da rotina semanal precisa ser um dia de trabalho.');
    return t;
  }
  function validate(state){

    if(!state||state.version!==1||!Array.isArray(state.tasks)||!Array.isArray(state.events)||!Array.isArray(state.templates)||!validDate(state.createdAt))fail('Dados do Analista inválidos. Restaure um backup válido.');
    validateSettings(state.settings);
    const ids=new Set();
    for(const t of state.templates){
      checkTemplate(state,t);
      if(ids.has(t.id))fail('Rotina duplicada no backup.');
      ids.add(t.id);
    }
    ids.clear();
    for(const t of state.tasks){
      if(!t||!text(t.id)||ids.has(t.id)||!text(t.activity)||!text(t.accountId)||!text(t.store)||!MARKETS[t.marketplace]||!PRIORITIES.includes(t.priority)||!CATEGORIES.includes(t.category)||!FREQUENCIES.includes(t.frequency)||!STATUS.includes(t.status)||!validDate(t.due)||!Number.isFinite(Date.parse(t.createdAt))||!['Não necessária','Pendente','Aprovada','Recusada'].includes(t.approval)||typeof t.approvalRequired!=='boolean'||(t.status==='Concluída'&&!Number.isFinite(Date.parse(t.completedAt)))||(t.approval==='Aprovada'&&!text(t.approvedBy))||(t.approvalRequired&&['Em andamento','Concluída'].includes(t.status)&&t.approval!=='Aprovada'))fail('Tarefa inválida no backup.');
      ids.add(t.id);
    }
    for(const e of state.events)if(!e||!ids.has(e.taskId)||!text(e.action)||!Number.isFinite(Date.parse(e.at)))fail('Histórico do Analista inválido.');
    return state;
  }
  function accountSnapshot(state,id){
    const a=state.settings.accounts.find(x=>x.id===id);
    if(!a)fail('Selecione uma conta válida.');
    return {
      accountId:a.id,store:a.store,marketplace:a.marketplace,portfolioId:a.portfolioId,portfolio:state.settings.portfolios.find(p=>p.id===a.portfolioId)?.name||'Sem carteira'
    };
  }
  function dueOn(state,t,a,date){

    if(!t.active||!a.active||date<t.start||(t.end&&date>t.end))return false;
    const d=day(date),work=state.settings.workdays;
    if(t.frequency==='Diária')return work.includes(d);
    if(t.frequency==='Semanal')return d===(t.weekday===-1?a.weekday:t.weekday)&&work.includes(d);
    // Monthly cycles clamp to the last day, then move backwards to a workday within that month.
     if(t.frequency==='Mensal'){
      let due=date.slice(0,8)+pad(Math.min(t.monthDay,Number(monthEnd(date).slice(8))));
      while(!work.includes(day(due)))due=addDays(due,-1);
      if(due.slice(0,7)!==date.slice(0,7)){
        due=date.slice(0,8)+'01';
        while(!work.includes(day(due)))due=addDays(due,1);
      }
      return date===due;
    }
    return false;
  }
  function occurrence(state,t,a,date,at){
    return {
      ...accountSnapshot(state,a.id),id:'occ:'+t.id+':'+a.id+':'+date,templateId:t.id,cycle:date,activity:t.activity,category:t.category,frequency:t.frequency,priority:t.priority,status:t.approvalRequired?'Aguardando aprovação':'Pendente',due:date,createdAt:at,completedAt:null,approvalRequired:t.approvalRequired,approval:t.approvalRequired?'Pendente':'Não necessária',approvedBy:'',approvalNote:'',evidence:t.evidence||'',notes:t.notes||''
    };
  }
  function occurrences(state,from,to,{
    forecast=false,at=new Date().toISOString()
  }
  ={}){

    if(!validDate(from)||!validDate(to)||from>to)return [];
    const existing=new Set(state.tasks.map(t=>t.id)),out=[];
    for(const t of state.templates){
      if(!t.active)continue;
      const begin=[from,t.start,(!forecast&&t.cursor)?addDays(t.cursor,1):from].sort().pop();
      const end=t.end&&t.end<to?t.end:to;
      for(let date=begin;date<=end;date=addDays(date,1))for(const a of state.settings.accounts){
        if(t.accountId!=='*'&&t.accountId!==a.id)continue;
        if(dueOn(state,t,a,date)){
          const task=occurrence(state,t,a,date,at);
          if(!existing.has(task.id)){
            out.push({
              ...task,...(forecast?{
                projected:true
              }:{})
            });
            existing.add(task.id);
          }

        }

      }

    }
    return out;
  }
  function sync(state,date=today(),at=new Date().toISOString()){

    if(!validDate(date))fail('Data de geração inválida.');
    const next=clone(state),created=occurrences(next,next.createdAt,date,{
      at
    });
    for(const task of created){
      next.tasks.push(task);
      stamp(next,task,'Rotina gerada',at,task.cycle);
    }
    let changed=created.length>0;
    for(const t of next.templates)if(!t.cursor||t.cursor<date){
      t.cursor=date;
      changed=true;
    }
    return {
      state:next,created:created.length,changed
    };
  }
  function project(state,from,to,date=today()){

    if(!validDate(from)||!validDate(to)||to>addDays(from,370))fail('A prévia deve cobrir até um ano.');
    return occurrences(state,from>date?from:addDays(date,1),to,{
      forecast:true
    });
  }
  function saveTask(state,input,at=new Date().toISOString()){

    const next=clone(state),old=next.tasks.find(t=>t.id===input.id);
    if(input.id&&!old)fail('Tarefa não encontrada. Reabra a lista.');
    const a=next.settings.accounts.find(a=>a.id===input.accountId);
    if(!a||(!a.active&&!old))fail('Escolha uma conta ativa.');
    const task={
      ...(old||{}),...(old&&old.accountId===input.accountId?{}:accountSnapshot(next,input.accountId)),id:old?.id||uid('task'),activity:text(input.activity),category:input.category,frequency:input.frequency||'Pontual',priority:input.priority,status:input.status||'Pendente',due:input.due,createdAt:old?.createdAt||at,completedAt:old?.completedAt||null,approvalRequired:!!input.approvalRequired,approval:input.approval||'Não necessária',approvedBy:text(input.approvedBy,120),approvalNote:text(input.approvalNote,1500),evidence:text(input.evidence,2000),notes:text(input.notes,5000)
    };
    if(!task.activity||!CATEGORIES.includes(task.category)||!FREQUENCIES.includes(task.frequency)||!PRIORITIES.includes(task.priority)||!STATUS.includes(task.status)||!validDate(task.due))fail('Preencha atividade, categoria, prioridade, status e prazo válido.');
    if(task.approvalRequired){
      if(!['Pendente','Aprovada','Recusada'].includes(task.approval))task.approval='Pendente';
      if(task.approval==='Aprovada'&&!task.approvedBy)fail('Informe quem autorizou a atividade.');
      if(['Em andamento','Concluída'].includes(task.status)&&task.approval!=='Aprovada')fail('Registre a aprovação do gestor antes de iniciar ou concluir a tarefa.');
    } else {
      task.approval='Não necessária';
      task.approvedBy='';
      task.approvalNote='';
    }
    task.completedAt=task.status==='Concluída'?(old?.status==='Concluída'?old.completedAt:at):null;
    task.updatedAt=at;
    if(old)next.tasks[next.tasks.findIndex(t=>t.id===old.id)]=task;
    else next.tasks.push(task);
    const changes=old?Object.keys(task).filter(k=>!['updatedAt'].includes(k)&&JSON.stringify(old[k])!==JSON.stringify(task[k])):[];
    const labels={
      status:'Status',due:'Prazo',activity:'Atividade',priority:'Prioridade',notes:'Observações',evidence:'Evidência',approval:'Aprovação',approvedBy:'Gestor',approvalRequired:'Exige aprovação',approvalNote:'Nota de aprovação',category:'Categoria',frequency:'Frequência',accountId:'Conta'
    };
    const detail=changes.filter(k=>labels[k]).map(k=>labels[k]+': '+String(old[k]??'—')+' → '+String(task[k]??'—')).join('\n');
    if(!old||changes.length)stamp(next,task,old?'Tarefa atualizada':'Tarefa criada',at,detail);
    return next;
  }
  function saveTemplate(state,input,date=today(),at=new Date().toISOString()){

    const next=sync(state,date,at).state,old=next.templates.find(t=>t.id===input.id);
    if(input.id&&!old)fail('Rotina não encontrada.');
    const t={
      id:old?.id||uid('routine'),activity:text(input.activity),category:input.category,priority:input.priority,frequency:input.frequency,accountId:input.accountId||'*',start:input.start,end:input.end||'',weekday:Number(input.weekday),monthDay:Number(input.monthDay),active:!!input.active,approvalRequired:!!input.approvalRequired,notes:text(input.notes,5000),evidence:text(input.evidence,2000),cursor:old?.cursor||''
    };
    if(!old&&t.start<date)fail('Uma nova rotina deve começar hoje ou no futuro. Use tarefas pontuais para registrar demandas anteriores.');
    checkTemplate(next,t);
    if(old&&t.active&&(!old.active||old.accountId!==t.accountId||old.frequency!==t.frequency||old.weekday!==t.weekday||old.monthDay!==t.monthDay||old.start!==t.start||old.end!==t.end)&&t.cursor>=date)t.cursor=addDays(date,-1);
    if(old)next.templates[next.templates.findIndex(x=>x.id===old.id)]=t;
    else next.templates.push(t);
    return sync(next,date,at).state;
  }
  function saveSettings(state,settings,date=today(),at=new Date().toISOString()){

    validateSettings(settings);
    const next=sync(state,date,at).state;
    // Accounts with history are archived, never deleted. Retains IDs and task snapshots.
     if(next.settings.accounts.some(a=>!settings.accounts.some(x=>x.id===a.id)))fail('Desative a conta para preservar seu histórico.');
    const prevActive=new Set(next.settings.accounts.filter(a=>a.active).map(a=>a.id));
    next.settings=clone(settings);
    next.templates.forEach(t=>checkTemplate(next,t));
    const addedActive=next.settings.accounts.some(a=>a.active&&!prevActive.has(a.id));
    if(addedActive){

      for(const t of next.templates)if(t.active&&t.cursor>=date)t.cursor=addDays(date,-1);
      return sync(next,date,at).state;
    }
    return next;
  }
  function filter(tasks,f={},date=today()){

    const needle=text(f.search).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
    return tasks.filter(t=>(!f.portfolioId||(f.portfolioId==='none'?!t.portfolioId:t.portfolioId===f.portfolioId))&&(!f.store||t.store===f.store)&&(!f.accountId||t.accountId===f.accountId)&&(!f.marketplace||t.marketplace===f.marketplace)&&(!f.priority||t.priority===f.priority)&&(!f.status||(f.status==='Atrasada'?late(t,date):t.status===f.status))&&(!f.from||t.due>=f.from)&&(!f.to||t.due<=f.to)&&(!needle||[t.activity,t.store,t.evidence,t.notes,t.priority,t.portfolio].join(' ').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(needle)));
  }
  function metrics(tasks,date=today()){

    const total=tasks.length,cancelled=tasks.filter(t=>t.status==='Cancelada').length,completed=tasks.filter(t=>t.status==='Concluída').length;
    return {
      total,completed,cancelled,pending:tasks.filter(t=>!closed(t)).length,overdue:tasks.filter(t=>late(t,date)).length,approval:tasks.filter(t=>!closed(t)&&(t.status==='Aguardando aprovação'||(t.approvalRequired&&t.approval!=='Aprovada'))).length,rate:total-cancelled?completed/(total-cancelled)*100:null
    };
  }
  function planning(state){
    const a=state.settings.accounts.filter(a=>a.active);
    return {
      portfolios:state.settings.portfolios.length,stores:new Set(a.map(a=>a.store)).size,accounts:a.length,inspections:a.length*state.settings.workdays.length
    };
  }
  function feedback(state,from,to,f={},date=today()){

    if(!validDate(from)||!validDate(to)||from>to)fail('Selecione um período válido para o resumo.');
    const scoped=filter(state.tasks,{
      ...f,from:'',to:'',status:''
    },date),tasks=scoped.filter(t=>t.due>=from&&t.due<=to),m=metrics(tasks,date);
    const delivered=scoped.filter(t=>t.status==='Concluída'&&today(new Date(t.completedAt))>=from&&today(new Date(t.completedAt))<=to);
    const open=scoped.filter(t=>!closed(t)&&t.due<=to);
    const lines=['FEEDBACK DO ANALISTA',from+' a '+to,'','Carteira: '+(state.settings.portfolios.find(p=>p.id===f.portfolioId)?.name||(f.portfolioId==='none'?'Sem carteira':'Todas')),'Loja: '+(f.store||'Todas')+' | Marketplace: '+(MARKETS[f.marketplace]||'Todos'),'Prioridade: '+(f.priority||'Todas')+' | Busca: '+(f.search||'—'),'','Tarefas com prazo no período: '+m.total,'Concluídas desse conjunto: '+m.completed,'Canceladas: '+m.cancelled,'Taxa de conclusão (sem canceladas): '+(m.rate===null?'—':m.rate.toFixed(1)+'%'),'','ENTREGAS CONCLUÍDAS NO PERÍODO ('+delivered.length+')'];
    const describe=t=>'- '+t.store+' / '+MARKETS[t.marketplace]+' · '+t.activity+' · '+t.priority+' · prazo '+t.due+(t.evidence?' · evidência: '+t.evidence:'')+(t.notes?'\n  Observações: '+t.notes:'');
    lines.push(...(delivered.length?delivered.map(describe):['Nenhuma entrega registrada.']),'','PENDÊNCIAS ATÉ O FIM DO PERÍODO ('+open.length+')',...(open.length?open.map(t=>describe(t)+' · '+t.status+(late(t,date)?' · Atrasada':'')+(t.approvalRequired?' · Aprovação: '+t.approval:'')):['Nenhuma pendência.']),'','Gerado em '+date+'. Dados locais; envio ao gestor é manual.');
    return lines.join('\n');
  }
  return {
    KEY,MARKETS,STATUS,FREQUENCIES,CATEGORIES,PRIORITIES,DAYS,ROUTINES,clone,today,validDate,day,addDays,monthEnd,week,uid,closed,late,initial,validate,validateSettings,checkTemplate,sync,project,saveTask,saveTemplate,saveSettings,filter,metrics,planning,feedback
  };
});
