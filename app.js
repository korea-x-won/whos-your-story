'use strict';
const lang=document.documentElement.lang;
const base=new URL(lang==='ja'?'./':'../',location.href);
const params=new URL(location.href).searchParams;
let gender=params.get('character')==='female'?'female':'male';
let current='q1',history=[],data,nodes,results,reach;
const ids=['r10','r15','r20','r25','r30','r35','r40','r45'];
const screen=document.getElementById('screen'),statusEl=document.getElementById('status');
const analyticsEndpoint=document.querySelector('meta[name="analytics-endpoint"]')?.content.trim()||'';
const words={ja:['物語フェーズ診断ゲーム','あなたはどの作家タイプ？','いくつかの問いに YES / NO で答えてください。あなたのものの見方に近い作家タイプを、8つの物語フェーズから診断します。','キャラクターを選択','男子版','女子版','診断をはじめる','はい','いいえ','← 前の質問','タイトルへ','回答ルートを見る','候補作家','おすすめの物語','𝕏 で結果をシェア','結果画像を保存','共有リンクをコピー','結果文をコピー','もう一度診断','友だちの診断結果','コピーしました','コピーしてください','画像を保存できませんでした','※物語フェーズモデルを使ったエンターテインメント診断です。心理検査・医学的評価ではありません。','採用カードを見る（日本語）','診断完了時に回答ルート・回答・結果と、推定した国・地域・OS・端末種別、診断日（UTC）を集計します。IPアドレスや端末固有IDは集計データベースに保存しません。'],ko:['이야기 페이즈 진단 게임','당신은 어떤 작가 타입일까요?','몇 가지 질문에 YES / NO로 답해 주세요. 당신의 관점과 가까운 작가 타입을 8가지 이야기 페이즈로 알아봅니다.','캐릭터 선택','남자 버전','여자 버전','진단 시작하기','그렇다','그렇지 않다','← 이전 질문','처음으로','답변 과정 보기','후보 작가','추천 작품','𝕏에 결과 공유','결과 이미지 저장','공유 링크 복사','결과 설명 복사','다시 진단하기','친구의 진단 결과','복사했습니다','복사해 주세요','이미지를 저장하지 못했습니다','※ 재미로 보는 진단입니다. 심리검사나 의학적 평가가 아닙니다.','채택 카드 보기 (일본어)','진단 완료 시 답변 경로·응답·결과와 추정 국가·지역·OS·기기 유형, 진단일(UTC)을 집계합니다. IP 주소나 기기 고유 ID는 통계 데이터베이스에 저장하지 않습니다.'],en:['STORY PHASE QUIZ','Which storyteller are you?','Answer a few YES / NO questions to discover which of eight story types comes closest to the way you see the world.','Choose your character','Male version','Female version','Discover my story','Yes','No','← Back','Title screen','View my answers','Possible types','Recommended stories','Share on 𝕏','Save result image','Copy result link','Copy result text','Try again',"A friend’s result",'Copied','Copy this text','Could not save the image','For entertainment, based on the story phase model. This is not a psychological or medical assessment.','View adopted card (Japanese)','When you finish, we aggregate your answer route, answers, result, estimated country, region, OS, device category and date (UTC). IP addresses and unique device IDs are not stored in the analytics database.']}[lang];
const t=i=>words[i];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const originalCharacter=id=>new URL(`assets/original-characters/${gender==='female'?'female/':''}${id}.webp`,base).href;
const asset=(id,portrait=false)=>new URL(`assets/${portrait?'portraits':'result-cards'}/${gender}/${id}.jpg`,base).href;
const koreanCards={
  male:{r10:'file_000000001c5c8209bbe3b0d8ae547e5f.png',r15:'file_00000000ca748209b1e617477eddfcd9.png',r20:'file_00000000b280820995d75f911fc9b6b2.png',r25:'file_0000000083d48209a64675fe7153ef8b.png',r30:'file_000000003c7c8209b086ede5f998ace3.png',r35:'file_00000000f96c8209bf01f3b001007bba.png',r40:'file_000000006d1482098ea4a963f9f4b769.png',r45:'file_00000000d9548209a0eccb83d50d49b1.png'},
  female:{r10:'file_00000000c9dc8209aa5e75761d64a3a3.png',r15:'file_000000005abc8209815c7d4fead43ad4.png',r20:'file_00000000bb708209922c50a3f6c1d2dc.png',r25:'file_0000000075d88209a6cd8b33c601824b.png',r30:'file_00000000225c8209826198a3d4aae1f6.png',r35:'file_00000000843c820991427853b1248879.png',r40:'file_000000002eb48209a9f3b48e2a4325f9.png',r45:'file_00000000bdfc8209b5ce8a1e423f86e7.png'}
};
const englishMaleCards={r10:'file_000000009db482098d2223c7a8ba2f30.png',r15:'file_00000000bd2c8209a4e0b407db7c6ff5.png',r20:'file_00000000d82c8209ae807d2971db22ed.png',r25:'file_000000006e548209bceee67632ca23d3.png',r30:'file_000000006a04820996b85680a54bff91.png',r35:'file_0000000013e88209a1f33f9750fe30e3.png',r40:'file_0000000040c082099cd1fbd25707a09c.png',r45:'file_0000000014c88209a6e29465b28abd14.png'};
const englishFemaleCards={r10:'file_00000000cfe08209af30e2bef6c6e29b.png',r15:'file_00000000a9ac82099f64f6c2bcf71de3.png',r20:'file_00000000626882099c3a06aa3952ffb2.png',r25:'file_00000000583882098eb95fa79131aebc.png',r30:'file_00000000b198820987bbf7bb1c0d20b3.png',r35:'file_00000000ca7c82099562006c4153d34a.png',r40:'file_0000000005f08209b05e77adb3fec20d.png',r45:'file_00000000b9d482099cce68d4c7eaea21.png'};
const localizedCard=id=>lang==='ko'?koreanCards[gender][id]:lang==='en'?(gender==='male'?englishMaleCards[id]:englishFemaleCards[id]):null;
const cardAsset=id=>{const file=localizedCard(id);return new URL(file?'assets/result-cards/'+lang+'/'+gender+'/'+file:'assets/result-cards/'+gender+'/'+id+'.jpg',base).href;};
const cardExtension=id=>localizedCard(id)?'png':'jpg';
const entry=l=>new URL(l==='ja'?'./':`${l}/`,base);
function sharePageUrl(id){return new URL(`${lang==='ja'?'':lang+'/'}share/${gender}/${id}.html`,base).href;}
function languageLink(l){const u=entry(l);u.searchParams.set('character',gender);return u.href;}
function castHTML(cls='cast',candidates=ids){return `<div class="${cls}">${ids.map(id=>`<div class="${cls==='cast'?'castCard':cls==='candidateStrip'?'mini '+(candidates.includes(id)?'alive':''):'typeTile'}"><img src="${originalCharacter(id)}" alt="${esc(results[id].author)}" loading="lazy">${cls==='candidateStrip'?'':`<span>${results[id].phase}</span>`}</div>`).join('')}</div>`;}
function selectCharacter(value){gender=value;const u=new URL(location.href);u.searchParams.set('character',gender);u.searchParams.delete('result');window.history.replaceState(null,'',u);startScreen();}
function startScreen(){const titleUrl=new URL(location.href);titleUrl.searchParams.delete('result');titleUrl.searchParams.set('character',gender);window.history.replaceState(null,'',titleUrl);current='q1';history=[];statusEl.textContent='READY';screen.innerHTML=`<div class="hero"><nav class="languageSwitch" aria-label="Language">${[['ja','日本語'],['ko','한국어'],['en','English']].map(([l,n])=>`<a href="${languageLink(l)}" lang="${l}" ${lang===l?'aria-current="page"':''}>${n}</a>`).join('')}</nav><div class="kicker">${t(0)}</div><h1>WHO'S YOUR <span class="q">STORY?</span></h1><div class="sub">${t(1)}</div><p class="lead">${t(2)}</p>${analyticsEndpoint?`<p class="analyticsNotice">${t(25)}</p>`:''}<fieldset class="characterSwitch"><legend>${t(3)}</legend>${['male','female'].map((g,i)=>`<label><input type="radio" name="character" value="${g}" ${gender===g?'checked':''} onchange="selectCharacter(this.value)"> ${t(i+4)}</label>`).join('')}</fieldset><button class="start" onclick="startGame()">${t(6)}</button>${castHTML()}<div class="note">${t(23)}</div></div>`;}
function startGame(){current='q1';history=[];renderQuestion();}
function routeHTML(){return `<ol>${history.map(h=>`<li>${esc(nodes[h.id].text)} → ${h.answer?'YES':'NO'}</li>`).join('')}</ol>`;}
function renderQuestion(){const n=nodes[current],cand=reach[current];statusEl.textContent=`Q${history.length+1}`;screen.innerHTML=`<div class="questionHead"><div class="qno">QUESTION ${history.length+1}</div><div class="candidates">${t(12)} ${cand.length} / 8</div></div><div class="questionBox"><div class="questionText">${esc(n.text)}</div></div><div class="answers"><button class="answer yes" onclick="answer(true)"><small>YES</small>${t(7)}</button><button class="answer no" onclick="answer(false)"><small>NO</small>${t(8)}</button></div>${castHTML('candidateStrip',cand)}<div class="controls"><button class="ghost" onclick="undo()" ${history.length?'':'disabled'}>${t(9)}</button><button class="ghost" onclick="startScreen()">${t(10)}</button></div><details class="route"><summary>${t(11)}</summary>${routeHTML()}</details>`;}
function submitAnalytics(resultId){if(!analyticsEndpoint)return null;const payload={lang,gender,result:resultId,answers:history.map(({id,answer})=>[id,answer])};return fetch(analyticsEndpoint,{method:'POST',mode:'cors',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),keepalive:true,signal:AbortSignal.timeout(8000)}).catch(()=>{});}
function answer(value){const next=nodes[current][value?'yes':'no'];history.push({id:current,answer:value});if(results[next]){const collection=submitAnalytics(next);renderResult(next,false,collection);}else{current=next;renderQuestion();}}
function undo(){if(history.length){current=history.pop().id;renderQuestion();}}
function resultFor(id){const r={...results[id]};if(gender==='female'){if(id==='r15')r.recs=[r.recs[0],{ja:'若きウェルテルの悩み',ko:'젊은 베르테르의 슬픔',en:'The Sorrows of Young Werther'}[lang],r.recs[2]];if(id==='r25'){r.detailTag={ja:'はぁ？あんたバカァ？',ko:'뭐? 너 바보야?',en:'Huh? Are you kidding me?'}[lang];r.desc={ja:'困難を課題と捉え、努力や工夫によって成長できると信じます。挑戦や強いライバルとの出会いを楽しみ、自ら行動することで人生を切り拓いていきます。',ko:'어려움을 과제로 받아들이고, 노력과 궁리를 통해 성장할 수 있다고 믿습니다. 도전과 강한 라이벌과의 만남을 즐기며, 스스로 행동하여 삶을 개척합니다.',en:'You see difficulties as challenges and believe you can grow through effort and ingenuity. You enjoy taking on challenges and meeting strong rivals, shaping your life through your own actions.'}[lang];}}return r;}
const faqEntries={
  "ja": [
    [
      "この数字は何を意味していますか？",
      "整数部分は、社会や人生のルールに対して何に価値を感じるかを表しています。\n1.x (適応)：既存のルールや環境に自分を合わせること。\n2.x (向上)：既存のルールの中で能力や成果を高めること。\n3.x (探索)：既存のルールを問い直し、自分にとっての価値や生きる意味を探すこと。\n4.x (調和)：さまざまなルールを調整・統合すること。\nここでいうルールには、社会規範だけでなく、評価基準や人生の目的なども含まれます。"
    ],
    [
      "「.0」と「.5」の違いは何ですか？",
      "同じ整数部分を持つフェーズは、基本的に同じ価値観を共有しています。「.0」はその価値観に基づいて生きる段階、「.5」はその価値観の中で自分の行動や生き方を主体的にコントロールできる段階です。整数部分は価値観、小数部分は主体性を表します。"
    ],
    [
      "数字が大きいほど優れているのですか？",
      "いいえ。数字は人間としての優劣や知能の高さを示すものではありません。\n\nこのモデルでは、数字が大きいほど、判断するときに考慮する項目（変数・パラメータ）が多くなると考えます。考慮する項目が少なければ、シンプルに考え、短時間で答えを出すことができます。一方、項目が多ければ、より複雑な問題に対応する力が求められ、思考に必要な時間や労力（思考コスト）も増えます。\n\n例えば、決められたルールを守るだけで解決できる問題に、すべてのルールを見直す必要はありません。素早く判断することが重要な場面もあれば、さまざまな立場や条件を考慮することが重要な場面もあります。\n\nそれぞれのフェーズには強みと限界があり、環境や状況によって適した価値観は異なります。フェーズは固定された性格でもなく、変化することがあります。"
    ],
    [
      "MBTIとは何が違うのですか？",
      "MBTIは、ユングの分析心理学における心理類型論を理論的な背景として、ものの見方や判断の仕方などの心理的な選好を16タイプに分類します。\n\n一方、物語フェーズモデルは、ユングの理論やMBTIとは独立に構築されたモデルです。何に価値を感じ、どのような物語を求めて生きるのかを8つのフェーズで捉えます。\n\nただし、人間の心理を物語や象徴を通じて理解するという点では、ユングのアーキタイプ（元型）などの概念と親和性が高く、共通する部分があります。\n\nなお、この診断は物語フェーズモデルに基づくエンターテインメントであり、標準化された心理検査ではありません。"
    ],
    [
      "なぜ物語の登場人物で説明するのですか？",
      "価値観は抽象的な言葉だけでは理解しにくいものです。物語の登場人物が何を求め、どのような葛藤を抱え、どう行動するのかを見ることで、それぞれのフェーズの価値観を具体的に理解できます。"
    ],
    [
      "フェーズの数字はいくつまで存在しますか？",
      "物語フェーズモデルでは、最高のフェーズは5.0です。ただし、人間が到達できるのはフェーズ4.5までと想定しているため、このフェーズ診断では1.0から4.5までを診断対象としています。"
    ]
  ],
  "ko": [
    [
      "이 숫자는 무엇을 의미하나요?",
      "정수 부분은 사회와 삶의 규칙에 대해 무엇을 중요하게 여기는지를 나타냅니다.\n1.x (적응): 기존의 규칙과 환경에 자신을 맞추는 것.\n2.x (향상): 기존의 규칙 안에서 능력과 성과를 높이는 것.\n3.x (탐색): 기존의 규칙을 다시 생각하고, 자신에게 중요한 가치와 삶의 의미를 찾는 것.\n4.x (조화): 다양한 규칙을 조정하고 통합하는 것.\n여기서 규칙은 사회 규범뿐 아니라 평가 기준, 삶의 목적 등도 포함합니다."
    ],
    [
      "‘.0’과 ‘.5’의 차이는 무엇인가요?",
      "정수 부분이 같은 페이즈는 기본적으로 같은 가치관을 공유합니다. ‘.0’은 그 가치관에 따라 살아가는 단계이며, ‘.5’는 그 가치관 안에서 자신의 행동과 삶을 주체적으로 조절할 수 있는 단계입니다. 정수 부분은 가치관을, 소수 부분은 주체성을 나타냅니다."
    ],
    [
      "숫자가 클수록 더 우수한가요?",
      "아닙니다. 숫자는 인간으로서의 우열이나 지능의 높낮이를 나타내지 않습니다.\n\n이 모델에서는 숫자가 클수록 판단할 때 고려하는 항목(변수·파라미터)이 많아진다고 봅니다. 고려할 항목이 적으면 단순하게 생각하고 짧은 시간 안에 답을 낼 수 있습니다. 반면 항목이 많으면 더 복잡한 문제를 해결할 수 있는 능력이 필요하며, 사고에 드는 시간과 노력(사고 비용)도 늘어납니다.\n\n예를 들어 정해진 규칙을 지키는 것만으로 해결할 수 있는 문제라면 모든 규칙을 다시 검토할 필요는 없습니다. 빠른 판단이 중요한 상황도 있고, 다양한 입장과 조건을 고려하는 것이 중요한 상황도 있습니다.\n\n각 페이즈에는 강점과 한계가 있으며 환경과 상황에 따라 적합한 가치관이 다릅니다. 페이즈는 고정된 성격이 아니며 변화할 수 있습니다."
    ],
    [
      "MBTI와는 무엇이 다른가요?",
      "MBTI는 융의 분석심리학에 속하는 심리 유형론을 이론적 배경으로 삼아, 정보를 받아들이고 판단하는 방식 등 심리적 선호를 16가지 유형으로 분류합니다.\n\n반면 이야기 페이즈 모델은 융의 이론이나 MBTI와는 독립적으로 구축된 모델입니다. 무엇을 중요하게 여기고 어떤 이야기를 추구하며 살아가는지를 8가지 페이즈로 살펴봅니다.\n\n다만 이야기와 상징을 통해 인간의 심리를 이해한다는 점에서 융의 아키타입(원형) 등의 개념과 친화성이 높으며 공통점도 있습니다.\n\n이 진단은 이야기 페이즈 모델에 기반한 오락용 콘텐츠이며 표준화된 심리검사가 아닙니다."
    ],
    [
      "왜 이야기 속 등장인물로 설명하나요?",
      "가치관은 추상적인 말만으로 이해하기 어려울 수 있습니다. 등장인물이 무엇을 추구하고 어떤 갈등을 겪으며 어떻게 행동하는지 살펴보면 각 페이즈의 가치관을 구체적으로 이해할 수 있습니다."
    ],
    [
      "페이즈는 몇 단계까지 존재하나요?",
      "이야기 페이즈 모델에서 가장 높은 페이즈는 5.0입니다. 다만 인간이 도달할 수 있는 한계는 페이즈 4.5라고 가정하므로, 이 페이즈 진단에서는 1.0부터 4.5까지를 진단 대상으로 합니다."
    ]
  ],
  "en": [
    [
      "What do these numbers mean?",
      "The integer part represents what you value in relation to the rules of society and life.\n1.x (Adaptation): Adapting oneself to existing rules and one's environment.\n2.x (Improvement): Improving abilities and outcomes within existing rules.\n3.x (Exploration): Questioning existing rules and seeking one's own values and meaning in life.\n4.x (Harmony): Coordinating and integrating different rules.\nRules here include social norms, criteria for success, and purposes in life."
    ],
    [
      "What is the difference between .0 and .5?",
      "Phases with the same integer part share the same basic values. In .0, you live according to those values. In .5, you can consciously direct your actions and your way of life within that worldview. The integer part represents values; the decimal part represents personal agency."
    ],
    [
      "Is a higher number better?",
      "No. The number is not a measure of human worth or intelligence.\n\nIn this model, a higher number means considering more factors (variables or parameters) when making a decision. With fewer factors, thinking is simpler and answers can be reached quickly. Considering more factors requires the ability to handle more complex problems, as well as more time and mental effort (the cost of thinking).\n\nFor example, if a problem can be solved by following an established rule, there is no need to rethink every rule. Some situations call for quick decisions, while others call for consideration of different perspectives and conditions.\n\nEach phase has strengths and limitations, and different values may be useful in different circumstances. A phase is not a fixed personality trait and can change."
    ],
    [
      "How is this different from MBTI?",
      "MBTI draws on Carl Jung's theory of psychological types within analytical psychology and classifies psychological preferences, such as how people perceive information and make decisions, into 16 types.\n\nThe story phase model, by contrast, was developed independently of Jung's theory and MBTI. It explores what people value and what kind of story they seek in life through eight phases.\n\nNevertheless, its approach to understanding human psychology through stories and symbols has a strong affinity with Jungian concepts such as archetypes, and there are similarities between them.\n\nThis quiz is entertainment based on the story phase model, not a standardized psychological assessment."
    ],
    [
      "Why use fictional characters to explain the phases?",
      "Values can be difficult to understand in the abstract. By seeing what characters pursue, what conflicts they face, and how they act, we can understand the values of each phase in concrete terms."
    ],
    [
      "What is the highest phase number?",
      "In the story phase model, the highest phase is 5.0. However, the model assumes that Phase 4.5 is the highest phase humans can reach. Therefore, this phase quiz covers Phases 1.0 through 4.5."
    ]
  ]
};
function faqHTML(){return '<section class="resultFaq" aria-label="FAQ"><h3>FAQ</h3>'+faqEntries[lang].map(([q,a])=>'<details><summary>'+esc(q)+'</summary><div class="faqAnswer">'+esc(a)+'</div></details>').join('')+'</section>';}
const distributionWords={
ja:{title:'みんなの診断結果',loading:'集計データを読み込み中…',unavailable:'現在、集計データを取得できません。',empty:'まだ集計データがありません。',retry:'再読み込み',total:'累計診断回数',note:'全言語・男女版の完了した診断を集計（再診断を含む）。人口全体の分布ではありません。',own:(p,v)=>'あなたのフェーズ '+p+' は全体の '+v+'%',shared:(p,v)=>'フェーズ '+p+' は全体の '+v+'%'},
ko:{title:'전체 진단 결과',loading:'통계 데이터를 불러오는 중…',unavailable:'현재 통계 데이터를 불러올 수 없습니다.',empty:'아직 집계된 데이터가 없습니다.',retry:'다시 불러오기',total:'누적 진단 횟수',note:'모든 언어·캐릭터 버전의 완료된 진단을 집계합니다(재진단 포함). 전체 인구의 분포가 아닙니다.',own:(p,v)=>'당신의 페이즈 '+p+'는 전체의 '+v+'%',shared:(p,v)=>'페이즈 '+p+'는 전체의 '+v+'%'},
en:{title:'Results across all players',loading:'Loading statistics…',unavailable:'Statistics are currently unavailable.',empty:'No completed quiz results yet.',retry:'Retry',total:'Completed quizzes',note:'All languages and character versions combined, including repeat attempts. Not a population estimate.',own:(p,v)=>'Your Phase '+p+' accounts for '+v+'% of all results',shared:(p,v)=>'Phase '+p+' accounts for '+v+'% of all results'}
}[lang];
function distributionHTML(){return analyticsEndpoint?'<section class="resultDistribution" aria-label="'+esc(distributionWords.title)+'"><h3>'+esc(distributionWords.title)+'</h3><div class="distributionBody" role="status">'+esc(distributionWords.loading)+'</div></section>':'';}
function normalizeDistribution(data){
 if(!data||!Number.isSafeInteger(data.total)||data.total<0||!data.counts||typeof data.counts!=='object')throw Error('invalid distribution');
 const counts=ids.map(id=>data.counts[id]);
 if(counts.some(n=>!Number.isSafeInteger(n)||n<0)||counts.reduce((s,n)=>s+n,0)!==data.total)throw Error('invalid counts');
 return {total:data.total,counts};
}
function distributionContent(data,id,shared){
 const {total,counts}=normalizeDistribution(data),w=distributionWords;
 if(!total)return '<p>'+esc(w.empty)+'</p>';
 const i=ids.indexOf(id),phase=k=>ids[k].slice(1,2)+'.'+ids[k].slice(2);
 const pct=n=>(n/total*100).toFixed(1);
 return '<p class="distributionOwn">'+esc((shared?w.shared:w.own)(phase(i),pct(counts[i])))+'</p>'+
 '<div class="distributionRows">'+counts.map((n,k)=>'<div class="distributionRow'+(k===i?' current':'')+'"><span class="distributionPhase">'+phase(k)+'</span><div class="distributionTrack"><div class="distributionBar" style="width:'+n/total*100+'%"></div></div><span class="distributionValue">'+pct(n)+'%</span></div>').join('')+'</div>'+
 '<p class="distributionTotal">'+esc(w.total)+': '+total.toLocaleString(lang)+'</p><p class="distributionNote">'+esc(w.note)+'</p>';
}
async function loadDistribution(id,shared=false,collection=null){
 const body=screen.querySelector('.distributionBody');if(!body)return;
 const w=distributionWords;body.textContent=w.loading;
 try{
  if(collection)await collection;
  if(!body.isConnected)return;
  const endpoint=new URL(analyticsEndpoint);endpoint.pathname=endpoint.pathname.replace(/\/collect\/?$/,'/distribution');endpoint.search='';endpoint.hash='';
  const response=await fetch(endpoint.href,{mode:'cors',cache:'no-store',signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw Error('stats unavailable');
  const html=distributionContent(await response.json(),id,shared);
  if(body.isConnected)body.innerHTML=html;
 }catch{
  if(!body.isConnected)return;
  body.textContent=w.unavailable+' ';
  const retry=document.createElement('button');retry.type='button';retry.className='distributionRetry';retry.textContent=w.retry;retry.addEventListener('click',()=>loadDistribution(id,shared));body.append(retry);
 }
}
function renderResult(id,shared=false,collection=null){
 const r=resultFor(id),card=cardAsset(id);statusEl.textContent='RESULT';
 screen.innerHTML=(shared?'<div class="sharedBadge">'+t(19)+'</div>':'')+
 '<figure class="resultCard"><a href="'+card+'" target="_blank" rel="noopener"><img src="'+card+'" alt="'+esc(r.phase+' '+r.author+' '+r.desc)+'"></a></figure>'+
 distributionHTML()+
 '<div class="resultBtns"><button class="xshare" onclick="shareX(\''+id+'\')">'+t(14)+'</button><button class="linkcopy" onclick="copyText(sharePageUrl(\''+id+'\'))">'+t(16)+'</button><button class="secondary" onclick="startGame()">'+t(18)+'</button><button class="secondary" onclick="startScreen()">'+t(10)+'</button></div>'+
 faqHTML()+
 (shared?'':'<details class="route"><summary>'+t(11)+'</summary>'+routeHTML()+'</details>')+
 '<div class="allTypes"><h3>ALL 8 TYPES</h3>'+castHTML('typeGrid')+'</div>'+
 '<div class="feedbackBox"><button class="feedbackPost" onclick="postFeedback(\''+id+'\')">'+{ja:'Xでご意見・改善提案',ko:'X에 의견·개선 제안 쓰기',en:'Share feedback on X'}[lang]+'</button></div>';
 loadDistribution(id,shared,collection);
}
function resultText(id){const r=resultFor(id);return `WHO'S YOUR STORY?\n${r.phase} ${r.detailTag}\n${r.author}\n${r.desc}`;}

function shareX(id){window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent(`WHO'S YOUR STORY?\n${resultFor(id).phase} ${resultFor(id).detailTag}\n${resultFor(id).author}\n#WhosYourStory`)+'&url='+encodeURIComponent(sharePageUrl(id)),'_blank','noopener,noreferrer');}
async function copyText(text){try{await navigator.clipboard.writeText(text);alert(t(20));}catch(e){prompt(t(21),text);}}
async function saveResultImage(id){try{const response=await fetch(cardAsset(id));if(!response.ok)throw Error();const url=URL.createObjectURL(await response.blob());const link=document.createElement('a');link.href=url;link.download='whos-your-story-'+gender+'-'+lang+'-'+id+'.'+cardExtension(id);document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);}catch(e){alert(t(22));}}
const gameDataURL=new URL('game-data.json',base);gameDataURL.searchParams.set('v','20261208');fetch(gameDataURL,{cache:'no-store'}).then(r=>{if(!r.ok)throw Error();return r.json();}).then(d=>{data=d;({nodes,results,reach}=data[lang]);const id=params.get('result');if(ids.includes(id))renderResult(id,true);else startScreen();}).catch(()=>{screen.textContent={ja:'読み込めませんでした。再読み込みしてください。',ko:'불러오지 못했습니다. 새로고침해 주세요.',en:'Could not load the quiz. Please reload.'}[lang];});

function postFeedback(id){const text={ja:'ご意見・改善提案',ko:'의견·개선 제안',en:'Feedback and suggestions'}[lang];window.open('https://twitter.com/intent/tweet?text='+encodeURIComponent("WHO'S YOUR STORY? "+text+'\n'+resultFor(id).author+'\n#WhosYourStoryFeedback')+'&url='+encodeURIComponent(languageLink(lang)),'_blank','noopener,noreferrer');}
