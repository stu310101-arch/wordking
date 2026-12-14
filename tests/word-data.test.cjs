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
 '死神單字L5U19': `rascal:836 ratio:837 rational:838 rattle:362 realism:839 realm:840 rear:289 rebellion:841 recession:842 recipient:843 recite:844 recollect:845 recruit:846 reel:847 refrain:848 refuge:215 regardless:849 regime:850 rehearsal:851 rein:852 reinforce:853 removal:854 render:855 rental:856 repay:277 reproduction:857 resemblance:858 reservoir:859 residence:860 resident:861 residential:862 resort:75 resume:863 retail:864 revenue:865 reverse:866 rhetoric:867 rib:144 ridge:868 ridicule:43 ridiculous:42 righteous:869 rigid:870 rim:364`,
 '死神單字L5U20': `riot:871 rip:365 ritual:872 rival:218 robin:873 rod:278 rumble:874 rustle:875 saddle:82 saint:876 salmon:366 saloon:877 sandal:279 scan:25 scandal:219 scar:878 scenario:879 scent:367 scheme:880 scope:881 scrabble:882 scramble:368 scrap:97 script:883 segment:884 seminar:885 senator:886 sensation:887 sensational:888 sensitivity:889 sentiment:890 sentimental:891 sequence:892 series:893 server:369 session:403 setting:894 shatter:895 shed:896 sheer:897 sheriff:898 shield:370 shiver:88 shortage:899 shove:372 shrewd:900 shrine:901 shrug:902`,
 '死神單字L5U21': `shudder:903 shuttle:904 siege:905 silkworm:906 simmer:907 sinister:908 skeleton:373 skull:374 slam:84 slap:65 slavery:909 slot:910 smash:911 smog:912 snarl:913 snatch:914 sneak:280 sniff:375 snort:915 soak:115 soar:916 sob:917 sober:41 soften:918 sole:18 solely:919 sophisticated:920 sophomore:921 souvenir:922 sovereignty:923 sow:220 spacious:924 specialist:925 specialize:926 specialty:927 specify:928 specimen:929 spectacles:930 spectacular:931 spectator:932 spectrum:933 speculate:934 sperm:935 sphere:936 spine:376 sponge:377`,
 '一字多義': `discharge:937 bearing:938 gravity:197 capacity:939 fashion:940 harbor:941 entertain:942 dismiss:943 subscribe:944 exploit:553 avenue:945 channel:946 administer:947 command:948 contract:949 acute:419 blunt:950 delicate:951 intimate:952 radical:831 provision:820 sanction:953 strain:308 appetite:954 graduate:955 assume:956 remote:957 tentative:958 toll:959 acknowledge:414 flat:1024 stock:974 volume:1025 resource:1026 appeal:1027 strike:1028 ground:1029 note:1030`,
 '死神單字L5U22': `sponsor:960 spouse:961 sprint:962 squad:963 squash:378 squat:379 stability:964 stack:104 stain:305 stake:965 stalk:966 stall:143 stammer:967 stanza:968 startle:48 startling:49 statistical:122 statistics:969 steamer:970 steer:14 stern:971 stew:380 stimulate:972 stimulus:973 stink:381 stock:974 stockholder:975 stoop:976 storage:977 stout:978 straighten:979 straightforward:980 strain:308 strand:382 strap:383 strategic:981 streak:982 striking:983 structural:47 stumble:984 stump:985 sturdy:46 submission:986 submissive:987 submit:988`,
 '死神單字L5U23': `substantially:989 substitute:296 substitution:297 subtle:990 suburban:991 successor:992 suite:993 sulfur:994 superb:995 superstition:221 supervise:11 supervision:13 supervisor:12 supreme:996 surplus:997 susceptible:998 suspend:999 sustain:1000 swap:1001 swirl:1002 symbolic:1003 symptom:1004 tackle:222 tactic:1005 tangle:384 tar:1006 tart:1007 taunt:1008 tavern:1009 tempt:36 temptation:38 terminal:282 terrify:1010 testify:1011 texture:1012 theft:1013 theology:1014 theoretical:1015 therapist:1016 therapy:1017 thereby:1018 thigh:121 thorn:1019 thorny:1020 threshold:1021 thrill:223 thriller:224 thrive:1022 throne:385 throng:1023`
};
const addedLessonWords=Object.fromEntries(Object.entries(addedLessonImports).map(([lesson,source])=>[
 lesson,source.trim().split(/\s+/).map(pair=>{const [english,number]=pair.split(':');return {english,id:`w_${number.padStart(6,'0')}`};})
]));
test('expanded catalog retains all 892 historical identity mappings and frozen backups',()=>{assert.deepEqual(validateCatalogFiles(),{words:1030,memberships:1254,aliases:17,legacyIds:446,mappedIds:892,lessonFiles:9,frozenFiles:14});});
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
  assert.deepEqual(word.lessonIds,[...old.lessonIds,...(Object.hasOwn(shared,old.english)?['死神單字Lv5U2']:[]),...addedLessons.filter(lesson=>!['一字多義','死神單字L5U22','死神單字L5U23'].includes(lesson)),...photoLessons,...addedLessons.filter(lesson=>['一字多義','死神單字L5U22','死神單字L5U23'].includes(lesson) && !(old.english==='acknowledge' && lesson==='一字多義')),...(old.english==='acknowledge'?['一字多義']:[])]);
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
 const counts={'死神單字Lv5U3':44,'死神單字Lv5U4':50,'死神單字Lv5U5':50,'死神單字L5U12':34,'死神單字L5U13':36,'死神單字L5U14':37,'死神單字L5U15':39,'死神單字L5U16':44,'死神單字L5U17':45,'死神單字L5U18':44,'死神單字L5U19':44,'死神單字L5U20':48,'死神單字L5U21':46,'一字多義':38,'死神單字L5U22':45,'死神單字L5U23':50};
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
 assert.deepEqual(data.getPublicLessonIds([]),['死神單字Lv5 a','死神單字Lv5U2','死神單字Lv5U3','死神單字Lv5U4','死神單字Lv5U5','死神單字L5U10','死神單字L5U11','死神單字L5U12','死神單字L5U13','死神單字L5U14','死神單字L5U15','死神單字L5U16','死神單字L5U17','死神單字L5U18','死神單字L5U19','死神單字L5U20','死神單字L5U21','一字多義','死神單字L5U22','死神單字L5U23']);
 assert.equal(data.getPublicLessonName('死神單字Lv5 a'),'死神單字Lv5U1');
 assert.equal(data.getPublicLessonName('死神單字L5U13'),'死神單字Lv5U13');
 assert.equal(data.getPublicLessonName('死神單字L5U14'),'死神單字Lv5U14');
 assert.equal(data.getPublicLessonName('死神單字L5U15'),'死神單字Lv5U15');
 assert.equal(data.getPublicLessonName('死神單字L5U16'),'死神單字Lv5U16');
 assert.equal(data.getPublicLessonName('死神單字L5U17'),'死神單字Lv5U17');
 assert.equal(data.getPublicLessonName('死神單字L5U18'),'死神單字Lv5U18');
 assert.equal(data.getPublicLessonName('死神單字L5U19'),'死神單字Lv5U19');
 assert.equal(data.getPublicLessonName('死神單字L5U20'),'死神單字Lv5U20');
 assert.equal(data.getPublicLessonName('死神單字L5U21'),'死神單字Lv5U21');
 assert.equal(data.getPublicLessonName('一字多義'),'一字多義');
 assert.equal(data.getPublicLessonName('死神單字L5U22'),'死神單字Lv5U22');
 assert.equal(data.getPublicLessonName('死神單字L5U23'),'死神單字Lv5U23');
 assert.equal(data.getPublicLessonName('死神單字L5U6'),'死神單字Lv5U6');
 assert.equal(data.getPublicLessonName('晟景Lv5U6'),'晟景Lv5U6');
 assert.equal(data.getPublicLessonName('constructor'),'constructor');
 const ids=data.getPublicLessonIds([{lessonIds:['死神單字Lv5 a','晟景Lv5U6']}]);ids.push('rogue');
 assert.deepEqual(data.getPublicLessonIds([]),['死神單字Lv5 a','死神單字Lv5U2','死神單字Lv5U3','死神單字Lv5U4','死神單字Lv5U5','死神單字L5U10','死神單字L5U11','死神單字L5U12','死神單字L5U13','死神單字L5U14','死神單字L5U15','死神單字L5U16','死神單字L5U17','死神單字L5U18','死神單字L5U19','死神單字L5U20','死神單字L5U21','一字多義','死神單字L5U22','死神單字L5U23']);
});
test('series group existing lesson identities and legacy named private folders, separately from word membership', () => {
 const death = 'series:shishen-lv5', sheng = 'series:shengjing-lv5';
 assert.deepEqual(data.PUBLIC_SERIES, { [sheng]: '晟景Lv5', [death]: '死神單字Lv5' });
 const words = require('../data/words.json');
 const lessonIds = data.getPublicLessonIds(words);
 const names = { 'folder:f6': '死神單字L5U6', 'folder:f7': '死神單字Lv5U7', 'folder:f8': '晟景Lv5U8', 'folder:f9': '自選單字' };
 const visible = [death, sheng, ...lessonIds.map(id => 'lesson:' + id), ...Object.keys(names)];
 const parents = data.getFolderParents(visible, {}, key => names[key]);
 for (const id of lessonIds) assert.equal(parents['lesson:' + id], id.startsWith('死神單字') ? death : id.startsWith('晟景') ? sheng : '', id);
 assert.equal(parents['lesson:一字多義'], '', 'Polysemy is an independent root folder');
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
 assert.equal(words.length,1030);
 assert.equal(words.reduce((sum,w)=>sum+w.lessonIds.length,0),1254);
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


test('L5U20 and L5U21 import 94 reviewed words, retain 28 shared identities and approved meanings',()=>{
 const all=require('../data/words.json'),get=english=>all.find(w=>w.english===english);
 const original=[["rip","w_000365",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["裂縫"]},{"partOfSpeech":"verb","definitions":["撕開"]}]],["rival","w_000218",["晟景Lv5U10"],[{"partOfSpeech":"noun","definitions":["對手"]},{"partOfSpeech":"verb","definitions":["匹敵","與...競爭"]},{"partOfSpeech":"adjective","definitions":["敵對的","競爭的"]}]],["rod","w_000278",["晟景Lv5U11"],[{"partOfSpeech":"noun","definitions":["棍子","桿子"]}]],["saddle","w_000082",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["馬鞍"]},{"partOfSpeech":"verb","definitions":["為馬上鞍"]}]],["salmon","w_000366",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["鮭魚"]},{"partOfSpeech":"adjective","definitions":["淺橙色的"]}]],["sandal","w_000279",["晟景Lv5U11"],[{"partOfSpeech":"noun","definitions":["涼鞋"]}]],["scan","w_000025",["晟景Lv5U6"],[{"partOfSpeech":"noun","definitions":["掃描","瀏覽"]},{"partOfSpeech":"verb","definitions":["掃描","瀏覽"]}]],["scandal","w_000219",["晟景Lv5U10"],[{"partOfSpeech":"noun","definitions":["醜聞"]}]],["scent","w_000367",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["氣味","線索"]},{"partOfSpeech":"verb","definitions":["聞到"]}]],["scramble","w_000368",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["攀爬","爭奪"]},{"partOfSpeech":"verb","definitions":["攀爬","爭奪","炒"]}]],["scrap","w_000097",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["碎片"]},{"partOfSpeech":"verb","definitions":["廢除","廢棄"]}]],["server","w_000369",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["餐廳服務生","網路伺服器"]}]],["session","w_000403",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["期間"]}]],["shield","w_000370",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["盾"]},{"partOfSpeech":"verb","definitions":["保護"]}]],["shiver","w_000088",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["發抖"]},{"partOfSpeech":"verb","definitions":["發抖"]}]],["shove","w_000372",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["推擠"]},{"partOfSpeech":"verb","definitions":["推擠"]}]],["skeleton","w_000373",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["骷髏","骨架"]}]],["skull","w_000374",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["頭蓋骨"]}]],["slam","w_000084",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["砰然關上"]},{"partOfSpeech":"verb","definitions":["砰然關上"]}]],["slap","w_000065",["晟景Lv5U7"],[{"partOfSpeech":"noun","definitions":["一巴掌","侮辱"]},{"partOfSpeech":"verb","definitions":["搧巴掌"]}]],["sneak","w_000280",["晟景Lv5U11"],[{"partOfSpeech":"noun","definitions":["告密者","鬼祟之人"]},{"partOfSpeech":"verb","definitions":["潛行","鬼祟而行"]}]],["sniff","w_000375",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["吸氣聲","對...嗤之以鼻"]},{"partOfSpeech":"verb","definitions":["吸入","對...嗤之以鼻","探聽"]}]],["soak","w_000115",["晟景Lv5U8"],[{"partOfSpeech":"noun","definitions":["浸泡"]},{"partOfSpeech":"verb","definitions":["浸泡"]}]],["sober","w_000041",["晟景Lv5U6"],[{"partOfSpeech":"verb","definitions":["使清醒"]},{"partOfSpeech":"adjective","definitions":["清醒的","嚴肅的"]}]],["sole","w_000018",["晟景Lv5U6"],[{"partOfSpeech":"noun","definitions":["腳底","鞋底"]},{"partOfSpeech":"adjective","definitions":["唯一的"]}]],["sow","w_000220",["晟景Lv5U10"],[{"partOfSpeech":"verb","definitions":["播種"]}]],["spine","w_000376",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["脊椎骨"]}]],["sponge","w_000377",["晟景Lv5U13"],[{"partOfSpeech":"noun","definitions":["海綿"]}]]];
 const source=[["riot","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["暴動"]},{"partOfSpeech":"verb","definitions":["暴動"]}]],["rip","死神單字L5U20",[{"partOfSpeech":"verb","definitions":["撕"]}]],["ritual","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["儀式","例行公事"]}]],["rival","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["競爭者"]},{"partOfSpeech":"verb","definitions":["與……匹敵"]}]],["robin","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["知更鳥"]}]],["rod","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["竿","桿","棍棒"]}]],["rumble","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["隆隆聲"]},{"partOfSpeech":"verb","definitions":["隆隆響"]}]],["rustle","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["沙沙聲"]},{"partOfSpeech":"verb","definitions":["沙沙作響"]}]],["saddle","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["馬鞍","座墊"]},{"partOfSpeech":"verb","definitions":["裝上馬鞍"]}]],["saint","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["聖人"]}]],["salmon","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["鮭魚"]}]],["saloon","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["酒館"]}]],["sandal","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["涼鞋"]}]],["scan","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["掃描","粗略看"]},{"partOfSpeech":"verb","definitions":["掃描","粗略看"]}]],["scandal","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["醜聞"]}]],["scar","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["傷疤"]},{"partOfSpeech":"verb","definitions":["留疤"]}]],["scenario","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["設想","場景"]}]],["scent","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["香味"]}]],["scheme","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["詭計","方案","計畫"]},{"partOfSpeech":"verb","definitions":["密謀","策畫"]}]],["scope","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["範圍"]}]],["scrabble","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["拼字遊戲"]},{"partOfSpeech":"verb","definitions":["翻找"]}]],["scramble","死神單字L5U20",[{"partOfSpeech":"verb","definitions":["爭奪","倉促做"]}]],["scrap","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["碎屑","廢料"]},{"partOfSpeech":"verb","definitions":["報廢"]}]],["script","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["底稿","劇本","字跡"]}]],["segment","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["部分","段"]},{"partOfSpeech":"verb","definitions":["分割"]}]],["seminar","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["研討會","講座"]}]],["senator","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["參議員"]}]],["sensation","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["感覺","轟動","感動"]}]],["sensational","死神單字L5U20",[{"partOfSpeech":"adjective","definitions":["轟動的","絕妙的","出眾的"]}]],["sensitivity","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["靈敏度","敏感性"]}]],["sentiment","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["意見","觀點","情緒"]}]],["sentimental","死神單字L5U20",[{"partOfSpeech":"adjective","definitions":["多愁善感的","感情用事的","感性的"]}]],["sequence","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["順序","一連串"]}]],["series","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["系列"]}]],["server","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["服務生","伺服器"]}]],["session","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["講習會","開會","一段時間"]}]],["setting","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["環境","位置","背景"]}]],["shatter","死神單字L5U20",[{"partOfSpeech":"verb","definitions":["破滅","打碎","使粉碎"]}]],["shed","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["棚子","小屋"]},{"partOfSpeech":"verb","definitions":["去除","脫落"]}]],["sheer","死神單字L5U20",[{"partOfSpeech":"adjective","definitions":["完全的","純粹的"]}]],["sheriff","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["警長"]}]],["shield","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["盾牌"]},{"partOfSpeech":"verb","definitions":["保護"]}]],["shiver","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["發抖"]},{"partOfSpeech":"verb","definitions":["發抖"]}]],["shortage","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["短缺"]}]],["shove","死神單字L5U20",[{"partOfSpeech":"verb","definitions":["推擠"]}]],["shrewd","死神單字L5U20",[{"partOfSpeech":"adjective","definitions":["精明的"]}]],["shrine","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["聖壇","聖地"]}]],["shrug","死神單字L5U20",[{"partOfSpeech":"noun","definitions":["聳肩"]},{"partOfSpeech":"verb","definitions":["聳肩"]}]],["shudder","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["寒顫","不寒而慄"]}]],["shuttle","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["接駁車","區間車"]},{"partOfSpeech":"verb","definitions":["短程運送"]}]],["siege","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["圍攻"]}]],["silkworm","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["蠶"]}]],["simmer","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["燉","內心充滿某種情緒"]}]],["sinister","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["邪惡的","陰險的"]}]],["skeleton","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["骨骼","骨架"]}]],["skull","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["頭骨"]}]],["slam","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["砰的一聲"]},{"partOfSpeech":"verb","definitions":["猛地關上"]}]],["slap","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["打耳光"]},{"partOfSpeech":"verb","definitions":["打耳光"]}]],["slavery","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["奴隸制"]}]],["slot","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["投幣孔","時段"]}]],["smash","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["轟動的事物"]},{"partOfSpeech":"verb","definitions":["破壞"]}]],["smog","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["不好的霧"]}]],["snarl","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["低吼","咆哮"]}]],["snatch","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["抓住","奪取"]},{"partOfSpeech":"verb","definitions":["抓住","奪取"]}]],["sneak","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["潛行","偷帶","告密"]}]],["sniff","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["聞","吸氣"]},{"partOfSpeech":"verb","definitions":["聞","吸氣"]}]],["snort","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["鼻息"]},{"partOfSpeech":"verb","definitions":["嗤之以鼻"]}]],["soak","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["浸泡"]}]],["soar","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["急升","飛漲","翱翔"]}]],["sob","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["啜泣"]},{"partOfSpeech":"verb","definitions":["啜泣"]}]],["sober","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["清醒的"]}]],["soften","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["軟化","變弱"]}]],["sole","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["單獨的","唯一的"]}]],["solely","死神單字L5U21",[{"partOfSpeech":"adverb","definitions":["唯一地","單獨地","僅有地","只是"]}]],["sophisticated","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["世故的","圓滑的","精密的"]}]],["sophomore","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["二年級生"]}]],["souvenir","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["紀念品"]}]],["sovereignty","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["主權"]}]],["sow","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["播種"]}]],["spacious","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["寬敞的"]}]],["specialist","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["專家"]}]],["specialize","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["專攻"]}]],["specialty","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["專業","特產"]}]],["specify","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["具體說明","明確指出"]}]],["specimen","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["標本","樣本"]}]],["spectacles","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["眼鏡"]}]],["spectacular","死神單字L5U21",[{"partOfSpeech":"adjective","definitions":["壯觀的","極好的"]}]],["spectator","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["觀眾"]}]],["spectrum","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["光譜","範圍"]}]],["speculate","死神單字L5U21",[{"partOfSpeech":"verb","definitions":["猜測","推測"]}]],["sperm","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["精子"]}]],["sphere","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["球體","領域"]}]],["spine","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["脊椎骨"]}]],["sponge","死神單字L5U21",[{"partOfSpeech":"noun","definitions":["海綿"]},{"partOfSpeech":"verb","definitions":["用海綿擦"]}]]];
 for(const [english,id,lessons,meanings] of original){
  const w=get(english);assert.equal(w.id,id,english);
  assert.deepEqual(w.lessonIds,[...lessons,source.find(r=>r[0]===english)[1]]);
  for(const g of meanings)assert.deepEqual(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.slice(0,g.definitions.length),g.definitions);
 }
 for(const [english,lesson,meanings] of source){
  const w=get(english);assert.ok(w.lessonIds.includes(lesson));
  for(const g of meanings)for(const d of g.definitions)assert.ok(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.includes(d),english+': '+d);
 }
 const fresh=all.filter(w=>Number(w.id.slice(2))>=871&&Number(w.id.slice(2))<=936);
 assert.equal(fresh.length,66);assert.equal(original.length,28);
 assert.equal(all.filter(w=>w.lessonIds.includes('死神單字L5U20')).length,48);
 assert.equal(all.filter(w=>w.lessonIds.includes('死神單字L5U21')).length,46);
 for(const [english,meanings] of [["rival",[{"partOfSpeech":"noun","definitions":["對手","競爭者"]},{"partOfSpeech":"verb","definitions":["匹敵","與...競爭","與……匹敵"]},{"partOfSpeech":"adjective","definitions":["敵對的","競爭的"]}]],["sensation",[{"partOfSpeech":"noun","definitions":["感覺","轟動","感動"]}]],["shudder",[{"partOfSpeech":"verb","definitions":["寒顫","不寒而慄"]}]],["simmer",[{"partOfSpeech":"verb","definitions":["燉","內心充滿某種情緒"]}]],["smog",[{"partOfSpeech":"noun","definitions":["不好的霧"]}]],["snort",[{"partOfSpeech":"noun","definitions":["鼻息"]},{"partOfSpeech":"verb","definitions":["嗤之以鼻"]}]],["solely",[{"partOfSpeech":"adverb","definitions":["唯一地","單獨地","僅有地","只是"]}]]])assert.deepEqual(get(english).meanings,meanings,english);
});


