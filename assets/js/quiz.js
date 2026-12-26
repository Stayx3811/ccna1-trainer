(function(){
  const E = App.esc;

  /* ============ moteur de quiz ============ */
  function startQuiz(root, cfg){
    // cfg: {title, sub, list, mode:'train'|'exam', limit, perQ, totalSec, onDone}
    let list = cfg.list.slice();
    if (cfg.limit) list = list.slice(0, cfg.limit);
    if (!list.length){ root.innerHTML = '<h1>'+E(cfg.title)+'</h1><p class="sub">Aucune question ne correspond à ce filtre.</p>'; return; }

    const state = { i:0, score:0, combo:0, best:0, answers:[], t0:Date.now(), sel:new Set(), locked:false, left: cfg.totalSec||0 };
    const shuffled = list.map(q=>{
      const opts = App.shuffle(q.opts);
      return { q, opts, ansIdx: opts.map((o,i)=>q.ans.includes(o.l)?i:-1).filter(i=>i>=0) };
    });
    let timer = null;
    if (cfg.totalSec){
      timer = setInterval(()=>{
        state.left--;
        const el = document.getElementById('tleft');
        if (el) el.textContent = App.fmtTime(Math.max(0,state.left));
        if (state.left<=0){ clearInterval(timer); finish(); }
      },1000);
      window.__timers.push(timer);
    }

    function letter(i){ return 'abcdefgh'[i]; }

    function render(){
      const cur = shuffled[state.i];
      const q = cur.q;
      const multi = cur.ansIdx.length>1;
      const pct = Math.round(state.i/shuffled.length*100);
      root.innerHTML = `
      <div class="qwrap">
        <div class="qhead">
          <div>
            <h1 style="font-size:20px">${E(cfg.title)}</h1>
            <p class="sub" style="margin:0">${E(cfg.sub||'')}</p>
          </div>
          <div class="row">
            ${cfg.totalSec?`<span class="chip">${App.icon('i-clock')}<b id="tleft">${App.fmtTime(state.left)}</b></span>`:''}
            <span class="chip">${state.i+1} / ${shuffled.length}</span>
            <span class="chip ${q.diff[0]}">${q.diff}</span>
            ${state.combo>1?`<span class="chip">combo ×${state.combo}</span>`:''}
            <button class="btn gho" id="quit">Quitter</button>
          </div>
        </div>
        <div class="bar"><i style="width:${pct}%"></i></div>
        <div class="qtext">${MD.inline(q.q)}</div>
        ${multi?`<p class="muted" style="margin:-6px 0 10px">Plusieurs réponses attendues (${cur.ansIdx.length}).</p>`:''}
        <div id="opts">
          ${cur.opts.map((o,i)=>`<button class="opt" data-i="${i}"><span class="k">${letter(i)}</span><span>${MD.inline(o.t)}</span></button>`).join('')}
        </div>
        <div id="after"></div>
        <div class="row" style="margin-top:14px">
          <button class="btn" id="val">Valider</button>
          <div class="sp"></div>
          <span class="muted">Score ${state.score} / ${state.i} · touches 1-${cur.opts.length} puis Entrée</span>
        </div>
      </div>`;
      root.querySelector('#quit').onclick = ()=>{ if(timer) clearInterval(timer); App.go('home'); };
      root.querySelectorAll('.opt').forEach(b=>b.onclick=()=>toggle(+b.dataset.i));
      root.querySelector('#val').onclick = validate;
    }

    function toggle(i){
      if (state.locked) return;
      const cur = shuffled[state.i], multi = cur.ansIdx.length>1;
      if (!multi) state.sel.clear();
      state.sel.has(i) ? state.sel.delete(i) : state.sel.add(i);
      root.querySelectorAll('.opt').forEach((b,k)=>b.classList.toggle('sel', state.sel.has(k)));
    }

    function validate(){
      if (state.locked){ next(); return; }
      if (!state.sel.size){ App.toast('Choisis au moins une réponse'); return; }
      const cur = shuffled[state.i];
      const ok = cur.ansIdx.length===state.sel.size && cur.ansIdx.every(i=>state.sel.has(i));
      state.locked = true;
      state.answers.push({q:cur.q, ok, sel:[...state.sel], opts:cur.opts, ansIdx:cur.ansIdx});
      if (ok){ state.score++; state.combo++; state.best=Math.max(state.best,state.combo); } else state.combo=0;
      Store.answer(cur.q, ok);
      App.refreshXp();
      if (cfg.mode === 'train'){
        root.querySelectorAll('.opt').forEach((b,k)=>{
          b.classList.remove('sel');
          if (cur.ansIdx.includes(k)) b.classList.add('ok');
          else if (state.sel.has(k)) b.classList.add('ko');
        });
        const src = DATA.sources.find(s=>s.key===cur.q.src);
        root.querySelector('#after').innerHTML = `
          <div class="exp"><b>${ok?'Juste.':'Faux — bonne réponse : '+cur.ansIdx.map(i=>letter(i)+')').join(' et ')}</b>
          ${cur.q.exp?'<br>'+MD.inline(cur.q.exp):''}
          <div class="muted" style="margin-top:8px">Module ${cur.q.mod} · question ${E(cur.q.num)}${src?' · '+E(src.label):''}</div></div>`;
        root.querySelector('#val').textContent = state.i+1<shuffled.length ? 'Question suivante' : 'Voir le résultat';
      } else {
        next();
      }
    }

    function next(){
      state.locked = false; state.sel.clear(); state.i++;
      if (state.i>=shuffled.length) finish(); else render();
    }

    function finish(){
      if (timer) clearInterval(timer);
      const sec = Math.round((Date.now()-state.t0)/1000);
      const total = shuffled.length, pct = Math.round(state.score/total*100);
      Store.pushExam({date:new Date().toLocaleDateString('fr-FR'), mode:cfg.title, score:state.score, total, sec});
      App.refreshXp();
      const bad = state.answers.filter(a=>!a.ok);
      root.innerHTML = `
        <h1>${pct>=85?'Bloc acquis':pct>=70?'Ça tient, mais il reste des trous':'À retravailler'}</h1>
        <p class="sub">${E(cfg.title)} · ${App.fmtTime(sec)} · meilleure série ${state.best}</p>
        <div class="grid g4">
          <div class="card"><div class="stat">${state.score}<small> / ${total}</small></div><p>bonnes réponses</p></div>
          <div class="card"><div class="stat">${pct}%</div><p>réussite</p></div>
          <div class="card"><div class="stat">${bad.length}</div><p>ajoutées à revoir</p></div>
          <div class="card"><div class="stat">${App.fmtTime(Math.round(sec/total))}</div><p>par question</p></div>
        </div>
        ${bad.length?`<h2>Ce que tu as raté</h2><div id="bad"></div>`:'<h2>Rien à corriger.</h2>'}
        <div class="row" style="margin-top:18px">
          <button class="btn" id="again">Refaire</button>
          <button class="btn sec" id="rev" ${bad.length?'':'disabled'}>Reprendre les ratées</button>
          <button class="btn gho" id="home">Accueil</button>
        </div>`;
      if (bad.length){
        root.querySelector('#bad').innerHTML = bad.map(a=>`
          <div class="card" style="margin-bottom:10px">
            <div style="font-size:14.5px;margin-bottom:8px">${MD.inline(a.q.q)}</div>
            ${a.opts.map((o,i)=>`<div class="opt ${a.ansIdx.includes(i)?'ok':(a.sel.includes(i)?'ko':'')}" style="cursor:default">
              <span class="k">${letter(i)}</span><span>${MD.inline(o.t)}</span></div>`).join('')}
            ${a.q.exp?`<div class="exp">${MD.inline(a.q.exp)}</div>`:''}
          </div>`).join('');
      }
      root.querySelector('#again').onclick = ()=>startQuiz(root, cfg);
      root.querySelector('#home').onclick = ()=>App.go('home');
      const rv = root.querySelector('#rev');
      if (rv) rv.onclick = ()=>startQuiz(root, Object.assign({},cfg,{list:bad.map(a=>a.q), title:cfg.title+' — reprise', mode:'train', totalSec:0}));
      if (cfg.onDone) cfg.onDone(state.score, total);
    }

    document.onkeydown = (e)=>{
      if (!document.body.contains(root) || !root.querySelector('#val')) return;
      const cur = shuffled[state.i]; if (!cur) return;
      if (e.key==='Enter'){ e.preventDefault(); validate(); return; }
      const n = parseInt(e.key,10);
      if (n>=1 && n<=cur.opts.length){ toggle(n-1); return; }
      const li = 'abcdefgh'.indexOf(e.key.toLowerCase());
      if (li>=0 && li<cur.opts.length) toggle(li);
    };
    render();
  }

  function weighted(list){
    const S = Store.s;
    return list.map(q=>{
      const s = S.seen[q.id];
      let w = 10;
      if (!s) w = 14;
      else { w = 4 + s.ko*9 - s.ok*2; if (S.wrong.includes(q.id)) w += 12; }
      return {q, w:Math.max(1,w)+Math.random()*6};
    }).sort((a,b)=>b.w-a.w).map(x=>x.q);
  }

  /* ============ vues ============ */
  App.register('module', function(root, p){
    if (p.start){ return startQuiz(root, p.start); }
    const cur = p.mod || null;
    root.innerHTML = `
      <h1>Entraînement par module</h1>
      <p class="sub">Correction immédiate, avec une explication à chaque question. Un module est acquis quand sa barre est pleine.</p>
      <div class="grid g2" id="mods">
        ${DATA.modules.map(m=>{
          const t = App.qByModule(m.n).length, ms = Store.mastery(m.n,t);
          return `<div class="card clk" data-m="${m.n}">
            <div class="row"><h4>Module ${m.n}</h4><div class="sp"></div><span class="chip">${t} questions</span></div>
            <p>${E(m.title)}</p>
            <div class="bar" style="margin-top:10px"><i style="width:${ms}%"></i></div>
            <p class="muted" style="margin-top:6px">maîtrise ${ms}%</p>
          </div>`;
        }).join('')}
      </div>`;
    root.querySelectorAll('[data-m]').forEach(el=>el.onclick=()=>modMenu(root, +el.dataset.m));
    if (cur) modMenu(root, cur);
  });

  function modMenu(root, m){
    const all = App.qByModule(m);
    const mod = DATA.modules.find(x=>x.n===m);
    const cnt = d => all.filter(q=>q.diff===d).length;
    root.innerHTML = `
      <div class="row"><button class="btn gho" id="back">Retour</button></div>
      <h1 style="margin-top:14px">Module ${m} — ${E(mod.title)}</h1>
      <p class="sub">${all.length} questions · ${cnt('facile')} faciles, ${cnt('moyen')} moyennes, ${cnt('difficile')} difficiles</p>
      <div class="grid g2">
        <div class="card clk" data-d="all"><h4>Tout le module</h4><p>${all.length} questions, correction immédiate.</p></div>
        <div class="card clk" data-d="facile"><h4>Niveau facile</h4><p>${cnt('facile')} questions de restitution directe.</p></div>
        <div class="card clk" data-d="moyen"><h4>Niveau moyen</h4><p>${cnt('moyen')} questions d'application.</p></div>
        <div class="card clk" data-d="difficile"><h4>Niveau difficile</h4><p>${cnt('difficile')} questions à réponses multiples ou à calcul.</p></div>
      </div>
      <h2>Autres façons de travailler ce module</h2>
      <div class="grid g2">
        <div class="card clk" data-go="cours"><h4>Lire la fiche</h4><p>Le socle, les tableaux, les pièges QCM et la mnémotechnique.</p></div>
        <div class="card clk" data-go="flash"><h4>Flashcards du module</h4><p>Texte à trous et auto-test issus de la fiche.</p></div>
      </div>`;
    root.querySelector('#back').onclick = ()=>App.go('module');
    root.querySelectorAll('[data-d]').forEach(el=>el.onclick=()=>{
      const d = el.dataset.d;
      const list = weighted(d==='all'?all:all.filter(q=>q.diff===d));
      startQuiz(root, {title:`Module ${m} — ${mod.title}`, sub:d==='all'?'toutes difficultés':'niveau '+d, list, mode:'train'});
    });
    root.querySelectorAll('[data-go]').forEach(el=>el.onclick=()=>App.go(el.dataset.go,{mod:m}));
  }

  App.register('quick', function(root){
    root.innerHTML = `
      <h1>Session rapide</h1>
      <p class="sub">Tirage pondéré sur toute la banque : ce que tu rates revient plus souvent, ce que tu maîtrises s'espace.</p>
      <div class="grid g3">
        ${[10,15,25,40].map(n=>`<div class="card clk" data-n="${n}"><h4>${n} questions</h4><p>≈ ${Math.round(n*0.9)} min, correction immédiate.</p></div>`).join('')}
      </div>
      <h2>Filtrer</h2>
      <div class="row">
        <select class="sel2" id="diff">
          <option value="">Toutes difficultés</option><option value="facile">Facile</option>
          <option value="moyen">Moyen</option><option value="difficile">Difficile</option>
        </select>
        <select class="sel2" id="src">
          <option value="">Tous les blocs</option>
          ${DATA.sources.map(s=>`<option value="${s.key}">${E(s.title)}</option>`).join('')}
        </select>
      </div>`;
    root.querySelectorAll('[data-n]').forEach(el=>el.onclick=()=>{
      const d = root.querySelector('#diff').value, s = root.querySelector('#src').value;
      let list = DATA.questions.filter(q=>(!d||q.diff===d)&&(!s||q.src===s));
      startQuiz(root, {title:'Session rapide', sub:(d||'toutes difficultés')+(s?' · '+DATA.sources.find(x=>x.key===s).title.toLowerCase():''), list:weighted(list), limit:+el.dataset.n, mode:'train'});
    });
  });

  App.register('revision', function(root){
    const ids = Store.s.wrong;
    const list = DATA.questions.filter(q=>ids.includes(q.id));
    if (!list.length){
      root.innerHTML = '<h1>Mes erreurs</h1><p class="sub">Rien en attente. Les questions ratées atterrissent ici automatiquement et n\'en sortent qu\'une fois répondues juste.</p>';
      return;
    }
    root.innerHTML = `
      <h1>Mes erreurs</h1>
      <p class="sub">${list.length} questions en attente. Une question sort de la liste quand tu la réussis.</p>
      <div class="grid g3">
        <div class="card clk" data-n="0"><h4>Tout reprendre</h4><p>${list.length} questions</p></div>
        <div class="card clk" data-n="10"><h4>10 questions</h4><p>Passage court</p></div>
        <div class="card clk" data-n="20"><h4>20 questions</h4><p>Passage moyen</p></div>
      </div>`;
    root.querySelectorAll('[data-n]').forEach(el=>el.onclick=()=>
      startQuiz(root,{title:'Reprise des erreurs', sub:'correction immédiate', list:App.shuffle(list), limit:+el.dataset.n||0, mode:'train'}));
  });

  App.register('cp', function(root){
    const cps = DATA.sources;
    root.innerHTML = `
      <h1>Bilans</h1>
      <p class="sub">Six blocs de modules, dans l'ordre du cours, en conditions d'examen : correction seulement à la fin.</p>
      <div class="grid g2">
        ${cps.map(s=>{
          const n = App.qBySrc(s.key).length;
          return `<div class="card clk" data-k="${s.key}">
            <h4>${E(s.label)}</h4><p>${E(s.title)}</p>
            <p class="muted" style="margin-top:8px">${n} questions · modules ${s.modules.join(', ')} · ${Math.round(n*1.5)} min conseillées</p>
          </div>`;
        }).join('')}
      </div>
      <h2>Mode</h2>
      <div class="row">
        <label class="chip"><input type="radio" name="md" value="exam" checked> Conditions d'examen</label>
        <label class="chip"><input type="radio" name="md" value="train"> Correction immédiate</label>
        <label class="chip"><input type="checkbox" id="chrono" checked> Chronomètre</label>
      </div>`;
    root.querySelectorAll('[data-k]').forEach(el=>el.onclick=()=>{
      const s = DATA.sources.find(x=>x.key===el.dataset.k);
      const list = App.shuffle(App.qBySrc(s.key));
      const mode = root.querySelector('input[name=md]:checked').value;
      const chrono = root.querySelector('#chrono').checked;
      startQuiz(root,{title:s.label, sub:s.title, list, mode,
        totalSec: chrono? list.length*90 : 0});
    });
  });

  App.register('exam', function(root){
    const tout = DATA.questions;
    const formats = [
      {n:30, min:45,  t:'Simulation courte', d:'Pour situer son niveau.'},
      {n:60, min:90,  t:'Simulation complète', d:'La longueur habituelle d\'un examen de fin de cours.'},
      {n:tout.length, min:Math.round(tout.length*1.5), t:'Toute la banque', d:'Le passage long, à garder pour la fin.'}
    ];
    root.innerHTML = `
      <h1>Examen blanc</h1>
      <p class="sub">Tirage au hasard dans les 17 modules, propositions remélangées à chaque passage. Aucune correction avant la fin.</p>
      <div class="grid g2">
        ${formats.map((f,i)=>`<div class="card clk" data-k="${i}"><h4>${f.t}</h4><p>${f.n} questions · ${f.min} min</p><p class="muted" style="margin-top:6px">${f.d}</p></div>`).join('')}
      </div>`;
    root.querySelectorAll('[data-k]').forEach(el=>el.onclick=()=>{
      const f = formats[+el.dataset.k];
      startQuiz(root,{title:f.t, sub:'conditions d\'examen', list:App.pick(tout,f.n), mode:'exam', totalSec:f.min*60});
    });
  });

  window.Quiz = { startQuiz, weighted };
})();
