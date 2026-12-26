(function(){
  const E = App.esc;
  const C = { cyan:0x00bceb, cisco:0x0b7fb0, navy:0x0d274d, red:0xe30613, green:0x17a05c,
              amber:0xe6a417, grey:0x8ea3b8, violet:0x7c5cff, white:0xf4f9ff };

  /* ---------- socle 3D ---------- */
  function makeScene(el){
    const W = el.clientWidth || 760, H = el.clientHeight || 470;
    const dark = document.documentElement.getAttribute('data-theme')==='dark';
    const ren = new THREE.WebGLRenderer({antialias:true, alpha:true});
    ren.setPixelRatio(Math.min(devicePixelRatio,2)); ren.setSize(W,H);
    el.appendChild(ren.domElement);
    const sc = new THREE.Scene();
    const cam = new THREE.PerspectiveCamera(42, W/H, .1, 200);
    sc.add(new THREE.AmbientLight(0xffffff, dark?1.6:2.1));
    const d1 = new THREE.DirectionalLight(0xffffff, dark?2.2:2.6); d1.position.set(6,10,8); sc.add(d1);
    const d2 = new THREE.DirectionalLight(0x9fd8ff, 1.1); d2.position.set(-7,4,-6); sc.add(d2);
    const st = {az:0.7, el:0.42, r:14, tx:0, ty:0, tz:0};
    function place(){
      cam.position.set(st.tx + st.r*Math.cos(st.el)*Math.sin(st.az),
                       st.ty + st.r*Math.sin(st.el),
                       st.tz + st.r*Math.cos(st.el)*Math.cos(st.az));
      cam.lookAt(st.tx, st.ty, st.tz);
    }
    let drag=null;
    el.addEventListener('pointerdown', e=>{ drag={x:e.clientX,y:e.clientY}; });
    addEventListener('pointerup', ()=>{ drag=null; });
    addEventListener('pointermove', e=>{
      if(!drag) return;
      st.az -= (e.clientX-drag.x)*0.006;
      st.el = Math.max(-0.15, Math.min(1.25, st.el + (e.clientY-drag.y)*0.005));
      drag={x:e.clientX,y:e.clientY}; place();
    });
    el.addEventListener('wheel', e=>{ e.preventDefault(); st.r = Math.max(5, Math.min(34, st.r + e.deltaY*0.012)); place(); }, {passive:false});
    place();
    let raf, anims=[];
    (function loop(){ raf = requestAnimationFrame(loop); anims = anims.filter(f=>f()); ren.render(sc,cam); })();
    function resize(){
      const w = el.clientWidth, h = el.clientHeight;
      if(!w||!h) return; cam.aspect=w/h; cam.updateProjectionMatrix(); ren.setSize(w,h);
    }
    addEventListener('resize', resize);
    return {
      sc, cam, ren, st, place, anim:f=>anims.push(f),
      clear(){ [...sc.children].forEach(o=>{ if(o.isLight) return; sc.remove(o); }); },
      dispose(){ cancelAnimationFrame(raf); removeEventListener('resize', resize); ren.dispose(); el.innerHTML=''; }
    };
  }
  function label(text, color, scale){
    const cv = document.createElement('canvas'); cv.width=512; cv.height=128;
    const g = cv.getContext('2d');
    g.font = 'bold 58px "Space Grotesk", Inter, sans-serif';
    g.textAlign='center'; g.textBaseline='middle';
    const dk = document.documentElement.getAttribute('data-theme')==='dark';
    g.lineWidth = 12; g.lineJoin = 'round';
    g.strokeStyle = dk ? 'rgba(8,16,26,.92)' : 'rgba(255,255,255,.95)';
    g.strokeText(text, 256, 68, 480);
    g.fillStyle = dk ? '#e7f3ff' : (color || '#0d274d');
    g.fillText(text, 256, 68, 480);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 4;
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map:t, transparent:true, depthTest:false}));
    const s = scale||1; sp.scale.set(4.6*s, 1.15*s, 1); sp.renderOrder = 10;
    return sp;
  }
  function box(w,h,d,color,opacity){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w,h,d),
      new THREE.MeshStandardMaterial({color, roughness:.45, metalness:.08,
        transparent: opacity!==undefined, opacity: opacity===undefined?1:opacity}));
    return m;
  }
  function edges(mesh, color){
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry),
      new THREE.LineBasicMaterial({color: color||0x0d274d, transparent:true, opacity:.35}));
    mesh.add(e); return mesh;
  }
  function ease(o, key, to, ms, cb){
    const from = o[key], t0 = performance.now();
    return ()=>{
      const k = Math.min(1,(performance.now()-t0)/ms);
      o[key] = from + (to-from)*(1-Math.pow(1-k,3));
      if (k>=1 && cb) cb();
      return k<1;
    };
  }

  /* ---------- données des jeux ---------- */
  const OSI = [
    {n:1, nom:'Physique',           pdu:'Bits',    tcpip:'Accès réseau', col:C.grey},
    {n:2, nom:'Liaison de données', pdu:'Trame',   tcpip:'Accès réseau', col:C.violet},
    {n:3, nom:'Réseau',             pdu:'Paquet',  tcpip:'Internet',     col:C.cisco},
    {n:4, nom:'Transport',          pdu:'Segment', tcpip:'Transport',    col:C.cyan},
    {n:5, nom:'Session',            pdu:'Données', tcpip:'Application',  col:C.green},
    {n:6, nom:'Présentation',       pdu:'Données', tcpip:'Application',  col:C.amber},
    {n:7, nom:'Application',        pdu:'Données', tcpip:'Application',  col:C.red}
  ];
  const ENCAP = [
    {l:4, q:'Couche 4 — que reçoivent les données ?', a:'En-tête TCP ou UDP : ports source et destination → un segment',
     d:['En-tête TCP/UDP avec les ports → segment','En-tête IP avec les adresses IP → paquet','En-tête Ethernet + FCS → trame','Conversion en signaux → bits']},
    {l:3, q:'Couche 3 — qu\'ajoute-t-on au segment ?', a:'En-tête IP : adresses IP source et destination → un paquet',
     d:['En-tête IP source et destination → paquet','En-tête TCP avec les ports → segment','Adresse MAC de destination → trame','Un préambule de synchronisation']},
    {l:2, q:'Couche 2 — qu\'ajoute-t-on au paquet ?', a:'En-tête avec les adresses MAC + FCS en fin → une trame',
     d:['En-tête MAC + FCS → trame','Adresse IP de la passerelle → paquet','Numéro de séquence TCP','Un en-tête de session']},
    {l:1, q:'Couche 1 — que devient la trame ?', a:'Elle est encodée en signaux : électriques, optiques ou radio → des bits',
     d:['Encodée en signaux sur le support → bits','Découpée en segments','Routée vers le réseau distant','Chiffrée par TLS']}
  ];
  const CABLES = [
    {k:'droit',   nom:'Câble droit (direct)',       col:0x2f9e44},
    {k:'croise',  nom:'Câble croisé',               col:0xe6a417},
    {k:'console', nom:'Câble console (rollover)',   col:0x7c5cff},
    {k:'fibre',   nom:'Fibre optique',              col:0x00bceb},
    {k:'serie',   nom:'Câble série (WAN)',          col:0xe30613}
  ];
  const DEV = {
    pc:     {nom:'PC',         col:C.grey,   cat:'terminal'},
    serveur:{nom:'Serveur',    col:0x5b6b80, cat:'terminal'},
    routeur:{nom:'Routeur',    col:C.cisco,  cat:'terminal'},
    switch: {nom:'Commutateur',col:C.cyan,   cat:'intermediaire'},
    hub:    {nom:'Hub',        col:C.amber,  cat:'intermediaire'}
  };
  function cableFor(a,b,ctx){
    if (ctx==='console') return 'console';
    if (ctx==='wan')     return 'serie';
    if (ctx==='fibre')   return 'fibre';
    return DEV[a].cat === DEV[b].cat ? 'croise' : 'droit';
  }
  const CABLE_RULE = {
    droit:'Deux équipements de catégories différentes (terminal ↔ intermédiaire) : câble droit.',
    croise:'Deux équipements de la même catégorie : câble croisé. PC↔PC, PC↔routeur, commutateur↔commutateur.',
    console:'Accès à la configuration par le port console : câble console (rollover), bleu clair, RJ-45 vers DB-9 ou USB.',
    fibre:'Longue distance ou forte bande passante : fibre. Monomode pour le long, multimode pour le bâtiment.',
    serie:'Liaison WAN point à point entre deux routeurs : câble série, avec un côté DCE qui porte le clock rate.'
  };

  /* ---------- vue ---------- */
  const GAMES = [
    {k:'osi',   t:'Tour OSI', d:'Empiler les 7 couches, poser les PDU, puis regarder un message s\'encapsuler jusqu\'aux bits.', mod:'Module 3'},
    {k:'cable', t:'Atelier câblage', d:'Relier les équipements avec le bon câble : droit, croisé, console, fibre, série.', mod:'Module 4'},
    {k:'vlsm',  t:'Bloc d\'adresses', d:'Découper un /24 matérialisé par 256 cubes, du plus grand segment au plus petit.', mod:'Module 11'}
  ];
  const LEVELS = {
    osi:  ['Ordre des couches','PDU de chaque couche','Encapsulation','Désencapsulation','Mixte chrono'],
    cable:['Droit ou croisé','Le port console','Fibre et série','Topologie complète','Pièges chrono'],
    vlsm: ['Sous-réseaux égaux','Trouver le bloc','VLSM 3 segments','VLSM avec WAN','Plan complet chrono']
  };

  App.register('jeux', function(root, p){
    if (!p.g) return menu(root);
    play(root, p.g, p.lvl||1);
  });

  function menu(root){
    const g = Store.s.games || {};
    root.innerHTML = `
      <h1>Mini-jeux 3D</h1>
      <p class="sub">Trois jeux à cinq niveaux, construits sur les notions qui tombent le plus : le modèle OSI, le câblage, le découpage d'adresses. Clic-glisser pour tourner la scène, molette pour zoomer.</p>
      <div class="grid g2">
        ${GAMES.map(x=>{
          const done = LEVELS[x.k].filter((_,i)=>g[x.k+'|'+(i+1)]).length;
          return `<div class="card clk" data-g="${x.k}">
            <div class="row"><h4>${E(x.t)}</h4><div class="sp"></div><span class="chip">${x.mod}</span></div>
            <p>${E(x.d)}</p>
            <div class="bar" style="margin-top:10px"><i style="width:${done/5*100}%"></i></div>
            <p class="muted" style="margin-top:6px">${done} / 5 niveaux terminés</p>
          </div>`;
        }).join('')}
      </div>
      <div class="callout info" style="margin-top:18px"><div class="ct">Si la scène reste vide</div>
        Les jeux ont besoin de WebGL, l'accélération graphique du navigateur. Le reste de l'application fonctionne sans.</div>`;
    root.querySelectorAll('[data-g]').forEach(el=>el.onclick=()=>App.go('jeux',{g:el.dataset.g, lvl:1}));
  }

  function play(root, gk, lvl){
    if (typeof THREE === 'undefined'){
      root.innerHTML = `<h1>Mini-jeux 3D</h1><div class="warn">La bibliothèque 3D n'a pas pu être chargée. Recharge la page.</div>`;
      return;
    }
    const game = GAMES.find(x=>x.k===gk);
    root.innerHTML = `
      <div class="row"><button class="btn gho" id="back">Tous les jeux</button><div class="sp"></div>
        <span class="chip">${E(game.mod)}</span></div>
      <h1 style="margin-top:14px">${E(game.t)}</h1>
      <p class="sub">Niveau ${lvl} — ${E(LEVELS[gk][lvl-1])}</p>
      <div class="lvlist">${LEVELS[gk].map((t,i)=>`<button class="lvl ${i+1===lvl?'on':''} ${(Store.s.games||{})[gk+'|'+(i+1)]?'done':''}" data-l="${i+1}" title="${E(t)}">${i+1}</button>`).join('')}</div>
      <div class="g3d">
        <div id="scene"><div class="hud" id="hud"></div></div>
        <div>
          <div class="card" id="panel"></div>
          <div class="gmsg" id="msg"></div>
          <div class="row"><button class="btn sec" id="again">Recommencer</button>
            <button class="btn gho" id="nextl" ${lvl>=5?'disabled':''}>Niveau suivant</button></div>
        </div>
      </div>`;
    root.querySelector('#back').onclick = ()=>App.go('jeux');
    root.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>App.go('jeux',{g:gk, lvl:+b.dataset.l}));
    root.querySelector('#again').onclick = ()=>App.go('jeux',{g:gk, lvl});
    root.querySelector('#nextl').onclick = ()=>App.go('jeux',{g:gk, lvl:Math.min(5,lvl+1)});

    const el = root.querySelector('#scene');
    const S = makeScene(el);
    window.__timers.push(setInterval(()=>{ if(!document.body.contains(el)){ S.dispose(); } }, 1500));

    const ui = {
      hud: root.querySelector('#hud'), panel: root.querySelector('#panel'), msg: root.querySelector('#msg'),
      setHud(items){ ui.hud.innerHTML = items.map(t=>`<span class="chip">${t}</span>`).join(''); },
      say(html, kind){ ui.msg.innerHTML = kind==='ko' ? `<span style="color:var(--ko)">${html}</span>` : kind==='ok' ? `<span style="color:var(--ok)">${html}</span>` : html; },
      win(pts){
        const g = Store.s.games || (Store.s.games = {});
        const key = gk+'|'+lvl;
        if (!g[key] || g[key] < pts) g[key] = pts;
        Store.addXp(pts); Store.save(); App.refreshXp();
        ui.say(`<b>Niveau terminé, +${pts} XP.</b> ${lvl<5?'Passe au niveau suivant.':'Les cinq niveaux sont faits.'}`, 'ok');
        root.querySelectorAll('.lvl')[lvl-1].classList.add('done');
        App.toast('Niveau réussi, +'+pts+' XP');
      }
    };
    ({osi:osiGame, cable:cableGame, vlsm:vlsmGame})[gk](S, ui, lvl);
  }

  /* ================= JEU 1 : tour OSI ================= */
  function osiGame(S, ui, lvl){
    S.st.r = 13.5; S.st.ty = 3.0; S.st.tz = 0; S.st.tx = 0; S.st.el = .28; S.st.az = .62; S.place();
    const grp = new THREE.Group(); S.sc.add(grp);
    const socle = box(9, .35, 6, 0xbcd0e3); socle.position.y = -0.2; grp.add(socle);
    const placed = [];
    function slab(i, layer, alpha){
      const m = box(7.4 - i*0.18, .78, 4.4 - i*0.12, layer.col, alpha);
      m.position.set(0, i*0.95 + 0.4, 0); edges(m);
      const lb = label(layer.n + '. ' + layer.nom, '#08243c', .95);
      lb.position.set(-4.6, i*0.95 + 0.45, 2.6); grp.add(lb);
      grp.add(m); placed[i] = {m, lb, layer};
      m.scale.set(.01,.01,.01);
      S.anim(ease(m.scale,'x',1,320)); S.anim(ease(m.scale,'y',1,320)); S.anim(ease(m.scale,'z',1,320));
      return m;
    }

    if (lvl===1 || lvl===2){
      const order = lvl===1 ? OSI.slice() : OSI.slice();
      let step = 0, errors = 0;
      if (lvl===2) OSI.forEach((l,i)=>slab(i,l,.9));
      const draw = ()=>{
        const target = order[step];
        const choices = lvl===1
          ? App.shuffle(OSI.map(l=>({id:l.n, txt:l.nom})))
          : App.shuffle([...new Set(OSI.map(l=>l.pdu))].map(p=>({id:p, txt:p})));
        ui.setHud([`Niveau ${lvl}`, `${step} / 7 posées`, `${errors} erreur${errors>1?'s':''}`]);
        ui.panel.innerHTML = `<h4 style="margin-bottom:8px">${lvl===1
          ? 'Pose la couche <b>'+(step+1)+'</b> en partant du bas'
          : 'Quelle PDU circule à la couche <b>'+target.n+' — '+target.nom+'</b> ?'}</h4>
          <div id="picks">${choices.map(c=>`<button class="pick" data-v="${E(String(c.id))}">${E(c.txt)}</button>`).join('')}</div>`;
        ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
          const good = lvl===1 ? (+b.dataset.v === target.n) : (b.dataset.v === target.pdu);
          if (good){
            if (lvl===1) slab(step, target, .92);
            else { const lb = label(target.pdu, '#0b7fb0', .8); lb.position.set(5.2, step*0.95 + 0.45, -2.4); grp.add(lb); }
            step++; ui.say(lvl===1
              ? `Couche ${target.n} en place. ${target.nom}.`
              : `${target.nom} → <b>${target.pdu}</b>.`, 'ok');
            if (step>=7){
              ui.setHud([`Niveau ${lvl}`, '7 / 7', `${errors} erreur${errors>1?'s':''}`]);
              ui.panel.innerHTML = `<h4>Pile complète</h4><p class="muted">Physique, Liaison, Réseau, Transport, Session, Présentation, Application — <b>P</b>our <b>L</b>e <b>R</b>éseau <b>T</b>out <b>S</b>e <b>P</b>asse <b>A</b>utomatiquement.</p>`;
              ui.win(Math.max(10, 30 - errors*4));
            } else draw();
          } else {
            errors++; b.classList.add('ko');
            ui.say(lvl===1
              ? `Non. La couche ${step+1} en partant du bas, c'est <b>${target.nom}</b>… mais cherche encore.`
              : `Non. Rappel : Données (5-6-7), Segment (4), Paquet (3), Trame (2), Bits (1).`, 'ko');
            ui.setHud([`Niveau ${lvl}`, `${step} / 7 posées`, `${errors} erreur${errors>1?'s':''}`]);
          }
        });
      };
      draw();
      return;
    }

    if (lvl===3 || lvl===4){
      OSI.forEach((l,i)=>slab(i,l,.55));
      const up = lvl===4;
      const seq = up ? ENCAP.slice().reverse() : ENCAP;
      const pdu = box(1.5,.5,1.5, C.red); pdu.position.set(0, up? 0.4 : 7.0, 0); edges(pdu, 0x5a0008);
      grp.add(pdu);
      let step = 0, errors = 0;
      const draw = ()=>{
        const s = seq[step];
        ui.setHud([up?'Désencapsulation':'Encapsulation', `étape ${step+1} / 4`, `${errors} erreur${errors>1?'s':''}`]);
        const q = up ? `Couche ${s.l} — que fait la couche en retirant son en-tête ?` : s.q;
        ui.panel.innerHTML = `<h4 style="margin-bottom:8px">${q}</h4>
          <div>${App.shuffle(s.d).map(t=>`<button class="pick" data-v="${E(t)}">${E(t)}</button>`).join('')}</div>`;
        ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
          if (b.dataset.v === s.d[0]){
            b.classList.add('ok');
            const y = up ? (8-s.l)*0.95 : (s.l-1)*0.95;
            S.anim(ease(pdu.position,'y', y+0.4, 420));
            pdu.material.color.setHex([C.grey,C.violet,C.cisco,C.cyan][s.l-1]);
            const w = 1.5 + (4-s.l)*0.35;
            S.anim(ease(pdu.scale,'x', w/1.5, 420)); S.anim(ease(pdu.scale,'z', w/1.5, 420));
            step++; ui.say(s.a, 'ok');
            if (step>=4){
              ui.panel.innerHTML = `<h4>${up?'Message remonté jusqu\'à l\'application':'Message encapsulé jusqu\'aux bits'}</h4>
                <p class="muted">${up?'À la réception, chaque couche retire l\'en-tête que son homologue a posé à l\'émission.':'Données → Segment → Paquet → Trame → Bits : <b>D</b>es <b>S</b>erpents <b>P</b>assent <b>T</b>rès <b>B</b>as.'}</p>`;
              ui.win(Math.max(12, 32 - errors*5));
            } else setTimeout(draw, 550);
          } else { errors++; b.classList.add('ko'); ui.say('Non. '+s.a, 'ko'); }
        });
      };
      draw();
      return;
    }

    /* niveau 5 : mixte chronométré */
    OSI.forEach((l,i)=>slab(i,l,.8));
    let left = 75, score = 0, asked = 0, cur = null;
    const t = setInterval(()=>{
      left--; ui.setHud(['Chrono '+App.fmtTime(Math.max(0,left)), `${score} / ${asked}`, 'objectif 12']);
      if (left<=0){ clearInterval(t); fin(); }
    },1000); window.__timers.push(t);
    function fin(){
      ui.panel.innerHTML = `<h4>Temps écoulé</h4><p class="muted">${score} bonnes réponses sur ${asked}.</p>`;
      if (score>=12) ui.win(35); else ui.say(`Il t'en fallait 12. Retente : la clé, c'est de réciter la pile dans les deux sens sans hésiter.`, 'ko');
    }
    function q(){
      const l = OSI[Math.floor(Math.random()*7)];
      const kind = ['num','pdu','tcpip'][Math.floor(Math.random()*3)];
      let txt, good, opts;
      if (kind==='num'){ txt = `Quel est le numéro de la couche <b>${l.nom}</b> ?`; good = String(l.n); opts = ['1','2','3','4','5','6','7']; }
      else if (kind==='pdu'){ txt = `PDU de la couche <b>${l.n} — ${l.nom}</b> ?`; good = l.pdu; opts = [...new Set(OSI.map(x=>x.pdu))]; }
      else { txt = `À quelle couche TCP/IP correspond <b>${l.nom}</b> ?`; good = l.tcpip; opts = [...new Set(OSI.map(x=>x.tcpip))]; }
      cur = {good};
      asked++;
      ui.panel.innerHTML = `<h4 style="margin-bottom:8px">${txt}</h4><div>${App.shuffle(opts).map(o=>`<button class="pick" data-v="${E(o)}">${E(o)}</button>`).join('')}</div>`;
      ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
        const ok = b.dataset.v === cur.good;
        if (ok){ score++; ui.say('Juste.', 'ok'); } else ui.say(`Non, c'était <b>${E(cur.good)}</b>.`, 'ko');
        const m = placed[l.n-1]; if (m){ m.m.material.color.setHex(ok?C.green:C.red); setTimeout(()=>m.m.material.color.setHex(l.col), 400); }
        if (left>0) q();
      });
    }
    q();
  }

  /* ================= JEU 2 : câblage ================= */
  function cableGame(S, ui, lvl){
    S.st.r = 9.6; S.st.ty = -0.15; S.st.el = .23; S.st.az = .2; S.place();
    const grp = new THREE.Group(); S.sc.add(grp);
    const sol = box(11,.25,5.6, 0xc2d5e6); sol.position.y=-1.15; edges(sol); grp.add(sol);

    const sets = {
      1:[['pc','switch'],['pc','pc'],['switch','switch'],['pc','routeur'],['serveur','switch']],
      2:[['pc','switch','console'],['pc','routeur','console'],['routeur','switch'],['switch','hub'],['pc','hub'],['serveur','routeur']],
      3:[['switch','switch','fibre'],['routeur','routeur','wan'],['routeur','switch'],['switch','switch'],['pc','switch','console']],
      4:[['pc','switch'],['switch','routeur'],['routeur','routeur','wan'],['switch','switch'],['pc','pc'],['serveur','switch'],['pc','routeur'],['switch','switch','fibre']],
      5:[['pc','routeur'],['switch','hub'],['routeur','switch'],['pc','pc'],['serveur','routeur'],['switch','switch'],['pc','switch','console'],['routeur','routeur','wan'],['switch','switch','fibre'],['pc','hub']]
    };
    const list = App.shuffle(sets[lvl]);
    const chrono = lvl>=4;
    let i = 0, ok = 0, errors = 0, left = lvl===4?90:75, nodes = [];
    if (chrono){
      const t = setInterval(()=>{ left--; hud(); if(left<=0){ clearInterval(t); fin(); } },1000);
      window.__timers.push(t);
    }
    function hud(){ ui.setHud([`Liaison ${Math.min(i+1,list.length)} / ${list.length}`, `${ok} juste${ok>1?'s':''}`, chrono?('Chrono '+App.fmtTime(Math.max(0,left))):`${errors} erreur${errors>1?'s':''}`]); }
    function clearNodes(){ nodes.forEach(n=>grp.remove(n)); nodes=[]; }
    function device(type, x, isConsole){
      const d = DEV[type], g = new THREE.Group();
      g.position.set(x, -1.0, 0); grp.add(g); nodes.push(g);
      let top = 1.2;
      if (type==='pc' || type==='serveur'){
        const unit = box(type==='serveur'?1.1:1.4, type==='serveur'?2.0:1.0, 1.1, d.col);
        unit.position.y = (type==='serveur'?2.0:1.0)/2; edges(unit); g.add(unit);
        if (type==='pc'){
          const scr = box(1.9,1.2,.12, 0x2b3a4d); scr.position.set(0,1.75,-.3); edges(scr); g.add(scr);
          const img = box(1.66,.98,.04, 0x63c9ef); img.position.set(0,1.75,-.22); g.add(img);
          const pied = box(.5,.5,.4,0x2b3a4d); pied.position.set(0,1.1,-.3); g.add(pied);
          top = 2.5;
        } else {
          for(let k=0;k<4;k++){ const r=box(1.0,.08,.06,0x1d2b3c); r.position.set(0,.35+k*.42,.56); g.add(r); }
          top = 2.3;
        }
      } else if (type==='routeur'){
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(1.0,1.0,.72,24),
          new THREE.MeshStandardMaterial({color:d.col, roughness:.42}));
        cyl.position.y=.36; g.add(cyl);
        for(let k=0;k<4;k++){
          const a = k*Math.PI/2 + .4;
          const ant = box(.1,.9,.1,0x1d2b3c); ant.position.set(Math.cos(a)*.75,1.1,Math.sin(a)*.75); g.add(ant);
        }
        top = 2.0;
      } else {
        const unit = box(2.4,.5,1.3,d.col); unit.position.y=.25; edges(unit); g.add(unit);
        for(let k=0;k<8;k++){ const p=box(.16,.16,.08,0x14212f); p.position.set(-.95+k*.27,.25,.68); g.add(p); }
        top = 1.0;
      }
      const lb = label(d.nom + (isConsole?' · port console':''), '#08243c', .9);
      lb.position.set(x, top - 0.55, 0); grp.add(lb); nodes.push(lb);
      return g;
    }
    function link(color){
      const g = new THREE.CylinderGeometry(.11,.11,5.4,12);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({color, roughness:.35, emissive:color, emissiveIntensity:.18}));
      m.rotation.z = Math.PI/2; m.position.set(0,-0.45,.35); grp.add(m); nodes.push(m);
      m.scale.set(1,.02,1); S.anim(ease(m.scale,'y',1,380));
    }
    function draw(){
      if (i>=list.length) return fin();
      clearNodes();
      const [a,b,ctx] = list[i];
      device(a,-3.1, ctx==='console'); device(b, 3.1, false);
      hud();
      const need = cableFor(a,b,ctx);
      const ctxTxt = ctx==='console' ? 'Tu veux ouvrir une session de configuration sur l\'équipement de droite.'
                   : ctx==='wan' ? 'Liaison WAN point à point entre deux sites.'
                   : ctx==='fibre' ? 'Les deux commutateurs sont dans deux bâtiments séparés par 400 m.'
                   : 'Liaison Ethernet dans la même salle.';
      ui.panel.innerHTML = `<h4 style="margin-bottom:4px">${DEV[a].nom} ↔ ${DEV[b].nom}</h4>
        <p class="muted" style="margin-bottom:10px">${E(ctxTxt)}</p>
        <div>${CABLES.map(c=>`<button class="pick" data-k="${c.k}">${E(c.nom)}</button>`).join('')}</div>`;
      ui.panel.querySelectorAll('.pick').forEach(btn=>btn.onclick=()=>{
        const k = btn.dataset.k;
        if (k===need){
          ok++; btn.classList.add('ok');
          link(CABLES.find(c=>c.k===need).col);
          ui.say('<b>Juste.</b> ' + CABLE_RULE[need], 'ok');
          i++; setTimeout(draw, 700);
        } else {
          errors++; btn.classList.add('ko');
          ui.say('<b>Non.</b> ' + CABLE_RULE[need], 'ko'); hud();
        }
      });
    }
    function fin(){
      clearNodes();
      ui.panel.innerHTML = `<h4>Fin du niveau</h4><p class="muted">${ok} liaisons justes sur ${list.length}, ${errors} erreur${errors>1?'s':''}.</p>
        <p class="muted" style="margin-top:8px">Même catégorie → croisé. Catégories différentes → droit. Le reste tient au contexte : console pour configurer, fibre pour la distance, série pour le WAN.</p>`;
      if (ok===list.length && errors<=2) ui.win(lvl>=4?35:25);
      else ui.say('Refais le niveau : il faut toutes les liaisons avec deux erreurs au maximum.', 'ko');
    }
    draw();
  }

  /* ================= JEU 3 : bloc d'adresses ================= */
  function vlsmGame(S, ui, lvl){
    S.st.r = 25; S.st.ty = .6; S.st.el = .62; S.st.az = .38; S.place();
    const grp = new THREE.Group(); S.sc.add(grp);
    const cubes = [];
    const N = 16, sz = .92;
    for (let k=0;k<256;k++){
      const x = (k%N - (N-1)/2)*1.0, z = (Math.floor(k/N) - (N-1)/2)*1.0;
      const m = box(sz,.42,sz, 0x93aec7); m.position.set(x,0,z); edges(m, 0x40597a); grp.add(m); cubes.push(m);
    }
    const base = '192.168.20.';
    function paint(from, count, color, h){
      for (let k=from; k<from+count && k<256; k++){
        cubes[k].material.color.setHex(color);
        S.anim(ease(cubes[k].scale,'y', h||2.6, 280));
      }
    }
    function resetAll(){ cubes.forEach(c=>{ c.material.color.setHex(0x93aec7); c.scale.y = 1; }); }
    const COLS = [C.cyan, C.cisco, C.green, C.amber, C.violet, C.red, 0x1f8f8f];

    const plans = {
      3:[['LAN A',60],['LAN B',28],['LAN C',12]],
      4:[['LAN A',60],['LAN B',28],['LAN C',12],['WAN 1',2],['WAN 2',2]],
      5:[['LAN A',60],['LAN B',28],['LAN C',12],['LAN D',5],['WAN 1',2],['WAN 2',2]]
    };
    const bitsFor = h => { let b=1; while(Math.pow(2,b)-2 < h) b++; return b; };

    if (lvl===1){
      const qs = [ {n:4, p:26}, {n:8, p:27}, {n:2, p:25}, {n:16, p:28} ];
      let idx = 0, errors = 0;
      const draw = ()=>{
        const q = qs[idx]; resetAll();
        ui.setHud([`Question ${idx+1} / ${qs.length}`, `${errors} erreur${errors>1?'s':''}`]);
        ui.panel.innerHTML = `<h4 style="margin-bottom:8px">Découper <code>${base}0/24</code> en <b>${q.n} sous-réseaux égaux</b> : quel préfixe ?</h4>
          <div>${[25,26,27,28,29].map(p=>`<button class="pick" data-p="${p}">/${p} — ${Math.pow(2,32-p)} adresses, ${Math.pow(2,32-p)-2} hôtes</button>`).join('')}</div>`;
        ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
          const p = +b.dataset.p;
          if (p===q.p){
            b.classList.add('ok');
            const step = Math.pow(2,32-p);
            for (let s=0;s<q.n;s++) paint(s*step, step, COLS[s%COLS.length], 1.6+ (s%2)*0.9);
            ui.say(`<b>Juste.</b> ${32-p} bits d'hôte, ${8-(32-p)} bits empruntés : 2^${8-(32-p)} = ${q.n} sous-réseaux de ${step} adresses.`, 'ok');
            idx++;
            if (idx>=qs.length){ ui.panel.innerHTML = '<h4>Niveau terminé</h4><p class="muted">Nombre de sous-réseaux = 2^(bits empruntés). Hôtes utilisables = 2^(bits d\'hôte) − 2.</p>'; ui.win(Math.max(10,25-errors*4)); }
            else setTimeout(draw, 1900);
          } else { errors++; b.classList.add('ko'); ui.say(`Non. Un /${p} donne ${Math.pow(2,32-p)} adresses, donc ${256/Math.pow(2,32-p)} sous-réseaux dans un /24.`, 'ko'); }
        });
      };
      draw(); return;
    }

    if (lvl===2){
      let idx = 0, errors = 0;
      const rounds = [ {p:26}, {p:27}, {p:28}, {p:29} ];
      const draw = ()=>{
        resetAll();
        const p = rounds[idx].p, step = Math.pow(2,32-p);
        const host = Math.floor(Math.random()*254)+1;
        const net = Math.floor(host/step)*step;
        for (let s=0;s<256/step;s++) paint(s*step, step, s%2?0x7d9bb8:0xa9c2d8, 1);
        paint(host,1,C.red,3.4);
        ui.setHud([`Question ${idx+1} / 4`, `${errors} erreur${errors>1?'s':''}`]);
        const props = App.shuffle([net, Math.max(0,net-step), Math.min(255,net+step), Math.max(0, host - (host%16))]
          .filter((v,i,a)=>a.indexOf(v)===i));
        ui.panel.innerHTML = `<h4 style="margin-bottom:8px">Le cube rouge est l'hôte <code>${base}${host}/${p}</code>.<br>Quelle est son adresse réseau ?</h4>
          <div>${props.map(v=>`<button class="pick" data-v="${v}">${base}${v}/${p}</button>`).join('')}</div>`;
        ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
          if (+b.dataset.v === net){
            b.classList.add('ok'); paint(net, step, C.green, 2.6); paint(host,1,C.red,3.6);
            ui.say(`<b>Juste.</b> Bloc de ${step} : le multiple de ${step} immédiatement sous ${host} est ${net}. Diffusion ${base}${net+step-1}.`, 'ok');
            idx++;
            if (idx>=4){ ui.panel.innerHTML='<h4>Niveau terminé</h4><p class="muted">Toujours le même geste : taille du bloc, puis multiple immédiatement inférieur.</p>'; ui.win(Math.max(12,28-errors*4)); }
            else setTimeout(draw, 2100);
          } else { errors++; b.classList.add('ko'); ui.say(`Non. Taille du bloc d'un /${p} : ${step} adresses. Cherche le multiple de ${step} juste en dessous de ${host}.`, 'ko'); }
        });
      };
      draw(); return;
    }

    /* niveaux 3, 4, 5 : VLSM */
    const plan = plans[lvl];
    let remaining = plan.slice(), cursor = 0, errors = 0, done = [];
    const chrono = lvl===5; let left = 150;
    if (chrono){ const t=setInterval(()=>{ left--; hud(); if(left<=0){ clearInterval(t); fin(false); } },1000); window.__timers.push(t); }
    function hud(){ ui.setHud([`${done.length} / ${plan.length} segments`, `${errors} erreur${errors>1?'s':''}`, chrono?('Chrono '+App.fmtTime(Math.max(0,left))):`${256-cursor} adresses libres`]); }
    function draw(){
      hud();
      if (!remaining.length) return fin(true);
      ui.panel.innerHTML = `<h4 style="margin-bottom:6px">Segment à placer maintenant</h4>
        <p class="muted" style="margin-bottom:8px">Il reste : ${remaining.map(r=>r[0]+' ('+r[1]+')').join(', ')}. Le plan démarre à <code>${base}${cursor}</code>.</p>
        <div>${App.shuffle(remaining).map(r=>`<button class="pick" data-s="${E(r[0])}">${E(r[0])} — ${r[1]} hôtes</button>`).join('')}</div>`;
      ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
        const seg = remaining.find(r=>r[0]===b.dataset.s);
        const biggest = Math.max(...remaining.map(r=>r[1]));
        if (seg[1] !== biggest){
          errors++; b.classList.add('ko');
          ui.say(`<b>Non.</b> En VLSM on attribue <b>du plus grand au plus petit</b>. Commence par le segment à ${biggest} hôtes, sinon les gros blocs ne trouvent plus de plage alignée.`, 'ko');
          return;
        }
        askPrefix(seg);
      });
    }
    function askPrefix(seg){
      const bits = bitsFor(seg[1]), p = 32-bits, size = Math.pow(2,bits);
      ui.panel.innerHTML = `<h4 style="margin-bottom:8px">${E(seg[0])} — ${seg[1]} hôtes<br>Quel préfixe, au plus juste ?</h4>
        <div>${[p-1,p,p+1,p+2].filter(x=>x>=24&&x<=30).sort().map(x=>`<button class="pick" data-p="${x}">/${x} — ${Math.pow(2,32-x)-2} hôtes utilisables</button>`).join('')}</div>`;
      ui.panel.querySelectorAll('.pick').forEach(b=>b.onclick=()=>{
        const chosen = +b.dataset.p;
        if (chosen !== p){
          errors++; b.classList.add('ko');
          const n = Math.pow(2,32-chosen)-2;
          ui.say(n < seg[1]
            ? `<b>Trop petit.</b> Un /${chosen} n'héberge que ${n} hôtes, il en faut ${seg[1]}.`
            : `<b>Trop large.</b> Un /${chosen} donne ${n} hôtes pour ${seg[1]} nécessaires : tu gaspilles une plage entière. Le plus juste est /${p}.`, 'ko');
          return;
        }
        b.classList.add('ok');
        paint(cursor, size, COLS[done.length%COLS.length], 1.8 + (done.length%3)*0.5);
        const mid = cursor + size/2;
        const lb = label(seg[0] + '  /' + p, '#08243c', 1.15);
        lb.position.set(((mid%16) - 7.5)*1.0, 3.6, (Math.floor(mid/16) - 7.5)*1.0);
        grp.add(lb);
        ui.say(`<b>${seg[0]}</b> → <code>${base}${cursor}/${p}</code>, hôtes ${base}${cursor+1} à ${base}${cursor+size-2}, diffusion <code>${base}${cursor+size-1}</code>.`, 'ok');
        done.push([seg[0], cursor, p]);
        cursor += size;
        remaining = remaining.filter(r=>r[0]!==seg[0]);
        setTimeout(draw, 850);
      });
    }
    function fin(complete){
      ui.panel.innerHTML = `<h4>${complete?'Plan bouclé':'Temps écoulé'}</h4>
        <table style="font-size:12.6px"><thead><tr><th>Segment</th><th>Réseau</th></tr></thead><tbody>
        ${done.map(d=>`<tr><td>${E(d[0])}</td><td><code>${base}${d[1]}/${d[2]}</code></td></tr>`).join('')}</tbody></table>
        <p class="muted" style="margin-top:8px">Reste libre : ${base}${cursor} à ${base}255.</p>`;
      if (complete && errors<=2) ui.win(lvl===5?40:30);
      else if (complete) ui.say(`Plan terminé mais ${errors} erreurs. Refais-le : à l'examen une erreur de VLSM compte double.`, 'ko');
      else ui.say('Retente, il faut boucler le plan dans le temps imparti.', 'ko');
    }
    draw();
  }
})();
