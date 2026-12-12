'use strict';
/* Emberfall Ledger — an original roguelike deckbuilder.
   You are a ledger-keeper climbing a burning archive-tower, sealing the
   debts of the dead floor by floor until you face the Final Auditor.
   Everything (names, art, sound) is drawn/synthesised in this file. */

/* ---------------- seeded RNG ---------------- */
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);
  t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hashSeed(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;}
const qs=new URLSearchParams(location.search);
let rng=mulberry32(1);
const R=()=>rng();
const ri=(a,b)=>a+Math.floor(R()*(b-a+1));            // int in [a,b]
const pick=arr=>arr[Math.floor(R()*arr.length)];
const chance=p=>R()<p;
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const $=s=>document.querySelector(s);
const el=(tag,cls,html)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(html!=null)e.innerHTML=html;return e;};

/* ---------------- synthesised audio ---------------- */
const AudioSys={ctx:null,muted:false,
  init(){if(!this.ctx){try{this.ctx=new (window.AudioContext||window.webkitAudioContext)();}catch(e){}}
    if(this.ctx&&this.ctx.state==='suspended')this.ctx.resume();},
  tone(f0,f1,dur,type,vol,when){if(!this.ctx||this.muted)return;const t=this.ctx.currentTime+(when||0);
    const o=this.ctx.createOscillator(),g=this.ctx.createGain();o.type=type||'sine';
    o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);
    g.gain.setValueAtTime(vol||.14,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);
    o.connect(g).connect(this.ctx.destination);o.start(t);o.stop(t+dur+.02);},
  noise(dur,vol,freq){if(!this.ctx||this.muted)return;const t=this.ctx.currentTime;
    const n=Math.floor(this.ctx.sampleRate*dur),buf=this.ctx.createBuffer(1,n,this.ctx.sampleRate);
    const d=buf.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(1-i/n);
    const src=this.ctx.createBufferSource();src.buffer=buf;
    const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=freq||900;
    const g=this.ctx.createGain();g.gain.value=vol||.2;
    src.connect(f).connect(g).connect(this.ctx.destination);src.start(t);},
  play(name){if(!this.ctx||this.muted)return;
    switch(name){
      case 'card':this.noise(.09,.10,2600);this.tone(520,760,.08,'triangle',.05);break;
      case 'hit':this.noise(.14,.26,700);this.tone(150,55,.16,'sawtooth',.16);break;
      case 'big':this.noise(.3,.34,500);this.tone(110,38,.34,'sawtooth',.22);break;
      case 'block':this.tone(320,240,.12,'square',.07);this.noise(.07,.08,1800);break;
      case 'hurt':this.tone(240,90,.22,'sawtooth',.15);this.noise(.12,.14,600);break;
      case 'burn':this.noise(.24,.13,3200);this.tone(880,1400,.18,'sine',.05);break;
      case 'buff':this.tone(440,660,.14,'triangle',.09);this.tone(660,880,.16,'triangle',.09,.1);break;
      case 'debuff':this.tone(520,300,.2,'triangle',.09);break;
      case 'gold':this.tone(1320,1320,.07,'sine',.09);this.tone(1760,1760,.12,'sine',.09,.07);break;
      case 'heal':this.tone(523,784,.3,'sine',.1);this.tone(784,1046,.34,'sine',.08,.12);break;
      case 'draw':this.noise(.06,.06,3400);break;
      case 'turn':this.tone(392,392,.1,'triangle',.08);this.tone(587,587,.14,'triangle',.08,.09);break;
      case 'die':this.tone(300,40,.6,'sawtooth',.14);this.noise(.4,.16,420);break;
      case 'win':[523,659,784,1046].forEach((f,i)=>this.tone(f,f,.34,'triangle',.12,i*.14));break;
      case 'click':this.tone(700,900,.05,'triangle',.05);break;
      case 'relic':this.tone(880,1320,.3,'sine',.11);this.tone(1320,1760,.4,'sine',.09,.14);break;
    }}};
document.addEventListener('pointerdown',()=>AudioSys.init());
document.addEventListener('keydown',()=>AudioSys.init());

/* ---------------- card pool ----------------
   Fields: cost, type attack|skill|power, rarity, art (glyph),
   fx: dmg,hits,aoe,block,draw,energy,str,dex,vuln,weak,kindle,heal,
       selfDmg,gold,exhaust,retainBlock, thorns, regen, maxEnergy...
   up: overrides applied when upgraded. target: 'enemy'|'all'|'self'. */
