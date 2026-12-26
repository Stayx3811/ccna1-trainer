# CCNA 1 Trainer

[![Tests](https://github.com/Stayx3811/ccna1-trainer/actions/workflows/tests.yml/badge.svg)](https://github.com/Stayx3811/ccna1-trainer/actions/workflows/tests.yml)

Une application pour réviser le CCNA 1 dans le navigateur, écrite pendant ma préparation. Elle propose des questions corrigées, des fiches de cours, un terminal Cisco simulé, des exercices de sous-réseaux sans fin et trois mini-jeux en 3D. Elle marche sans connexion, et la progression reste sur votre ordinateur.

![Accueil de l'application : questions vues, reprise rapide et modules à travailler](docs/accueil.webp)

## Lancer

### Dans le navigateur, sans rien installer

Ouvrez **[stayx3811.github.io/ccna1-trainer](https://stayx3811.github.io/ccna1-trainer/)**, sur ordinateur ou sur téléphone.

Pour réviser sans connexion, téléchargez [`ccna1-trainer.html`](https://github.com/Stayx3811/ccna1-trainer/releases/latest/download/ccna1-trainer.html) et ouvrez-le d'un double-clic. Tout est dans ce fichier : il marche sous Linux, macOS, Windows et sur téléphone.

### Depuis le code

Il faut [Python 3.11](https://www.python.org/downloads/) ou plus récent, sans autre dépendance.

```sh
git clone https://github.com/Stayx3811/ccna1-trainer.git
cd ccna1-trainer
```

| Système | Commande |
|---|---|
| Linux | `./lancer.sh` |
| macOS | `./lancer.sh`, ou double-clic sur `lancer.command` |
| Windows | `lancer.bat`, ou double-clic dessus |

La page s'ouvre sur `http://127.0.0.1:8080/`. Ctrl+C dans le terminal arrête tout. `--port 9000` change le port.

## Utiliser

| Page | Ce qu'on y fait |
|---|---|
| Par module, Session rapide | 453 questions avec correction immédiate et explication ; celles que vous ratez reviennent plus souvent |
| Bilans, Examen blanc | des séries chronométrées, corrigées à la fin seulement |
| Cours, Flashcards, Tables | 17 fiches de synthèse, cartes à retourner, tableaux à remplir (couches OSI, ports, types ICMP) |
| Terminal Cisco | 8 scénarios à configurer au clavier, avec les abréviations habituelles (`conf t`, `sh ip int br`) et une vérification des objectifs |
| Sous-réseaux, IPv6 | des calculs tirés au hasard, avec le détail de la correction |
| Labs guidés | 11 exercices à refaire dans Packet Tracer, GNS3 ou sur du matériel |
| Mini-jeux 3D | empiler les couches OSI, choisir le bon câble, découper un bloc d'adresses |

![Terminal simulé : commandes tapées à gauche, objectifs cochés à droite](docs/terminal.webp)

La progression est enregistrée dans le navigateur. « Statistiques » permet de l'exporter et de la reprendre sur un autre appareil.

Le terminal est une simulation : il connaît les commandes du CCNA 1, pas tout IOS. Pour le reste, Packet Tracer est plus fidèle.

## Fichiers téléchargés et antivirus

La [dernière version](https://github.com/Stayx3811/ccna1-trainer/releases/latest) contient la page `ccna1-trainer.html` et le code en `.zip`. Les deux ont été analysés par VirusTotal, sans aucune détection : [la page](https://www.virustotal.com/gui/file/2f7b5ce9980b293ce31c38da10d5cd1a1a0a61aa906254451d504d45f06f0a13), [le code](https://www.virustotal.com/gui/file/ef1ebba88cb8bc9c10c66e1e299dc3ed912e38404adf5d86a45dd5c4b04ff7f9).

Le système peut quand même demander une confirmation, car les lanceurs ne sont pas signés :

- Windows : « Informations complémentaires », puis « Exécuter quand même »
- macOS : ouvrir le Terminal dans le dossier et taper `./lancer.sh`

## D'où viennent les questions

Elles ont été rédigées pour cette application, ou sont calculées par `outils/construire.py` (conversions, sous-réseaux, IPv6, ports). Aucune question d'examen Cisco n'est reprise, et les bilans sont de simples regroupements de modules : réussir ici ne garantit pas la note à l'examen.

Projet personnel, sans lien avec Cisco. CCNA, IOS et Packet Tracer sont des marques de Cisco Systems.

## Ajouter des questions

Elles sont dans `contenu/questions/`, un fichier par module :

```
## facile | Quel équipement relie deux réseaux différents ?
+ Un routeur
- Un commutateur
- Un point d'accès
> Le routeur lit l'adresse IP de destination et choisit la route.
```

`+` marque une bonne réponse, `-` une mauvaise, `>` l'explication. Les niveaux sont `facile`, `moyen` et `difficile`. Ensuite :

```sh
python outils/construire.py            # met à jour data/
python outils/construire.py --fichier  # fabrique aussi ccna1-trainer.html
python -m unittest discover -s tests
```

Les tests refont les calculs de sous-réseaux d'une autre façon, jouent les 8 scénarios du terminal jusqu'au bout (avec Node.js, s'il est installé) et tournent sous Linux, macOS et Windows à chaque modification.

## Organisation

| Dossier | Contenu |
|---|---|
| `index.html`, `assets/` | l'application, en JavaScript sans framework |
| `contenu/` | questions et labs, en texte |
| `data/` | données lues par l'application |
| `outils/construire.py` | passe de `contenu/` à `data/`, puis au fichier unique |
| `lancer.py` | petit serveur local, visible de votre machine seulement |

## Licence

Code et contenu sous licence [MIT](LICENSE). [three.js](https://threejs.org) r160 (MIT), les icônes [Lucide](https://lucide.dev) (ISC) et les polices Space Grotesk, Inter et JetBrains Mono (OFL) gardent la leur, dans `assets/licences/`.
