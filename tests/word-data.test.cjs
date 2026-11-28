'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const data=require('../assets/word-data.js');const {M}=require('./helpers/grouped-fixtures.cjs');
const {validateCatalogFiles}=require('../config/validate-words.cjs');
const catalog=()=>[{id:'w_000001',english:'penetrate',meanings:M('穿透；滲透'),lessonIds:['U6']},{id:'w_000002',english:'record',meanings:[...M('紀錄',['noun']),...M('記錄；錄製')],lessonIds:['U8']}];
const model=(state={})=>data.createUserWordState(catalog(),state);
// Import spellings and identity assignments from the reviewed handwritten lessons.
// Keep these expectations independent of the runtime catalog and local working files.
const addedLessonImports={
 '死神單字Lv5U3': `betray:453 beware:164 bias:454 bid:312 bizarre:455 blacksmith:456 blast:62 blizzard:457
 blueprint:458 blur:233 blush:459 bodyguard:234 bog:460 bolt:165 booth:168 boredom:324 botany:461 bound:462
 boundary:463 boundless:464 bowel:339 boyhood:465 braid:466 breakthrough:467 briefcase:169 bronze:326
 brooch:468 brood:469 browse:235 bruise:327 bulge:470 bulk:53 bureau:471 bureaucracy:472 burial:473
 butcher:237 cactus:474 calcium:475 calf:476 canal:171 cannon:477 canvas:478 capability:479 carbon:79`,
 '死神單字Lv5U4': `carnation:480 carnival:238 carp:481 casino:482 categorize:483 cathedral:484 caution:28
 cautious:29 cautiously:485 celebrity:172 cellar:486 cello:487 cemetery:488 centigrade:489 ceremony:490
 certainty:491 certificate:173 chaos:492 chapel:493 characterize:494 chatter:495 chatterbox:496 check-in:497
 check-out:498 checkbook:499 chef:239 choir:174 chord:328 chore:500 chronic:501 chubby:329 chunk:502
 circuit:503 cite:504 citizenship:505 civic:506 civics:507 clan:508 clarity:509 clause:175 cling:510
 clinical:511 clover:512 cluster:106 clutch:513 cocaine:514 cocoon:515 coffin:516 coherent:517 coil:518`,
 '死神單字Lv5U5': `coincidence:519 collaboration:520 collective:521 collector:522 colonel:523 colonial:524
 columnist:525 combat:526 comedian:176 commend:527 commentary:178 commentator:177 commission:528 commissioner:529
 commitment:530 commodity:26 communal:531 commune:532 communism:533 communist:534 commute:66 commuter:67
 compact:138 comparable:535 compassion:330 compassionate:331 compatible:536 compel:537 compensate:538 compensation:539
 competence:540 competent:541 complexity:542 complication:543 compliment:179 comply:544 component:545 compound:299
 comprehend:180 comprehensible:182 comprehension:181 comprise:546 compromise:56 compulsory:547 conceal:34
 concede:548 conceive:549 conception:550 condemn:551 conduct:301`,
 '死神單字L5U12': `hoof:616 hormone:617 hostage:203 hound:618 hurl:619 hymn:620 illusion:621 immense:77
 impetus:622 implement:623 implication:624 impulsive:625 inborn:626 incense:627 incentive:628 incorporate:629
 indifferent:147 indigenous:630 indispensable:631 indulge:68 indulgence:632 infect:633 infinite:39 inherent:634
 initiate:635 initiative:636 inquire:637 inquiry:638 insane:639 insecure:640 insider:641 insight:642
 institute:291 institution:292`,
 '死神單字L5U13': `intact:643 integrate:644 integrity:645 intensify:646 intent:112 interference:647 interval:648 intervention:649
 inward:650 inwards:651 irony:652 jack:653 jaywalk:654 jeer:655 jug:340 jury:656 juvenile:139
 lame:657 landlord:205 lasting:658 lava:659 lawsuit:263 league:660 legible:661 legislation:662
 legislative:663 legislature:664 legitimate:665 lest:666 lifespan:667 likelihood:87 likewise:668 lime:669
 livelihood:670 locomotive:671 locust:672`,
 '死神單字L5U14': `lodging:673 loft:674 loom:675 lounge:676 lumber:677 maintenance:678 manifest:343 manifestation:679 manipulate:680
 mansion:209 marshal:681 mash:682 massacre:683 mattress:684 mayonnaise:685 meantime:344 measles:686 mechanics:687
 mechanism:688 meddle:689 medication:690 menace:691 mentor:692 merge:693 metaphor:694 metropolitan:695 midst:345
 migration:696 mileage:697 miniature:21 minimize:20 mint:347 misconduct:698 miser:699 missionary:700 mock:111
 mode:701`,
 '死神單字L5U15': `mold:702 molecule:126 monopoly:703 morality:704 mortgage:705 moss:706 mount:707 mumble:348 municipal:708
 mustard:267 mutter:709 mutton:710 narrative:711 nasty:210 navigator:712 neutral:713 nibble:714 nightingale:715
 nobility:716 nominate:127 nomination:128 nominee:129 nonetheless:717 nonverbal:718 nonviolent:719 norm:720 notably:721
 noteworthy:722 noticeable:105 notify:132 notion:723 novelty:724 nutrient:725 nutrition:726 oar:727 oblong:728
 obscure:729 observer:730 odds:59`,
 '死神單字L5U16': `offering:731 opponent:732 opposition:733 optical:734 optimism:22 optimist:24 orchard:350 organism:735
 originality:736 ostrich:737 outdo:738 outfit:739 outlet:740 output:741 outsider:136 outwards:742 overall:743
 overhead:744 oversleep:745 overtake:746 overturn:747 overwhelm:268 overwhelming:269 pacific:748 pane:749
 paradoxically:750 parallel:290 parlor:751 particle:752 partly:753 passerby:754 pastry:271 patch:755 patent:756
 pathetic:757 patrol:758 patron:55 pawn:759 pawnshop:760 peasant:32 peck:761 pedal:762 peddler:763 pedestrian:764`,
 '死神單字L5U17': `peg:765 pension:766 perceive:767 perception:768 periodic:769 periodical:770 persist:771 personnel:772 perspective:773 pessimism:212 pessimist:213 petty:774 phase:775 pickup:776 pier:351 pilgrimage:777 pillar:272 pipeline:778 pirate:779 piss:780 pistol:781 piston:782 pitcher:783 plea:784 plead:785 pledge:352 pluck:786 plunge:787 plural:788 poetic:789 porch:790 postgraduate:791 practitioner:792 preacher:793 precaution:30 preference:50 prejudice:794 preliminary:795 premature:796 premier:797 premium:798 prescribe:799 prescription:800 presidency:801 presidential:802`,
 '死神單字L5U18': `presume:803 pretentious:804 prevail:805 prevailing:806 prick:807 proclaim:808 prodigy:809 profile:102 profound:810 progressive:811 projection:812 prolong:356 prone:813 prop:814 propaganda:815 prophecy:358 prophet:357 proportion:816 prosecution:817 prospect:818 province:819 provision:820 provoke:821 prudent:822 prune:823 psalm:824 pulse:214 punctuation:825 pyramid:359 quack:826 qualify:827 quest:73 questionnaire:828 quiver:89 racism:829 rack:275 radiation:830 radical:831 ragged:360 raid:832 rail:833 rally:276 ranch:834 rancher:835`,
 '死神單字L5U19': `rascal:836 ratio:837 rational:838 rattle:362 realism:839 realm:840 rear:289 rebellion:841 recession:842 recipient:843 recite:844 recollect:845 recruit:846 reel:847 refrain:848 refuge:215 regardless:849 regime:850 rehearsal:851 rein:852 reinforce:853 removal:854 render:855 rental:856 repay:277 reproduction:857 resemblance:858 reservoir:859 residence:860 resident:861 residential:862 resort:75 resume:863 retail:864 revenue:865 reverse:866 rhetoric:867 rib:144 ridge:868 ridicule:43 ridiculous:42 righteous:869 rigid:870 rim:364`
};
const addedLessonWords=Object.fromEntries(Object.entries(addedLessonImports).map(([lesson,source])=>[
 lesson,source.trim().split(/\s+/).map(pair=>{const [english,number]=pair.split(':');return {english,id:`w_${number.padStart(6,'0')}`};})
]));
test('expanded catalog retains all 892 historical identity mappings and frozen backups',()=>{assert.deepEqual(validateCatalogFiles(),{words:870,memberships:1027,aliases:17,legacyIds:446,mappedIds:892,lessonFiles:9,frozenFiles:14});});
test('U2 imports 32 spellings with shared identities and retains all existing course memberships',()=>{
 const words=require('../data/words.json'), before=require('../migration/schema-v5-catalog.json');
 const shared={antique:'w_000157',applause:'w_000081',apt:'w_000060',asset:'w_000108',attendance:'w_000148',ballot:'w_000142',barren:'w_000322',batch:'w_000323',behalf:'w_000017'};
 const newNames=['analyst','anonymous','antarctic','appliance','arctic','armor','arouse','array','arrogant','artery','articulate','artifact','assert','attic','attorney','attribute','auction','authorize','autonomy','availability','bandit','barefoot','bazaar'];
 const u2=words.filter(w=>w.lessonIds.includes('死神單字Lv5U2'));
 assert.deepEqual(u2.map(w=>w.english).sort(),[...Object.keys(shared),...newNames].sort());
 for(const old of before){
  const word=words.find(w=>w.id===old.id);assert.equal(word.english,old.english);
  const addedLessons=Object.entries(addedLessonWords).filter(([,expected])=>expected.some(w=>w.english===old.english)).map(([lesson])=>lesson);
  const photo10=new Set(['extinct','fascinate','fatigue','flip','fluency','format','foul','gasp']);
  const photo11=new Set(['glare','gorgeous','grant','gravity','grim','grip','gut','haul','herb','herbal']);
  const photoLessons=[...(photo10.has(old.english)?['死神單字L5U10']:[]),...(photo11.has(old.english)?['死神單字L5U11']:[])];
  assert.deepEqual(word.lessonIds,[...old.lessonIds,...(Object.hasOwn(shared,old.english)?['死神單字Lv5U2']:[]),...addedLessons,...photoLessons]);
  assert.equal(word.isWrong,old.isWrong);
 }
 for(const [english,id] of Object.entries(shared))assert.equal(u2.find(w=>w.english===english).id,id);
 newNames.forEach((english,index)=>assert.equal(u2.find(w=>w.english===english).id,`w_${String(430+index).padStart(6,'0')}`));
 assert.equal(words.filter(w=>w.lessonIds.includes('死神單字Lv5 a')).length,40);
 assert.deepEqual(u2.find(w=>w.english==='batch').meanings,[...M('一批；一組',['noun']),...M('分批')]);
 assert.deepEqual(u2.find(w=>w.english==='auction').meanings,M('拍賣',['noun','verb']));
 assert.deepEqual(u2.find(w=>w.english==='arctic').meanings,[...M('北極',['noun']),...M('北極的',['adjective'])]);
 assert.deepEqual(u2.find(w=>w.english==='antarctic').meanings,[...M('南極',['noun']),...M('南極的',['adjective'])]);
});
test('reviewed lessons import every spelling exactly once with stable shared and new identities',()=>{
 const words=require('../data/words.json');
 const counts={'死神單字Lv5U3':44,'死神單字Lv5U4':50,'死神單字Lv5U5':50,'死神單字L5U12':34,'死神單字L5U13':36,'死神單字L5U14':37,'死神單字L5U15':39,'死神單字L5U16':44,'死神單字L5U17':45,'死神單字L5U18':44,'死神單字L5U19':44};
 assert.deepEqual(Object.keys(addedLessonWords),Object.keys(counts));
 for(const [lesson,expected] of Object.entries(addedLessonWords)){
  const imported=words.filter(w=>w.lessonIds.includes(lesson));
  assert.equal(expected.length,counts[lesson],`${lesson} reviewed source count`);
  assert.equal(new Set(expected.map(w=>w.english)).size,expected.length,`${lesson} unique source spellings`);
  assert.deepEqual(imported.map(w=>w.english).sort(),expected.map(w=>w.english).sort(),`${lesson} complete spellings`);
  for(const entry of expected){
   const matches=words.filter(w=>w.english.toLowerCase()===entry.english);
   assert.equal(matches.length,1,`${entry.english} has one public entity across courses`);
   assert.equal(matches[0].id,entry.id,`${entry.english} retains its assigned identity`);
   assert.equal(matches[0].isWrong,false);
  }
 }
});
test('L5U12 and L5U13 preserve reviewed Chinese definitions and parts of speech',()=>{
 const words=require('../data/words.json');
 const reviewed={
  indispensable:M('不可或缺的',['adjective']),
  immense:M('無限的；巨大的；極好的',['adjective']),
  institute:[...M('研究機構；機構；學院',['noun']),...M('制定；展開')],
  institution:M('制定；公益機構；機構',['noun']),
  intent:[...M('目的；意圖',['noun']),...M('一心一意想要...；專注的',['adjective'])],
  inwards:M('內在地；內向地；向內地',['adverb']),
  jug:M('罐；壺',['noun']),
  locomotive:[...M('火車頭',['noun']),...M('運動的；有運動能力的',['adjective'])],
  interference:M('阻礙；干預',['noun'])
 };
 for(const [english,meanings] of Object.entries(reviewed)){
  assert.deepEqual(words.find(w=>w.english===english).meanings,meanings,english);
 }
});
test('L5U14 and L5U15 preserve reviewer-confirmed loom and mutton and existing meanings',()=>{
 const words=require('../data/words.json');
 const find=english=>words.find(w=>w.english===english);
 assert.deepEqual(find('loom').meanings,[{partOfSpeech:'noun',definitions:['織布機']},{partOfSpeech:'verb',definitions:['逼近','若隱若現']}]);
 assert.deepEqual(find('mutton').meanings,[{partOfSpeech:'noun',definitions:['羊肉']}]);
 assert.equal(find('loom').id,'w_000675');
 assert.equal(find('mutton').id,'w_000710');
 // The frozen v5 catalog and original lesson already contain 嘀咕 as a verb;
 // later imports must preserve it alongside their added definitions.
 assert.deepEqual(find('mumble').meanings,[{partOfSpeech:'noun',definitions:['嘀咕']},{partOfSpeech:'verb',definitions:['嘀咕','含糊地說','咕噥']}]);
 assert.deepEqual(find('mansion').meanings,[{partOfSpeech:'noun',definitions:['大廈','官邸','豪宅']}]);
 assert.deepEqual(find('odds').meanings,[{partOfSpeech:'noun',definitions:['可能性','機率','賠率']}]);
 assert.deepEqual(find('mock').lessonIds,['晟景Lv5U8','死神單字L5U14']);
 assert.equal(words.filter(w=>w.lessonIds.includes('死神單字L5U14')).length,37);
 assert.equal(words.filter(w=>w.lessonIds.includes('死神單字L5U15')).length,39);
});
test('L5U16 reuses ten identities and appends confirmed meanings without replacing prior definitions or memberships',()=>{
 const words=require('../data/words.json'),lesson='死神單字L5U16';
 const shared={
  optimism:['w_000022','晟景Lv5U6',M('樂觀；樂觀主義',['noun'])],
  optimist:['w_000024','晟景Lv5U6',M('樂觀主義者',['noun'])],
  orchard:['w_000350','晟景Lv5U12',M('果園',['noun'])],
  outsider:['w_000136','晟景Lv5U8',M('局外人',['noun'])],
  overwhelm:['w_000268','晟景Lv5U11',M('壓倒；使...震撼；淹沒；制服；征服；擊敗；充溢')],
  overwhelming:['w_000269','晟景Lv5U11',M('壓倒性的；難以抵擋的；難以抗拒的',['adjective'])],
  parallel:['w_000290','晟景Lv5U11',[
   ...M('相似；比較',['noun']),...M('與...平行；與...類似；與...匹敵；與...相當'),...M('平行的；同樣的；類似的',['adjective'])
  ]],
  pastry:['w_000271','晟景Lv5U11',M('糕點',['noun'])],
  patron:['w_000055','晟景Lv5U6',M('贊助人；老主顧；顧客；贊助者',['noun'])],
  peasant:['w_000032','晟景Lv5U6',M('小型自耕農；農民',['noun'])]
 };
 const imported=words.filter(w=>w.lessonIds.includes(lesson));
 assert.equal(Object.keys(shared).length,10);
 for(const [english,[id,previousLesson,meanings]] of Object.entries(shared)){
  const word=imported.find(w=>w.english===english);
  assert.deepEqual(word,{id,english,meanings,lessonIds:[previousLesson,lesson],isWrong:false},english);
 }
 const newWords=imported.filter(w=>!Object.hasOwn(shared,w.english));
 assert.equal(newWords.length,34);
 assert.deepEqual(newWords.map(w=>w.id).sort(),Array.from({length:34},(_,i)=>`w_${String(731+i).padStart(6,'0')}`));
 for(const word of newWords)assert.deepEqual(word.lessonIds,[lesson],`${word.english} belongs only to its imported lesson`);
});
test('L5U16 applies the three approved corrections and preserves pacific exactly as requested',()=>{
 const words=require('../data/words.json'),find=english=>words.find(w=>w.english===english);
 assert.equal(words.some(w=>w.english.toLowerCase()==='peasent'),false,'The corrected spelling must reuse peasant, not create a typo entity');
 assert.equal(find('peasant').id,'w_000032');
 assert.deepEqual(find('peasant').meanings,M('小型自耕農；農民',['noun']));
 assert.deepEqual(find('ostrich').meanings,M('鴕鳥；逃避現實者',['noun']));
 assert.deepEqual(find('pedal').meanings,[...M('踏板',['noun']),...M('騎自行車')]);
 const pacific=words.filter(w=>w.english.toLowerCase()==='pacific');
 assert.equal(pacific.length,1,'Capitalization must not create a second public identity');
 assert.deepEqual(pacific[0],{
  id:'w_000748',english:'pacific',
  meanings:[...M('太平洋',['noun']),...M('和平的；溫和的',['adjective'])],
  lessonIds:['死神單字L5U16'],isWrong:false
 });
});

