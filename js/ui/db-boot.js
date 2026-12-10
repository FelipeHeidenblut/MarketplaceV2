'use strict';
(async function(){
  const boot=document.getElementById('databaseBoot');
  try{
    LocalDatabase.lock();
    await LocalDatabase.ready;
    for(const el of document.querySelectorAll('script[data-app-src]')){
      await new Promise((resolve,reject)=>{
        const s=document.createElement('script');
        s.src=el.dataset.appSrc;
        s.onload=resolve;
        s.onerror=()=>reject(Error('Não foi possível carregar '+s.src));
        document.body.appendChild(s);
      });
    }
    LocalDatabase.unlock();
    boot.hidden=true;
    document.getElementById('databaseControls').hidden=false;
    window.dispatchEvent(new Event('database-app-ready'));
  } catch(e){
    boot.textContent='Não foi possível abrir o banco local: '+e.message+' Nenhum dado antigo foi removido sem conferência. Reabra na mesma origem e navegador ou recupere um backup.';
    boot.hidden=false;
    console.error(e);
  }

})();
