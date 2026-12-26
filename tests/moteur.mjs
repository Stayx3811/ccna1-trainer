// Terminal et générateurs, exécutés hors navigateur : node tests/moteur.mjs
import { readFileSync } from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

const lire = (f) => readFileSync(new URL(`../assets/js/${f}.js`, import.meta.url), "utf8");
const monde = { console, document: {}, App: { esc: String, register() {}, shuffle: (a) => a } };
monde.window = monde;
vm.createContext(monde);
for (const f of ["md", "reference", "drills", "terminal"]) vm.runInContext(lire(f), monde, { filename: `${f}.js` });
const { IOS, Drills, MD } = monde;

// three.js r160, tel que distribué : il doit se charger et exposer THREE.
const trois = { console: { warn() {} } };
vm.runInNewContext(lire("three.min"), trois);
assert.equal(trois.THREE.REVISION, "160");
for (const f of ["store", "app", "quiz", "cours", "labs", "games3d"]) new vm.Script(lire(f), { filename: `${f}.js` });

// Chaque scénario du terminal est joué jusqu'au bout, avec des abréviations.
const SOLUTIONS = {
  s1: "en|conf t|hostname S1|enable secret class|line con 0|password cisco|login|exit|line vty 0 15|password cisco|login|exit|service password-encryption|banner motd #Acces reserve#|end|copy run start",
  s2: "en|conf t|int vlan 1|ip add 192.168.1.2 255.255.255.0|no shut|exit|ip default-gateway 192.168.1.1|do wr",
  s3: "en|conf t|hostname R1|enable secret class|int g0/0/0|desc LAN 10|ip add 192.168.10.1 255.255.255.0|no shut|int g0/0/1|desc LAN 11|ip add 192.168.11.1 255.255.255.0|no shut|end|wr",
  s4: "en|conf t|hostname R1|ip domain-name exemple.test|username admin secret Essai-1|crypto key generate rsa|enable secret class|line vty 0 4|transport input ssh|login local|end",
  s5: "en|conf t|no ip domain-lookup|enable secret class|service password-encryption|line console 0|password cisco|login|logging synchronous|exit|banner motd #Prive#|end|copy running-config startup-config",
  s6: "en|conf t|ipv6 unicast-routing|int g0/0/0|ipv6 address 2001:db8:acad:1::1/64|ipv6 address fe80::1 link-local|no shutdown",
  s7: "en|sh ip int br|sh run|sh ip route|sh ver|ping 192.168.1.1|wr",
  s8: "en|sh ip int br|conf t|int g0/0/0|ip add 192.168.10.1 255.255.255.0|no shut|do sh ip int br|end|wr",
};
const jouer = (d, commandes) => commandes.split("|").map((c) => { d.log.push(IOS.developper(c)); return IOS.exec(d, c); });
assert.equal(IOS.SC.map((s) => s.id).join(), Object.keys(SOLUTIONS).join());
for (const s of IOS.SC) {
  const d = IOS.defIfs(IOS.newDev(s.dev));
  s.pre?.(d);
  const atteints = () => s.goals.filter(([, ok]) => ok(d.cfg, d)).length;
  assert.ok(atteints() < s.goals.length, `${s.id} : déjà réussi au départ`);
  for (const r of jouer(d, SOLUTIONS[s.id])) assert.ok(!/^% /.test(r), `${s.id} : ${r}`);
  assert.equal(atteints(), s.goals.length, `${s.id} : ${s.goals.filter(([, ok]) => !ok(d.cfg, d)).map(([t]) => t)}`);
}
{
  const d = IOS.defIfs(IOS.newDev("router"));
  const r = jouer(d, "conf t|en|conf t|crypto key generate rsa|int g0/0/0|ip add 192.168.1.300 255.255.255.0|ip add 192.168.1.1 255.0.255.0|int g9/9");
  assert.deepEqual(r.map((x) => /^% /.test(x)), [true, false, false, true, false, true, true, true]);
}

{
  const d = IOS.defIfs(IOS.newDev("router"));
  const r = jouer(d, "en|conf t|int g0/0/0|hostname R9|int g0/0/0|zzz|int g9/9");
  assert.deepEqual(r.map((x) => /^% /.test(x)), [false, false, false, false, false, true, true]);
  assert.equal(IOS.prompt(d), "R9(config-if)#");
}

// Les réponses des générateurs sont recalculées autrement.
const entier = (ip) => ip.split(".").reduce((a, o) => a * 256 + +o, 0);
const ip = (n) => [24, 16, 8, 0].map((s) => Math.floor(n / 2 ** s) % 256).join(".");
let verifies = 0;
for (let i = 0; i < 6000; i++) {
  const g = Drills.genSubnet(["facile", "moyen", "difficile"][i % 3]);
  const q = g.q.replace(/<[^>]+>/g, ""), [a] = g.a;
  assert.ok(g.a.length && g.exp && !/NaN|undefined/.test(q + g.exp + g.a), q);
  let m;
  if ((m = q.match(/utilisables dans un \/(\d+)/))) assert.equal(+a, 2 ** (32 - m[1]) - 2);
  else if ((m = q.match(/l'hôte ([\d.]+)\/(\d+)/))) assert.equal(a, ip(entier(m[1]) - (entier(m[1]) % 2 ** (32 - m[2]))), q);
  else if ((m = q.match(/Pour ([\d.]+)\/(\d+)/))) assert.equal(a, ip(entier(m[1]) - (entier(m[1]) % 2 ** (32 - m[2])) + 2 ** (32 - m[2]) - 1), q);
  else if ((m = q.match(/masque décimal pointé du préfixe \/(\d+)/))) assert.equal(a, ip(2 ** 32 - 2 ** (32 - m[1])), q);
  else if ((m = q.match(/adresser (\d+) hôtes/))) { const t = 2 ** (32 - a.slice(1)); assert.ok(t - 2 >= +m[1] && t / 2 - 2 < +m[1], q); }
  else if ((m = q.match(/découpes ([\d.]+)\/\d+ en sous-réseaux \/(\d+).*du (\d+)e/))) assert.equal(a, ip(entier(m[1]) + (m[3] - 1) * 2 ** (32 - m[2])), q);
  else continue;
  verifies++;
}
assert.ok(verifies > 4000);
const complete = (a) => { const [g, d] = a.split("::"); const G = g ? g.split(":") : [], D = d ? d.split(":") : []; return (a.includes("::") ? [...G, ...Array(8 - G.length - D.length).fill("0"), ...D] : G).map((x) => x.padStart(4, "0")).join(":"); };
for (let i = 0; i < 6000; i++) {
  const g = Drills.genV6(["facile", "moyen", "difficile"][i % 3]);
  const code = g.q.match(/<code>([^<]+)<\/code>/)?.[1].toLowerCase();
  assert.ok(!/NaN|undefined/.test(g.q + g.exp + g.a), g.q);
  if (/compressé/.test(g.q)) { assert.equal(complete(g.a[0]), complete(code)); assert.ok(g.a[0].length < code.length && g.a[0].split("::").length <= 2); }
  if (/complète/.test(g.q)) assert.equal(g.a[0], complete(code));
}
assert.equal(MD.inline("<b>`x`</b>"), "&lt;b&gt;<code>x</code>&lt;/b&gt;");
console.log(`Moteur OK : ${IOS.SC.length} scénarios, ${verifies} calculs de sous-réseaux vérifiés`);