test('L5U17 and L5U18 use approved spellings/meanings and preserve 18 shared word IDs',()=>{
 const all=require('../data/words.json'),get=english=>all.find(w=>w.english===english);
 const known={pessimism:'w_000212',pessimist:'w_000213',pier:'w_000351',pillar:'w_000272',pledge:'w_000352',precaution:'w_000030',preference:'w_000050',profile:'w_000102',prolong:'w_000356',prophecy:'w_000358',prophet:'w_000357',pulse:'w_000214',pyramid:'w_000359',quest:'w_000073',quiver:'w_000089',rack:'w_000275',ragged:'w_000360',rally:'w_000276'};
 assert.equal(Object.keys(known).length,18);
 for(const [english,id] of Object.entries(known)){
  const word=get(english);assert.equal(word.id,id,english);
  assert.ok(word.lessonIds.length>=2,english+' preserves previous lessons');
 }
 assert.equal(all.filter(w=>w.lessonIds.includes('死神單字L5U17')).length,45);
 assert.equal(all.filter(w=>w.lessonIds.includes('死神單字L5U18')).length,44);
 assert.equal(all.filter(w=>Number(w.id.slice(2))>=765&&Number(w.id.slice(2))<=835).length,71);
 assert.equal(get('rack').id,'w_000275');
 assert.ok(!get('racked'));
 assert.deepEqual(get('peg').meanings,[{partOfSpeech:'noun',definitions:['木釘','小掛勾']}]);
 assert.deepEqual(get('preacher').meanings,[{partOfSpeech:'noun',definitions:['傳教者']}]);
 assert.deepEqual(get('plead').meanings,[{partOfSpeech:'verb',definitions:['懇求','辯護']}]);
 assert.deepEqual(get('prejudice').meanings,[{partOfSpeech:'noun',definitions:['偏見']},{partOfSpeech:'verb',definitions:['使……有偏見']}]);
 assert.deepEqual(get('preliminary').meanings,[{partOfSpeech:'noun',definitions:['初步行動']},{partOfSpeech:'adjective',definitions:['初步的']}]);
 assert.deepEqual(get('presume').meanings,[{partOfSpeech:'verb',definitions:['假設','冒昧地做……']}]);
 assert.deepEqual(get('rack').meanings,[{partOfSpeech:'noun',definitions:['架子']},{partOfSpeech:'verb',definitions:['折磨','使...痛苦']}]);
});

