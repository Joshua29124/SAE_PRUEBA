
var SCORM = (function(){
  var api = null, initialized = false, version = '1.2';
  function findAPI(win){
    var tries = 0;
    while(win && tries < 10){
      if(win.API){ version='1.2'; return win.API; }
      if(win.API_1484_11){ version='2004'; return win.API_1484_11; }
      tries++; win = win.parent;
    }
    return null;
  }
  function init(){
    api = findAPI(window) || (window.opener ? findAPI(window.opener) : null);
    if(!api){ console.warn('SCORM API no encontrada. Ejecutando en modo preview.'); return false; }
    var ok = version === '2004' ? api.Initialize('') : api.LMSInitialize('');
    initialized = (ok === true || ok === 'true');
    if(initialized){ setStatus('incomplete'); commit(); }
    return initialized;
  }
  function setValue(k,v){
    if(!api || !initialized) return false;
    return version === '2004' ? api.SetValue(k,v) : api.LMSSetValue(k,v);
  }
  function commit(){
    if(!api || !initialized) return false;
    return version === '2004' ? api.Commit('') : api.LMSCommit('');
  }
  function setStatus(status){
    if(version === '2004') return setValue('cmi.completion_status', status === 'completed' ? 'completed' : 'incomplete');
    return setValue('cmi.core.lesson_status', status);
  }
  function complete(){
    setStatus('completed');
    if(version === '2004') setValue('cmi.success_status','passed');
    else setValue('cmi.core.score.raw','100');
    commit();
  }
  function finish(){
    if(!api || !initialized) return;
    commit();
    version === '2004' ? api.Terminate('') : api.LMSFinish('');
    initialized = false;
  }
  window.addEventListener('beforeunload', finish);
  return {init:init, complete:complete, commit:commit, setValue:setValue, setStatus:setStatus, finish:finish};
})();
