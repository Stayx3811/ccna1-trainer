/* Tableaux de référence utilisés par les jeux de tables (modules 3, 13, 14 et 15) */
window.REF = {
  osi: [
    {n:7, osi:'Application',        tcpip:'Application',   pdu:'Données',   proto:'HTTP, HTTPS, DNS, DHCP, FTP, SMTP, POP3, IMAP'},
    {n:6, osi:'Présentation',       tcpip:'Application',   pdu:'Données',   proto:'Formats, compression, chiffrement'},
    {n:5, osi:'Session',            tcpip:'Application',   pdu:'Données',   proto:'Gestion du dialogue'},
    {n:4, osi:'Transport',          tcpip:'Transport',     pdu:'Segment (TCP) / Datagramme (UDP)', proto:'TCP, UDP'},
    {n:3, osi:'Réseau',             tcpip:'Internet',      pdu:'Paquet',    proto:'IPv4, IPv6, ICMP'},
    {n:2, osi:'Liaison de données', tcpip:'Accès réseau',  pdu:'Trame',     proto:'Ethernet, 802.11, PPP'},
    {n:1, osi:'Physique',           tcpip:'Accès réseau',  pdu:'Bits',      proto:'Signaux électriques, optiques, radio'}
  ],
  layerNotes: {
    7:"Interface entre l'application de l'utilisateur et le réseau. C'est la couche qui produit les données brutes ; en TCP/IP elle absorbe aussi session et présentation.",
    6:"Met les données dans un format exploitable : encodage, compression, chiffrement. Elle n'existe pas séparément dans TCP/IP.",
    5:"Ouvre, maintient et referme le dialogue entre deux hôtes. Fusionnée dans la couche application de TCP/IP.",
    4:"Découpe le flux en segments, gère les ports, la fiabilité et le contrôle de flux. TCP donne un segment, UDP un datagramme.",
    3:"Adresse logiquement et route de bout en bout. L'adresse IP ne change jamais pendant le trajet ; le TTL, lui, décroît à chaque saut.",
    2:"Encadre le paquet dans une trame pour la traverser d'un seul segment. La MAC de destination est réécrite à chaque saut.",
    1:"Transforme les bits de la trame en signaux sur le support : électrique sur cuivre, lumineux sur fibre, radio en sans-fil."
  },
  ports: [
    {p:'20 / 21', s:'FTP', t:'TCP', r:'Transfert de fichiers (données / contrôle), en clair'},
    {p:'22',  s:'SSH',   t:'TCP', r:'Accès distant chiffré'},
    {p:'23',  s:'Telnet',t:'TCP', r:'Accès distant en clair, à éviter'},
    {p:'25',  s:'SMTP',  t:'TCP', r:'Envoi de courrier'},
    {p:'53',  s:'DNS',   t:'UDP et TCP', r:'Nom vers adresse IP'},
    {p:'67 / 68', s:'DHCP', t:'UDP', r:'Attribution d\'adresses (serveur / client)'},
    {p:'69',  s:'TFTP',  t:'UDP', r:'Transfert simple, sans authentification'},
    {p:'80',  s:'HTTP',  t:'TCP', r:'Web en clair'},
    {p:'110', s:'POP3',  t:'TCP', r:'Réception avec téléchargement'},
    {p:'143', s:'IMAP',  t:'TCP', r:'Réception avec conservation sur le serveur'},
    {p:'161', s:'SNMP',  t:'UDP', r:'Supervision'},
    {p:'443', s:'HTTPS', t:'TCP', r:'Web chiffré par TLS'}
  ],
  portRanges: [
    {r:'0 à 1023', n:'Réservés (bien connus)', u:'Services standards'},
    {r:'1024 à 49151', n:'Enregistrés', u:'Applications identifiées'},
    {r:'49152 à 65535', n:'Dynamiques / privés', u:'Port source du client'}
  ],
  dns: [
    {k:'A', v:'Adresse IPv4'}, {k:'AAAA', v:'Adresse IPv6'},
    {k:'NS', v:'Serveur de noms faisant autorité'}, {k:'MX', v:'Serveur de messagerie du domaine'},
    {k:'CNAME', v:'Alias vers un autre nom'}
  ],
  dhcp: [
    {k:'DISCOVER', v:'Client, en diffusion'}, {k:'OFFER', v:'Serveur, propose un bail'},
    {k:'REQUEST', v:'Client, en diffusion'},  {k:'ACK', v:'Serveur, confirme et fixe le bail'}
  ],
  icmp4: [ {c:'0', v:'Réseau inaccessible'}, {c:'1', v:'Hôte inaccessible'}, {c:'2', v:'Protocole inaccessible'}, {c:'3', v:'Port inaccessible'} ],
  icmp6: [ {c:'0', v:'Aucune route vers la destination'}, {c:'1', v:'Communication administrativement interdite'}, {c:'2', v:'Au-delà de la portée de l\'adresse source'}, {c:'3', v:'Adresse inaccessible'}, {c:'4', v:'Port inaccessible'} ],
  privees: [ {r:'10.0.0.0/8', v:'10.0.0.0 à 10.255.255.255'}, {r:'172.16.0.0/12', v:'172.16.0.0 à 172.31.255.255'}, {r:'192.168.0.0/16', v:'192.168.0.0 à 192.168.255.255'} ],
  v6types: [
    {k:'FE80::/10', v:'Link-local (monodiffusion, non routable)'},
    {k:'FC00::/7',  v:'Locale unique (ULA)'},
    {k:'2000::/3',  v:'Monodiffusion globale'},
    {k:'FF00::/8',  v:'Multidiffusion'},
    {k:'FF02::1',   v:'Tous les nœuds de la liaison'},
    {k:'FF02::2',   v:'Tous les routeurs de la liaison'},
    {k:'FF02::1:FF00:0/104', v:'Multidiffusion de nœud sollicité'},
    {k:'::1/128',   v:'Bouclage'}
  ],
  prompts: [
    {k:'R>',              v:'EXEC utilisateur — consultation limitée'},
    {k:'R#',              v:'EXEC privilégié — vérification et gestion'},
    {k:'R(config)#',      v:'Configuration globale'},
    {k:'R(config-if)#',   v:'Configuration d\'interface'},
    {k:'R(config-line)#', v:'Configuration de ligne (console, VTY)'},
    {k:'R(config-subif)#',v:'Sous-interface (router-on-a-stick)'},
    {k:'R(config-vlan)#', v:'Configuration de VLAN'}
  ]
};
