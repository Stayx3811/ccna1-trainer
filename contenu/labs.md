# Bureau de quatre postes
module: 1
type: Découverte
> Construire un premier réseau local et repérer le rôle de chaque équipement
> Suivre un paquet en mode simulation
## Placer quatre PC et un commutateur 2960, puis les relier en câble droit
## Donner aux postes les adresses 192.168.50.11 à 192.168.50.14, masque 255.255.255.0
## Ouvrir l'invite de commandes du premier PC et joindre le quatrième
    ping 192.168.50.14
## Passer en mode simulation, refaire le ping et noter quels équipements reçoivent la première trame
## Débrancher un câble, observer la couleur du voyant, puis le rebrancher

# Mise en service d'un commutateur d'étage
module: 2
type: Configuration
> Nommer, protéger et sauvegarder un commutateur neuf
> Le rendre administrable à distance
## Lui donner un nom
    enable
    configure terminal
    hostname ETAGE1
## Protéger le mode privilégié
    enable secret Lac-Bleu-27
## Protéger la console et les accès distants
    line console 0
    password Pin-Vert-14
    login
    logging synchronous
    exit
    line vty 0 15
    password Pin-Vert-14
    login
    exit
    service password-encryption
## Donner une adresse au commutateur
    interface vlan 1
    ip address 192.168.60.2 255.255.255.0
    no shutdown
    exit
    ip default-gateway 192.168.60.1
## Sauvegarder et vérifier
    end
    copy running-config startup-config
    show ip interface brief

# Encapsulation sous la loupe
module: 3
type: Observation
> Reconnaître les en-têtes ajoutés par chaque couche
> Vérifier quelle adresse change au passage d'un routeur
## Relier un PC, un routeur et un serveur web sur deux réseaux différents
## En mode simulation, ouvrir la page du serveur depuis le navigateur du PC
## Ouvrir le message sur le PC et relever les adresses MAC et IP de destination
## Ouvrir le même message à la sortie du routeur et comparer
## Écrire en une phrase ce qui a changé et ce qui est resté identique

# La table du commutateur se remplit
module: 7
type: Observation
> Voir l'apprentissage des adresses MAC
> Comprendre l'inondation
## Relier trois PC à un commutateur et vider sa table
    enable
    clear mac address-table dynamic
    show mac address-table
## Envoyer un ping du PC 1 au PC 2, puis relire la table
    show mac address-table
## Expliquer pourquoi le PC 3 a reçu la première trame et pas les suivantes
## Attendre 5 minutes sans trafic et vérifier que les entrées ont disparu

# ARP avant et après
module: 9
type: Observation
> Suivre une résolution d'adresse complète
> Distinguer une destination locale d'une destination distante
## Afficher puis vider le cache ARP d'un poste
    arp -a
    arp -d
## Joindre un poste du même réseau et relire le cache
    arp -a
## Joindre un serveur d'un autre réseau et relire le cache
## Dire pourquoi l'adresse du serveur n'apparaît pas

# Routeur d'agence
module: 10
type: Configuration
> Relier deux réseaux avec un routeur
> Vérifier de proche en proche
## Nommer le routeur et protéger le mode privilégié
    enable
    configure terminal
    hostname AGENCE
    enable secret Lac-Bleu-27
## Configurer l'interface du premier réseau
    interface g0/0/0
    description Reseau des bureaux
    ip address 192.168.70.1 255.255.255.0
    no shutdown
    exit
## Configurer l'interface du second réseau
    interface g0/0/1
    description Reseau des imprimantes
    ip address 192.168.71.1 255.255.255.0
    no shutdown
    end
## Contrôler l'état des interfaces et la table de routage
    show ip interface brief
    show ip route
## Donner aux postes la bonne passerelle et tester d'un réseau à l'autre
    ping 192.168.71.10
## Sauvegarder
    copy running-config startup-config

# Plan d'adressage d'une PME
module: 11
type: Calcul
> Découper 192.168.80.0/24 en VLSM pour quatre services
> Vérifier le plan sur un routeur
## Classer les besoins du plus grand au plus petit : production 100, bureaux 50, direction 10, liaison entre routeurs 2
## Calculer le bloc de la production, puis comparer
    192.168.80.0/25, hôtes .1 à .126, diffusion .127
## Calculer le bloc des bureaux, puis comparer
    192.168.80.128/26, hôtes .129 à .190, diffusion .191
## Calculer le bloc de la direction, puis comparer
    192.168.80.192/28, hôtes .193 à .206, diffusion .207
## Calculer le bloc de la liaison, puis comparer
    192.168.80.208/30, hôtes .209 et .210, diffusion .211
## Configurer la première adresse de chaque bloc sur un routeur et contrôler la table de routage
    show ip route connected

# Double pile IPv4 et IPv6
module: 12
type: Configuration
> Ajouter IPv6 à un réseau IPv4 existant
> Laisser les postes se configurer seuls
## Activer le routage IPv6
    configure terminal
    ipv6 unicast-routing
## Donner une adresse globale et une adresse link-local à l'interface
    interface g0/0/0
    ipv6 address 2001:db8:80:1::1/64
    ipv6 address fe80::1 link-local
    no shutdown
    end
## Passer un poste en configuration automatique et relever ses adresses
    ipconfig /all
## Retrouver dans l'adresse du poste le préfixe annoncé par le routeur
## Tester les deux protocoles
    ping 192.168.70.1
    ping 2001:db8:80:1::1

# Trouver la panne
module: 13
type: Dépannage
> Isoler une panne avec ping et traceroute
> Justifier chaque test
## Demander à quelqu'un de provoquer une panne dans un réseau qui fonctionne : câble, masque, passerelle ou interface éteinte
## Tester la pile du poste
    ping 127.0.0.1
## Tester la passerelle
    ping 192.168.70.1
## Tester un hôte distant et suivre le chemin
    ping 192.168.71.10
    tracert 192.168.71.10
## Relever l'état des interfaces sur le routeur
    show ip interface brief
## Écrire la cause, la correction et la preuve que le réseau fonctionne

# Passage de Telnet à SSH
module: 16
type: Sécurité
> Remplacer un accès en clair par un accès chiffré
> Limiter les essais de mot de passe
## Donner un nom et un domaine à l'équipement
    configure terminal
    hostname AGENCE
    ip domain-name exemple.test
## Créer un compte et une clé
    username technicien secret Lac-Bleu-27
    crypto key generate rsa modulus 2048
    ip ssh version 2
## Fermer Telnet
    line vty 0 4
    transport input ssh
    login local
    exec-timeout 5 0
    exit
## Bloquer après trois échecs
    login block-for 120 attempts 3 within 60
## Vérifier : SSH doit répondre et Telnet être refusé
    ssh -l technicien 192.168.70.1
    telnet 192.168.70.1
## Contrôler la version et les sessions ouvertes
    show ip ssh
    show ssh

# Dossier d'un petit réseau
module: 17
type: Synthèse
> Produire la documentation d'un site de dix postes
> Relever l'état normal pour comparer plus tard
## Dessiner le schéma physique, puis le schéma logique
## Remplir la table d'adressage : équipement, interface, adresse, masque, passerelle
## Relever l'état de référence de chaque équipement
    show version
    show ip interface brief
    show cdp neighbors
    show interfaces
## Sauvegarder les configurations sur un serveur TFTP
    copy running-config tftp:
## Lister les points de défaillance uniques et proposer une amélioration
