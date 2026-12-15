import { build } from "esbuild-wasm";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL("../", import.meta.url));
// Regression checks for the walking, quest, save and early-combat fixes.
const bundle = await build({
  stdin: {
    resolveDir: root,
    contents: `
import assert from 'node:assert/strict';
import {landRoute,clearLandSegment} from './src/lib/game/land-route';
import {walkableLand} from './src/lib/game/world3';
import {WORLD_BOUNDS as B} from './src/lib/game/data/frontier';
import {pickStartingQuests,QUEST_POOL} from './src/lib/game/quests';
import {seedQuests} from './src/lib/game/store/persist';
import {WORLD_PACK} from './src/lib/game/data/layout';
import {ENEMIES} from './src/lib/game/data/enemies';
import {MUSHROOM_RING} from './src/components/world/mushroom-ring';
import {NPCS} from './src/lib/game/world';
const tests=[];const test=(name,fn)=>{try{fn();tests.push(name)}catch(e){throw Error(name+': '+e.message)}};

test('long walking routes are fast, always found and stay on land',()=>{
 let s=7;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
 const pt=()=>{for(;;){const p={x:B.minX+r()*(B.maxX-B.minX),y:B.minY+r()*(B.maxY-B.minY)};if(walkableLand(p.x,p.y))return p;}};
 const t0=performance.now();
 for(let i=0;i<400;i++){const a=pt(),t=pt(),route=landRoute(a,t);assert(route,'no route');let prev=a;for(const p of route){assert(clearLandSegment(prev,p),'route leaves land');prev=p;}assert.deepEqual(route.at(-1),t);}
 // The old straightening pass took up to ~0.75 s for a single tap on a desktop CPU.
 assert(performance.now()-t0<12000,'400 routes took '+Math.round(performance.now()-t0)+' ms');
});

test('every quest in the pool can be started, including on old saves',()=>{
 const ids=pickStartingQuests().map(q=>q.id);
 for(const q of QUEST_POOL)assert(ids.includes(q.id),q.id+' is never handed out');
 const old=seedQuests({quests:[{id:'pappy-timber',stage:'done'},{id:'lost-chicken',stage:'active'}],chicken:null,landing:null,opening:undefined});
 for(const id of ['pie-run','mushroom-hello'])assert(old.quests.some(q=>q.id===id&&q.stage==='active'),id+' missing from an old save');
 assert(old.quests.find(q=>q.id==='pappy-timber').stage==='done','existing progress kept');
});

test('the mushroom ring is reachable next to Bramble',()=>{
 assert(walkableLand(MUSHROOM_RING.x,MUSHROOM_RING.y));
 const bramble=NPCS.find(n=>n.id==='bramble');assert(Math.hypot(bramble.x-MUSHROOM_RING.x,bramble.y-MUSHROOM_RING.y)<200);
});

test('beginner creatures live near the Thimblehaven start',()=>{
 const home={x:2210,y:-3066};
 const near=WORLD_PACK.filter(p=>Math.hypot(p.x-home.x,p.y-home.y)<700);
 assert(near.some(p=>ENEMIES[p.enemy].area<=2),'no first fight near home');
 assert(near.every(p=>ENEMIES[p.enemy].area<=3),'a tough creature sits next to the start');
 for(const p of near)assert(walkableLand(p.x,p.y),p.id+' is not on land');
 assert.equal(new Set(WORLD_PACK.map(p=>p.id)).size,WORLD_PACK.length,'pack ids are unique');
});

for(const t of tests)console.log('✓',t);console.log(tests.length+' bug-sweep checks passed');
`,
  },
  bundle: true,
  platform: "node",
  format: "esm",
  write: false,
  logLevel: "silent",
  alias: { "@": root + "src" },
  jsx: "automatic",
});
try {
  await import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].text).toString("base64")
  );
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
}