const CARDS={
  // starter
  strike:{name:'Ledger Strike',cost:1,type:'attack',rarity:'starter',art:'🗡️',target:'enemy',
    fx:{dmg:6},up:{fx:{dmg:9}},text:d=>`Deal <b>${d}</b> damage.`},
  guard:{name:'Wax Guard',cost:1,type:'skill',rarity:'starter',art:'🛡️',target:'self',
    fx:{block:6},up:{fx:{block:9}},text:(d,b)=>`Gain <b>${b}</b> Block.`},
  // common attacks
  kindle_blade:{name:'Kindle Blade',cost:1,type:'attack',rarity:'common',art:'🔥',target:'enemy',
    fx:{dmg:5,kindle:3},up:{fx:{dmg:7,kindle:4}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Apply <b>${f.kindle}</b> <span class="kw">Kindle</span>.`},
  double_entry:{name:'Double Entry',cost:1,type:'attack',rarity:'common',art:'⚔️',target:'enemy',
    fx:{dmg:4,hits:2},up:{fx:{dmg:6,hits:2}},text:d=>`Deal <b>${d}</b> damage twice.`},
  audit_cut:{name:'Audit Cut',cost:2,type:'attack',rarity:'common',art:'✂️',target:'enemy',
    fx:{dmg:11,vuln:1},up:{fx:{dmg:14,vuln:2}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Apply <b>${f.vuln}</b> <span class="kw">Exposed</span>.`},
  sweeping_ash:{name:'Sweeping Ash',cost:1,type:'attack',rarity:'common',art:'🌪️',target:'all',
    fx:{dmg:5,aoe:1},up:{fx:{dmg:8,aoe:1}},text:d=>`Deal <b>${d}</b> damage to ALL enemies.`},
  ember_jab:{name:'Ember Jab',cost:0,type:'attack',rarity:'common',art:'👊',target:'enemy',
    fx:{dmg:4},up:{fx:{dmg:7}},text:d=>`Deal <b>${d}</b> damage.`},
  heavy_ledger:{name:'Heavy Ledger',cost:2,type:'attack',rarity:'common',art:'📕',target:'enemy',
    fx:{dmg:15},up:{fx:{dmg:20}},text:d=>`Deal <b>${d}</b> damage.`},
  ink_splash:{name:'Ink Splash',cost:1,type:'attack',rarity:'common',art:'🖋️',target:'enemy',
    fx:{dmg:6,weak:1},up:{fx:{dmg:8,weak:2}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Apply <b>${f.weak}</b> <span class="kw">Faded</span>.`},
  // common skills
  second_wind:{name:'Second Wind',cost:1,type:'skill',rarity:'common',art:'🍃',target:'self',
    fx:{block:6,draw:1},up:{fx:{block:9,draw:1}},text:(d,b,f)=>`Gain <b>${b}</b> Block. Draw <b>${f.draw}</b> card.`},
  paper_wall:{name:'Paper Wall',cost:2,type:'skill',rarity:'common',art:'🧱',target:'self',
    fx:{block:13},up:{fx:{block:18}},text:(d,b)=>`Gain <b>${b}</b> Block.`},
  quick_notes:{name:'Quick Notes',cost:0,type:'skill',rarity:'common',art:'📝',target:'self',
    fx:{draw:2},up:{fx:{draw:3}},text:(d,b,f)=>`Draw <b>${f.draw}</b> cards.`},
  stoke:{name:'Stoke the Coals',cost:0,type:'skill',rarity:'common',art:'♨️',target:'self',
    fx:{energy:1,exhaust:1},up:{fx:{energy:2,exhaust:1}},text:(d,b,f)=>`Gain <b>${f.energy}</b> Energy. <span class="kw">Exhaust</span>.`},
  bandage:{name:'Field Bandage',cost:1,type:'skill',rarity:'common',art:'🩹',target:'self',
    fx:{heal:5,exhaust:1},up:{fx:{heal:9,exhaust:1}},text:(d,b,f)=>`Heal <b>${f.heal}</b> HP. <span class="kw">Exhaust</span>.`},
  smoke_screen:{name:'Smoke Screen',cost:1,type:'skill',rarity:'common',art:'💨',target:'all',
    fx:{weak:1,aoe:1},up:{fx:{weak:2,aoe:1}},text:(d,b,f)=>`Apply <b>${f.weak}</b> <span class="kw">Faded</span> to ALL enemies.`},
  // uncommon
  pyre_arc:{name:'Pyre Arc',cost:2,type:'attack',rarity:'uncommon',art:'☄️',target:'all',
    fx:{dmg:9,aoe:1,kindle:2},up:{fx:{dmg:12,aoe:1,kindle:3}},text:(d,b,f)=>`Deal <b>${d}</b> damage and <b>${f.kindle}</b> <span class="kw">Kindle</span> to ALL enemies.`},
  reckoning:{name:'Reckoning',cost:2,type:'attack',rarity:'uncommon',art:'⚖️',target:'enemy',
    fx:{dmg:8,hits:3},up:{fx:{dmg:10,hits:3}},text:d=>`Deal <b>${d}</b> damage 3 times.`},
  soul_tax:{name:'Soul Tax',cost:1,type:'attack',rarity:'uncommon',art:'👻',target:'enemy',
    fx:{dmg:7,gold:6},up:{fx:{dmg:10,gold:10}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Gain <b>${f.gold}</b> gold.`},
  blood_ink:{name:'Blood Ink',cost:0,type:'skill',rarity:'uncommon',art:'🩸',target:'self',
    fx:{selfDmg:3,draw:2,energy:1},up:{fx:{selfDmg:3,draw:3,energy:1}},text:(d,b,f)=>`Lose <b>${f.selfDmg}</b> HP. Draw <b>${f.draw}</b>. Gain <b>1</b> Energy.`},
  iron_binding:{name:'Iron Binding',cost:1,type:'skill',rarity:'uncommon',art:'⛓️',target:'self',
    fx:{block:7,dex:1},up:{fx:{block:10,dex:1}},text:(d,b)=>`Gain <b>${b}</b> Block and <b>1</b> <span class="kw">Poise</span>.`},
  expose_ledger:{name:'Expose the Ledger',cost:1,type:'skill',rarity:'uncommon',art:'🔍',target:'all',
    fx:{vuln:2,aoe:1},up:{fx:{vuln:3,aoe:1}},text:(d,b,f)=>`Apply <b>${f.vuln}</b> <span class="kw">Exposed</span> to ALL enemies.`},
  molten_guard:{name:'Molten Guard',cost:2,type:'skill',rarity:'uncommon',art:'🌋',target:'self',
    fx:{block:11,thorns:3},up:{fx:{block:15,thorns:5}},text:(d,b,f)=>`Gain <b>${b}</b> Block. Gain <b>${f.thorns}</b> <span class="kw">Thorns</span> this combat.`},
  adrenaline_ash:{name:'Adrenal Ash',cost:0,type:'skill',rarity:'uncommon',art:'💉',target:'self',
    fx:{energy:1,draw:1,exhaust:1},up:{cost:0,fx:{energy:2,draw:1,exhaust:1}},text:(d,b,f)=>`Gain <b>${f.energy}</b> Energy. Draw <b>1</b>. <span class="kw">Exhaust</span>.`},
  // powers
  furnace_heart:{name:'Furnace Heart',cost:1,type:'power',rarity:'uncommon',art:'❤️‍🔥',target:'self',
    fx:{str:2},up:{fx:{str:3}},text:(d,b,f)=>`Gain <b>${f.str}</b> <span class="kw">Might</span>.`},
  slow_burn:{name:'Slow Burn',cost:1,type:'power',rarity:'uncommon',art:'🕯️',target:'self',
    fx:{regen:3},up:{fx:{regen:5}},text:(d,b,f)=>`At the start of your turn, heal <b>${f.regen}</b> HP.`},
  cinder_aura:{name:'Cinder Aura',cost:2,type:'power',rarity:'rare',art:'✨',target:'self',
    fx:{thorns:4,block:6},up:{fx:{thorns:6,block:9}},text:(d,b,f)=>`Gain <b>${b}</b> Block and <b>${f.thorns}</b> <span class="kw">Thorns</span>.`},
  // rare
  final_audit:{name:'The Final Audit',cost:3,type:'attack',rarity:'rare',art:'🔱',target:'enemy',
    fx:{dmg:26,vuln:2},up:{fx:{dmg:34,vuln:3}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Apply <b>${f.vuln}</b> <span class="kw">Exposed</span>.`},
  inferno_page:{name:'Inferno Page',cost:2,type:'attack',rarity:'rare',art:'📜',target:'all',
    fx:{dmg:14,aoe:1,exhaust:1},up:{fx:{dmg:19,aoe:1,exhaust:1}},text:d=>`Deal <b>${d}</b> damage to ALL enemies. <span class="kw">Exhaust</span>.`},
  phoenix_rite:{name:'Phoenix Rite',cost:2,type:'skill',rarity:'rare',art:'🦅',target:'self',
    fx:{heal:14,exhaust:1},up:{fx:{heal:20,exhaust:1}},text:(d,b,f)=>`Heal <b>${f.heal}</b> HP. <span class="kw">Exhaust</span>.`},
  grand_design:{name:'Grand Design',cost:2,type:'power',rarity:'rare',art:'🏛️',target:'self',
    fx:{maxEnergy:1,draw:2},up:{fx:{maxEnergy:1,draw:3}},text:(d,b,f)=>`Gain <b>1</b> max Energy. Draw <b>${f.draw}</b> cards.`},
  mirror_seal:{name:'Mirror Seal',cost:1,type:'skill',rarity:'rare',art:'🪞',target:'self',
    fx:{block:8,retainBlock:1},up:{fx:{block:12,retainBlock:1}},text:(d,b)=>`Gain <b>${b}</b> Block. Your Block no longer expires this combat.`},
  debt_collector:{name:'Debt Collector',cost:2,type:'attack',rarity:'rare',art:'💀',target:'enemy',
    fx:{dmg:12,kindle:6},up:{fx:{dmg:16,kindle:8}},text:(d,b,f)=>`Deal <b>${d}</b> damage. Apply <b>${f.kindle}</b> <span class="kw">Kindle</span>.`},
  whirlwind_quill:{name:'Whirlwind Quill',cost:1,type:'attack',rarity:'uncommon',art:'🪶',target:'all',
    fx:{dmg:3,hits:2,aoe:1},up:{fx:{dmg:5,hits:2,aoe:1}},text:d=>`Deal <b>${d}</b> damage twice to ALL enemies.`},
  calculated_risk:{name:'Calculated Risk',cost:1,type:'skill',rarity:'uncommon',art:'🎲',target:'self',
    fx:{draw:3,selfDmg:2},up:{fx:{draw:4,selfDmg:2}},text:(d,b,f)=>`Draw <b>${f.draw}</b> cards. Lose <b>2</b> HP.`},
  ember_shield:{name:'Ember Shield',cost:1,type:'attack',rarity:'common',art:'🔰',target:'enemy',
    fx:{dmg:5,block:6},up:{fx:{dmg:8,block:9}},text:(d,b)=>`Deal <b>${d}</b> damage. Gain <b>${b}</b> Block.`},
  curse_debt:{name:'Unpaid Debt',cost:1,type:'skill',rarity:'curse',art:'🧾',target:'self',unplayable:1,
    fx:{},text:()=>'Unplayable. A debt that follows you up the tower.'},
};
const CARD_POOL=Object.keys(CARDS).filter(id=>!['strike','guard','curse_debt'].includes(id));

/* ---------------- relics & potions ---------------- */
const RELICS={
  brass_key:{name:'Brass Key',art:'🗝️',desc:'Start each combat with 6 Block.'},
  ember_locket:{name:'Ember Locket',art:'📿',desc:'Heal 3 HP after every combat.'},
  inkwell:{name:'Bottomless Inkwell',art:'🖤',desc:'Draw 1 extra card on turn 1 of each combat.'},
  coin_purse:{name:'Singed Coin Purse',art:'👛',desc:'Gain 25% more gold from battles.'},
  whetstone:{name:'Whetstone',art:'🪨',desc:'Start each combat with 1 Might.'},
  paper_crane:{name:'Paper Crane',art:'🦢',desc:'Block cards grant +2 Block.'},
  hourglass:{name:'Cracked Hourglass',art:'⏳',desc:'Gain 1 Energy on turn 1 of each combat.'},
  thorn_crown:{name:'Thorn Crown',art:'👑',desc:'Start each combat with 3 Thorns.'},
  phoenix_feather:{name:'Phoenix Feather',art:'🪶',desc:'The first time you would die, revive at 30% HP instead.'},
  ledger_charm:{name:'Ledger Charm',art:'🔖',desc:'Card rewards offer 4 choices instead of 3.'},
  iron_heart:{name:'Iron Heart',art:'🫀',desc:'Gain 12 max HP immediately.'},
  lucky_die:{name:'Lucky Die',art:'🎲',desc:'At combat start, a random enemy gains 2 Exposed.'},
};
const POTIONS={
  fire:{name:'Bottled Wildfire',art:'🧪',desc:'Deal 18 damage to an enemy.',target:'enemy'},
  block:{name:'Stonebrew',art:'⚗️',desc:'Gain 14 Block.',target:'self'},
  energy:{name:'Spark Tonic',art:'🍾',desc:'Gain 2 Energy.',target:'self'},
  heal:{name:'Mending Draught',art:'🍶',desc:'Heal 16 HP.',target:'self'},
  strength:{name:'Might Elixir',art:'🏺',desc:'Gain 2 Might this combat.',target:'self'},
};

/* ---------------- characters & difficulty ---------------- */
const CHARACTERS={
  ashwarden:{name:'The Ashwarden',face:'🛡️',hp:78,gold:99,desc:'A former tower guard who now keeps its books. Balanced, sturdy, hard to kill.',
    deck:['strike','strike','strike','strike','strike','guard','guard','guard','guard','kindle_blade'],
    relic:'brass_key',bonus:{}},
  inkblade:{name:'The Inkblade',face:'🗡️',hp:62,gold:80,desc:'Writes contracts in a hand that cuts. Fragile, but every fight ends quickly.',
    deck:['strike','strike','strike','strike','guard','guard','guard','double_entry','ember_jab','ink_splash'],
    relic:'whetstone',bonus:{str:1}},
  lantern:{name:'The Lantern Sage',face:'🏮',hp:68,gold:120,desc:'Carries the last unburned page. Draws deep, spends freely, plans three turns ahead.',
    deck:['strike','strike','strike','strike','guard','guard','guard','guard','quick_notes','stoke'],
    relic:'inkwell',bonus:{draw:1}},
};
const DIFFS={ember:{name:'Ember',hpMul:.9,dmgMul:.9,score:1,desc:'a gentle climb'},
  blaze:{name:'Blaze',hpMul:1,dmgMul:1,score:1.5,desc:'the intended fire'},
  inferno:{name:'Inferno',hpMul:1.18,dmgMul:1.15,score:2.2,desc:'for ledger-keepers who fear nothing'}};

/* ---------------- enemies ----------------
   moves: {k:'atk',d,hits} {k:'def',b} {k:'buf',str} {k:'deb',weak|vuln|kindle}
          {k:'mix',d,b} {k:'summon'} boss uses phases. */
const ENEMIES={
  soot_imp:{name:'Soot Imp',hp:[26,32],art:'imp',hue:18,moves:[{k:'atk',d:6},{k:'atk',d:8},{k:'deb',weak:1}]},
  paper_wraith:{name:'Paper Wraith',hp:[30,38],art:'wraith',hue:210,moves:[{k:'atk',d:7},{k:'deb',vuln:1},{k:'atk',d:5,hits:2}]},
  candle_golem:{name:'Candle Golem',hp:[44,54],art:'golem',hue:36,moves:[{k:'def',b:9},{k:'atk',d:11},{k:'buf',str:2}]},
  ink_hound:{name:'Ink Hound',hp:[32,40],art:'hound',hue:265,moves:[{k:'atk',d:5,hits:2},{k:'atk',d:9},{k:'atk',d:6}]},
  ledger_mimic:{name:'Ledger Mimic',hp:[40,48],art:'mimic',hue:46,moves:[{k:'atk',d:10},{k:'def',b:10},{k:'deb',kindle:3}]},
  ash_knight:{name:'Ash Knight',hp:[52,62],art:'knight',hue:0,moves:[{k:'atk',d:12},{k:'mix',d:7,b:8},{k:'buf',str:2}]},
  flood_scribe:{name:'Flood Scribe',hp:[46,56],art:'scribe',hue:190,moves:[{k:'deb',weak:2},{k:'atk',d:9},{k:'def',b:12}]},
  bell_widow:{name:'Bell Widow',hp:[48,58],art:'widow',hue:300,moves:[{k:'atk',d:6,hits:3},{k:'deb',vuln:2},{k:'atk',d:13}]},
  vault_warden:{name:'Vault Warden',hp:[66,78],art:'warden',hue:150,moves:[{k:'def',b:14},{k:'atk',d:14},{k:'mix',d:9,b:9}]},
  cinder_serpent:{name:'Cinder Serpent',hp:[58,70],art:'serpent',hue:8,moves:[{k:'deb',kindle:4},{k:'atk',d:8,hits:2},{k:'atk',d:15}]},
  // elites
  twin_auditors:{name:'Twin Auditor',hp:[74,86],art:'auditor',hue:52,elite:1,moves:[{k:'atk',d:9,hits:2},{k:'buf',str:2},{k:'atk',d:16}]},
  pyre_colossus:{name:'Pyre Colossus',hp:[105,120],art:'colossus',hue:22,elite:1,moves:[{k:'atk',d:18},{k:'def',b:16},{k:'deb',kindle:5},{k:'atk',d:11,hits:2}]},
  drowned_queen:{name:'The Drowned Queen',hp:[92,104],art:'queen',hue:200,elite:1,moves:[{k:'deb',weak:2,vuln:1},{k:'atk',d:10,hits:2},{k:'buf',str:3},{k:'atk',d:19}]},
  // boss
  final_auditor:{name:'The Final Auditor',hp:[215,215],art:'auditor_boss',hue:45,boss:1,
    moves:[{k:'atk',d:13,hits:2},{k:'deb',vuln:2,weak:1},{k:'def',b:20},{k:'atk',d:24},{k:'buf',str:3},{k:'deb',kindle:5}]},
};
const ACTS=[{name:'The Ashen Stacks',sky:['#2a1408','#170b05','#0d0603'],glow:'#ff7a3c'},
  {name:'The Flooded Vault',sky:['#08222a','#061419','#03090c'],glow:'#3ec6b8'},
  {name:'The Crown of Cinders',sky:['#2a0a18','#170510','#0c0308'],glow:'#ff4d7a'}];

/* ---------------- events ---------------- */
const EVENTS=[
 {title:'The Drowned Index',art:'📚',body:'A card catalogue floats in black water, still whispering call numbers. One drawer glows faintly.',
  choices:[{label:'Open the glowing drawer',sub:'Gain a random relic, but take an Unpaid Debt curse',fn:G=>{gainRelic(randomRelic());G.deck.push(mkCard('curse_debt'));return 'Inside: a relic wrapped in a bill you cannot read. The debt is yours now.';}},
           {label:'Fish out loose pages',sub:'Gain 60 gold',fn:G=>{G.gold+=60;return 'The pages are old IOUs. Someone, somewhere, still pays.';}},
           {label:'Walk on',sub:'Nothing happens',fn:()=>'The whispering fades behind you.'}]},
 {title:'A Shrine of Small Mercies',art:'🕯️',body:'A hundred stub candles, each lit for a debt forgiven. One space remains unlit.',
  choices:[{label:'Light a candle for yourself',sub:'Heal 22 HP',fn:G=>{healPlayer(22);return 'The flame steadies. So do you.';}},
           {label:'Melt the candles down',sub:'Gain 45 gold, lose 6 HP',fn:G=>{G.gold+=45;hurtPlayer(6,true);return 'Wax sells. Burns sting.';}},
           {label:'Pray for strength',sub:'Upgrade a random card',fn:G=>{upgradeRandom();return 'A page of your ledger rewrites itself, bolder.';}}]},
 {title:'The Gambler of Ashes',art:'🎲',body:'A figure of grey ash shuffles a deck of blank cards. "Double or nothing, keeper?"',
  choices:[{label:'Stake 50 gold',sub:'50% chance to win 130 gold',req:G=>G.gold>=50,fn:G=>{G.gold-=50;if(chance(.5)){G.gold+=130;return 'The blank card shows your name — in gold leaf. You win!';}return 'The blank card shows your name — in ash. You lose.';}},
           {label:'Stake your blood',sub:'Lose 10 HP, gain a rare card',fn:G=>{hurtPlayer(10,true);const c=randomCard('rare');G.deck.push(mkCard(c));return `The ash figure bows and deals you ${CARDS[c].name}.`;}},
           {label:'Decline politely',sub:'Nothing happens',fn:()=>'The ash figure shrugs and reshuffles.'}]},
 {title:'The Broken Lift',art:'🛗',body:'A brass lift hangs by one cable, groaning. The stairs beside it are slick with soot.',
  choices:[{label:'Ride the lift',sub:'Gain 8 max HP',fn:G=>{G.maxHp+=8;healPlayer(8);return 'It holds. Your heart, strengthened by terror, holds too.';}},
           {label:'Climb the stairs',sub:'Lose 8 HP, gain a potion',fn:G=>{hurtPlayer(8,true);gainPotion(pick(Object.keys(POTIONS)));return 'You slip twice but find a bottle someone dropped.';}},
           {label:'Search the shaft',sub:'Gain 40 gold',fn:G=>{G.gold+=40;return 'Coins of every era, wedged in the gears.';}}]},
 {title:'The Mirror Accountant',art:'🪞',body:'Your reflection sits at a desk, balancing books you have not written yet. It offers to strike one line.',
  choices:[{label:'Strike a line',sub:'Remove a random card from your deck',fn:G=>{removeRandomCard();return 'The reflection nods. A page goes blank.';}},
           {label:'Copy its handwriting',sub:'Duplicate a random card in your deck',fn:G=>{const c=pick(G.deck.filter(x=>x.id!=='curse_debt'));if(c)G.deck.push(mkCard(c.id,c.up));return 'Two identical entries. The tower does not object.';}},
           {label:'Smash the mirror',sub:'Lose 7 HP, gain 70 gold',fn:G=>{hurtPlayer(7,true);G.gold+=70;return 'Behind the glass: a hoard of somebody else\'s savings.';}}]},
 {title:'A Feast of Embers',art:'🍖',body:'Something enormous roasted here recently. The coals are still warm; the smell is wonderful.',
  choices:[{label:'Eat your fill',sub:'Heal 16 HP',fn:G=>{healPlayer(16);return 'You do not ask what it was. It was delicious.';}},
           {label:'Pack provisions',sub:'Gain 2 potions',fn:G=>{gainPotion(pick(Object.keys(POTIONS)));gainPotion(pick(Object.keys(POTIONS)));return 'Bottled, labelled, and only slightly glowing.';}},
           {label:'Stoke the fire',sub:'Upgrade a random card',fn:G=>{upgradeRandom();return 'In the firelight, your ledger\'s ink darkens and sharpens.';}}]},
];

/* ---------------- run state ---------------- */
let G=null;         // run state
let C=null;         // combat state
let screen='menu';
let selChar='ashwarden', selDiff='blaze';
let uidSeq=1;
const mkCard=(id,up)=>({uid:uidSeq++,id,up:!!up});
function cardDef(c){const d=CARDS[c.id];if(!c.up)return d;
  return Object.assign({},d,d.up||{},{fx:Object.assign({},d.fx,(d.up||{}).fx||{})});}
function cardText(c){const d=cardDef(c),f=d.fx;
  const dmg=f.dmg?f.dmg+(C?C.p.str:0):0;
  const blk=f.block?f.block+(C?C.p.dex:0)+(G&&G.relics.includes('paper_crane')&&d.type==='skill'?2:0):0;
  return d.text(dmg,blk,f);}
function newRun(seedStr,charId,diffId){
  rng=mulberry32(hashSeed(seedStr));
  const ch=CHARACTERS[charId];
  G={seed:seedStr,char:charId,diff:diffId,hp:ch.hp,maxHp:ch.hp,gold:ch.gold,
     deck:ch.deck.map(id=>mkCard(id)),relics:[ch.relic],potions:[null,null,null],
     floor:0,nodeId:null,visited:new Set(),map:null,score:0,
     stats:{kills:0,cardsPlayed:0,damage:0,elites:0,goldEarned:0,turns:0},
     phoenixUsed:false,startedAt:Date.now()};
  G.map=genMap();
  gainPotion('fire');
}
function actOf(floor){return clamp(Math.floor(floor/5),0,2);}

/* ---------------- map generation ----------------
   15 floors: rows 0..13 branching, row 14 the boss. Each node links to
   1-3 nodes on the next row; every next-row node keeps >=1 parent. */
const NODE_ICON={battle:'⚔️',elite:'💀',rest:'🔥',shop:'🛒',event:'❓',treasure:'🎁',boss:'👁️'};
const NODE_NAME={battle:'Battle',elite:'Elite',rest:'Rest Site',shop:'Shop',event:'Event',treasure:'Treasure',boss:'The Final Auditor'};
function genMap(){
  const rows=[];
  for(let f=0;f<14;f++){
    const n=f===0?3:ri(2,4),row=[];
    for(let i=0;i<n;i++){
      let type;
      if(f===0)type='battle';
      else if(f===7)type=chance(.6)?'treasure':'rest';
      else if(f===13)type='rest';
      else{const r=R();type=r<.46?'battle':r<.58?'event':r<.70?'elite':r<.82?'rest':r<.93?'shop':'treasure';
        if(f<3&&type==='elite')type='battle';}
      row.push({id:f+'-'+i,floor:f,col:i,cols:n,type,next:[],x:0,y:0});
    }
    rows.push(row);
  }
  rows.push([{id:'14-0',floor:14,col:0,cols:1,type:'boss',next:[],x:0,y:0}]);
  for(let f=0;f<14;f++){
    const cur=rows[f],nxt=rows[f+1];
    cur.forEach((node,i)=>{
      const centre=nxt.length===1?0:Math.round(i*(nxt.length-1)/Math.max(1,cur.length-1));
      const targets=new Set([clamp(centre,0,nxt.length-1)]);
      if(chance(.55))targets.add(clamp(centre+(chance(.5)?1:-1),0,nxt.length-1));
      if(chance(.2))targets.add(ri(0,nxt.length-1));
      node.next=[...targets].map(j=>nxt[j].id);
    });
    // guarantee every next node has a parent
    nxt.forEach((node,j)=>{
      if(!cur.some(c=>c.next.includes(node.id))){
        const parent=cur[clamp(Math.round(j*(cur.length-1)/Math.max(1,nxt.length-1)),0,cur.length-1)];
        parent.next.push(node.id);
      }});
  }
  return rows;
}
function nodeById(id){for(const row of G.map)for(const n of row)if(n.id===id)return n;return null;}
function availableNodes(){
  if(!G.nodeId)return G.map[0];
  const cur=nodeById(G.nodeId);
  return cur.next.map(nodeById).filter(Boolean);
}

/* ---------------- helpers ---------------- */
function hasRelic(id){return G&&G.relics.includes(id);}
function randomRelic(){const left=Object.keys(RELICS).filter(r=>!G.relics.includes(r));
  return left.length?pick(left):null;}
function gainRelic(id){if(!id){G.gold+=80;return;}G.relics.push(id);
  if(id==='iron_heart'){G.maxHp+=12;healPlayer(12);}}
function gainPotion(id){const i=G.potions.indexOf(null);if(i>=0)G.potions[i]=id;}
function healPlayer(n){if(!G)return;G.hp=clamp(G.hp+n,0,G.maxHp);}
function hurtPlayer(n,ignoreBlock){
  if(!G||n<=0)return 0;
  let left=n;
  if(C&&!ignoreBlock&&C.p.block>0){const absorbed=Math.min(C.p.block,left);
    C.p.block-=absorbed;left-=absorbed;}
  if(left>0){G.hp-=left;flashRed();}
  if(G.hp<=0){
    if(hasRelic('phoenix_feather')&&!G.phoenixUsed){G.phoenixUsed=true;
      G.hp=Math.max(1,Math.round(G.maxHp*.3));banner('The feather burns — you rise!');AudioSys.play('heal');}
    else G.hp=0;
  }
  return left;
}
function randomCard(rarity){
  let pool=CARD_POOL.filter(id=>!rarity||CARDS[id].rarity===rarity);
  if(!rarity){const r=R();const want=r<.58?'common':r<.88?'uncommon':'rare';
    pool=CARD_POOL.filter(id=>CARDS[id].rarity===want);}
  return pick(pool);
}
function upgradeRandom(){const c=pick(G.deck.filter(x=>!x.up&&x.id!=='curse_debt'));if(c)c.up=true;}
function removeRandomCard(){const idxs=G.deck.map((c,i)=>i).filter(i=>G.deck[i].id!=='curse_debt');
  if(idxs.length>5)G.deck.splice(pick(idxs),1);}
function deckSorted(){return [...G.deck].sort((a,b)=>
  CARDS[a.id].name.localeCompare(CARDS[b.id].name)||(b.up-a.up));}

/* ---------------- enemy sprites (inline SVG shapes) ---------------- */
function spriteSVG(kind,hue,boss){
  const c1=`hsl(${hue} 72% 58%)`,c2=`hsl(${hue} 65% 34%)`,c3=`hsl(${(hue+40)%360} 85% 66%)`;
  const eye=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r||5}" fill="#ffe9a8"/><circle cx="${x}" cy="${y}" r="${(r||5)*.45}" fill="#1a0d05"/>`;
  const body=(inner)=>`<svg viewBox="0 0 160 190" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  switch(kind){
    case 'imp':return body(`<path d="M80 30 L52 6 L62 44 Z" fill="${c2}"/><path d="M80 30 L108 6 L98 44 Z" fill="${c2}"/>
      <ellipse cx="80" cy="96" rx="46" ry="58" fill="${c1}"/><ellipse cx="80" cy="118" rx="28" ry="34" fill="${c3}" opacity=".55"/>
      ${eye(63,78,7)}${eye(97,78,7)}<path d="M58 108 Q80 126 102 108" stroke="#2a1005" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M66 112 l5 12 l5-12 M86 112 l5 12 l5-12" fill="#fff3da"/>
      <path d="M38 110 Q14 130 22 156 M122 110 Q146 130 138 156" stroke="${c2}" stroke-width="11" fill="none" stroke-linecap="round"/>`);
    case 'wraith':return body(`<path d="M80 14 Q126 30 122 92 L132 172 L106 148 L86 176 L66 148 L44 172 L40 92 Q36 30 80 14Z" fill="${c1}" opacity=".92"/>
      <path d="M80 14 Q126 30 122 92 L124 130 Q80 108 38 130 L40 92 Q36 30 80 14Z" fill="${c3}" opacity=".35"/>
      ${eye(62,66,6)}${eye(98,66,6)}<ellipse cx="80" cy="96" rx="11" ry="17" fill="#0c1420"/>
      <path d="M44 108 Q16 118 14 142 M116 108 Q144 118 146 142" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/>`);
    case 'golem':return body(`<rect x="34" y="52" width="92" height="104" rx="16" fill="${c2}"/>
      <rect x="46" y="64" width="68" height="80" rx="12" fill="${c1}"/>
      <path d="M80 8 Q96 30 80 48 Q64 30 80 8Z" fill="#ffd98a"/><path d="M80 22 Q88 34 80 44 Q72 34 80 22Z" fill="#ff8a3c"/>
      ${eye(64,92,6)}${eye(96,92,6)}<rect x="62" y="118" width="36" height="8" rx="4" fill="#2a1605"/>
      <path d="M34 76 L10 128 M126 76 L150 128" stroke="${c2}" stroke-width="17" stroke-linecap="round"/>
      <path d="M56 156 v22 M104 156 v22" stroke="${c2}" stroke-width="17" stroke-linecap="round"/>`);
    case 'hound':return body(`<ellipse cx="78" cy="112" rx="54" ry="36" fill="${c2}"/>
      <circle cx="122" cy="78" r="27" fill="${c1}"/><path d="M138 84 L162 96 L136 104Z" fill="${c1}"/>
      <path d="M104 58 L96 26 L120 48Z" fill="${c2}"/><path d="M126 54 L128 22 L142 48Z" fill="${c2}"/>
      ${eye(126,74,5)}<path d="M140 100 l4 10 l5-9" fill="#fff3da"/>
      <path d="M30 100 Q4 84 12 54" stroke="${c1}" stroke-width="10" fill="none" stroke-linecap="round"/>
      <path d="M52 142 v34 M104 142 v34" stroke="${c2}" stroke-width="13" stroke-linecap="round"/>
      <path d="M44 92 q36-16 72 0" stroke="${c3}" stroke-width="6" fill="none" opacity=".7"/>`);
    case 'mimic':return body(`<rect x="26" y="70" width="108" height="92" rx="10" fill="${c2}"/>
      <rect x="26" y="70" width="108" height="20" fill="${c3}"/>
      <path d="M26 70 Q80 18 134 70 L126 84 Q80 44 34 84Z" fill="${c1}"/>
      <path d="M40 92 l8 18 l8-18 l8 18 l8-18 l8 18 l8-18 l8 18 l8-18 l8 18 l8-18" fill="#fff3da"/>
      ${eye(58,128,7)}${eye(102,128,7)}<circle cx="80" cy="146" r="9" fill="#ffd98a" stroke="#8a5a10" stroke-width="3"/>
      <path d="M30 162 q-16 14-6 24 M130 162 q16 14 6 24" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/>`);
    case 'knight':return body(`<path d="M52 178 L58 96 L102 96 L108 178Z" fill="${c2}"/>
      <path d="M80 18 L112 40 L106 92 L54 92 L48 40Z" fill="${c1}"/>
      <path d="M80 18 L80 92" stroke="${c2}" stroke-width="5"/>
      <rect x="58" y="56" width="44" height="9" rx="4" fill="#14080a"/>
      <circle cx="70" cy="60" r="3.4" fill="#ff5a4d"/><circle cx="90" cy="60" r="3.4" fill="#ff5a4d"/>
      <path d="M80 18 Q104 -6 128 8 Q104 12 92 30Z" fill="${c3}"/>
      <path d="M112 92 L146 150" stroke="#d9d9e2" stroke-width="8" stroke-linecap="round"/>
      <path d="M104 84 l18 10" stroke="#8a5a10" stroke-width="7" stroke-linecap="round"/>
      <path d="M50 96 L26 140" stroke="${c2}" stroke-width="13" stroke-linecap="round"/>`);
    case 'scribe':return body(`<path d="M80 26 Q118 40 114 96 L120 178 L40 178 L46 96 Q42 40 80 26Z" fill="${c2}"/>
      <circle cx="80" cy="62" r="27" fill="${c1}"/>${eye(69,60,5)}${eye(91,60,5)}
      <path d="M66 80 Q80 88 94 80" stroke="#0a1a22" stroke-width="4" fill="none" stroke-linecap="round"/>
      <rect x="44" y="104" width="72" height="50" rx="5" fill="#e8dcc0" transform="rotate(-4 80 129)"/>
      <path d="M54 118 h52 M54 130 h52 M54 142 h36" stroke="#7a6a4a" stroke-width="4" transform="rotate(-4 80 129)"/>
      <path d="M112 108 L140 74" stroke="${c3}" stroke-width="6" stroke-linecap="round"/>`);
    case 'widow':return body(`<ellipse cx="80" cy="118" rx="42" ry="46" fill="${c2}"/>
      <circle cx="80" cy="60" r="28" fill="${c1}"/>
      <path d="M52 52 Q80 6 108 52 L116 96 Q80 76 44 96Z" fill="#17101f" opacity=".88"/>
      ${eye(68,62,5)}${eye(92,62,5)}<path d="M68 80 Q80 72 92 80" stroke="#2a0a1a" stroke-width="4" fill="none"/>
      <path d="M44 104 Q8 96 6 66 M44 128 Q10 130 4 104 M116 104 Q152 96 154 66 M116 128 Q150 130 156 104" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/>
      <circle cx="80" cy="118" r="13" fill="${c3}"/><path d="M80 105 v26 M67 118 h26" stroke="#2a0a1a" stroke-width="3"/>`);
    case 'warden':return body(`<rect x="38" y="66" width="84" height="112" rx="14" fill="${c2}"/>
      <circle cx="80" cy="46" r="27" fill="${c1}"/>
      <path d="M53 40 a27 27 0 0 1 54 0 l0 8 -54 0Z" fill="${c3}"/>
      ${eye(69,50,5)}${eye(91,50,5)}<rect x="64" y="66" width="32" height="6" rx="3" fill="#0d1a12"/>
      <circle cx="80" cy="116" r="20" fill="none" stroke="#ffd98a" stroke-width="6"/>
      <path d="M80 116 v22 M80 138 h12" stroke="#ffd98a" stroke-width="6" stroke-linecap="round"/>
      <path d="M38 88 L12 140 M122 88 L148 140" stroke="${c2}" stroke-width="15" stroke-linecap="round"/>`);
    case 'serpent':return body(`<path d="M26 172 Q10 120 52 108 Q96 96 92 62 Q90 34 118 26" stroke="${c2}" stroke-width="30" fill="none" stroke-linecap="round"/>
      <path d="M26 172 Q10 120 52 108 Q96 96 92 62 Q90 34 118 26" stroke="${c1}" stroke-width="19" fill="none" stroke-linecap="round"/>
      <ellipse cx="126" cy="28" rx="24" ry="17" fill="${c1}" transform="rotate(18 126 28)"/>
      ${eye(130,22,5)}<path d="M148 34 l18 4 M166 38 l-8-7 M166 38 l-9 6" stroke="#ff5a6a" stroke-width="4" stroke-linecap="round"/>
      <path d="M44 118 l14 8 M66 104 l13 9 M88 76 l14 4" stroke="${c3}" stroke-width="6" stroke-linecap="round"/>`);
    case 'auditor':case 'auditor_boss':{
      const s=boss?1:0;
      return body(`<path d="M80 30 Q122 44 118 104 L126 180 L34 180 L42 104 Q38 44 80 30Z" fill="${c2}"/>
      <circle cx="80" cy="58" r="29" fill="${c1}"/>
      <path d="M51 50 a29 29 0 0 1 58 0 l4 14 -66 0Z" fill="#241708"/>
      <circle cx="68" cy="60" r="6" fill="#ffe9a8"/><circle cx="92" cy="60" r="6" fill="#ffe9a8"/>
      <circle cx="68" cy="60" r="2.6" fill="#1a0d05"/><circle cx="92" cy="60" r="2.6" fill="#1a0d05"/>
      <path d="M64 82 h32" stroke="#2a1605" stroke-width="5" stroke-linecap="round"/>
      ${s?'<path d="M52 34 L62 8 L76 28 L88 4 L98 28 L110 10 L112 36Z" fill="#ffd98a"/>':''}
      <rect x="46" y="104" width="68" height="48" rx="5" fill="#efe3c4"/>
      <path d="M56 118 h48 M56 130 h48 M56 142 h30" stroke="#8a2a2a" stroke-width="4"/>
      <path d="M114 108 L146 66" stroke="${c3}" stroke-width="7" stroke-linecap="round"/>
      <path d="M146 66 l8-14 l4 16Z" fill="#fff3da"/>`);}
    case 'colossus':return body(`<rect x="30" y="58" width="100" height="118" rx="18" fill="${c2}"/>
      <rect x="44" y="72" width="72" height="88" rx="12" fill="${c1}"/>
      <path d="M80 4 Q102 34 80 56 Q58 34 80 4Z" fill="#ffd98a"/><path d="M80 24 Q90 40 80 52 Q70 40 80 24Z" fill="#ff6a2a"/>
      ${eye(63,98,7)}${eye(97,98,7)}<path d="M56 132 h48 M64 132 v12 M80 132 v12 M96 132 v12" stroke="#2a1005" stroke-width="5"/>
      <path d="M30 84 L4 146 M130 84 L156 146" stroke="${c2}" stroke-width="19" stroke-linecap="round"/>
      <path d="M52 176 v12 M108 176 v12" stroke="${c2}" stroke-width="18" stroke-linecap="round"/>`);
    case 'queen':return body(`<path d="M80 44 Q124 62 118 118 L134 182 L26 182 L42 118 Q36 62 80 44Z" fill="${c2}"/>
      <circle cx="80" cy="56" r="26" fill="${c1}"/>
      <path d="M56 40 L64 14 L78 34 L90 10 L100 34 L108 16 L106 44Z" fill="#bfe3ff"/>
      ${eye(69,56,5)}${eye(91,56,5)}<path d="M68 74 Q80 66 92 74" stroke="#0a2233" stroke-width="4" fill="none"/>
      <path d="M42 118 Q80 100 118 118 M36 146 Q80 128 124 146" stroke="${c3}" stroke-width="6" fill="none" opacity=".8"/>
      <circle cx="80" cy="104" r="9" fill="#bfe3ff"/>`);
    default:return body(`<ellipse cx="80" cy="104" rx="48" ry="64" fill="${c1}"/>${eye(63,88,7)}${eye(97,88,7)}`);
  }
}
function playerSVG(){
  const ch=G?G.char:'ashwarden';
  const robe=ch==='inkblade'?'#2a2438':ch==='lantern'?'#3a2c14':'#33231a';
  const trim=ch==='inkblade'?'#9a7bff':ch==='lantern'?'#ffb347':'#e8b64c';
  const prop=ch==='inkblade'
    ?'<path d="M116 96 L152 52" stroke="#d9d9e2" stroke-width="7" stroke-linecap="round"/><path d="M108 104 l14-8" stroke="#8a5a10" stroke-width="6"/>'
    :ch==='lantern'
    ?'<path d="M118 84 v-16" stroke="#8a5a10" stroke-width="5"/><rect x="104" y="84" width="28" height="38" rx="6" fill="#2a1c0c" stroke="#e8b64c" stroke-width="3"/><circle cx="118" cy="103" r="9" fill="#ffd98a"/>'
    :'<path d="M104 78 L136 90 L132 140 Q118 156 104 140Z" fill="#4a3420" stroke="#e8b64c" stroke-width="3"/><path d="M118 92 v44" stroke="#e8b64c" stroke-width="3"/>';
  return `<svg viewBox="0 0 160 190" xmlns="http://www.w3.org/2000/svg">
    <path d="M80 34 Q118 48 114 108 L122 182 L38 182 L46 108 Q42 48 80 34Z" fill="${robe}"/>
    <path d="M46 108 Q80 92 114 108 L118 140 Q80 124 42 140Z" fill="${trim}" opacity=".28"/>
    <circle cx="80" cy="56" r="25" fill="#e8c39a"/>
    <path d="M55 52 Q58 24 80 22 Q102 24 105 52 Q92 40 80 40 Q68 40 55 52Z" fill="#241708"/>
    <circle cx="71" cy="57" r="3.2" fill="#241708"/><circle cx="89" cy="57" r="3.2" fill="#241708"/>
    <path d="M71 71 Q80 76 89 71" stroke="#8a5a3a" stroke-width="3.4" fill="none" stroke-linecap="round"/>
    <rect x="52" y="112" width="40" height="30" rx="4" fill="#efe3c4" transform="rotate(-6 72 127)"/>
    <path d="M58 122 h28 M58 131 h28" stroke="#8a2a2a" stroke-width="3.4" transform="rotate(-6 72 127)"/>
    ${prop}</svg>`;
}

/* ---------------- animated background (embers) ---------------- */
const bg={cv:null,cx:null,parts:[],act:0,
  init(){this.cv=$('#bg');this.cx=this.cv.getContext('2d');
    const resize=()=>{this.cv.width=innerWidth;this.cv.height=innerHeight;};
    addEventListener('resize',resize);resize();
    for(let i=0;i<90;i++)this.parts.push(this.spawn(true));
    const loop=()=>{this.draw();requestAnimationFrame(loop);};loop();},
  spawn(any){const w=this.cv.width||1280,h=this.cv.height||800;
    return{x:Math.random()*w,y:any?Math.random()*h:h+8,r:.8+Math.random()*2.6,
      vy:.25+Math.random()*.9,vx:(Math.random()-.5)*.35,ph:Math.random()*6.28};},
  draw(){const{cv,cx}=this;if(!cv.width)return;const act=ACTS[this.act];
    const g=cx.createLinearGradient(0,0,0,cv.height);
    g.addColorStop(0,act.sky[0]);g.addColorStop(.55,act.sky[1]);g.addColorStop(1,act.sky[2]);
    cx.fillStyle=g;cx.fillRect(0,0,cv.width,cv.height);
    // distant tower shelves: dark rectangles with lit slits
    cx.fillStyle='rgba(0,0,0,.34)';
    const bw=cv.width/9;
    for(let i=0;i<9;i++){const bh=cv.height*(.42+((i*37)%40)/100);
      cx.fillRect(i*bw+6,cv.height-bh,bw-12,bh);}
    cx.fillStyle=act.glow+'55';
    for(let i=0;i<70;i++){const x=((i*173)%Math.max(1,cv.width)),y=cv.height-((i*97)%Math.floor(cv.height*.55))-10;
      cx.fillRect(x,y,3,7);}
    // rising embers
    for(const p of this.parts){p.y-=p.vy;p.x+=p.vx+Math.sin(p.ph+=.02)*.22;
      if(p.y<-10)Object.assign(p,this.spawn(false));
      const tw=.55+.45*Math.sin(p.ph*3);
      cx.beginPath();cx.arc(p.x,p.y,p.r,0,6.29);
      cx.fillStyle=`rgba(255,${150+Math.floor(60*tw)},70,${.75*tw})`;cx.fill();}
  }};

/* ---------------- top bar / tooltip / fx ---------------- */
function tooltip(html,x,y){const t=$('#tooltip');
  if(!html){t.classList.add('hidden');return;}
  t.innerHTML=html;t.classList.remove('hidden');
  t.style.left=clamp(x+16,8,innerWidth-296)+'px';t.style.top=clamp(y+16,8,innerHeight-140)+'px';}
document.addEventListener('mousemove',e=>{const t=$('#tooltip');
  if(!t.classList.contains('hidden')&&!e.target.closest('[data-tip]'))tooltip(null);});
function bindTip(elm,html){elm.dataset.tip='1';
  elm.addEventListener('mouseenter',e=>tooltip(html,e.clientX,e.clientY));
  elm.addEventListener('mouseleave',()=>tooltip(null));}
function flashRed(){const f=$('#flash');f.style.transition='none';f.style.opacity='1';
  requestAnimationFrame(()=>{f.style.transition='opacity .5s';f.style.opacity='0';});}
function shake(){const s=$('#screen');s.classList.remove('shake');void s.offsetWidth;s.classList.add('shake');}
function banner(text){const b=$('#banner');if(!b)return;b.textContent=text;b.style.opacity='1';
  clearTimeout(b._t);b._t=setTimeout(()=>b.style.opacity='0',1500);}
function floater(anchor,text,color){if(!anchor)return;
  const r=anchor.getBoundingClientRect(),host=$('#screen').getBoundingClientRect();
  const f=el('div','floater',text);f.style.color=color||'#ffd98a';
  f.style.left=(r.left-host.left+r.width/2-20+ri(-16,16))+'px';
  f.style.top=(r.top-host.top+30)+'px';
  $('#screen').appendChild(f);setTimeout(()=>f.remove(),1100);}
function renderTop(){
  const bar=$('#topbar');bar.innerHTML='';
  bar.appendChild(el('div','brand','📖 Emberfall Ledger'));
  if(!G){const s=el('div','stat','<span style="color:var(--ink-dim);font-style:italic">seal the debts of the dead</span>');
    bar.appendChild(s);return;}
  const hpw=el('div','stat');hpw.id='hpwrap';
  hpw.innerHTML=`<span class="ic">❤️</span><div style="flex:1"><div id="hpbar">
    <div id="hpfill" style="width:${100*G.hp/G.maxHp}%"></div>
    <div id="hptext">${G.hp} / ${G.maxHp}</div></div></div>`;
  bar.appendChild(hpw);
  bar.appendChild(el('div','stat',`<span class="ic">🪙</span> ${G.gold}`));
  bar.appendChild(el('div','stat',`<span class="ic">🗼</span> Floor ${G.floor+1} / 15`));
  const rel=el('div');rel.id='relics';
  G.relics.forEach(id=>{const r=el('div','relic',RELICS[id].art);
    bindTip(r,`<b>${RELICS[id].name}</b><br>${RELICS[id].desc}`);rel.appendChild(r);});
  bar.appendChild(rel);
  const pot=el('div');pot.id='potions';
  G.potions.forEach((id,i)=>{const p=el('div','potion '+(id?'full':'empty'),id?POTIONS[id].art:'·');
    if(id){bindTip(p,`<b>${POTIONS[id].name}</b><br>${POTIONS[id].desc}${C?'<br><i>Click to use</i>':''}`);
      p.onclick=()=>usePotion(i);}
    pot.appendChild(p);});
  bar.appendChild(pot);
  const deckBtn=el('button','topbtn',`🂠 Deck (${G.deck.length})`);
  deckBtn.onclick=()=>showDeck('Your Deck',deckSorted());
  bar.appendChild(deckBtn);
  const mute=el('button','topbtn',AudioSys.muted?'🔇':'🔊');
  mute.onclick=()=>{AudioSys.muted=!AudioSys.muted;renderTop();};
  bar.appendChild(mute);
  const seed=el('div','','Seed: '+G.seed);seed.id='seedlbl';bar.appendChild(seed);
}

/* ---------------- card element ---------------- */
function cardEl(c,opts){
  opts=opts||{};const d=cardDef(c);
  const e=el('div','card '+d.rarity+' '+d.type+(opts.static?' static':''));
  e.innerHTML=`<div class="cost">${d.cost}</div>
    <div class="cname">${d.name}${c.up?' <span class="upg">+</span>':''}</div>
    <div class="cart">${d.art}</div>
    <div class="ctype">${d.type}</div>
    <div class="ctext">${cardText(c)}</div>
    <div class="crarity">${d.rarity.toUpperCase()}</div>`;
  if(opts.rot!=null)e.style.transform=`rotate(${opts.rot}deg) translateY(${Math.abs(opts.rot)*2.2}px)`;
  return e;
}
function showDeck(title,cards,onPick){
  closeDeck();
  const v=el('div');v.id='deckview';
  v.innerHTML=`<h2>${title}</h2><div class="sub" style="color:var(--ink-dim);font-style:italic">${cards.length} cards</div>`;
  const grid=el('div');grid.id='deckgrid';
  cards.forEach(c=>{const e=cardEl(c,{static:true});
    if(onPick){e.style.cursor='pointer';e.onclick=()=>{closeDeck();onPick(c);};}
    grid.appendChild(e);});
  v.appendChild(grid);
  if(!onPick){const b=el('button','bigbtn','Close');b.onclick=closeDeck;v.appendChild(b);}
  $('#screen').appendChild(v);
}
function closeDeck(){const v=$('#deckview');if(v)v.remove();}

/* ---------------- menu ---------------- */
function showMenu(){
  screen='menu';C=null;G=null;bg.act=0;renderTop();
  const s=$('#screen');s.innerHTML='';
  const m=el('div');m.id='menu';
  m.innerHTML=`<h1 class="title">Emberfall Ledger</h1>
    <div class="subtitle">The archive-tower is burning, and every debt of the dead must be sealed before the Final Auditor
    closes the books — on you. Climb 15 floors. Build your deck. Survive the audit.</div>`;
  const row=el('div','charrow');
  Object.entries(CHARACTERS).forEach(([id,ch])=>{
    const card=el('div','charcard panel'+(id===selChar?' sel':''));
    card.innerHTML=`<div class="face">${ch.face}</div><h3>${ch.name}</h3><p>${ch.desc}</p>
      <div class="cstats">❤️ ${ch.hp} &nbsp; 🪙 ${ch.gold} &nbsp; ${RELICS[ch.relic].art} ${RELICS[ch.relic].name}</div>`;
    card.onclick=()=>{selChar=id;AudioSys.play('click');showMenu();};
    row.appendChild(card);});
  m.appendChild(row);
  const diff=el('div','diffrow','<span style="color:var(--ink-dim)">Difficulty:</span>');
  Object.entries(DIFFS).forEach(([id,d])=>{
    const b=el('button','diffbtn'+(id===selDiff?' sel':''),`${d.name} <small style="opacity:.7">(${d.desc})</small>`);
    b.onclick=()=>{selDiff=id;AudioSys.play('click');showMenu();};
    diff.appendChild(b);});
  m.appendChild(diff);
  const start=el('button','bigbtn','🔥 Begin the Climb');
  start.onclick=()=>{AudioSys.play('turn');
    const seed=qs.get('seed')||('ember-'+Math.floor(Math.random()*1e9).toString(36));
    newRun(seed,selChar,selDiff);showMap();};
  m.appendChild(start);
  const how=el('div','panel');how.id='howto';
  how.innerHTML=`<b>How to play:</b> Pick a path up the tower map. In battle you draw <b>5 cards</b> and spend
    <b>⚡ Energy</b> to play them — click a card, then click an enemy if it needs a target.
    Enemies show their <b>intent</b> above their heads, so block what you cannot afford to take.
    <span style="color:var(--teal)">Kindle</span> burns over time, <span style="color:var(--teal)">Exposed</span> takes +50% damage,
    <span style="color:var(--teal)">Faded</span> deals 25% less. Win battles to draft new cards, buy relics, rest, and upgrade —
    then face <b>The Final Auditor</b> on floor 15. Keys: <b>1–9</b> play cards, <b>E</b> end turn, <b>D</b> deck, <b>Esc</b> pause.`;
  m.appendChild(how);
  s.appendChild(m);
}

/* ---------------- map screen ---------------- */
function showMap(){
  screen='map';C=null;bg.act=actOf(G.floor);renderTop();
  const s=$('#screen');s.innerHTML='';
  const wrap=el('div');wrap.id='mapwrap';
  const act=ACTS[actOf(G.floor)];
  wrap.innerHTML=`<div id="maphead"><h2>${act.name}</h2>
    <p>Choose your next room — every path ends at the Final Auditor.</p></div>`;
  const scroll=el('div');scroll.id='mapscroll';
  const W=940,rowH=104,H=15*rowH+70;
  const inner=el('div');inner.id='mapinner';
  inner.style.width=W+'px';inner.style.height=H+'px';
  // position nodes (floor 0 at bottom)
  G.map.forEach(row=>row.forEach(n=>{
    n.x=W*(n.cols===1?.5:(n.col+1)/(n.cols+1)) + ((n.floor*53+n.col*29)%41-20);
    n.y=H-70-n.floor*rowH;
  }));
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.id='mapsvg';svg.setAttribute('width',W);svg.setAttribute('height',H);
  const avail=new Set(availableNodes().map(n=>n.id));
  G.map.forEach(row=>row.forEach(n=>n.next.forEach(tid=>{
    const t=nodeById(tid);if(!t)return;
    const line=document.createElementNS('http://www.w3.org/2000/svg','path');
    const mx=(n.x+t.x)/2,my=(n.y+t.y)/2;
    line.setAttribute('d',`M ${n.x} ${n.y} Q ${mx} ${my} ${t.x} ${t.y}`);
    const hot=G.nodeId===n.id&&avail.has(tid);
    line.setAttribute('stroke',hot?'rgba(255,179,71,.95)':'rgba(201,180,140,.34)');
    line.setAttribute('stroke-width',hot?'3.4':'2');
    line.setAttribute('stroke-dasharray',hot?'':'5 6');
    line.setAttribute('fill','none');
    svg.appendChild(line);
  })));
  inner.appendChild(svg);
  [0,5,10].forEach(f=>{
    const band=el('div','actband','— '+ACTS[actOf(f)].name+' —');
    band.style.top=(H-70-f*rowH+50)+'px';inner.appendChild(band);});
  G.map.forEach(row=>row.forEach(n=>{
    const e=el('div','node'+(n.type==='boss'?' boss':'')+
      (G.visited.has(n.id)?' done':'')+(avail.has(n.id)?' avail':''),
      NODE_ICON[n.type]+`<span class="nlbl">${n.type==='boss'?NODE_NAME.boss:NODE_NAME[n.type]}</span>`);
    e.style.left=n.x+'px';e.style.top=n.y+'px';
    if(avail.has(n.id))e.onclick=()=>enterNode(n);
    inner.appendChild(e);
  }));
  scroll.appendChild(inner);wrap.appendChild(scroll);s.appendChild(wrap);
  // scroll so the current frontier is visible
  requestAnimationFrame(()=>{const target=H-70-G.floor*rowH;
    scroll.scrollTop=clamp(target-scroll.clientHeight*.62,0,H);});
}
function enterNode(n){
  AudioSys.play('click');
  G.nodeId=n.id;G.visited.add(n.id);G.floor=n.floor;bg.act=actOf(n.floor);
  if(n.type==='battle'||n.type==='elite'||n.type==='boss')startCombat(n.type);
  else if(n.type==='rest')showRest();
  else if(n.type==='shop')showShop();
  else if(n.type==='event')showEvent();
  else if(n.type==='treasure')showTreasure();
}
function afterNode(){ // back to map, or victory handled elsewhere
  if(G.hp<=0)return showDeath();
  showMap();
}

/* ---------------- combat ---------------- */
let FAST=false;
const sleep=ms=>new Promise(r=>setTimeout(r,FAST?0:ms));
function encounterFor(kind){
  const f=G.floor,act=actOf(f);
  if(kind==='boss')return['final_auditor'];
  if(kind==='elite')return[pick(['twin_auditors','pyre_colossus','drowned_queen'])];
  const pools=[['soot_imp','paper_wraith','ink_hound','candle_golem'],
               ['ink_hound','ledger_mimic','ash_knight','flood_scribe','paper_wraith'],
               ['ash_knight','bell_widow','vault_warden','cinder_serpent','ledger_mimic']];
  const pool=pools[act];
  if(f===0)return[pick(['soot_imp','paper_wraith'])];
  if(f<3)return chance(.5)?[pick(pool)]:[pick(pool),pick(['soot_imp','paper_wraith','ink_hound'])];
  const n=(f>=6&&chance(.34))?3:2,group=[];
  for(let i=0;i<n;i++)group.push(pick(pool));
  return group;
}
function makeEnemy(id){
  const def=ENEMIES[id],diff=DIFFS[G.diff];
  const scale=diff.hpMul*(def.boss?1:def.elite?1+G.floor*.02:1+G.floor*.035);
  const hp=Math.round(ri(def.hp[0],def.hp[1])*scale);
  return{id,def,name:def.name,hp,maxHp:hp,block:0,str:0,vuln:0,weak:0,kindle:0,
    intent:null,lastMove:-1,sameCount:0,el:null,phase:1};
}
function chooseIntent(e){
  const moves=e.def.moves;
  let idx=ri(0,moves.length-1);
  if(idx===e.lastMove&&e.sameCount>=2)idx=(idx+1)%moves.length;
  e.sameCount=idx===e.lastMove?e.sameCount+1:1;e.lastMove=idx;
  e.intent=Object.assign({},moves[idx]);
  // scale attack numbers with floor + difficulty
  if(e.intent.d)e.intent.d=Math.max(1,Math.round(
    (e.intent.d+Math.floor(G.floor/5))*DIFFS[G.diff].dmgMul));
  if(e.def.boss&&e.hp<e.maxHp*.5&&e.phase===1){e.phase=2;e.str+=3;
    banner('The Auditor turns a page — the audit deepens!');AudioSys.play('debuff');}
}
function intentHTML(e){
  const m=e.intent;if(!m)return'';
  const dmg=m.d?Math.floor((m.d+e.str)*(e.weak>0?.75:1)):0;
  if(m.k==='atk')return`<span class="intent atk">⚔️ ${dmg}${m.hits>1?' × '+m.hits:''}</span>`;
  if(m.k==='def')return`<span class="intent def">🛡️ ${m.b}</span>`;
  if(m.k==='buf')return`<span class="intent buf">⬆️ +${m.str} Might</span>`;
  if(m.k==='mix')return`<span class="intent atk">⚔️ ${dmg} 🛡️ ${m.b}</span>`;
  const bits=[];if(m.weak)bits.push('Faded '+m.weak);if(m.vuln)bits.push('Exposed '+m.vuln);
  if(m.kindle)bits.push('Kindle '+m.kindle);
  return`<span class="intent deb">🌀 ${bits.join(' · ')}</span>`;
}
function statusChips(o,isPlayer){
  const chips=[];
  if(o.str)chips.push(`💪 Might ${o.str}`);
  if(isPlayer&&o.dex)chips.push(`🧘 Poise ${o.dex}`);
  if(o.vuln>0)chips.push(`🎯 Exposed ${o.vuln}`);
  if(o.weak>0)chips.push(`🌫️ Faded ${o.weak}`);
  if(o.kindle>0)chips.push(`🔥 Kindle ${o.kindle}`);
  if(isPlayer&&o.thorns)chips.push(`🌵 Thorns ${o.thorns}`);
  if(isPlayer&&o.regen)chips.push(`🌿 Regen ${o.regen}`);
  return chips.map(c=>`<span class="stchip">${c}</span>`).join('');
}
function combatLog(msg){if(!C)return;C.log.push(msg);if(C.log.length>5)C.log.shift();
  const l=$('#combatlog');if(l)l.innerHTML=C.log.map(x=>`<div>${x}</div>`).join('');}

function startCombat(kind,forced){
  screen='combat';
  const ids=forced||encounterFor(kind);
  C={kind,enemies:ids.map(makeEnemy),hand:[],draw:shuffle(G.deck.map(c=>({...c}))),
     discard:[],exhaust:[],energy:3,maxEnergy:3,turn:0,selected:-1,busy:false,over:false,
     log:[],p:{block:0,str:0,dex:0,vuln:0,weak:0,kindle:0,thorns:0,regen:0,retain:false}};
  if(hasRelic('brass_key'))C.p.block+=6;
  if(hasRelic('whetstone'))C.p.str+=1;
  if(hasRelic('thorn_crown'))C.p.thorns+=3;
  if(CHARACTERS[G.char].bonus.str)C.p.str+=CHARACTERS[G.char].bonus.str;
  if(hasRelic('lucky_die')&&C.enemies.length)pick(C.enemies).vuln+=2;
  C.enemies.forEach(chooseIntent);
  renderCombat();
  banner(kind==='boss'?'👁️ The Final Auditor':kind==='elite'?'💀 Elite Encounter':'⚔️ Battle');
  AudioSys.play('turn');
  startPlayerTurn(true);
}
function drawCards(n){
  for(let i=0;i<n;i++){
    if(C.hand.length>=10){combatLog('Hand is full!');break;}
    if(!C.draw.length){if(!C.discard.length)break;
      C.draw=shuffle(C.discard);C.discard=[];combatLog('Discard shuffled into draw pile.');}
    C.hand.push(C.draw.pop());
  }
}
function startPlayerTurn(first){
  C.turn++;G.stats.turns++;
  if(!first&&!C.p.retain)C.p.block=0;
  if(C.p.regen>0&&!first){healPlayer(C.p.regen);floater($('#playerfig'),'+'+C.p.regen,'#8fe38f');}
  if(C.p.kindle>0){const d=C.p.kindle;C.p.kindle=Math.max(0,C.p.kindle-1);
    hurtPlayer(d,true);floater($('#playerfig'),'🔥 '+d,'#ff9a5c');AudioSys.play('burn');
    combatLog(`Kindle burns you for ${d}.`);
    if(checkDeath())return;}
  C.energy=C.maxEnergy+(first&&hasRelic('hourglass')?1:0);
  let n=5+(first&&hasRelic('inkwell')?1:0)+(first&&CHARACTERS[G.char].bonus.draw?1:0);
  drawCards(n);AudioSys.play('draw');
  C.selected=-1;C.busy=false;
  renderCombat();
}
function aliveEnemies(){return C.enemies.filter(e=>e.hp>0);}
function damageEnemy(e,raw,src){
  if(e.hp<=0)return 0;
  let dmg=raw;
  if(e.vuln>0)dmg=Math.floor(dmg*1.5);
  let left=dmg;
  if(e.block>0){const absorbed=Math.min(e.block,left);e.block-=absorbed;left-=absorbed;
    if(absorbed>0)floater(e.el,'🛡️ '+absorbed,'#bfe3ff');}
  if(left>0){e.hp-=left;G.stats.damage+=left;
    floater(e.el,'-'+left,left>=18?'#ff5a4d':'#ffd98a');
    if(e.el){e.el.classList.remove('hitflash');void e.el.offsetWidth;e.el.classList.add('hitflash');}
    AudioSys.play(left>=18?'big':'hit');if(left>=18)shake();}
  else AudioSys.play('block');
  if(e.hp<=0){e.hp=0;G.stats.kills++;
    combatLog(`${e.name} is sealed away!`);
    if(e.el)e.el.classList.add('dying');AudioSys.play('die');}
  return left;
}
function damagePlayer(raw,attacker){
  let dmg=raw;
  if(C.p.vuln>0)dmg=Math.floor(dmg*1.5);
  const dealt=hurtPlayer(dmg,false);
  if(dealt>0){floater($('#playerfig'),'-'+dealt,'#ff7a6a');AudioSys.play('hurt');shake();}
  else{floater($('#playerfig'),'🛡️ Blocked','#bfe3ff');AudioSys.play('block');}
  if(attacker&&C.p.thorns>0&&attacker.hp>0){
    combatLog(`Thorns prick ${attacker.name} for ${C.p.thorns}.`);
    damageEnemy(attacker,C.p.thorns,'thorns');}
  return dealt;
}
async function playCard(idx,target){
  if(!C||C.busy||C.over)return;
  const c=C.hand[idx];if(!c)return;
  const d=cardDef(c);
  if(d.unplayable){combatLog('That debt cannot be played.');return;}
  if(d.cost>C.energy){combatLog('Not enough Energy!');AudioSys.play('debuff');return;}
  if(d.target==='enemy'&&!target){C.selected=idx;renderCombat();return;}
  C.busy=true;C.selected=-1;
  C.energy-=d.cost;G.stats.cardsPlayed++;
  C.hand.splice(idx,1);
  AudioSys.play('card');
  const f=d.fx;
  combatLog(`You play ${d.name}${c.up?'+':''}.`);
  if(f.selfDmg){hurtPlayer(f.selfDmg,true);floater($('#playerfig'),'-'+f.selfDmg,'#ff7a6a');}
  if(f.str){C.p.str+=f.str;floater($('#playerfig'),'💪 +'+f.str,'#ffb347');AudioSys.play('buff');}
  if(f.dex)C.p.dex+=f.dex;
  if(f.thorns)C.p.thorns+=f.thorns;
  if(f.regen)C.p.regen+=f.regen;
  if(f.retainBlock)C.p.retain=true;
  if(f.maxEnergy)C.maxEnergy+=f.maxEnergy;
  if(f.energy){C.energy+=f.energy;floater($('#playerfig'),'⚡ +'+f.energy,'#ffd98a');}
  if(f.heal){healPlayer(f.heal);floater($('#playerfig'),'+'+f.heal,'#8fe38f');AudioSys.play('heal');}
  if(f.gold){G.gold+=f.gold;G.stats.goldEarned+=f.gold;AudioSys.play('gold');}
  if(f.block){const b=f.block+C.p.dex+(hasRelic('paper_crane')&&d.type==='skill'?2:0);
    C.p.block+=b;floater($('#playerfig'),'🛡️ +'+b,'#bfe3ff');AudioSys.play('block');}
  const targets=d.target==='all'?aliveEnemies():(target?[target]:[]);
  for(const e of targets){
    if(f.vuln)e.vuln+=f.vuln;
    if(f.weak)e.weak+=f.weak;
    if(f.kindle){e.kindle+=f.kindle;floater(e.el,'🔥 +'+f.kindle,'#ff9a5c');AudioSys.play('burn');}
    if(f.dmg){const hits=f.hits||1;
      for(let h=0;h<hits;h++){if(e.hp<=0)break;
        damageEnemy(e,Math.max(0,f.dmg+C.p.str),'card');await sleep(190);renderCombat();}}
  }
  if(f.draw)drawCards(f.draw);
  if(d.type==='power'||f.exhaust)C.exhaust.push(c);else C.discard.push(c);
  renderCombat();
  await sleep(120);
  C.busy=false;
  if(checkVictory())return;
  if(checkDeath())return;
  renderCombat();
}
async function endTurn(){
  if(!C||C.busy||C.over)return;
  C.busy=true;C.selected=-1;
  // discard hand
  C.discard.push(...C.hand);C.hand=[];
  // player debuffs tick down at end of player turn
  if(C.p.vuln>0)C.p.vuln--;if(C.p.weak>0)C.p.weak--;
  renderCombat();
  await sleep(320);
  for(const e of C.enemies){
    if(e.hp<=0||C.over)continue;
    // kindle ticks at start of enemy turn
    if(e.kindle>0){const d=e.kindle;e.kindle=Math.max(0,e.kindle-1);
      combatLog(`Kindle burns ${e.name} for ${d}.`);AudioSys.play('burn');
      e.hp-=d;floater(e.el,'🔥 -'+d,'#ff9a5c');
      if(e.hp<=0){e.hp=0;G.stats.kills++;combatLog(`${e.name} burns to ash!`);
        if(e.el)e.el.classList.add('dying');AudioSys.play('die');renderCombat();
        await sleep(420);if(checkVictory())return;continue;}
      renderCombat();await sleep(320);}
    e.block=0;
    const m=e.intent;
    if(m.k==='atk'||m.k==='mix'){
      const hits=m.hits||1;
      for(let h=0;h<hits;h++){
        if(e.hp<=0)break;
        const raw=Math.max(0,Math.floor((m.d+e.str)*(e.weak>0?.75:1)));
        combatLog(`${e.name} attacks for ${raw}.`);
        damagePlayer(raw,e);renderCombat();await sleep(380);
        if(checkDeath())return;
        if(checkVictory())return; // thorns may have killed it
      }
      if(m.b)e.block+=m.b;
    }else if(m.k==='def'){e.block+=m.b;combatLog(`${e.name} guards (+${m.b} Block).`);AudioSys.play('block');}
    else if(m.k==='buf'){e.str+=m.str;combatLog(`${e.name} grows mightier (+${m.str}).`);
      floater(e.el,'💪 +'+m.str,'#ffb347');AudioSys.play('buff');}
    else if(m.k==='deb'){
      if(m.weak)C.p.weak+=m.weak;if(m.vuln)C.p.vuln+=m.vuln;if(m.kindle)C.p.kindle+=m.kindle;
      combatLog(`${e.name} curses you (${intentHTML(e).replace(/<[^>]+>/g,'')}).`);
      floater($('#playerfig'),'🌀','#cdb2ff');AudioSys.play('debuff');}
    if(e.vuln>0)e.vuln--;if(e.weak>0)e.weak--;
    chooseIntent(e);
    renderCombat();await sleep(300);
  }
  if(checkVictory()||checkDeath())return;
  AudioSys.play('turn');
  startPlayerTurn(false);
}
function checkVictory(){
  if(!C||C.over||aliveEnemies().length>0)return false;
  C.over=true;
  const kind=C.kind;
  setTimeout(()=>combatWon(kind),FAST?0:750);
  return true;
}
function checkDeath(){
  if(!G||G.hp>0)return false;
  if(C)C.over=true;
  setTimeout(showDeath,FAST?0:800);
  return true;
}
function usePotion(i){
  const id=G.potions[i];if(!id)return;
  if(!C||screen!=='combat'){combatLog('Potions are for battle.');return;}
  if(C.busy||C.over)return;
  const p=POTIONS[id];
  if(p.target==='enemy'){
    const t=aliveEnemies()[0];if(!t)return;
    G.potions[i]=null;combatLog(`You throw ${p.name} at ${t.name}.`);
    damageEnemy(t,18,'potion');
  }else{
    G.potions[i]=null;combatLog(`You drink ${p.name}.`);
    if(id==='block')C.p.block+=14;
    if(id==='energy')C.energy+=2;
    if(id==='heal'){healPlayer(16);AudioSys.play('heal');}
    if(id==='strength'){C.p.str+=2;AudioSys.play('buff');}
  }
  renderCombat();renderTop();
  checkVictory();
}

function renderCombat(){
  if(!C)return;
  screen='combat';renderTop();
  const s=$('#screen');
  // preserve floaters/banner by rebuilding only when structure changes:
  s.innerHTML='';
  const wrap=el('div');wrap.id='combat';
  const arena=el('div');arena.id='arena';
  arena.innerHTML='<div id="floorband"></div><div id="banner"></div>';
  const log=el('div');log.id='combatlog';
  log.innerHTML=C.log.map(x=>`<div>${x}</div>`).join('');
  arena.appendChild(log);
  // player
  const pf=el('div','fighter');pf.id='playerfig';pf.style.left='7%';
  pf.innerHTML=`<div class="intent" style="visibility:hidden">·</div>
    <div class="sprite bob">${playerSVG()}</div><div class="shadow"></div>
    <div class="fname">${CHARACTERS[G.char].name}</div>
    <div class="ehp"><div class="fill" style="width:${100*G.hp/G.maxHp}%"></div>
      <div class="txt">❤️ ${G.hp} / ${G.maxHp}</div></div>
    ${C.p.block>0?`<div><span class="blockchip">🛡️ ${C.p.block} Block</span></div>`:''}
    <div class="statuses">${statusChips(C.p,true)}</div>`;
  arena.appendChild(pf);
  // enemies
  const alive=C.enemies;
  const startX=alive.length===1?63:alive.length===2?52:44;
  const step=alive.length===1?0:alive.length===2?23:19;
  C.enemies.forEach((e,i)=>{
    const f=el('div','fighter'+(e.hp<=0?' dying':''));
    f.style.left=(startX+i*step)+'%';
    const targeting=C.selected>=0&&e.hp>0;
    if(targeting)f.classList.add('targetable');
    f.innerHTML=`<div>${e.hp>0?intentHTML(e):''}</div>
      <div class="sprite bob" style="animation-delay:${i*.7}s">${spriteSVG(e.def.art,e.def.hue,e.def.boss)}</div>
      <div class="shadow"></div>
      <div class="fname">${e.def.elite?'💀 ':''}${e.name}</div>
      <div class="ehp"><div class="fill" style="width:${100*e.hp/e.maxHp}%"></div>
        <div class="txt">❤️ ${e.hp} / ${e.maxHp}</div></div>
      ${e.block>0?`<div><span class="blockchip">🛡️ ${e.block} Block</span></div>`:''}
      <div class="statuses">${statusChips(e,false)}</div>`;
    e.el=f;
    f.onclick=()=>{if(C.selected>=0&&e.hp>0)playCard(C.selected,e);};
    arena.appendChild(f);
  });
  wrap.appendChild(arena);
  if(C.selected>=0){
    const hint=el('div','','🎯 Choose a target for '+CARDS[C.hand[C.selected].id].name+' — Esc to cancel');
    hint.id='targethint';wrap.appendChild(hint);
  }
  // hand bar
  const bar=el('div');bar.id='handbar';
  const orb=el('div');orb.id='energyorb';
  orb.innerHTML=`<div><div class="enum">${C.energy}/${C.maxEnergy}</div><div class="elbl">ENERGY</div></div>`;
  bar.appendChild(orb);
  const draw=el('div','pile',`<div class="stack">🂠</div><div class="plbl">Draw · ${C.draw.length}</div>`);
  draw.id='drawpile';draw.onclick=()=>showDeck('Draw Pile (shuffled view)',
    shuffle([...C.draw]).sort((a,b)=>CARDS[a.id].name.localeCompare(CARDS[b.id].name)));
  bar.appendChild(draw);
  const disc=el('div','pile',`<div class="stack">🗑️</div><div class="plbl">Discard · ${C.discard.length}</div>`);
  disc.id='discardpile';disc.onclick=()=>showDeck('Discard Pile',[...C.discard]);
  bar.appendChild(disc);
  const exh=el('div','pile',`<div class="stack">🔥</div><div class="plbl">Exhaust · ${C.exhaust.length}</div>`);
  exh.id='exhaustpile';exh.onclick=()=>showDeck('Exhaust Pile',[...C.exhaust]);
  bar.appendChild(exh);
  const hand=el('div');hand.id='hand';
  const n=C.hand.length;
  C.hand.forEach((c,i)=>{
    const d=cardDef(c);
    const rot=n>1?(i-(n-1)/2)*4.2:0;
    const e=cardEl(c,{rot});
    if(d.cost>C.energy||d.unplayable)e.classList.add('unplayable');
    if(i===C.selected)e.classList.add('selected');
    e.style.zIndex=10+i;
    e.onclick=()=>{
      if(C.busy||C.over)return;
      if(C.selected===i){C.selected=-1;renderCombat();return;}
      if(d.target==='enemy')playCard(i,null);
      else playCard(i,null);
    };
    hand.appendChild(e);
  });
  bar.appendChild(hand);
  const end=el('button','bigbtn','End Turn ⏭️');
  end.id='endturn';end.disabled=C.busy||C.over;
  end.onclick=endTurn;
  bar.appendChild(end);
  const turnLbl=el('div','',`Turn ${C.turn}`);
  turnLbl.style.cssText='position:absolute;right:236px;bottom:118px;color:var(--ink-dim);font-style:italic;z-index:22;';
  bar.appendChild(turnLbl);
  wrap.appendChild(bar);
  s.appendChild(wrap);
  $('#status').textContent=`Combat turn ${C.turn}. HP ${G.hp} of ${G.maxHp}. Energy ${C.energy}. `+
    C.enemies.filter(e=>e.hp>0).map(e=>`${e.name} ${e.hp} HP`).join(', ');
}

/* ---------------- rewards & rooms ---------------- */
function overlay(html){const s=$('#screen');s.innerHTML='';
  const o=el('div','overlay');o.innerHTML=html;s.appendChild(o);return o;}
function combatWon(kind){
  C=null;
  if(hasRelic('ember_locket'))healPlayer(3);
  if(kind==='boss')return showVictory();
  if(kind==='elite')G.stats.elites++;
  let gold=kind==='elite'?ri(38,58):ri(14,30);
  if(hasRelic('coin_purse'))gold=Math.round(gold*1.25);
  G.gold+=gold;G.stats.goldEarned+=gold;
  const potionId=chance(kind==='elite'?.7:.35)?pick(Object.keys(POTIONS)):null;
  const relicId=kind==='elite'?randomRelic():null;
  const nChoices=hasRelic('ledger_charm')?4:3;
  const choices=[];const seen=new Set();
  while(choices.length<nChoices){const id=randomCard();
    if(!seen.has(id)){seen.add(id);choices.push(mkCard(id,chance(.12)));}}
  showReward({gold,potionId,relicId,choices,kind});
}
function showReward(rw){
  screen='reward';renderTop();AudioSys.play('gold');
  const o=overlay(`<h2>${rw.kind==='elite'?'💀 Elite Sealed!':'⚔️ Victory!'}</h2>
    <div class="sub">You collect <b style="color:var(--gold)">🪙 ${rw.gold} gold</b>${
      rw.potionId?` and a <b>${POTIONS[rw.potionId].art} ${POTIONS[rw.potionId].name}</b>`:''}${
      rw.relicId?` and the relic <b>${RELICS[rw.relicId].art} ${RELICS[rw.relicId].name}</b> — ${RELICS[rw.relicId].desc}`:''}.
      <br>Choose a card to add to your deck:</div>`);
  if(rw.potionId)gainPotion(rw.potionId);
  if(rw.relicId){gainRelic(rw.relicId);AudioSys.play('relic');}
  const row=el('div','cardrow');
  rw.choices.forEach(c=>{const e=cardEl(c,{static:true});
    e.onclick=()=>{G.deck.push(c);AudioSys.play('card');afterNode();};
    row.appendChild(e);});
  o.appendChild(row);
  const skip=el('button','ghostbtn','Skip — keep the deck lean');
  skip.onclick=()=>{AudioSys.play('click');afterNode();};
  o.appendChild(skip);
}
function showRest(){
  screen='rest';renderTop();
  const healAmt=Math.round(G.maxHp*.3);
  const o=overlay(`<h2>🔥 Rest Site</h2>
    <div class="sub">A brazier of slow coals, a bench of unburned oak. The tower lets you breathe — briefly.</div>`);
  const col=el('div','choicecol');
  const rest=el('button','choice',`🛌 Rest<small>Heal ${healAmt} HP (30% of max)</small>`);
  rest.onclick=()=>{healPlayer(healAmt);AudioSys.play('heal');afterNode();};
  const smith=el('button','choice','🔨 Forge<small>Upgrade a card in your deck</small>');
  smith.onclick=()=>{const up=G.deck.filter(c=>!c.up&&c.id!=='curse_debt');
    if(!up.length){smith.innerHTML='🔨 Forge<small>Every card is already upgraded.</small>';return;}
    showDeck('Choose a card to upgrade',up,c=>{c.up=true;AudioSys.play('relic');afterNode();});};
  const leave=el('button','choice','🚪 Move on<small>Save your strength for later floors</small>');
  leave.onclick=afterNode;
  col.append(rest,smith,leave);o.appendChild(col);
}
function showTreasure(){
  screen='treasure';renderTop();AudioSys.play('relic');
  const gold=ri(45,90);G.gold+=gold;G.stats.goldEarned+=gold;
  const relicId=randomRelic();
  const o=overlay(`<h2>🎁 A Sealed Strongbox</h2>
    <div class="sub">The lock was a riddle about compound interest. You solved it years ago.<br>
    Inside: <b style="color:var(--gold)">🪙 ${gold} gold</b>${relicId?
      ` and <b>${RELICS[relicId].art} ${RELICS[relicId].name}</b> — ${RELICS[relicId].desc}`:''}.</div>`);
  if(relicId)gainRelic(relicId);
  const b=el('button','bigbtn','Take it and climb');
  b.onclick=afterNode;o.appendChild(b);
}
function showEvent(){
  screen='event';renderTop();
  const ev=pick(EVENTS);
  const o=overlay(`<div style="font-size:64px">${ev.art}</div><h2>${ev.title}</h2>
    <div class="sub">${ev.body}</div>`);
  const col=el('div','choicecol');
  ev.choices.forEach(ch=>{
    const b=el('button','choice',`${ch.label}<small>${ch.sub}</small>`);
    if(ch.req&&!ch.req(G))b.disabled=true;
    b.onclick=()=>{const result=ch.fn(G);AudioSys.play('click');renderTop();
      const o2=overlay(`<div style="font-size:54px">${ev.art}</div><h2>${ev.title}</h2>
        <div class="sub">${result}</div>`);
      const cont=el('button','bigbtn',G.hp<=0?'…':'Continue climbing');
      cont.onclick=()=>G.hp<=0?showDeath():afterNode();o2.appendChild(cont);};
    col.appendChild(b);});
  o.appendChild(col);
}
function showShop(){
  screen='shop';renderTop();
  const cards=[mkCard(randomCard()),mkCard(randomCard()),mkCard(randomCard('uncommon')),
               mkCard(randomCard(chance(.4)?'rare':'uncommon'))];
  const prices=cards.map(c=>({common:ri(42,58),uncommon:ri(68,88),rare:ri(128,158),
    starter:40,curse:0}[CARDS[c.id].rarity]));
  const relicId=randomRelic();const relicPrice=ri(140,190);
  const potionId=pick(Object.keys(POTIONS));const potionPrice=ri(42,58);
  let removePrice=75,healPrice=55;
  const o=overlay(`<h2>🛒 The Toll-Keeper's Stall</h2>
    <div class="sub">"Everything must go," says the toll-keeper, "before the fire takes the inventory."
    You have <b style="color:var(--gold)">🪙 ${G.gold}</b>.</div>`);
  const grid=el('div','shopgrid');
  cards.forEach((c,i)=>{
    const item=el('div','shopitem');
    const e=cardEl(c,{static:true});
    const price=el('div','price',`🪙 ${prices[i]}`);
    e.onclick=()=>{if(G.gold<prices[i]){price.textContent='Not enough gold!';return;}
      G.gold-=prices[i];G.deck.push(c);item.classList.add('sold');
      AudioSys.play('gold');renderTop();refreshSub();};
    item.append(e,price);grid.appendChild(item);});
  o.appendChild(grid);
  const row=el('div','relicrow');
  if(relicId){const r=el('div','relicbig panel',
      `<div class="ric">${RELICS[relicId].art}</div><h4>${RELICS[relicId].name}</h4>
       <p>${RELICS[relicId].desc}</p><div class="price" style="color:var(--gold);margin-top:6px">🪙 ${relicPrice}</div>`);
    r.onclick=()=>{if(G.gold<relicPrice)return;G.gold-=relicPrice;gainRelic(relicId);
      r.classList.add('sold');r.style.opacity='.32';r.style.pointerEvents='none';
      AudioSys.play('relic');renderTop();refreshSub();};
    row.appendChild(r);}
  const pot=el('div','relicbig panel',
    `<div class="ric">${POTIONS[potionId].art}</div><h4>${POTIONS[potionId].name}</h4>
     <p>${POTIONS[potionId].desc}</p><div style="color:var(--gold);margin-top:6px">🪙 ${potionPrice}</div>`);
  pot.onclick=()=>{if(G.gold<potionPrice||!G.potions.includes(null))return;
    G.gold-=potionPrice;gainPotion(potionId);pot.style.opacity='.32';pot.style.pointerEvents='none';
    AudioSys.play('gold');renderTop();refreshSub();};
  row.appendChild(pot);
  o.appendChild(row);
  const services=el('div','choicecol');services.style.width='min(560px,92vw)';
  const remove=el('button','choice',`✂️ Card removal — 🪙 ${removePrice}<small>The toll-keeper burns one page of your ledger, permanently.</small>`);
  remove.onclick=()=>{if(G.gold<removePrice)return;
    showDeck('Choose a card to remove',deckSorted(),c=>{
      G.gold-=removePrice;G.deck=G.deck.filter(x=>x.uid!==c.uid);
      AudioSys.play('burn');showShopKeep(o);});};
  const heal=el('button','choice',`🍲 Hot meal — 🪙 ${healPrice}<small>Heal 24 HP.</small>`);
  heal.onclick=()=>{if(G.gold<healPrice||G.hp>=G.maxHp)return;
    G.gold-=healPrice;healPlayer(24);AudioSys.play('heal');renderTop();refreshSub();
    heal.innerHTML='🍲 Hot meal<small>Delicious. (You feel restored.)</small>';};
  services.append(remove,heal);o.appendChild(services);
  const leave=el('button','bigbtn','Leave the stall');
  leave.onclick=afterNode;o.appendChild(leave);
  function refreshSub(){const sub=o.querySelector('.sub');
    sub.innerHTML=`"Everything must go," says the toll-keeper. You have <b style="color:var(--gold)">🪙 ${G.gold}</b>.`;}
  function showShopKeep(){renderTop();showShop();}
}

/* ---------------- end screens / pause ---------------- */
function runScore(won){
  const mins=(Date.now()-G.startedAt)/60000;
  let s=G.floor*120+G.stats.kills*35+G.stats.elites*220+G.gold+G.hp*4+(won?2500:0);
  s=Math.round(s*DIFFS[G.diff].score);
  return{score:s,mins};
}
function statsHTML(won){
  const{score,mins}=runScore(won);
  return`<div class="statgrid panel">
    <span class="k">Character</span><span class="v">${CHARACTERS[G.char].name}</span>
    <span class="k">Difficulty</span><span class="v">${DIFFS[G.diff].name}</span>
    <span class="k">Floor reached</span><span class="v">${G.floor+1} / 15</span>
    <span class="k">Enemies sealed</span><span class="v">${G.stats.kills}</span>
    <span class="k">Elites defeated</span><span class="v">${G.stats.elites}</span>
    <span class="k">Cards played</span><span class="v">${G.stats.cardsPlayed}</span>
    <span class="k">Damage dealt</span><span class="v">${G.stats.damage}</span>
    <span class="k">Deck size</span><span class="v">${G.deck.length} cards</span>
    <span class="k">Relics</span><span class="v">${G.relics.length}</span>
    <span class="k">Time</span><span class="v">${mins.toFixed(1)} min</span>
    <span class="k">Seed</span><span class="v">${G.seed}</span>
    <span class="k"><b>Final score</b></span><span class="v"><b>${score}</b></span></div>`;
}
function showVictory(){
  screen='victory';C=null;renderTop();AudioSys.play('win');
  const o=overlay(`<div style="font-size:72px">🏆</div><h2>The Books Are Balanced</h2>
    <div class="sub">The Final Auditor stamps your ledger <b style="color:var(--gold)">PAID IN FULL</b>
    and steps aside as dawn breaks over the ashes. Every debt is sealed. You walk down the tower a free keeper.</div>
    ${statsHTML(true)}`);
  const again=el('button','bigbtn','🔥 New Run');
  again.onclick=showMenu;o.appendChild(again);
}
function showDeath(){
  screen='death';C=null;renderTop();AudioSys.play('die');
  const o=overlay(`<div style="font-size:72px">💀</div><h2>The Ledger Closes</h2>
    <div class="sub">On floor ${G.floor+1}, the fire collects what it is owed. Somewhere below,
    a new keeper picks up a blank ledger and begins to climb…</div>
    ${statsHTML(false)}`);
  const again=el('button','bigbtn','🔥 Try Again');
  again.onclick=showMenu;o.appendChild(again);
}
function showPause(){
  if($('#pauseov')){$('#pauseov').remove();return;}
  const o=el('div','overlay');o.id='pauseov';o.style.zIndex='65';
  o.innerHTML=`<h2>⏸️ Paused</h2><div class="sub">The tower waits. It is good at waiting.</div>`;
  const col=el('div','choicecol');
  const resume=el('button','choice','▶️ Resume');
  resume.onclick=()=>o.remove();
  const deck=el('button','choice','🂠 View deck');
  deck.onclick=()=>{o.remove();showDeck('Your Deck',deckSorted());};
  const mute=el('button','choice',AudioSys.muted?'🔊 Unmute':'🔇 Mute');
  mute.onclick=()=>{AudioSys.muted=!AudioSys.muted;o.remove();renderTop();};
  const quit=el('button','choice','🚪 Abandon run<small>Return to the title screen</small>');
  quit.onclick=()=>{o.remove();showMenu();};
  col.append(resume,deck,mute,quit);o.appendChild(col);
  $('#screen').appendChild(o);
}

/* ---------------- keyboard ---------------- */
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if($('#deckview')){closeDeck();return;}
    if(C&&C.selected>=0){C.selected=-1;renderCombat();return;}
    if(G&&screen!=='menu')showPause();
    return;}
  if(!G)return;
  if(e.key==='d'||e.key==='D'){if($('#deckview'))closeDeck();
    else showDeck('Your Deck',deckSorted());return;}
  if(screen!=='combat'||!C||C.busy||C.over)return;
  if(e.key==='e'||e.key==='E'||e.key===' '){e.preventDefault();endTurn();return;}
  const n=parseInt(e.key,10);
  if(n>=1&&n<=9&&C.hand[n-1]){
    const d=cardDef(C.hand[n-1]);
    if(d.target==='enemy'&&C.selected===n-1){
      const t=aliveEnemies()[0];if(t)playCard(n-1,t);
    }else playCard(n-1,null);
  }
});

/* ---------------- screenshot states (?shot=...) ---------------- */
function setupShot(kind){
  const seed=qs.get('seed')||'emberfall-1';
  if(kind==='menu'){showMenu();return;}
  newRun(seed,'ashwarden','blaze');
  if(kind==='map'){
    G.gold=214;G.hp=57;G.relics.push('ember_locket','inkwell','lucky_die');
    gainPotion('block');gainPotion('energy');
    G.deck.push(mkCard('pyre_arc'),mkCard('furnace_heart',true),mkCard('reckoning'));
    for(let f=0;f<6;f++)G.visited.add(G.map[f][0].id);
    G.nodeId=G.map[5][0].id;G.floor=6;
    showMap();return;
  }
  if(kind==='reward'){
    G.floor=4;G.gold=168;G.hp=61;G.relics.push('coin_purse');
    showReward({gold:34,potionId:'heal',relicId:null,kind:'battle',
      choices:[mkCard('pyre_arc'),mkCard('furnace_heart'),mkCard('reckoning',true)]});
    return;
  }
  // combat (cover shot): a mid-run elite fight with a juicy hand
  G.floor=9;G.gold=187;G.hp=54;G.maxHp=78;
  G.relics.push('ember_locket','whetstone','thorn_crown');
  gainPotion('block');gainPotion('strength');
  G.deck.push(mkCard('pyre_arc'),mkCard('furnace_heart'),mkCard('reckoning'),mkCard('molten_guard'));
  startCombat('elite',['ash_knight','bell_widow','cinder_serpent']);
  C.p.str=2;C.p.block=9;C.p.thorns=3;C.energy=3;C.turn=3;
  C.enemies[0].hp=34;C.enemies[0].vuln=2;
  C.enemies[1].hp=41;C.enemies[1].kindle=4;
  C.enemies[2].hp=48;C.enemies[2].weak=1;C.enemies[2].block=8;
  C.hand=[mkCard('pyre_arc'),mkCard('reckoning',true),mkCard('molten_guard'),
          mkCard('kindle_blade'),mkCard('quick_notes')];
  C.log=['Bell Widow curses you (🌀 Exposed 2).','You play Furnace Heart.','Kindle burns Bell Widow for 4.'];
  renderCombat();
  banner('💀 Elite Encounter');
}

/* ---------------- headless self-test bot (?autotest=1) ---------------- */
async function autotest(){
  FAST=true;AudioSys.muted=true;
  const results=[];
  for(const seed of['test-1','test-2','test-3','test-4','test-5','test-6']){
    newRun(seed,pick(Object.keys(CHARACTERS)),'blaze');
    showMap();
    let steps=0,outcome='timeout';
    while(steps++<3000){
      await sleep(0);
      if(screen==='victory'){outcome='WIN floor '+(G.floor+1);break;}
      if(screen==='death'){outcome='died floor '+(G.floor+1);break;}
      if(screen==='map'){
        const avail=availableNodes();
        if(!avail.length){outcome='stuck: no map nodes';break;}
        const healthy=G.hp>G.maxHp*.65;
        const want=G.hp<G.maxHp*.45?['rest','shop','treasure','event','battle','boss','elite']
          :healthy?['elite','treasure','battle','event','shop','rest','boss']
          :['battle','treasure','event','shop','rest','boss','elite'];
        const node=want.map(t=>avail.find(n=>n.type===t)).find(Boolean)||avail[0];
        enterNode(node);continue;
      }
      if(screen==='combat'&&C){
        if(C.busy||C.over){await sleep(0);continue;}
        // drink a healing potion when desperate, throw fire at the toughest foe
        const hi=G.potions.indexOf('heal');
        if(hi>=0&&G.hp<G.maxHp*.35)usePotion(hi);
        const fi=G.potions.indexOf('fire');
        if(fi>=0&&aliveEnemies().some(e=>e.hp>40))usePotion(fi);
        let played=true,guard=0;
        while(played&&guard++<30&&C&&!C.over&&G.hp>0){
          played=false;
          const incoming=aliveEnemies().reduce((sum,e)=>{
            const m=e.intent;if(!m||(m.k!=='atk'&&m.k!=='mix'))return sum;
            return sum+Math.floor((m.d+e.str)*(e.weak>0?.75:1))*(m.hits||1);},0);
          const needBlock=incoming>C.p.block+4;
          const score=i=>{const d=cardDef(C.hand[i]),f=d.fx;
            if(d.unplayable||d.cost>C.energy)return -99;
            let v=0;
            if(f.dmg)v+=f.dmg*(f.hits||1)*(f.aoe?aliveEnemies().length:1);
            if(f.block)v+=needBlock?f.block*1.6:1;
            if(f.str)v+=14; if(f.draw)v+=7*f.draw; if(f.energy)v+=9;
            if(f.kindle)v+=f.kindle*1.4; if(f.vuln)v+=6; if(f.weak)v+=5;
            if(f.heal)v+=G.hp<G.maxHp*.6?f.heal:1;
            if(f.thorns)v+=6; if(f.regen)v+=10; if(f.maxEnergy)v+=16;
            if(f.selfDmg&&G.hp<=8)v-=30;
            return v;};
          const order=C.hand.map((c,i)=>i).sort((a,b)=>score(b)-score(a));
          for(const i of order){
            if(score(i)<=-90)continue;
            const d=cardDef(C.hand[i]);
            const target=d.target==='enemy'
              ?aliveEnemies().sort((x,y)=>x.hp-y.hp)[0]:null;
            if(d.target==='enemy'&&!target)continue;
            await playCard(i,target);played=true;break;
          }
        }
        if(C&&!C.over&&G.hp>0)await endTurn();
        continue;
      }
      const btns=[...document.querySelectorAll('#screen button,#screen .card')];
      if(screen==='reward'){
        const cards=[...document.querySelectorAll('#screen .cardrow .card')];
        if(cards.length){ // pick the rarest-looking card (rare frame wins)
          const best=cards.find(c=>c.classList.contains('rare'))
            ||cards.find(c=>c.classList.contains('uncommon'))||cards[0];
          best.click();continue;}}
      if(screen==='rest'){
        const label=G.hp<G.maxHp*.65?'Rest':'Forge';
        const b=btns.find(b=>b.textContent.includes(label));
        if(b){b.click();await sleep(0);
          const card=document.querySelector('#deckview .card');
          if(card)card.click();
          continue;}}
      if(screen==='shop'){
        const heal=btns.find(b=>b.textContent.includes('Hot meal'));
        if(heal&&G.hp<G.maxHp*.7&&G.gold>=55){heal.click();await sleep(0);}
        const leave=[...document.querySelectorAll('#screen button')]
          .find(b=>b.textContent.includes('Leave'));
        if(leave){leave.click();continue;}}
      if(screen==='event'||screen==='treasure'){
        const good=btns.find(b=>!b.disabled&&/Heal|gold|Upgrade|relic|potion/i.test(b.textContent));
        const b=good||btns.find(b=>!b.disabled);
        if(b){b.click();continue;}}
      await sleep(0);
    }
    results.push(`${seed}: ${outcome}, hp ${G.hp}/${G.maxHp}, deck ${G.deck.length}, `+
      `kills ${G.stats.kills}, cards ${G.stats.cardsPlayed}, gold ${G.gold}, steps ${steps}`);
  }
  const summary='AUTOTEST '+results.join(' | ');
  document.title=summary;
  const pre=el('pre','',summary);pre.id='autotest-result';
  pre.style.cssText='position:fixed;inset:0;background:#000;color:#8fe38f;z-index:99;padding:30px;font-size:16px;white-space:pre-wrap;';
  document.body.appendChild(pre);
  window.__autotest=results;
}

/* ---------------- boot ---------------- */
bg.init();
const shot=qs.get('shot');
if(qs.get('autotest')){showMenu();autotest();}
else if(shot)setupShot(shot);
else showMenu();
window.__game={get G(){return G;},get C(){return C;},get screen(){return screen;}};
