import * as THREE from 'three';
import { vorbereiten } from './vorbereiten.js';
import { Fn, pass, vec2, vec3, vec4, mix, smoothstep, length, uniform, screenUV, screenCoordinate, time, interleavedGradientNoise, convertToTexture, positionWorldDirection } from 'three/tsl';
import { godrays } from 'three/addons/tsl/display/GodraysNode.js';
import { bilateralBlur } from 'three/addons/tsl/display/BilateralBlurNode.js';
import { depthAwareBlend } from 'three/addons/tsl/display/depthAwareBlend.js';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { stoffeBauen, spiegelAnlegen, LICHTKARTE, LICHT, OHNE_LICHT, fotosBereit } from './stoffe.js';
import { wandlichtLesen, lichtLaden, lichtAnlegen, zurSonne, indirekt, himmel } from './licht.js';
import { M, bodenhoehe } from './masse.js';
import { Bau } from './bau.js';
import { raumBauen } from './raum.js';
import { Laeufer } from './laufen.js';
import { Ton } from './ton.js';

const el = id => document.getElementById(id);
const fehler = e => { console.error(e); el('meldung').textContent = 'Fehler: ' + (e.message || e); el('start').classList.remove('aus'); };
addEventListener('error', e => fehler(e.error || e)); addEventListener('unhandledrejection', e => { if (e.reason?.name !== 'SecurityError' && e.reason?.name !== 'WrongDocumentError') fehler(e.reason); });

const renderer = new THREE.WebGPURenderer({ antialias: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5)); renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
document.body.prepend(renderer.domElement);
try { await renderer.init(); } catch (e) { throw new Error('Die Grafikkarte antwortet gerade nicht. Bitte die Seite neu laden (F5) oder den Browser neu starten.', { cause: e }); }
renderer.onDeviceLost = i => { renderer.setAnimationLoop(null); document.exitPointerLock(); fehler(new Error('Die Grafikkarte wurde zurückgesetzt. Bitte die Seite neu laden (F5). ' + (i?.message || ''))); };

const szene = new THREE.Scene(); szene.backgroundNode = himmel(positionWorldDirection);   // derselbe Himmel wie in der Lichtrechnung
const kamera = new THREE.PerspectiveCamera(68, innerWidth / innerHeight, 0.08, 400); kamera.rotation.order = 'YXZ';

const sonne = new THREE.DirectionalLight(new THREE.Color(...LICHT.sonneFarbe), LICHT.sonne), mitte = new THREE.Vector3(0, 20, 0);
sonne.target.position.copy(mitte); sonne.position.copy(mitte).addScaledVector(zurSonne, 110); sonne.castShadow = true; sonne.shadow.mapSize.setScalar(4096);
{   // Der Schatten muss den ganzen Bau abdecken: Rahmen aus den Ecken ausrechnen
  sonne.updateMatrixWorld(); sonne.target.updateMatrixWorld(); const sicht = new THREE.Matrix4().lookAt(sonne.position, sonne.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sonne.position).invert(), k = new THREE.Box3();
  for (const x of [-37, 37]) for (const y of [-0.5, 57]) for (const z of [-45, 41]) k.expandByPoint(new THREE.Vector3(x, y, z).applyMatrix4(sicht));
  Object.assign(sonne.shadow.camera, { left: k.min.x, right: k.max.x, bottom: k.min.y, top: k.max.y, near: -k.max.z - 2, far: -k.min.z + 2 });
}
sonne.shadow.bias = -0.00015; sonne.shadow.normalBias = 0.05;   // größerer Tiefenabstand ließ die Sonne an den Gewölbenähten punktweise durch
szene.add(sonne, sonne.target); renderer.shadowMap.enabled = true;
const t0 = performance.now(), materialien = stoffeBauen(), licht = await lichtLaden(); await Promise.all(fotosBereit);
const bau = new Bau(), zahlen = raumBauen(bau), halle = bau.netze(materialien, LICHTKARTE, licht.uv); if (halle.userData.karte) zahlen.wandlicht = wandlichtLesen(halle, licht); lichtAnlegen(materialien, licht, halle.userData.karte); szene.add(halle);
sonne.shadow.autoUpdate = false; sonne.shadow.needsUpdate = true;   // nichts bewegt sich: Schatten einmal rechnen
let dreiecke = 0; halle.traverse(n => { if (n.isMesh) { n.receiveShadow = true; n.castShadow = !OHNE_LICHT.includes(n.userData.stoff); dreiecke += (n.geometry.index ?? n.geometry.attributes.position).count / 3 * (n.count ?? 1); n.updateMatrixWorld(); n.matrixAutoUpdate = false; } });
const schritt = nr => (n, von) => { el('meldung').textContent = `Die Halle wird aufgebaut … Schritt ${nr} von 2: ${n} von ${von}`; };
// Spiegelung: den Raum einmal von der Mitte aus rundum aufnehmen (ohne Leuchter), dann spiegelt er sich in Gold, Marmor und Boden
const spiegel = uniform(1.6), rundbild = new THREE.CubeRenderTarget(512, { type: THREE.HalfFloatType }), rundKamera = new THREE.CubeCamera(0.3, 300, rundbild); rundKamera.position.set(0, 9, 0);
{ const aus = []; halle.traverse(n => { if (n.isMesh && ['eisen', 'lampe'].includes(n.userData.stoff)) { n.visible = false; aus.push(n); } }); await vorbereiten(renderer, szene, () => rundKamera.update(renderer, szene), schritt(1)); renderer._nodes.nodeFrame.update(); rundKamera.update(renderer, szene); for (const n of aus) n.visible = true; spiegelAnlegen(materialien, rundbild.texture, spiegel); }
const bauzeit = performance.now() - t0;

