(function(){
  const E = App.esc;

  /* ============ moteur IOS simplifié ============ */
  function newDev(type, name){
    return {
      type, mode:'user', ctx:{},
      cfg:{
        hostname: name || (type==='switch'?'Switch':'Router'),
        domainLookup:true, domainName:null, enableSecret:null, enablePassword:null,
        pwEncryption:false, banner:null, users:{}, cryptoKey:false,
        ifs:{}, lines:{}, defaultGateway:null, ipv6Routing:false, vlans:{}
      },
      startup:null, log:[]
    };
  }
  function defIfs(d){
    const list = d.type==='switch'
      ? ['FastEthernet0/1','FastEthernet0/2','FastEthernet0/3','FastEthernet0/24','GigabitEthernet0/1','GigabitEthernet0/2','Vlan1']
      : ['GigabitEthernet0/0/0','GigabitEthernet0/0/1','Serial0/1/0','Serial0/1/1'];
    list.forEach(n=>d.cfg.ifs[n] = {name:n, ip:null, mask:null, v6:[], desc:null, shut:true});
    return d;
  }
  const ABBR = [
    [/^en$|^ena$|^enab$/,'enable'], [/^conf$/,'configure'], [/^t$|^term$/,'terminal'],
    [/^int$|^inte$|^inter$/,'interface'], [/^ip$/,'ip'], [/^add$|^addr$/,'address'],
    [/^sh$|^sho$/,'show'], [/^shut$/,'shutdown'], [/^des$|^desc$/,'description'],
    [/^ru$|^run$/,'running-config'], [/^start$|^star$/,'startup-config'],
    [/^br$|^brie$/,'brief'], [/^lin$/,'line'], [/^con$|^cons$/,'console'], [/^se$|^sec$/,'secret'],
    [/^wr$/,'write'], [/^co$|^cop$/,'copy'], [/^ver$|^vers$/,'version'], [/^host$/,'hostname'],
    [/^vl$|^vla$/,'vlan'], [/^no$/,'no']
  ];
  function expand(tok){
    for(const [re,full] of ABBR) if(re.test(tok)) return full;
    return tok;
  }
  /* « sh ip int br » -> « show ip interface brief » : les objectifs lisent la forme complète */
  function developper(cmd){ return cmd.trim().toLowerCase().split(/\s+/).map(expand).join(' '); }
  const IFALIAS = {fa:'FastEthernet', f:'FastEthernet', gi:'GigabitEthernet', g:'GigabitEthernet',
                   gig:'GigabitEthernet', se:'Serial', s:'Serial', vlan:'Vlan', vl:'Vlan'};
  function ifName(d, raw){
    const m = String(raw).match(/^([a-zA-Z\-]+)\s*([\d\/\.]*)$/);
    if(!m) return null;
    let base = m[1].toLowerCase(), num = m[2];
    let full = IFALIAS[base] || null;
    if(!full){
      const keys = Object.keys(d.cfg.ifs);
      const hit = keys.find(k=>k.toLowerCase().startsWith(base));
      if(hit) full = hit.replace(/[\d\/\.]+$/,'');
    }
    if(!full) return null;
    return full + num;
  }
  function prompt(d){
    const h = d.cfg.hostname;
    switch(d.mode){
      case 'user': return h+'>';
      case 'priv': return h+'#';
      case 'config': return h+'(config)#';
      case 'if': return h+'(config-if)#';
      case 'line': return h+'(config-line)#';
      case 'vlan': return h+'(config-vlan)#';
    }
  }
  const octets = s => /^\d{1,3}(\.\d{1,3}){3}$/.test(s) ? s.split('.').map(Number) : null;
  function isIp(s){ const o = octets(s); return !!o && o.every(x=>x<=255); }
  function isMask(s){ return isIp(s) && /^1*0*$/.test(octets(s).map(x=>x.toString(2).padStart(8,'0')).join('')); }

  function runningConfig(d){
    const c = d.cfg; let L = ['Building configuration...','','!'];
    if (c.pwEncryption) L.push('service password-encryption');
    L.push('!','hostname '+c.hostname,'!');
    if (c.enableSecret) L.push('enable secret 5 $1$'+ (c.pwEncryption?'mERr$':'mERr$') +'xxxxxxxxxxxxxxxxxxxx');
    if (c.enablePassword) L.push('enable password '+(c.pwEncryption?'7 08701E1D5D4C53':c.enablePassword));
    if (!c.domainLookup) L.push('no ip domain-lookup');
    if (c.domainName) L.push('ip domain-name '+c.domainName);
    Object.keys(c.users).forEach(u=>L.push('username '+u+' secret 5 $1$xxxx'));
    L.push('!');
    if (c.ipv6Routing) L.push('ipv6 unicast-routing','!');
    Object.values(c.ifs).forEach(i=>{
      if (!i.ip && !i.desc && i.shut && !i.v6.length) return;
      L.push('interface '+i.name);
      if (i.desc) L.push(' description '+i.desc);
      if (i.ip) L.push(' ip address '+i.ip+' '+i.mask);
      i.v6.forEach(a=>L.push(' ipv6 address '+a));
      L.push(i.shut ? ' shutdown' : ' no shutdown', '!');
    });
    if (c.defaultGateway) L.push('ip default-gateway '+c.defaultGateway,'!');
    if (c.banner) L.push('banner motd ^C'+c.banner+'^C','!');
    Object.entries(c.lines).forEach(([n,l])=>{
      L.push('line '+n);
      if (l.password) L.push(' password '+(c.pwEncryption?'7 0822455D0A16':l.password));
      if (l.loginLocal) L.push(' login local'); else if (l.login) L.push(' login');
      if (l.logSync) L.push(' logging synchronous');
      if (l.transport) L.push(' transport input '+l.transport);
      L.push('!');
    });
    L.push('end','');
    return L.join('\n');
  }
  function showBrief(d){
    const rows = Object.values(d.cfg.ifs);
    let out = 'Interface                  IP-Address      OK? Method Status                Protocol\n';
    rows.forEach(i=>{
      const st = i.shut ? 'administratively down' : (i.ip ? 'up' : 'down');
      const pr = i.shut ? 'down' : (i.ip ? 'up' : 'down');
      out += i.name.padEnd(27) + (i.ip||'unassigned').padEnd(16) + (i.ip?'YES manual ':'YES unset  ') + st.padEnd(22) + pr + '\n';
    });
    return out;
  }

  /* Comme IOS : une commande globale tapée dans un sous-mode est acceptée et en fait sortir. */
  function exec(d, raw){
    const mode = d.mode, ctx = d.ctx;
    const r = executer(d, raw);
    if (!['if','line','vlan'].includes(mode) || !/^% Invalid/.test(r)) return r;
    d.mode = 'config'; d.ctx = {};
    const g = executer(d, raw);
    if (/^% Invalid/.test(g)){ d.mode = mode; d.ctx = ctx; }
    return g;
  }
  function executer(d, raw){
    const line = raw.trim();
    if (!line) return '';
    const t = line.split(/\s+/);
    const c0 = expand(t[0].toLowerCase());
    const BAD = "% Invalid input detected at '^' marker.";
    const NA  = '% Cette commande n\'est pas reconnue par le simulateur (le vrai IOS peut l\'accepter).';
    const rest = line.slice(t[0].length).trim();

    /* do <cmd> */
    if (c0==='do' && d.mode!=='user' && d.mode!=='priv'){
      const save = d.mode; d.mode='priv';
      const r = exec(d, rest); d.mode = save; return r;
    }
    /* navigation commune */
    if (c0==='exit'){
      if (d.mode==='if'||d.mode==='line'||d.mode==='vlan'){ d.mode='config'; d.ctx={}; return ''; }
      if (d.mode==='config'){ d.mode='priv'; return ''; }
      if (d.mode==='priv'){ d.mode='user'; return ''; }
      return '';
    }
    if (c0==='end'){ if(d.mode!=='user'){ d.mode='priv'; d.ctx={}; } return ''; }
    if (c0==='?' ) return aide(d);

    if (d.mode==='user'){
      if (c0==='enable'){ d.mode='priv'; return ''; }
      if (c0==='show' && expand((t[1]||'').toLowerCase())==='version') return 'Cisco IOS Software, Version 15.2(4)\n'+d.cfg.hostname+' uptime is 3 minutes';
      if (c0==='ping') return pingOut(t[1]);
      if (c0==='configure') return '% Invalid input detected at \'^\' marker. (il faut d\'abord passer en mode privilégié avec enable)';
      return BAD;
    }

    if (d.mode==='priv'){
      if (c0==='disable'){ d.mode='user'; return ''; }
      if (c0==='configure'){
        const a = expand((t[1]||'').toLowerCase());
        if (a==='terminal'){ d.mode='config'; return 'Enter configuration commands, one per line.  End with CNTL/Z.'; }
        return '% Incomplete command.';
      }
      if (c0==='show'){
        const a = expand((t[1]||'').toLowerCase());
        if (a==='running-config') return runningConfig(d);
        if (a==='startup-config') return d.startup || 'startup-config is not present';
        if (a==='version') return 'Cisco IOS Software, Version 15.2(4)\nSystem image file is "flash:c2960-lanbasek9-mz.152-4"\n'+d.cfg.hostname+' uptime is 3 minutes';
        if (a==='ip'){
          const b = expand((t[2]||'').toLowerCase()), c = expand((t[3]||'').toLowerCase());
          if (b==='interface' && c==='brief') return showBrief(d);
          if (b==='interface') return '% Incomplete command.';
          if (b==='route') return 'Codes: C - connected, S - static\n\n'+Object.values(d.cfg.ifs).filter(i=>i.ip&&!i.shut).map(i=>'C    '+i.ip+' is directly connected, '+i.name).join('\n');
          if (b==='arp') return 'Protocol  Address     Age (min)  Hardware Addr   Type   Interface\nInternet  192.168.1.1        0   00E0.F7B1.8C01  ARPA   '+(Object.values(d.cfg.ifs)[0]||{}).name;
          return BAD;
        }
        if (a==='interfaces') return showBrief(d);
        if (a==='mac'){ return 'Mac Address Table\n----------------\nVlan    Mac Address       Type        Ports\n   1    0060.5c2b.1a01    DYNAMIC     Fa0/1'; }
        if (a==='vlan') return 'VLAN Name          Status    Ports\n1    default       active    Fa0/1, Fa0/2';
        if (a==='cdp') return 'Device ID   Local Intrfce   Holdtme   Capability  Platform   Port ID';
        return BAD;
      }
      if (c0==='copy'){
        const a = expand((t[1]||'').toLowerCase()), b = expand((t[2]||'').toLowerCase());
        if (a==='running-config' && b==='startup-config'){ d.startup = runningConfig(d); return 'Destination filename [startup-config]?\nBuilding configuration...\n[OK]'; }
        return BAD;
      }
      if (c0==='write'){ d.startup = runningConfig(d); return 'Building configuration...\n[OK]'; }
      if (c0==='ping') return pingOut(t[1], d);
      if (c0==='traceroute') return '  1  '+(t[1]||'?')+'  1 msec 0 msec 0 msec';
      if (c0==='reload') return 'Proceed with reload? [confirm] (le simulateur ne redémarre pas)';
      if (c0==='clock') return '';
      return BAD;
    }

    if (d.mode==='config'){
      if (c0==='hostname'){ if(!t[1]) return '% Incomplete command.'; d.cfg.hostname = t[1]; return ''; }
      if (c0==='no'){
        const a = expand((t[1]||'').toLowerCase());
        if (a==='ip' && (t[2]||'').toLowerCase()==='domain-lookup'){ d.cfg.domainLookup=false; return ''; }
        if (a==='ip' && (t[2]||'').toLowerCase()==='default-gateway'){ d.cfg.defaultGateway=null; return ''; }
        if (a==='service' && (t[2]||'').toLowerCase()==='password-encryption'){ d.cfg.pwEncryption=false; return ''; }
        if (a==='enable'){ d.cfg.enableSecret=null; d.cfg.enablePassword=null; return ''; }
        if (a==='banner'){ d.cfg.banner=null; return ''; }
        return BAD;
      }
      if (c0==='enable'){
        const a = expand((t[1]||'').toLowerCase());
        if (a==='secret'){ if(!t[2]) return '% Incomplete command.'; d.cfg.enableSecret=t[2]; return ''; }
        if (a==='password'){ if(!t[2]) return '% Incomplete command.'; d.cfg.enablePassword=t[2]; return ''; }
        return BAD;
      }
      if (c0==='service' && (t[1]||'').toLowerCase()==='password-encryption'){ d.cfg.pwEncryption=true; return ''; }
      if (c0==='banner'){
        const m = line.match(/^banner\s+motd\s+(\S)([\s\S]*?)\1\s*$/i);
        if (m){ d.cfg.banner = m[2].trim(); return ''; }
        if (/^banner\s+motd\s+\S/.test(line)){ d.cfg.banner = line.replace(/^banner\s+motd\s+/i,'').replace(/^(\S)(.*)\1?$/,'$2').trim() || 'Acces reserve'; return ''; }
        return '% Incomplete command.';
      }
      if (c0==='ip'){
        const a = (t[1]||'').toLowerCase();
        if (a==='domain-name'){ d.cfg.domainName=t[2]; return ''; }
        if (a==='default-gateway'){ if(!t[2]) return '% Incomplete command.'; d.cfg.defaultGateway=t[2]; return ''; }
        if (a==='domain-lookup'){ d.cfg.domainLookup=true; return ''; }
        if (a==='routing') return '';
        return BAD;
      }
      if (c0==='ipv6' && (t[1]||'').toLowerCase()==='unicast-routing'){ d.cfg.ipv6Routing=true; return ''; }
      if (c0==='username'){
        if (!t[1] || !t[2]) return '% Incomplete command.';
        d.cfg.users[t[1]] = t[3]||''; return '';
      }
      if (c0==='crypto'){
        if (/key\s+generate\s+rsa/i.test(rest)){
          if (!d.cfg.domainName) return '% Please define a domain-name first.';
          d.cfg.cryptoKey = true;
          return 'The name for the keys will be: '+d.cfg.hostname+'.'+d.cfg.domainName+'\nHow many bits in the modulus [512]: 1024\n[OK]';
        }
        return BAD;
      }
      if (c0==='interface'){
        const n = ifName(d, rest);
        if (!n) return BAD;
        if (!d.cfg.ifs[n]){
          if (/^Vlan\d+$/i.test(n) && d.type==='switch') d.cfg.ifs[n] = {name:n, ip:null, mask:null, v6:[], desc:null, shut:true};
          else return '% Invalid input detected at \'^\' marker. (interface inexistante sur cet équipement : ' + Object.keys(d.cfg.ifs).join(', ') + ')';
        }
        d.mode='if'; d.ctx={i:n}; return '';
      }
      if (c0==='line'){
        const kind = expand((t[1]||'').toLowerCase());
        if (kind==='console' || kind==='vty'){
          const key = kind+' '+(t.slice(2).join(' ')||'0');
          if(!d.cfg.lines[key]) d.cfg.lines[key] = {password:null, login:false, loginLocal:false, logSync:false, transport:null};
          d.mode='line'; d.ctx={l:key, kind}; return '';
        }
        return BAD;
      }
      if (c0==='vlan'){ const id=t[1]; if(!id) return '% Incomplete command.'; d.cfg.vlans[id]=d.cfg.vlans[id]||{name:null}; d.mode='vlan'; d.ctx={v:id}; return ''; }
      if (c0==='security') return '';
      if (c0==='logging') return '';
      return BAD;
    }

    if (d.mode==='if'){
      const i = d.cfg.ifs[d.ctx.i];
      if (c0==='ip'){
        if (expand((t[1]||'').toLowerCase())==='address'){
          if (!t[2] || !t[3]) return '% Incomplete command.';
          if (!isIp(t[2]) || !isMask(t[3])) return BAD;
          i.ip = t[2]; i.mask = t[3]; return '';
        }
        return BAD;
      }
      if (c0==='ipv6'){
        if ((t[1]||'').toLowerCase()==='address'){
          if(!t[2]) return '% Incomplete command.';
          i.v6.push(t.slice(2).join(' ')); return '';
        }
        if ((t[1]||'').toLowerCase()==='enable') return '';
        return BAD;
      }
      if (c0==='description'){ i.desc = rest; return ''; }
      if (c0==='shutdown'){ i.shut = true; return '%LINK-5-CHANGED: Interface '+i.name+', changed state to administratively down'; }
      if (c0==='no'){
        const a = expand((t[1]||'').toLowerCase());
        if (a==='shutdown'){
          i.shut = false;
          return '%LINK-5-CHANGED: Interface '+i.name+', changed state to up'+(i.ip?'\n%LINEPROTO-5-UPDOWN: Line protocol on Interface '+i.name+', changed state to up':'');
        }
        if (a==='description'){ i.desc=null; return ''; }
        if (a==='ip'){ i.ip=null; i.mask=null; return ''; }
        return BAD;
      }
      if (c0==='switchport') return '';
      if (c0==='duplex' || c0==='speed') return '';
      if (c0==='clock') return '';
      return BAD;
    }

    if (d.mode==='line'){
      const l = d.cfg.lines[d.ctx.l];
      if (c0==='password'){ if(!t[1]) return '% Incomplete command.'; l.password=t[1]; return ''; }
      if (c0==='login'){
        if ((t[1]||'').toLowerCase()==='local'){ l.loginLocal=true; l.login=true; return ''; }
        l.login=true; return '';
      }
      if (c0==='logging' && (t[1]||'').toLowerCase()==='synchronous'){ l.logSync=true; return ''; }
      if (c0==='transport' && (t[1]||'').toLowerCase()==='input'){ l.transport=t.slice(2).join(' '); return ''; }
      if (c0==='exec-timeout') return '';
      if (c0==='no'){ const a=(t[1]||'').toLowerCase(); if(a==='login'){l.login=false;l.loginLocal=false;return'';} if(a==='password'){l.password=null;return'';} return BAD; }
      return BAD;
    }

    if (d.mode==='vlan'){
      if (c0==='name'){ d.cfg.vlans[d.ctx.v].name = t[1]; return ''; }
      return BAD;
    }
    return BAD;
  }
  function pingOut(target, d){
    if(!target) return '% Incomplete command.';
    const up = d && Object.values(d.cfg.ifs).some(i=>i.ip && !i.shut);
    return up
      ? 'Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to '+target+', timeout is 2 seconds:\n!!!!!\nSuccess rate is 100 percent (5/5)'
      : 'Type escape sequence to abort.\nSending 5, 100-byte ICMP Echos to '+target+', timeout is 2 seconds:\n.....\nSuccess rate is 0 percent (0/5)';
  }
  function aide(d){
    const map = {
      user:'enable, ping, show version, exit',
      priv:'configure terminal, show running-config, show startup-config, show ip interface brief, show ip route, show mac address-table, copy running-config startup-config, ping, disable',
      config:'hostname, enable secret, enable password, service password-encryption, no ip domain-lookup, ip domain-name, ip default-gateway, ipv6 unicast-routing, username, crypto key generate rsa, banner motd, interface, line console 0, line vty 0 15, vlan, exit',
      if:'ip address, ipv6 address, description, no shutdown, shutdown, exit',
      line:'password, login, login local, logging synchronous, transport input, exit',
      vlan:'name, exit'
    };
    return 'Commandes reconnues dans ce mode :\n  '+map[d.mode];
  }

  /* ============ scénarios ============ */
  const has = (d,f) => f(d.cfg);
  const iface = (d,n) => d.cfg.ifs[n];
  const SC = [
    { id:'s1', mod:2, t:'Configuration de base d\'un commutateur', lvl:'facile',
      dev:'switch', brief:'Le commutateur sort de l\'usine. Sécurise-le et sauvegarde la configuration.',
      goals:[
        ['Nommer le commutateur <code>S1</code>', c=>c.hostname==='S1'],
        ['Mot de passe du mode privilégié : <code>enable secret class</code>', c=>c.enableSecret==='class'],
        ['Ligne console protégée par <code>cisco</code> avec <code>login</code>', c=>{const l=c.lines['console 0']; return l&&l.password==='cisco'&&l.login;}],
        ['Lignes VTY 0 à 15 protégées par <code>cisco</code> avec <code>login</code>', c=>{const k=Object.keys(c.lines).find(x=>x.startsWith('vty')); const l=k&&c.lines[k]; return l&&l.password==='cisco'&&l.login;}],
        ['Chiffrer les mots de passe en clair', c=>c.pwEncryption],
        ['Bannière du jour configurée', c=>!!c.banner],
        ['Configuration enregistrée en mémoire NVRAM', (c,d)=>!!d.startup]
      ],
      hint:'enable · configure terminal · hostname S1 · enable secret class · line console 0 · password cisco · login · exit · line vty 0 15 · password cisco · login · exit · service password-encryption · banner motd #Acces reserve# · end · copy running-config startup-config' },

    { id:'s2', mod:2, t:'Interface SVI et passerelle par défaut', lvl:'facile',
      dev:'switch', brief:'Rends le commutateur joignable à distance : SVI 192.168.1.2/24 et passerelle 192.168.1.1.',
      goals:[
        ['Adresse IP sur l\'interface <code>Vlan1</code>', c=>{const i=c.ifs['Vlan1']; return i&&i.ip==='192.168.1.2'&&i.mask==='255.255.255.0';}],
        ['Interface Vlan1 activée', c=>{const i=c.ifs['Vlan1']; return i&&!i.shut;}],
        ['Passerelle par défaut <code>192.168.1.1</code>', c=>c.defaultGateway==='192.168.1.1'],
        ['Configuration enregistrée', (c,d)=>!!d.startup]
      ],
      hint:'conf t · interface vlan 1 · ip address 192.168.1.2 255.255.255.0 · no shutdown · exit · ip default-gateway 192.168.1.1 · end · copy running-config startup-config' },

    { id:'s3', mod:10, t:'Paramètres de base d\'un routeur', lvl:'moyen',
      dev:'router', brief:'R1 relie deux LAN. Configure les deux interfaces Gigabit, décris-les et active-les.',
      goals:[
        ['Nommer le routeur <code>R1</code>', c=>c.hostname==='R1'],
        ['<code>G0/0/0</code> en 192.168.10.1/24', c=>{const i=c.ifs['GigabitEthernet0/0/0']; return i&&i.ip==='192.168.10.1'&&i.mask==='255.255.255.0';}],
        ['<code>G0/0/0</code> décrite et activée', c=>{const i=c.ifs['GigabitEthernet0/0/0']; return i&&i.desc&&!i.shut;}],
        ['<code>G0/0/1</code> en 192.168.11.1/24, décrite et activée', c=>{const i=c.ifs['GigabitEthernet0/0/1']; return i&&i.ip==='192.168.11.1'&&i.mask==='255.255.255.0'&&i.desc&&!i.shut;}],
        ['Mot de passe privilégié défini', c=>!!c.enableSecret],
        ['Configuration enregistrée', (c,d)=>!!d.startup]
      ],
      hint:'Sur un routeur, une interface reste éteinte tant que tu n\'as pas tapé no shutdown. Vérifie avec show ip interface brief.' },

    { id:'s4', mod:16, t:'Accès distant sécurisé par SSH', lvl:'difficile',
      dev:'router', brief:'Remplace Telnet par SSH sur R1 : nom, domaine, clé RSA, compte local, VTY en SSH uniquement.',
      goals:[
        ['Nom d\'hôte différent de la valeur par défaut', c=>c.hostname!=='Router'],
        ['Nom de domaine IP défini', c=>!!c.domainName],
        ['Compte local créé (<code>username … secret …</code>)', c=>Object.keys(c.users).length>0],
        ['Clé RSA générée', c=>c.cryptoKey],
        ['VTY : <code>transport input ssh</code>', c=>{const k=Object.keys(c.lines).find(x=>x.startsWith('vty')); return k&&/ssh/.test(c.lines[k].transport||'');}],
        ['VTY : authentification par la base locale', c=>{const k=Object.keys(c.lines).find(x=>x.startsWith('vty')); return k&&c.lines[k].loginLocal;}],
        ['<code>enable secret</code> défini', c=>!!c.enableSecret]
      ],
      hint:'L\'ordre compte : hostname et ip domain-name AVANT crypto key generate rsa, sinon IOS refuse de générer la clé.' },

    { id:'s5', mod:16, t:'Durcissement d\'un équipement', lvl:'moyen',
      dev:'switch', brief:'Applique les mesures de protection de base sur un commutateur neuf.',
      goals:[
        ['<code>enable secret</code> (haché) plutôt que <code>enable password</code>', c=>!!c.enableSecret],
        ['Chiffrement des mots de passe restants', c=>c.pwEncryption],
        ['Console protégée avec <code>login</code>', c=>{const l=c.lines['console 0']; return l&&l.password&&l.login;}],
        ['<code>logging synchronous</code> sur la console', c=>{const l=c.lines['console 0']; return l&&l.logSync;}],
        ['Résolution DNS désactivée (<code>no ip domain-lookup</code>)', c=>!c.domainLookup],
        ['Bannière d\'avertissement', c=>!!c.banner],
        ['Configuration enregistrée', (c,d)=>!!d.startup]
      ],
      hint:'no ip domain-lookup évite les 30 secondes d\'attente après une faute de frappe. logging synchronous se tape dans le mode line.' },

    { id:'s6', mod:12, t:'Adressage IPv6 sur un routeur', lvl:'difficile',
      dev:'router', brief:'Active le routage IPv6 et adresse G0/0/0 en globale + link-local.',
      goals:[
        ['Routage IPv6 activé', c=>c.ipv6Routing],
        ['Adresse globale <code>2001:db8:acad:1::1/64</code> sur G0/0/0', c=>{const i=c.ifs['GigabitEthernet0/0/0']; return i&&i.v6.some(a=>/2001:db8:acad:1::1\/64/i.test(a));}],
        ['Adresse link-local <code>fe80::1</code> sur G0/0/0', c=>{const i=c.ifs['GigabitEthernet0/0/0']; return i&&i.v6.some(a=>/fe80::1/i.test(a)&&/link-local/i.test(a));}],
        ['Interface activée', c=>{const i=c.ifs['GigabitEthernet0/0/0']; return i&&!i.shut;}]
      ],
      hint:'ipv6 unicast-routing en configuration globale · ipv6 address 2001:db8:acad:1::1/64 · ipv6 address fe80::1 link-local' },

    { id:'s7', mod:17, t:'Vérification et documentation', lvl:'facile',
      dev:'router', brief:'Le réseau est configuré. Fais le tour des commandes de vérification attendues à l\'examen.',
      goals:[
        ['<code>show ip interface brief</code> exécutée', (c,d)=>d.log.some(x=>/show ip inter\w* br/i.test(x))],
        ['<code>show running-config</code> exécutée', (c,d)=>d.log.some(x=>/show run/i.test(x))],
        ['<code>show ip route</code> exécutée', (c,d)=>d.log.some(x=>/show ip route/i.test(x))],
        ['<code>show version</code> exécutée', (c,d)=>d.log.some(x=>/show ver/i.test(x))],
        ['Un <code>ping</code> lancé', (c,d)=>d.log.some(x=>/^ping/i.test(x.trim()))],
        ['Configuration sauvegardée', (c,d)=>!!d.startup]
      ],
      hint:'Toutes ces commandes se tapent en mode privilégié. Depuis le mode configuration, préfixe-les par do.' },

    { id:'s8', mod:10, t:'Dépannage : la passerelle ne répond plus', lvl:'difficile',
      dev:'router', pre:d=>{ const i=d.cfg.ifs['GigabitEthernet0/0/0']; i.ip='192.168.10.10'; i.mask='255.255.255.0'; i.shut=true; d.cfg.hostname='R1'; },
      brief:'Les PC du LAN 192.168.10.0/24 ne sortent plus. La passerelle doit être 192.168.10.1 et l\'interface est éteinte. Diagnostique puis corrige.',
      goals:[
        ['Avoir constaté l\'état avec <code>show ip interface brief</code>', (c,d)=>d.log.some(x=>/show ip inter\w* br/i.test(x))],
        ['Adresse corrigée en <code>192.168.10.1</code>', c=>c.ifs['GigabitEthernet0/0/0'].ip==='192.168.10.1'],
        ['Interface remise en service', c=>!c.ifs['GigabitEthernet0/0/0'].shut],
        ['Vérification finale par une commande show', (c,d)=>d.log.filter(x=>/^show|^do show/i.test(x.trim())).length>=2],
        ['Configuration sauvegardée', (c,d)=>!!d.startup]
      ],
      hint:'Une nouvelle ip address remplace l\'ancienne sur la même interface : pas besoin de no ip address. L\'état « administratively down » veut dire shutdown.' }
  ];

  /* ============ vue ============ */
  App.register('term', function(root, p){
    if (!p.sc) return menu(root);
    run(root, p.sc);
  });

  function menu(root){
    root.innerHTML = `
      <h1>Terminal Cisco</h1>
      <p class="sub">Une console IOS simplifiée : tu tapes les vraies commandes, l'objectif est vérifié ligne par ligne. Les modes, les invites et les messages d'erreur suivent le comportement réel.</p>
      <div class="grid g2">
        ${SC.map(s=>`<div class="card clk" data-s="${s.id}">
          <div class="row"><h4>${E(s.t)}</h4><div class="sp"></div><span class="chip ${s.lvl[0]}">${s.lvl}</span></div>
          <p>${E(s.brief)}</p>
          <p class="muted" style="margin-top:8px">Module ${s.mod} · ${s.goals.length} objectifs · ${s.dev==='switch'?'commutateur':'routeur'}</p>
        </div>`).join('')}
        <div class="card clk" data-s="free"><h4>Bac à sable</h4><p>Pas d'objectif : un routeur et un commutateur vierges pour essayer des commandes.</p></div>
      </div>
      <div class="callout info" style="margin-top:18px"><div class="ct">Ce que le simulateur accepte</div>
        Les abréviations classiques (<code>en</code>, <code>conf t</code>, <code>int g0/0/0</code>, <code>no shut</code>), <code>do</code> depuis le mode configuration, et <code>?</code> pour lister les commandes du mode courant. Il ne reproduit pas Packet Tracer : pas de topologie, pas de VLAN réel, pas de routage. C'est un entraînement à la syntaxe et aux modes.</div>`;
    root.querySelectorAll('[data-s]').forEach(el=>el.onclick=()=>App.go('term',{sc:el.dataset.s}));
  }

  function run(root, id){
    const sc = SC.find(s=>s.id===id);
    let d = defIfs(newDev(sc?sc.dev:'router'));
    if (sc && sc.pre) sc.pre(d);
    let done = new Set(), hist = [], hi = -1;
    const free = !sc;

    root.innerHTML = `
      <div class="row"><button class="btn gho" id="back">Retour</button>
        <div class="sp"></div>
        ${free?'<button class="btn sec" id="swap">Changer d\'équipement</button>':''}
        <button class="btn sec" id="rst">Réinitialiser</button></div>
      <h1 style="margin-top:14px">${free?'Bac à sable':E(sc.t)}</h1>
      <p class="sub">${free?'Aucun objectif, la console répond comme dans les scénarios.':E(sc.brief)}</p>
      <div style="display:grid;grid-template-columns:1fr 320px;gap:16px" id="lay">
        <div>
          <div class="term" id="out"></div>
          <div class="tinput"><span id="pr"></span><input id="in" autocomplete="off" spellcheck="false" placeholder="tape une commande, ? pour l'aide"></div>
        </div>
        <div>
          ${free?'':`<div class="card"><h4 style="margin-bottom:8px">Objectifs</h4><div id="goals"></div>
            <div class="row" style="margin-top:12px"><button class="btn" id="chk">Vérifier</button><button class="btn gho" id="hint">Indice</button></div></div>`}
          <div class="card" style="margin-top:12px"><h4 style="margin-bottom:6px">Mémo</h4>
            <p class="muted">Modes : <code>&gt;</code> utilisateur, <code>#</code> privilégié, <code>(config)#</code> global, <code>(config-if)#</code> interface, <code>(config-line)#</code> ligne.<br>
            <code>exit</code> remonte d'un niveau, <code>end</code> revient en privilégié, <code>do</code> exécute une commande privilégiée depuis la config.</p></div>
        </div>
      </div>`;
    const out = root.querySelector('#out'), inp = root.querySelector('#in'), pr = root.querySelector('#pr');
    if (window.innerWidth < 900) root.querySelector('#lay').style.gridTemplateColumns = '1fr';
    root.querySelector('#back').onclick = ()=>App.go('term');
    root.querySelector('#rst').onclick = ()=>run(root, id);
    const sw = root.querySelector('#swap');
    if (sw) sw.onclick = ()=>{ d = defIfs(newDev(d.type==='switch'?'router':'switch')); write('\n--- nouvel équipement : '+(d.type==='switch'?'commutateur':'routeur')+' ---\n','dim'); setPrompt(); };

    function write(s, cls){
      const span = document.createElement('span');
      if (cls) span.className = cls;
      span.textContent = s;
      out.appendChild(span); out.scrollTop = out.scrollHeight;
    }
    function setPrompt(){ pr.textContent = prompt(d); }
    function drawGoals(){
      const g = root.querySelector('#goals'); if(!g) return;
      g.innerHTML = sc.goals.map((go,i)=>`<div class="task ${done.has(i)?'done':''}"><span class="bx"></span><span>${go[0]}</span></div>`).join('');
    }
    function check(silent){
      if (!sc) return;
      let n = 0;
      sc.goals.forEach((go,i)=>{ if (go[1](d.cfg, d)){ done.add(i); n++; } });
      drawGoals();
      if (!silent){
        if (n===sc.goals.length){
          write('\n*** Scénario validé : '+n+'/'+n+' objectifs. ***\n','ok');
          Store.drill('cmd', true); Store.addXp(25); App.refreshXp();
          App.toast('Scénario réussi, +25 XP');
        } else {
          write('\n'+n+' / '+sc.goals.length+' objectifs atteints.\n','dim');
          Store.drill('cmd', false); App.refreshXp();
        }
      }
    }
    const chk = root.querySelector('#chk');
    if (chk) chk.onclick = ()=>check(false);
    const hb = root.querySelector('#hint');
    if (hb) hb.onclick = ()=>write('\nIndice : '+sc.hint+'\n','dim');

    write((d.type==='switch'?'Cisco IOS Software, C2960 Software':'Cisco IOS Software, ISR4331 Software')+'\nPress RETURN to get started.\n\n','dim');
    setPrompt(); drawGoals(); inp.focus();

    inp.onkeydown = e=>{
      if (e.key==='ArrowUp'){ if(hi<hist.length-1){ hi++; inp.value = hist[hist.length-1-hi]; } e.preventDefault(); return; }
      if (e.key==='ArrowDown'){ if(hi>0){ hi--; inp.value = hist[hist.length-1-hi]; } else { hi=-1; inp.value=''; } e.preventDefault(); return; }
      if (e.key!=='Enter') return;
      const cmd = inp.value; inp.value=''; hi=-1;
      write(prompt(d)+' '+cmd+'\n','in');
      if (cmd.trim()){ hist.push(cmd); d.log.push(developper(cmd)); }
      let res = '';
      try { res = exec(d, cmd); } catch(err){ res = '% erreur interne du simulateur'; }
      if (res) write(res+'\n', /^%/.test(res)?'er':'');
      setPrompt(); check(true);
    };
    out.onclick = ()=>inp.focus();
  }

  window.IOS = { SC, developper, newDev, defIfs, exec, prompt, runningConfig };
})();