test('each imported unit keeps noun and verb definitions in separate groups',()=>{
 const words=require('../data/words.json');
 const examples=[
  ['bias',[...M('偏見',['noun']),...M('偏心')]],
  ['carp',[...M('鯉魚',['noun']),...M('挑剔；吹毛求疵')]],
  ['combat',[...M('戰鬥',['noun']),...M('打擊')]]
 ];
 for(const [english,meanings] of examples)assert.deepEqual(words.find(w=>w.english===english).meanings,meanings,english);
});
test('communal and commune remain distinct words with their own meanings and parts of speech',()=>{
 const words=require('../data/words.json');
 const communal=words.find(w=>w.english==='communal'),commune=words.find(w=>w.english==='commune');
 assert.notEqual(communal.id,commune.id);
 assert.deepEqual(communal.meanings,M('公共的；共有的；集體的；公用的',['adjective']));
 assert.deepEqual(commune.meanings,[...M('公社；群居團體',['noun']),...M('親密交談；交流；接觸；交融')]);
 assert.ok(communal.lessonIds.includes('死神單字Lv5U5'));
 assert.ok(commune.lessonIds.includes('死神單字Lv5U5'));
});
test('registered public lessons exist before import and a renamed title retains its identity',()=>{
 assert.deepEqual(data.getPublicLessonIds([]),['死神單字Lv5 a','死神單字Lv5U2','死神單字Lv5U3','死神單字Lv5U4','死神單字Lv5U5','死神單字L5U10','死神單字L5U11','死神單字L5U12','死神單字L5U13','死神單字L5U14','死神單字L5U15','死神單字L5U16','死神單字L5U17','死神單字L5U18','死神單字L5U19']);
 assert.equal(data.getPublicLessonName('死神單字Lv5 a'),'死神單字Lv5U1');
 assert.equal(data.getPublicLessonName('死神單字L5U13'),'死神單字Lv5U13');
 assert.equal(data.getPublicLessonName('死神單字L5U14'),'死神單字Lv5U14');
 assert.equal(data.getPublicLessonName('死神單字L5U15'),'死神單字Lv5U15');
 assert.equal(data.getPublicLessonName('死神單字L5U16'),'死神單字Lv5U16');
 assert.equal(data.getPublicLessonName('死神單字L5U17'),'死神單字Lv5U17');
 assert.equal(data.getPublicLessonName('死神單字L5U18'),'死神單字Lv5U18');
 assert.equal(data.getPublicLessonName('死神單字L5U19'),'死神單字Lv5U19');
 assert.equal(data.getPublicLessonName('死神單字L5U6'),'死神單字Lv5U6');
 assert.equal(data.getPublicLessonName('晟景Lv5U6'),'晟景Lv5U6');
 assert.equal(data.getPublicLessonName('constructor'),'constructor');
 const ids=data.getPublicLessonIds([{lessonIds:['死神單字Lv5 a','晟景Lv5U6']}]);ids.push('rogue');
 assert.deepEqual(data.getPublicLessonIds([]),['死神單字Lv5 a','死神單字Lv5U2','死神單字Lv5U3','死神單字Lv5U4','死神單字Lv5U5','死神單字L5U10','死神單字L5U11','死神單字L5U12','死神單字L5U13','死神單字L5U14','死神單字L5U15','死神單字L5U16','死神單字L5U17','死神單字L5U18','死神單字L5U19']);
});
test('series group existing lesson identities and legacy named private folders, separately from word membership', () => {
 const death = 'series:shishen-lv5', sheng = 'series:shengjing-lv5';
 assert.deepEqual(data.PUBLIC_SERIES, { [sheng]: '晟景Lv5', [death]: '死神單字Lv5' });
 const words = require('../data/words.json');
 const lessonIds = data.getPublicLessonIds(words);
 const names = { 'folder:f6': '死神單字L5U6', 'folder:f7': '死神單字Lv5U7', 'folder:f8': '晟景Lv5U8', 'folder:f9': '自選單字' };
 const visible = [death, sheng, ...lessonIds.map(id => 'lesson:' + id), ...Object.keys(names)];
 const parents = data.getFolderParents(visible, {}, key => names[key]);
 for (const id of lessonIds) assert.equal(parents['lesson:' + id], id.startsWith('死神單字') ? death : sheng, id);
 assert.deepEqual([parents[death], parents[sheng], ...Object.keys(names).map(key => parents[key])], ['', '', death, death, sheng, '']);
});
test('personal moves survive reload, preserve explicit root, and skip unavailable ancestor folders', () => {
 const series = 'series:shishen-lv5', lesson = 'lesson:死神單字L5U13', hiddenLesson = 'lesson:死神單字L5U12';
 const inner = 'folder:inner', outer = 'folder:outer', missing = 'folder:gone';
 const visible = [series, lesson, inner, outer], a = model(), b = model();
 a.setSettings({ folderParents: { [lesson]: '', [inner]: missing, [missing]: outer, [outer]: hiddenLesson } });
 const saved = model(a.exportState()).getSettings().folderParents;
 assert.deepEqual(data.getFolderParents(visible, saved), { [series]: '', [lesson]: '', [inner]: outer, [outer]: series });
 assert.equal(data.getFolderParents(visible, b.getSettings().folderParents)[lesson], series);
 assert.equal(data.getFolderParents(visible, { [lesson]: missing })[lesson], '');
});
test('hierarchy rejects moves under descendants and recovers an acyclic tree from malformed settings', () => {
 const a = 'folder:a', b = 'folder:b', child = 'folder:child', system = '待複習';
 const visible = [child, b, a, system];
 const cyclic = data.getFolderParents(visible, { [a]: b, [b]: a, [child]: a, [system]: b });
 assert.deepEqual(cyclic, { [child]: a, [b]: '', [a]: '', [system]: '' });
 assert.equal(data.canMoveFolder(a, child, cyclic), false);
 assert.equal(data.canMoveFolder(a, a, cyclic), false);
 assert.equal(data.canMoveFolder(child, 'folder:missing', cyclic), false);
 assert.equal(data.canMoveFolder(child, system, cyclic), false);
 assert.equal(data.canMoveFolder(system, a, cyclic), false);
 assert.equal(data.canMoveFolder(a, b, cyclic), true);
 assert.equal(data.canMoveFolder(child, '', cyclic), true);
 const hiddenCycle = { [a]: 'folder:gone', 'folder:gone': 'folder:missing', 'folder:missing': 'folder:gone' };
 assert.equal(data.getFolderParents(visible, hiddenCycle)[a], '');
});
test('opaque identity survives English, grouped meanings and lesson edits',()=>{const m=model();m.updateWordOverride('w_000001',{english:'changed',meanings:M('個人')});m.setWordLessons('w_000001',['U8']);assert.equal(m.getEffectiveWord('w_000001').id,'w_000001');assert.equal(data.normalizeCatalog([{...catalog()[0],english:'other',lessonIds:[]}])[0].id,'w_000001');assert.throws(()=>data.normalizeCatalog([{...catalog()[0],id:'U6::penetrate'}]),/ID/);});
test('canonical catalog forbids duplicate case-insensitive English and standalone meaning/POS',()=>{assert.throws(()=>data.normalizeCatalog([...catalog(),{...catalog()[0],id:'w_000003',english:'PENETRATE'}]),/Duplicate/);assert.throws(()=>data.normalizeCatalog([...catalog(),catalog()[0]]),/Duplicate/);for(const field of ['meaning','partOfSpeech','tags','folderId','folderIds','source','defaultId'])assert.throws(()=>data.normalizeCatalog([{...catalog()[0],[field]:[]}]),/Unknown/);});
test('noun and verb have separate definitions inside one word entity',()=>{const m=model(),w=m.getEffectiveWord('w_000002');assert.equal(m.deriveEffectiveWords().length,2);assert.deepEqual(w.meanings,[...M('紀錄',['noun']),...M('記錄；錄製')]);assert.equal(Object.hasOwn(w,'partOfSpeech'),false);assert.equal(Object.hasOwn(w,'meaning'),false);});
test('group validation rejects duplicates and malformed definitions; normalizes order without sharing references',()=>{assert.throws(()=>data.normalizeMeanings([...M('一'),...M('二')]),/Duplicate/);assert.throws(()=>data.normalizeMeanings([{partOfSpeech:'noun',definitions:'錯誤'}]),/array/);assert.throws(()=>data.normalizeMeanings([{partOfSpeech:'invalid',definitions:[]}]),/Unknown/);assert.deepEqual(data.normalizeMeanings([...M('動'),...M('名',['noun'])]),[...M('名',['noun']),...M('動')]);});
test('A and B personal grouped meanings cannot mutate each other or public catalog',()=>{const base=catalog(),original=JSON.stringify(base),a=data.createUserWordState(base),b=data.createUserWordState(base),visitor=data.createUserWordState(base);a.updateWordOverride('w_000001',{meanings:M('A')});b.updateWordOverride('w_000001',{meanings:M('B')});assert.deepEqual(a.getEffectiveWord('w_000001').meanings,M('A'));assert.deepEqual(b.getEffectiveWord('w_000001').meanings,M('B'));assert.deepEqual(visitor.getEffectiveWord('w_000001').meanings,M('穿透；滲透'));a.getEffectiveWord('w_000001').meanings[0].definitions.push('rogue');assert.deepEqual(a.getWordOverride('w_000001').meanings,M('A'));assert.equal(JSON.stringify(base),original);});
test('only grouped differences are stored; restoring equality removes the empty override',()=>{const m=model();m.updateWordOverride('w_000001',{meanings:M('私人')});assert.deepEqual(m.exportState().userOverrides,{w_000001:{meanings:M('私人')}});m.updateWordOverride('w_000001',{meanings:M('穿透；滲透')});assert.deepEqual(m.exportState().userOverrides,{});});
test('empty groups and false are explicit personal values; clearing meanings inherits latest public',()=>{const m=data.createUserWordState([{...catalog()[0],isWrong:true}]);m.updateWordOverride('w_000001',{meanings:[],isWrong:false});m.setPublicCatalog([{...catalog()[0],meanings:M('新版'),isWrong:true}]);assert.deepEqual(m.getEffectiveWord('w_000001').meanings,[]);m.clearWordOverrideField('w_000001','meanings');assert.deepEqual(m.getEffectiveWord('w_000001').meanings,M('新版'));assert.deepEqual(m.getWordOverride('w_000001'),{isWrong:false});});
test('public group updates inherit unless personally overridden and restore follows latest base',()=>{const a=model(),b=model();a.updateWordOverride('w_000001',{meanings:M('custom')});const next=catalog();next[0].meanings=M('v2');a.setPublicCatalog(next);b.setPublicCatalog(next);assert.deepEqual(a.getEffectiveWord('w_000001').meanings,M('custom'));assert.deepEqual(b.getEffectiveWord('w_000001').meanings,M('v2'));a.clearWordOverride('w_000001');assert.deepEqual(a.getEffectiveWord('w_000001').meanings,M('v2'));});
test('unrelated updates preserve explicit meanings even when public catches up',()=>{const m=model({userOverrides:{w_000001:{meanings:M('穿透；滲透'),removedLessonIds:['future']}}});m.updateWordOverride('w_000001',{isWrong:true});m.setWordFolders('w_000001',['f']);assert.deepEqual(m.getWordOverride('w_000001').meanings,M('穿透；滲透'));assert.deepEqual(m.getWordOverride('w_000001').removedLessonIds,['future']);});
test('lesson deltas remain separate from same-named private folders and other accounts',()=>{const a=model({userOverrides:{w_000001:{addedLessonIds:['U8'],removedLessonIds:['U6'],folderIds:['U6']}}});assert.deepEqual(a.getEffectiveWord('w_000001').lessonIds,['U8']);assert.deepEqual(a.getEffectiveWord('w_000001').folderIds,['U6']);assert.deepEqual(model().getEffectiveWord('w_000001').lessonIds,['U6']);a.setWordLessons('w_000001',[]);a.clearLessonChange('w_000001','U6');assert.deepEqual(a.getEffectiveWord('w_000001').lessonIds,['U6']);});
test('dormant lesson removals survive future public changes',()=>{const m=model({userOverrides:{w_000001:{removedLessonIds:['future']}}});m.setWordLessons('w_000001',['U6','extra']);const next=catalog();next[0].lessonIds=['U6','future','new'];m.setPublicCatalog(next);assert.deepEqual(m.getEffectiveWord('w_000001').lessonIds,['U6','new','extra']);});
test('hide/restore retain meanings and custom deletion never deletes public words',()=>{const m=model();m.updateWordOverride('w_000001',{meanings:M('mine')});m.hidePublicWord('w_000001');assert.equal(m.deriveEffectiveWords().length,1);m.restorePublicWord('w_000001');assert.deepEqual(m.getEffectiveWord('w_000001').meanings,M('mine'));m.createCustomWord('c',{english:'custom',meanings:M('mine',['noun'])});m.deleteCustomWord('c');assert.equal(m.deriveEffectiveWords().length,2);assert.throws(()=>m.deleteCustomWord('w_000001'),/Reserved/);});
test('new and renamed English cannot collide including hidden words',()=>{const m=model();m.hidePublicWord('w_000001');assert.throws(()=>m.createCustomWord('c',{english:'PENETRATE'}),/Duplicate/);m.createCustomWord('c',{english:'mine'});assert.throws(()=>m.updateCustomWord('c',{english:'Record'}),/Duplicate/);assert.throws(()=>m.updateWordOverride('w_000002',{english:'Penetrate'}),/Duplicate/);assert.throws(()=>model({customWords:{c:{english:'record'}}}),/Duplicate/);});
test('folder rename keeps ID; delete removes only private membership including hidden words',()=>{const m=model();m.setFolder('f',{name:'U6'});m.setWordFolders('w_000001',['f']);m.setFolder('f',{name:'new'});assert.deepEqual(m.getEffectiveWord('w_000001').folderIds,['f']);m.hidePublicWord('w_000001');m.deleteFolder('f');assert.deepEqual(m.getEffectiveWord('w_000001').folderIds,[]);assert.deepEqual(m.getEffectiveWord('w_000001').lessonIds,['U6']);});
test('reset clears all private state and canonical APIs reject old or prototype fields',()=>{const m=model();m.updateWordOverride('w_000001',{meanings:M('mine')});m.hidePublicWord('w_000001');m.setFolder('f',{name:'mine'});m.createCustomWord('c',{english:'custom'});m.setSettings({bgmEnabled:false});m.reset();assert.deepEqual(m.exportState(),{userOverrides:{},customWords:{},hiddenWordIds:[],userFolders:{},settings:{}});for(const key of ['meaning','partOfSpeech','tags','folderId','defaultId','lessonIds'])assert.throws(()=>m.updateWordOverride('w_000001',{[key]:[]}));assert.throws(()=>m.setSettings(JSON.parse('{"__proto__":{"bad":true}}')),/Unsafe/);});