// ---- Bildaufbau: Raum -> Leuchten -> Kamera (leichte Linse, dunkler Rand, Korn)
const belichtung = uniform(2.3), linse = uniform(1), pipeline = new THREE.RenderPipeline(renderer), grund = pass(szene, kamera, { samples: 4 }), roh = grund.getTextureNode('output'), tiefe = grund.getTextureNode('depth');
// Dunst: Sonnenstrahlen werden entlang des Blicks durch den Schatten der Sonne verfolgt
const strahlen = godrays(tiefe, kamera, sonne); strahlen.raymarchSteps.value = 48; strahlen.density.value = 0.9; strahlen.maxDensity.value = 0.6; strahlen.distanceAttenuation.value = 0.6;
const strahlTon = uniform(new THREE.Color(1.5, 1.25, 0.9));
// Schatten in Ecken und Fugen (dort, wo Flächen eng beieinander liegen): aus der Tiefe des Bildes gerechnet, halbe Auflösung, geglättet
const ecken = ao(tiefe, null, kamera); ecken.resolutionScale = 0.5; ecken.radius.value = 0.9; ecken.samples.value = 8; ecken.distanceFallOff.value = 0.6; ecken.thickness.value = 1.2;
const eckenStaerke = uniform(0.85), eckenBild = bilateralBlur(ecken.getTextureNode()).getTextureNode(), mitEcken = roh.mul(mix(1, eckenBild.r, eckenStaerke));
const farbig = convertToTexture(depthAwareBlend(convertToTexture(mitEcken), bilateralBlur(strahlen.getTextureNode()).getTextureNode(), tiefe, kamera, { blendColor: strahlTon, edgeRadius: 2, edgeStrength: 2 })), glanz = bloom(farbig, 0.25, 0.6, 1.4);
pipeline.outputNode = Fn(() => {
  const m = screenUV.sub(0.5), r2 = m.dot(m), k = linse.mul(0.05), o = m.mul(r2.mul(k).add(1).sub(k.mul(0.5))).add(0.5), saum = m.mul(r2).mul(linse.mul(0.0025));
  const f = vec3(farbig.sample(o.add(saum)).r, farbig.sample(o).g, farbig.sample(o.sub(saum)).b).add(glanz.sample(o).rgb), rand = mix(0.45, 1, smoothstep(0.95, 0.3, length(m.mul(vec2(1, 1.08))).mul(1.2)));
  const g = f.mul(vec3(1.07, 1.0, 0.9)).mul(rand).mul(belichtung), kontrast = g.div(0.5).pow(vec3(1.12)).mul(0.5);   // etwas mehr Kontrast, wie auf Film
  return vec4(kontrast.mul(interleavedGradientNoise(screenCoordinate.add(time.mul(61))).sub(0.5).mul(0.03).add(1)), 1);
})();