test('polysemy folder imports exactly 29 confirmed spellings and preserves six existing identities',()=>{
 const words=require('../data/words.json'),get=english=>words.find(w=>w.english===english);
 const original=[{"id":"w_000197","english":"gravity","meanings":[{"partOfSpeech":"noun","definitions":["地心引力","嚴重性"]}],"lessonIds":["晟景Lv5U9","死神單字L5U11"],"isWrong":false},{"id":"w_000553","english":"exploit","meanings":[{"partOfSpeech":"verb","definitions":["剝削","開發","利用"]}],"lessonIds":["死神單字L5U10"],"isWrong":false},{"id":"w_000419","english":"acute","meanings":[{"partOfSpeech":"adjective","definitions":["敏銳的","急性的","嚴重的"]}],"lessonIds":["死神單字Lv5 a"],"isWrong":false},{"id":"w_000831","english":"radical","meanings":[{"partOfSpeech":"noun","definitions":["激進分子","部首"]},{"partOfSpeech":"adjective","definitions":["激進的","根本性的"]}],"lessonIds":["死神單字L5U18"],"isWrong":false},{"id":"w_000820","english":"provision","meanings":[{"partOfSpeech":"noun","definitions":["準備","供應","條款"]},{"partOfSpeech":"verb","definitions":["向...提供糧食"]}],"lessonIds":["死神單字L5U18"],"isWrong":false},{"id":"w_000308","english":"strain","meanings":[{"partOfSpeech":"noun","definitions":["緊張","負擔","壓力"]},{"partOfSpeech":"verb","definitions":["拉緊","盡全力"]}],"lessonIds":["晟景Lv5U11"],"isWrong":false}];
 const source=[{"english":"discharge","meanings":[{"partOfSpeech":"verb","definitions":["排放","允許出院"]}]},{"english":"bearing","meanings":[{"partOfSpeech":"noun","definitions":["軸承","儀態","方位"]}]},{"english":"gravity","meanings":[{"partOfSpeech":"noun","definitions":["重力","嚴重性"]}]},{"english":"capacity","meanings":[{"partOfSpeech":"noun","definitions":["能力","可容納人數","容量","職位"]}]},{"english":"fashion","meanings":[{"partOfSpeech":"noun","definitions":["時尚","方法"]},{"partOfSpeech":"verb","definitions":["手工製作"]}]},{"english":"harbor","meanings":[{"partOfSpeech":"noun","definitions":["碼頭","港口"]},{"partOfSpeech":"verb","definitions":["懷有","心懷"]}]},{"english":"entertain","meanings":[{"partOfSpeech":"verb","definitions":["娛樂","抱持"]}]},{"english":"dismiss","meanings":[{"partOfSpeech":"verb","definitions":["解雇","駁回"]}]},{"english":"subscribe","meanings":[{"partOfSpeech":"verb","definitions":["訂閱","購股"]}]},{"english":"exploit","meanings":[{"partOfSpeech":"noun","definitions":["壯舉","事蹟"]},{"partOfSpeech":"verb","definitions":["剝削"]}]},{"english":"avenue","meanings":[{"partOfSpeech":"noun","definitions":["大道","方法"]}]},{"english":"channel","meanings":[{"partOfSpeech":"noun","definitions":["頻道","管道"]}]},{"english":"administer","meanings":[{"partOfSpeech":"verb","definitions":["管理","給予","施行"]}]},{"english":"command","meanings":[{"partOfSpeech":"noun","definitions":["命令","精通"]},{"partOfSpeech":"verb","definitions":["命令","精通","俯瞰","眺望"]}]},{"english":"contract","meanings":[{"partOfSpeech":"noun","definitions":["合約"]},{"partOfSpeech":"verb","definitions":["感染"]}]},{"english":"acute","meanings":[{"partOfSpeech":"adjective","definitions":["嚴重的","劇烈的","敏銳的","靈敏的"]}]},{"english":"blunt","meanings":[{"partOfSpeech":"verb","definitions":["使情感減弱"]},{"partOfSpeech":"adjective","definitions":["鈍的","直率的"]}]},{"english":"delicate","meanings":[{"partOfSpeech":"adjective","definitions":["脆弱的","精細的","柔和的"]}]},{"english":"intimate","meanings":[{"partOfSpeech":"noun","definitions":["摯友"]},{"partOfSpeech":"verb","definitions":["暗示"]},{"partOfSpeech":"adjective","definitions":["親密的","對⋯有透徹的了解"]}]},{"english":"radical","meanings":[{"partOfSpeech":"adjective","definitions":["激進的","根本的","徹底的"]}]},{"english":"provision","meanings":[{"partOfSpeech":"noun","definitions":["提供","規定"]},{"partOfSpeech":"verb","definitions":["供給物資"]}]},{"english":"sanction","meanings":[{"partOfSpeech":"noun","definitions":["處罰","制裁"]},{"partOfSpeech":"verb","definitions":["批准","認可"]}]},{"english":"strain","meanings":[{"partOfSpeech":"noun","definitions":["張力","壓力","品種","個性特點","類型"]}]},{"english":"appetite","meanings":[{"partOfSpeech":"noun","definitions":["食慾","慾望"]}]},{"english":"graduate","meanings":[{"partOfSpeech":"noun","definitions":["畢業生"]},{"partOfSpeech":"verb","definitions":["畢業","晉升"]}]},{"english":"assume","meanings":[{"partOfSpeech":"verb","definitions":["假設","冒充","假裝"]}]},{"english":"remote","meanings":[{"partOfSpeech":"adjective","definitions":["遙遠的","微小的"]}]},{"english":"tentative","meanings":[{"partOfSpeech":"adjective","definitions":["試驗性的","試探性的","暫定的"]}]},{"english":"toll","meanings":[{"partOfSpeech":"noun","definitions":["傷亡人數","過路費","長途電話費"]}]}];
 const imported=words.filter(w=>w.lessonIds.includes('一字多義') && source.some(r=>r.english===w.english));
 assert.equal(imported.length,29);
 assert.deepEqual(imported.map(w=>w.english).sort(),source.map(w=>w.english).sort());
 assert.equal(original.length,6);
 for(const old of original){const w=get(old.english);assert.equal(w.id,old.id);assert.deepEqual(w.lessonIds.slice(0,old.lessonIds.length+1),[...old.lessonIds,'一字多義']);assert.equal(w.isWrong,old.isWrong);for(const g of old.meanings)assert.deepEqual(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.slice(0,g.definitions.length),g.definitions);}
 for(const r of source){const w=get(r.english);for(const g of r.meanings)for(const d of g.definitions)assert.ok(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.includes(d),r.english+': '+d);}
 const fresh=imported.filter(w=>Number(w.id.slice(2))>=937);assert.equal(fresh.length,23);assert.deepEqual(fresh.map(w=>w.id).sort(),Array.from({length:23},(_,i)=>'w_'+String(937+i).padStart(6,'0')));
 for(const w of fresh)assert.deepEqual(w.lessonIds,['一字多義']);
 assert.equal(words.some(w=>w.english==='chnnel'),false);
 assert.deepEqual(get('administer').meanings,[{partOfSpeech:'verb',definitions:['管理','給予','施行']}]);
 assert.deepEqual(get('tentative').meanings,[{partOfSpeech:'adjective',definitions:['試驗性的','試探性的','暫定的']}]);
});


