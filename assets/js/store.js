/* Progression locale : localStorage, avec export/import JSON */
window.Store = (function () {
  const KEY = 'ccna1trainer.v1';
  const def = {
    xp: 0, seen: {},           // qid -> {n, ok, ko, last}
    wrong: [],                 // qids à revoir
    modStats: {},              // mod -> {ok, ko}
    drills: { subnet:{ok:0,ko:0}, ipv6:{ok:0,ko:0}, osi:{ok:0,ko:0}, cmd:{ok:0,ko:0} },
    labs: {},                  // "id|step" -> true
    exams: [],                 // historique {date, mode, score, total, sec}
    days: [], lastDay: null, streak: 0,
    cloze: {},                 // clé -> box (Leitner 1..5)
    games: {},                 // 'jeu|niveau' -> meilleur score
    examen: ''                 // date d'examen choisie sur l'accueil
  };
  let S = load();
  function load(){
    try { const r = JSON.parse(localStorage.getItem(KEY)); return r ? Object.assign(JSON.parse(JSON.stringify(def)), r) : JSON.parse(JSON.stringify(def)); }
    catch(e){ return JSON.parse(JSON.stringify(def)); }
  }
  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(S)); }catch(e){} }
  function today(){ return new Date().toISOString().slice(0,10); }
  function touchDay(){
    const d = today();
    if (S.lastDay === d) return;
    const y = new Date(Date.now()-864e5).toISOString().slice(0,10);
    S.streak = (S.lastDay === y) ? (S.streak||0)+1 : 1;
    S.lastDay = d;
    if(!S.days.includes(d)) S.days.push(d);
    save();
  }
  function addXp(n){ S.xp += n; touchDay(); save(); }
  function level(){ return Math.floor(Math.sqrt(S.xp/60))+1; }
  function levelProg(){
    const l = level(), a = 60*(l-1)*(l-1), b = 60*l*l;
    return { l, pct: Math.max(0,Math.min(100, (S.xp-a)/(b-a)*100)) };
  }
  function answer(q, ok){
    const s = S.seen[q.id] || {n:0, ok:0, ko:0};
    s.n++; ok ? s.ok++ : s.ko++; s.last = today();
    S.seen[q.id] = s;
    const mods = (q.mods && q.mods.length) ? q.mods : (q.mod ? [q.mod] : []);
    mods.forEach(m=>{
      const ms = S.modStats[m] || {ok:0,ko:0};
      ok ? ms.ok++ : ms.ko++; S.modStats[m] = ms;
    });
    if (ok) { S.wrong = S.wrong.filter(x=>x!==q.id); addXp(q.diff==='difficile'?7:q.diff==='moyen'?5:3); }
    else { if(!S.wrong.includes(q.id)) S.wrong.push(q.id); addXp(1); }
    save();
  }
  function drill(kind, ok){ const d=S.drills[kind]; if(d){ ok?d.ok++:d.ko++; } addXp(ok?4:1); save(); }
  function pushExam(rec){ S.exams.unshift(rec); S.exams = S.exams.slice(0,40); addXp(Math.round(rec.score/rec.total*60)); save(); }
  function mastery(mod, total){
    const m = S.modStats[mod];
    if (!m || !(m.ok+m.ko)) return 0;
    const seenRatio = Math.min(1, (m.ok+m.ko)/Math.max(6,total));
    return Math.round(100 * (m.ok/(m.ok+m.ko)) * seenRatio);
  }
  function reset(){ S = JSON.parse(JSON.stringify(def)); save(); }
  return {
    get s(){ return S; }, save, addXp, level, levelProg, answer, drill, pushExam, mastery, reset, touchDay,
    export(){ return JSON.stringify(S,null,1); },
    import(txt){ try{ S = Object.assign(JSON.parse(JSON.stringify(def)), JSON.parse(txt)); save(); return true; }catch(e){ return false; } }
  };
})();