test('photo imports L5U10 and L5U11 retain complete spellings, grouped POS, and unique identities',()=>{
 const words=require('../data/words.json');
 const expected={
  "死神單字L5U10":["explicit","exploit","extension","extensive","exterior","external","extinct","fabric","fabulous","facilitate","facility","faculty","fad","fascinate","fatigue","federation","fiber","fiddle","fiscal","flap","fleet","flick","flip","fluency","foil","forgetful","format","forum","foul","fraction","fragment","fraud","freight","frontier","fussy","galaxy","gasp","gathering","generate","generator"],
  "死神單字L5U11":["genetic","genetics","glare","glee","gleeful","glisten","gloomy","gnaw","gobble","gorge","gorgeous","grant","graphic","gravity","grieve","grill","grim","grip","gross","grove","gulp","gust","gut","gypsy","habitat","hairdo","handicapped","hardy","haul","hazard","heavenly","heed","heir","heiress","hence","herald","herb","herbal","hermit","hiss","honk","hood"]
 };
 const assigned=new Set();
 for(const [lesson,names] of Object.entries(expected)){
  const selected=words.filter(w=>w.lessonIds.includes(lesson));
  assert.equal(selected.length,names.length,`${lesson} count`);
  assert.deepEqual(selected.map(w=>w.english).sort(),[...names].sort(),`${lesson} exact spellings`);
  for(const english of names){
   const matches=words.filter(w=>w.english.toLowerCase()===english);
   assert.equal(matches.length,1,`${english} has a single identity across lessons`);
   assert.equal(matches[0].isWrong,false);
   assigned.add(matches[0].id);
  }
 }
 assert.equal(assigned.size,82);
 assert.equal(words.length,870);
 assert.equal(words.reduce((sum,w)=>sum+w.lessonIds.length,0),1027);
 assert.deepEqual(words.find(w=>w.english==='extension').meanings,[{partOfSpeech:'noun',definitions:['延期','延長','擴大']}]);
 assert.ok(words.find(w=>w.english==='glisten').meanings.some(g=>g.partOfSpeech==='verb'&&g.definitions.includes('發光')));
 for(const english of ['extinct','fascinate','fatigue','flip','fluency','format','foul','gasp','glare','gorgeous','grant','gravity','grim','grip','gut','haul','herb','herbal']){
  assert.equal(words.filter(w=>w.english===english).length,1,`${english} preserves existing ID`);
 }
});