const laeufer = new Laeufer(), tasten = new Set(), ton = new Ton(); let gesperrt = false, messwerte = false, zieht = false;   // gesperrt = Spiel läuft
addEventListener('keydown', e => { if (e.code === 'F3') { messwerte = !messwerte; e.preventDefault(); } if (e.code === 'KeyM' && !e.repeat) ton.schalten(); if (gesperrt && ['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault(); tasten.add(e.code); });
addEventListener('keyup', e => tasten.delete(e.code)); addEventListener('blur', () => tasten.clear());
const spielen = an => { gesperrt = an; zieht = false; tasten.clear(); el('start').classList.toggle('aus', an); if (!an) el('meldung').textContent = 'Pause. Klicken zum Weitergehen.'; };
const gefangen = () => document.pointerLockElement === renderer.domElement;
// Lässt sich die Maus nicht einfangen, geht es trotzdem los: dann mit gedrückter Maustaste umsehen, Esc = Pause
let bereit = false;   // erst nach dem Übersetzen der Grafikprogramme (vorbereiten.js)
el('start').addEventListener('click', async () => { if (!bereit) return; ton.start(); try { await renderer.domElement.requestPointerLock(); } catch { /* Ersatz unten */ } setTimeout(() => { if (!gefangen()) spielen(true); }, 150); });
document.addEventListener('pointerlockchange', () => spielen(gefangen()));
addEventListener('keydown', e => { if (e.code === 'Escape' && gesperrt && !gefangen()) spielen(false); });
renderer.domElement.addEventListener('pointerdown', () => { zieht = true; if (gesperrt && !gefangen()) renderer.domElement.requestPointerLock()?.catch?.(() => {}); }); addEventListener('pointerup', () => { zieht = false; });
addEventListener('mousemove', e => { if (!gesperrt || !(gefangen() || zieht)) return; laeufer.gier -= e.movementX * 0.0021; laeufer.nick = Math.max(-1.5, Math.min(1.5, laeufer.nick - e.movementY * 0.0021)); });
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); kamera.aspect = innerWidth / innerHeight; kamera.updateProjectionMatrix(); });

const an = (...c) => c.some(k => tasten.has(k)) ? 1 : 0;
let letzte = performance.now(), bilder = 0, seit = letzte, bps = 0;
function bild(jetzt) {
  const dt = Math.min(0.1, Math.max(0, (jetzt - letzte) / 1000)); letzte = jetzt;
  if (gesperrt) laeufer.schritt(dt, { vor: an('KeyW', 'ArrowUp') - an('KeyS', 'ArrowDown'), seite: an('KeyD', 'ArrowRight') - an('KeyA', 'ArrowLeft'), rennen: an('ShiftLeft', 'ShiftRight'), ducken: an('KeyC'), springen: an('Space') });
  ton.schritt(laeufer, dt, gesperrt);
  const g = laeufer.weg * Math.PI / 0.75;
  kamera.position.set(laeufer.x + Math.cos(laeufer.gier) * Math.sin(g) * 0.012, laeufer.y + laeufer.auge + Math.abs(Math.cos(g)) * 0.022 - 0.022, laeufer.z - Math.sin(laeufer.gier) * Math.sin(g) * 0.012);
  kamera.rotation.set(laeufer.nick, laeufer.gier, 0);
  pipeline.render();
  if (++bilder && jetzt - seit > 500) { bps = bilder * 1000 / (jetzt - seit); bilder = 0; seit = jetzt; el('info').style.display = messwerte ? 'block' : 'none'; if (messwerte) el('info').textContent = `${bps.toFixed(0)} Bilder/s   x ${laeufer.x.toFixed(1)}  z ${laeufer.z.toFixed(1)}  Höhe ${laeufer.y.toFixed(2)}   ${laeufer.beruehrt}`; }
}
// Erst alle Grafikprogramme übersetzen und zwei Bilder fertig rechnen lassen, dann freigeben
await vorbereiten(renderer, szene, () => bild(performance.now()), schritt(2));
rundbild.texture.needsPMREMUpdate = true;   // im Trockenbild wird das unscharfe Spiegelbild leer gerechnet: neu anfordern, sonst spiegelt nichts
for (let i = 0; i < 2; i++) { renderer._nodes.nodeFrame.update(); bild(performance.now()); await renderer.backend.device?.queue.onSubmittedWorkDone(); }
renderer.setAnimationLoop(bild); bereit = true;
el('meldung').textContent = 'Klicken zum Losgehen';

window.HS = { M, licht, spiegel, ton, sonne, strahlen, strahlTon, indirekt, zahlen, belichtung, linse, glanz, pipeline, bild, laeufer, kamera, szene, halle, renderer, materialien, ohneMenue: () => el('start').classList.add('aus'),
  sicht: (x, z, gier = 0, nick = 0, y = bodenhoehe(x, z)) => Object.assign(laeufer, { x, z, gier, nick, y, vx: 0, vz: 0, vy: 0, weg: 0, auge: M.auge }),
  stand: () => ({ bps: +bps.toFixed(1), dreiecke, bauzeit: Math.round(bauzeit), webgpu: !!renderer.backend.isWebGPUBackend, x: laeufer.x, y: laeufer.y, z: laeufer.z, aufrufe: renderer.info.render.drawCalls }) };