test('polysemy corrections replace exploit adventure and command scenery with approved meanings',()=>{
 const words=require('../data/words.json');
 const exploit=words.find(w=>w.english==='exploit'),command=words.find(w=>w.english==='command');
 assert.equal(exploit.id,'w_000553');assert.equal(command.id,'w_000948');
 assert.deepEqual(exploit.meanings,[{"partOfSpeech":"noun","definitions":["壯舉","事蹟"]},{"partOfSpeech":"verb","definitions":["剝削","開發","利用"]}]);
 assert.deepEqual(command.meanings,[{"partOfSpeech":"noun","definitions":["命令","精通"]},{"partOfSpeech":"verb","definitions":["命令","精通","俯瞰","眺望"]}]);
});


test('L5U22 and L5U23 import 95 reviewed entries and retain 31 shared identities',()=>{
 const words=require('../data/words.json'),get=e=>words.find(w=>w.english===e);
 const source=[{"english":"sponsor","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["贊助人"]},{"partOfSpeech":"verb","definitions":["資助","贊助"]}]},{"english":"spouse","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["配偶"]}]},{"english":"sprint","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["衝刺","短跑"]},{"partOfSpeech":"verb","definitions":["衝刺"]}]},{"english":"squad","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["小隊","小組"]}]},{"english":"squash","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["壓扁","擠入"]}]},{"english":"squat","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["蹲下","深蹲"]},{"partOfSpeech":"verb","definitions":["蹲下"]}]},{"english":"stability","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["穩定性"]}]},{"english":"stack","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["一疊"]},{"partOfSpeech":"verb","definitions":["把……疊起來"]}]},{"english":"stain","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["污點"]},{"partOfSpeech":"verb","definitions":["沾污"]}]},{"english":"stake","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["賭注","利害關係"]},{"partOfSpeech":"verb","definitions":["下注"]}]},{"english":"stalk","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["莖"]},{"partOfSpeech":"verb","definitions":["跟蹤","悄悄接近"]}]},{"english":"stall","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["小攤位"]},{"partOfSpeech":"verb","definitions":["拋錨"]}]},{"english":"stammer","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["結巴","口吃"]},{"partOfSpeech":"verb","definitions":["結巴"]}]},{"english":"stanza","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["詩/歌的一節"]}]},{"english":"startle","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["使驚訝"]}]},{"english":"startling","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["令人驚訝的"]}]},{"english":"statistical","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["統計的","統計學的"]}]},{"english":"statistics","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["統計學"]}]},{"english":"steamer","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["蒸氣船","蒸鍋"]}]},{"english":"steer","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["駕駛","帶領"]}]},{"english":"stern","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["船尾"]},{"partOfSpeech":"adjective","definitions":["嚴格的"]}]},{"english":"stew","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["燉的食物"]},{"partOfSpeech":"verb","definitions":["燉"]}]},{"english":"stimulate","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["刺激","激發"]}]},{"english":"stimulus","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["刺激物","刺激"]}]},{"english":"stink","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["發臭"]}]},{"english":"stock","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["股票","存貨"]},{"partOfSpeech":"verb","definitions":["儲存"]}]},{"english":"stockholder","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["股東"]}]},{"english":"stoop","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["門階"]},{"partOfSpeech":"verb","definitions":["彎腰","駝背"]}]},{"english":"storage","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["儲藏空間"]}]},{"english":"stout","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["厚實的","結實的","牢固的"]}]},{"english":"straighten","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["變直","弄直"]}]},{"english":"straightforward","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["直截了當的","簡單明瞭的"]}]},{"english":"strain","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["拉力","張力","緊張狀態"]},{"partOfSpeech":"verb","definitions":["盡力","拉緊"]}]},{"english":"strand","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["縷","股","河灘","海岸"]},{"partOfSpeech":"verb","definitions":["擱淺"]}]},{"english":"strap","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["皮帶","帶子"]},{"partOfSpeech":"verb","definitions":["綁上","捆綁"]}]},{"english":"strategic","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["戰略性的"]}]},{"english":"streak","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["條紋"]},{"partOfSpeech":"verb","definitions":["形成條紋"]}]},{"english":"striking","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["明顯的","顯目的"]}]},{"english":"structural","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["結構的"]}]},{"english":"stumble","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["絆倒","跌跌撞撞地走","結巴"]}]},{"english":"stump","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["樹樁"]},{"partOfSpeech":"verb","definitions":["困擾"]}]},{"english":"sturdy","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["堅固的","牢固的","強壯的"]}]},{"english":"submission","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"noun","definitions":["屈服","提交","呈遞"]}]},{"english":"submissive","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"adjective","definitions":["順從的"]}]},{"english":"submit","lesson":"死神單字L5U22","meanings":[{"partOfSpeech":"verb","definitions":["遞交","屈服","順從"]}]},{"english":"substantially","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adverb","definitions":["相當多地","大體上","基本上"]}]},{"english":"substitute","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["替代品"]},{"partOfSpeech":"verb","definitions":["代替"]}]},{"english":"substitution","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["代替品","替換"]}]},{"english":"subtle","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["微妙的","細微的"]}]},{"english":"suburban","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["郊區的"]}]},{"english":"successor","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["繼承人"]}]},{"english":"suite","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["套房"]}]},{"english":"sulfur","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["硫","硫磺"]}]},{"english":"superb","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["極好的"]}]},{"english":"superstition","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["迷信"]}]},{"english":"supervise","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["監督","管理","指導"]}]},{"english":"supervision","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["監督","管理","指導"]}]},{"english":"supervisor","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["主管"]}]},{"english":"supreme","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["至高無上的"]}]},{"english":"surplus","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["過剩","盈餘"]},{"partOfSpeech":"adjective","definitions":["多餘的"]}]},{"english":"susceptible","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["易受影響的"]}]},{"english":"suspend","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["中斷","吊銷"]}]},{"english":"sustain","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["維持","遭受"]}]},{"english":"swap","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["交換"]},{"partOfSpeech":"verb","definitions":["交換"]}]},{"english":"swirl","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["眩暈","漩渦"]},{"partOfSpeech":"verb","definitions":["使……成漩渦","盤旋"]}]},{"english":"symbolic","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["象徵性的"]}]},{"english":"symptom","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["症狀"]}]},{"english":"tackle","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["與……交涉","處理","擒抱"]}]},{"english":"tactic","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["策略","戰術"]}]},{"english":"tangle","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["糾結","一團"]},{"partOfSpeech":"verb","definitions":["糾纏","捲入"]}]},{"english":"tar","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["柏油","瀝青","焦油"]}]},{"english":"tart","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["果餡餅","點心塔"]},{"partOfSpeech":"adjective","definitions":["酸的(水果)"]}]},{"english":"taunt","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["嘲笑"]},{"partOfSpeech":"verb","definitions":["嘲笑"]}]},{"english":"tavern","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["小酒館"]}]},{"english":"tempt","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["引誘","誘惑"]}]},{"english":"temptation","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["誘惑"]}]},{"english":"terminal","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["航空站","總站"]}]},{"english":"terrify","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["驚嚇","使害怕","使恐懼"]}]},{"english":"testify","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["作證"]}]},{"english":"texture","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["質地","觸感"]}]},{"english":"theft","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["偷竊","竊盜","竊盜案"]}]},{"english":"theology","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["神學"]}]},{"english":"theoretical","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["理論上的"]}]},{"english":"therapist","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["治療師"]}]},{"english":"therapy","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["治療","療法"]}]},{"english":"thereby","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adverb","definitions":["因此"]}]},{"english":"thigh","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["大腿"]}]},{"english":"thorn","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["荊棘","刺"]}]},{"english":"thorny","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"adjective","definitions":["棘手的","多刺的","帶刺的"]}]},{"english":"threshold","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["門檻","開端"]}]},{"english":"thrill","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["興奮"]},{"partOfSpeech":"verb","definitions":["使興奮"]}]},{"english":"thriller","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["驚悚電影/小說"]}]},{"english":"thrive","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"verb","definitions":["繁榮","興隆","繁茂地生長"]}]},{"english":"throne","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["王位","王座"]}]},{"english":"throng","lesson":"死神單字L5U23","meanings":[{"partOfSpeech":"noun","definitions":["人群","群眾"]},{"partOfSpeech":"verb","definitions":["擠滿"]}]}];
 const original=[{"id":"w_000378","english":"squash","meanings":[{"partOfSpeech":"noun","definitions":["壓爛","瓜類"]},{"partOfSpeech":"verb","definitions":["壓爛","鎮壓"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000379","english":"squat","meanings":[{"partOfSpeech":"noun","definitions":["蹲"]},{"partOfSpeech":"verb","definitions":["蹲踞","蜷伏"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000104","english":"stack","meanings":[{"partOfSpeech":"noun","definitions":["一疊"]},{"partOfSpeech":"verb","definitions":["堆疊"]}],"lessonIds":["晟景Lv5U7"],"isWrong":false},{"id":"w_000305","english":"stain","meanings":[{"partOfSpeech":"noun","definitions":["汙點"]},{"partOfSpeech":"verb","definitions":["弄髒","玷汙"]}],"lessonIds":["晟景Lv5U11"],"isWrong":false},{"id":"w_000143","english":"stall","meanings":[{"partOfSpeech":"noun","definitions":["攤位","柵欄","小隔間"]},{"partOfSpeech":"verb","definitions":["拖延","拋錨"]}],"lessonIds":["晟景Lv5U8"],"isWrong":false},{"id":"w_000048","english":"startle","meanings":[{"partOfSpeech":"verb","definitions":["驚嚇"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000049","english":"startling","meanings":[{"partOfSpeech":"adjective","definitions":["驚人的"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000122","english":"statistical","meanings":[{"partOfSpeech":"adjective","definitions":["統計的"]}],"lessonIds":["晟景Lv5U8"],"isWrong":false},{"id":"w_000014","english":"steer","meanings":[{"partOfSpeech":"verb","definitions":["駕駛"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000380","english":"stew","meanings":[{"partOfSpeech":"noun","definitions":["燉菜"]},{"partOfSpeech":"verb","definitions":["燉"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000381","english":"stink","meanings":[{"partOfSpeech":"noun","definitions":["惡臭"]},{"partOfSpeech":"verb","definitions":["發臭","令人厭惡"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000308","english":"strain","meanings":[{"partOfSpeech":"noun","definitions":["緊張","負擔","壓力","張力","品種","個性特點","類型"]},{"partOfSpeech":"verb","definitions":["拉緊","盡全力"]}],"lessonIds":["晟景Lv5U11","一字多義"],"isWrong":false},{"id":"w_000382","english":"strand","meanings":[{"partOfSpeech":"noun","definitions":["縷","一部分"]},{"partOfSpeech":"verb","definitions":["擱淺","陷入困境"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000383","english":"strap","meanings":[{"partOfSpeech":"noun","definitions":["皮帶"]},{"partOfSpeech":"verb","definitions":["綑紮"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000047","english":"structural","meanings":[{"partOfSpeech":"adjective","definitions":["結構上的"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000046","english":"sturdy","meanings":[{"partOfSpeech":"adjective","definitions":["強健的","牢固的"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000296","english":"substitute","meanings":[{"partOfSpeech":"noun","definitions":["替代物"]},{"partOfSpeech":"verb","definitions":["代替","以...替代..."]}],"lessonIds":["晟景Lv5U11"],"isWrong":false},{"id":"w_000297","english":"substitution","meanings":[{"partOfSpeech":"noun","definitions":["替代"]}],"lessonIds":["晟景Lv5U11"],"isWrong":false},{"id":"w_000221","english":"superstition","meanings":[{"partOfSpeech":"noun","definitions":["迷信"]}],"lessonIds":["晟景Lv5U10"],"isWrong":false},{"id":"w_000011","english":"supervise","meanings":[{"partOfSpeech":"verb","definitions":["監督"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000013","english":"supervision","meanings":[{"partOfSpeech":"noun","definitions":["監督"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000012","english":"supervisor","meanings":[{"partOfSpeech":"noun","definitions":["監督人"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000222","english":"tackle","meanings":[{"partOfSpeech":"verb","definitions":["處理","截球"]}],"lessonIds":["晟景Lv5U10"],"isWrong":false},{"id":"w_000384","english":"tangle","meanings":[{"partOfSpeech":"noun","definitions":["纏成一團","混亂"]},{"partOfSpeech":"verb","definitions":["糾纏"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false},{"id":"w_000036","english":"tempt","meanings":[{"partOfSpeech":"verb","definitions":["誘惑"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000038","english":"temptation","meanings":[{"partOfSpeech":"noun","definitions":["誘惑"]}],"lessonIds":["晟景Lv5U6"],"isWrong":false},{"id":"w_000282","english":"terminal","meanings":[{"partOfSpeech":"noun","definitions":["終站","航廈"]},{"partOfSpeech":"adjective","definitions":["重症末期的"]}],"lessonIds":["晟景Lv5U11"],"isWrong":false},{"id":"w_000121","english":"thigh","meanings":[{"partOfSpeech":"noun","definitions":["大腿"]}],"lessonIds":["晟景Lv5U8"],"isWrong":false},{"id":"w_000223","english":"thrill","meanings":[{"partOfSpeech":"noun","definitions":["興奮","膽戰心驚"]},{"partOfSpeech":"verb","definitions":["使...興奮"]}],"lessonIds":["晟景Lv5U10"],"isWrong":false},{"id":"w_000224","english":"thriller","meanings":[{"partOfSpeech":"noun","definitions":["驚悚戲劇","電影","讀物"]}],"lessonIds":["晟景Lv5U10"],"isWrong":false},{"id":"w_000385","english":"throne","meanings":[{"partOfSpeech":"noun","definitions":["王位"]}],"lessonIds":["晟景Lv5U13"],"isWrong":false}];
 assert.equal(original.length,31);
 for(const old of original){const w=get(old.english);assert.equal(w.id,old.id);assert.equal(w.isWrong,old.isWrong);assert.deepEqual(w.lessonIds.slice(0,old.lessonIds.length+1),[...old.lessonIds,source.find(r=>r.english===old.english).lesson]);for(const g of old.meanings)assert.deepEqual(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.slice(0,g.definitions.length),g.definitions);}
 for(const r of source){const w=get(r.english);assert.ok(w.lessonIds.includes(r.lesson));for(const g of r.meanings)for(const d of g.definitions)assert.ok(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.includes(d),r.english+': '+d);}
 const fresh=words.filter(w=>Number(w.id.slice(2))>=960&&Number(w.id.slice(2))<=1023);
 assert.equal(fresh.length,64);assert.deepEqual(fresh.map(w=>w.id).sort(),Array.from({length:64},(_,i)=>'w_'+String(960+i).padStart(6,'0')));
 for(const [lesson,n] of [['死神單字L5U22',45],['死神單字L5U23',50]])assert.equal(words.filter(w=>w.lessonIds.includes(lesson)).length,n);
 assert.ok(get('stake').meanings.find(g=>g.partOfSpeech==='verb').definitions.includes('下注'));
 assert.ok(!get('stake').meanings.find(g=>g.partOfSpeech==='noun').definitions.includes('下注'));
 assert.ok(!get('substitution').meanings.some(g=>g.partOfSpeech==='verb'));
});


test('polysemy second import adds nine reviewed words, preserves two IDs and excludes the deferred phrase',()=>{
 const words=require('../data/words.json'),get=e=>words.find(w=>w.english===e);
 const source=[{"english":"acknowledge","meanings":[{"partOfSpeech":"verb","definitions":["承認","確認收到（信件）"]}]},{"english":"flat","meanings":[{"partOfSpeech":"adjective","definitions":["平坦的","扁平的","未發酵的"]}]},{"english":"stock","meanings":[{"partOfSpeech":"noun","definitions":["股票","存貨"]}]},{"english":"volume","meanings":[{"partOfSpeech":"noun","definitions":["音量","容積","容量","卷","冊"]}]},{"english":"resource","meanings":[{"partOfSpeech":"noun","definitions":["資源"]},{"partOfSpeech":"verb","definitions":["提供（資源、設備）"]}]},{"english":"appeal","meanings":[{"partOfSpeech":"noun","definitions":["申訴"]},{"partOfSpeech":"verb","definitions":["呼籲","吸引"]}]},{"english":"strike","meanings":[{"partOfSpeech":"verb","definitions":["打擊","達成（協議）","罷工","使受折磨"]}]},{"english":"ground","meanings":[{"partOfSpeech":"noun","definitions":["場地","原因","理由"]}]},{"english":"note","meanings":[{"partOfSpeech":"noun","definitions":["筆記","便條紙","重要性","音符","語調","口吻","紙鈔"]}]}];
 const prior=[{"id":"w_000414","english":"acknowledge","meanings":[{"partOfSpeech":"verb","definitions":["承認","公認","感謝"]}],"lessonIds":["死神單字Lv5 a"],"isWrong":false},{"id":"w_000974","english":"stock","meanings":[{"partOfSpeech":"noun","definitions":["股票","存貨"]},{"partOfSpeech":"verb","definitions":["儲存"]}],"lessonIds":["死神單字L5U22"],"isWrong":false}];
 assert.equal(words.filter(w=>w.lessonIds.includes('一字多義')).length,38);
 for(const r of source){const w=get(r.english);assert.ok(w.lessonIds.includes('一字多義'));for(const g of r.meanings)for(const d of g.definitions)assert.ok(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.includes(d),r.english+': '+d);}
 for(const o of prior){const w=get(o.english);assert.equal(w.id,o.id);assert.equal(w.isWrong,o.isWrong);assert.deepEqual(w.lessonIds,[...o.lessonIds,'一字多義']);for(const g of o.meanings)assert.deepEqual(w.meanings.find(h=>h.partOfSpeech===g.partOfSpeech).definitions.slice(0,g.definitions.length),g.definitions);}
 const fresh=words.filter(w=>Number(w.id.slice(2))>=1024&&Number(w.id.slice(2))<=1030);assert.equal(fresh.length,7);assert.deepEqual(fresh.map(w=>w.id),Array.from({length:7},(_,i)=>'w_'+String(i+1024).padStart(6,'0')));
 assert.ok(!get('take on')?.lessonIds.includes('一字多義'));
 assert.ok(!get('appeal').meanings.find(g=>g.partOfSpeech==='verb').definitions.includes('呼叫'));
 assert.ok(!get('strike').meanings.find(g=>g.partOfSpeech==='verb').definitions.includes('取得'));
});