test('L5U19 imports 44 reviewed spellings, preserves nine existing IDs and confirmed meanings',()=>{
 const all=require('../data/words.json'),get=english=>all.find(w=>w.english===english);
 const imported=all.filter(w=>w.lessonIds.includes('死神單字L5U19'));
 assert.equal(imported.length,44);
 const historical=[["rattle","w_000362",["晟景Lv5U12"],[{"partOfSpeech":"noun","definitions":["嘎嘎作響的玩具"]},{"partOfSpeech":"verb","definitions":["發出嘎嘎聲","喋喋不休"]}]],["rear","w_000289",["晟景Lv5U11"],[{"partOfSpeech":"noun","definitions":["後面"]},{"partOfSpeech":"verb","definitions":["養育","飼養"]},{"partOfSpeech":"adjective","definitions":["在後面的"]}]],["refuge","w_000215",["晟景Lv5U10"],[{"partOfSpeech":"noun","definitions":["避難","避難所"]}]],["repay","w_000277",["晟景Lv5U11"],[{"partOfSpeech":"verb","definitions":["償還","報答"]}]],["resort","w_000075",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["訴求","勝地"]},{"partOfSpeech":"verb","definitions":["訴諸於"]}]],["rib","w_000144",["晟景Lv5U8"],[{"partOfSpeech":"noun","definitions":["肋骨"]}]],["ridicule","w_000043",["晟景Lv5U6"],[{"partOfSpeech":"noun","definitions":["嘲笑"]},{"partOfSpeech":"verb","definitions":["嘲笑"]}]],["ridiculous","w_000042",["晟景Lv5U6"],[{"partOfSpeech":"adjective","definitions":["荒謬的"]}]],["rim","w_000364",["晟景Lv5U12"],[{"partOfSpeech":"noun","definitions":["邊緣"]},{"partOfSpeech":"verb","definitions":["環繞"]}]]];
 for(const [english,id,lessons,meanings] of historical){
  const word=get(english);assert.equal(word.id,id,english);assert.deepEqual(word.lessonIds,[...lessons,'死神單字L5U19']);
  for(const group of meanings)assert.deepEqual(word.meanings.find(m=>m.partOfSpeech===group.partOfSpeech).definitions.slice(0,group.definitions.length),group.definitions);
 }
 const fresh=imported.filter(w=>Number(w.id.slice(2))>=836&&Number(w.id.slice(2))<=870);
 assert.equal(fresh.length,35);
 for(const w of fresh)assert.deepEqual(w.lessonIds,['死神單字L5U19']);
 for(const [english,meanings] of [["rattle",[{"partOfSpeech":"noun","definitions":["嘎嘎作響的玩具","咯咯聲"]},{"partOfSpeech":"verb","definitions":["發出嘎嘎聲","喋喋不休","嘎嘎作響"]}]],["recite",[{"partOfSpeech":"verb","definitions":["朗誦"]}]],["recruit",[{"partOfSpeech":"noun","definitions":["新成員"]},{"partOfSpeech":"verb","definitions":["招募"]}]],["refrain",[{"partOfSpeech":"verb","definitions":["忍耐","抑制"]}]],["reverse",[{"partOfSpeech":"noun","definitions":["相反","反轉"]},{"partOfSpeech":"verb","definitions":["反轉","推翻"]},{"partOfSpeech":"adjective","definitions":["顛倒的"]}]],["rim",[{"partOfSpeech":"noun","definitions":["邊緣"]},{"partOfSpeech":"verb","definitions":["環繞","裝飾邊於"]}]]])assert.deepEqual(get(english).meanings,meanings,english);
});
