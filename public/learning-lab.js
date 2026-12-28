import { getAuth } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore, doc, getDoc } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { API_BASE } from "./firebase-config.js";

const auth=getAuth(),db=getFirestore(),$=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
async function api(name,data={}){const u=auth.currentUser;if(!u)throw Error("Please sign in first.");const token=await u.getIdToken();const r=await fetch(API_BASE.replace(/\/+$/,"")+"/api/"+encodeURIComponent(name),{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},body:JSON.stringify({data})});const p=await r.json().catch(()=>({}));if(!r.ok)throw Error(p.error?.message||"AI service unavailable.");return p.data;}
function setPage(title,html){$("view").innerHTML='<section class="panel ef-feature-page"><div class="ef-page-heading"><span class="eyebrow">EDUFUTURE LEARNING LAB</span><h2>'+esc(title)+'</h2></div>'+html+'</section>';}

window.learningLabPage=async function(){
 const profileSnap=await getDoc(doc(db,"roles",auth.currentUser.uid)),profile=profileSnap.exists()?profileSnap.data():{};
 const className=String(profile.className||"Class 10");
 setPage("Interactive Learning Lab",'<p class="ef-page-lead">विज्ञान और गणित को केवल पढ़ें नहीं—खुद करके समझें। नीचे किसी गतिविधि को चुनें।</p><div class="ef-lab-toolbar"><span>8 HANDS-ON ACTIVITIES</span><span>Values बदलें • परिणाम देखें</span></div><div class="ef-feature-grid"><button class="ef-feature-card" data-lab="ohm"><span class="ef-feature-icon">⚡</span><b>Ohm’s Law</b><small>Voltage, current और resistance</small></button><button class="ef-feature-card" data-lab="lens"><span class="ef-feature-icon">🔎</span><b>Convex Lens</b><small>Focal length और image distance</small></button><button class="ef-feature-card" data-lab="ph"><span class="ef-feature-icon">🧪</span><b>pH Explorer</b><small>Acid, neutral और base</small></button><button class="ef-feature-card" data-lab="math"><span class="ef-feature-icon">📐</span><b>Maths Graph</b><small>Linear equation का graph</small></button><button class="ef-feature-card" data-lab="speed"><span class="ef-feature-icon">🚴</span><b>Speed Lab</b><small>Distance और time से speed</small></button><button class="ef-feature-card" data-lab="force"><span class="ef-feature-icon">🧲</span><b>Newton’s Second Law</b><small>Force = mass × acceleration</small></button><button class="ef-feature-card" data-lab="density"><span class="ef-feature-icon">🧊</span><b>Density Lab</b><small>Mass और volume का संबंध</small></button><button class="ef-feature-card" data-lab="energy"><span class="ef-feature-icon">🔋</span><b>Kinetic Energy</b><small>Mass और velocity से ऊर्जा</small></button></div><section id="labActivity" class="ef-lab-stage"><h3>एक activity चुनें</h3><p>हर activity में values बदलकर परिणाम देख सकते हैं।</p></section>');
 const stage=$("labActivity");
 const threeDHost=document.createElement("section");threeDHost.id="studyMeld3DLab";stage.parentNode.insertBefore(threeDHost,stage);
 import("./studymeld-lab-3d.js?v=20").then(module=>module.mountStudyMeldLab3D(threeDHost)).catch(error=>{threeDHost.className="sm3d-lab";threeDHost.textContent="3D model unavailable. Existing interactive learning activities remain available.";console.warn("StudyMeld 3D Lab could not load:",error);});
 function ohm(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • ELECTRICITY</span><h3>Ohm’s Law Simulator</h3><p>सूत्र: V = I × R</p></div><label>Voltage: <b id="ohmVLabel">6 V</b></label><input id="ohmV" type="range" min="1" max="24" value="6"><label>Resistance: <b id="ohmRLabel">3 Ω</b></label><input id="ohmR" type="range" min="1" max="24" value="3"><div class="ef-lab-result"><small>Current (I = V ÷ R)</small><strong id="ohmResult">2 A</strong></div><p class="hint">Try changing voltage or resistance. Current updates instantly.</p>';}
 function lens(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • LIGHT</span><h3>Convex Lens Explorer</h3><p>Thin lens formula: 1/f = 1/v − 1/u (sign convention applied)</p></div><label>Focal length: <b id="lensFLabel">10 cm</b></label><input id="lensF" type="range" min="5" max="30" value="10"><label>Object distance: <b id="lensULabel">30 cm</b></label><input id="lensU" type="range" min="8" max="100" value="30"><div class="ef-lab-result"><small>Image distance (magnitude)</small><strong id="lensResult">15 cm</strong><span id="lensNature">Real, inverted image</span></div><p class="hint">जब object focal point के बाहर हो, image की दूरी बदलती है।</p>';}
 function ph(){stage.innerHTML='<div class="ef-lab-title"><span>CHEMISTRY • ACIDS, BASES AND SALTS</span><h3>pH Scale Explorer</h3><p>काल्पनिक solution का pH बदलें और उसका स्वभाव समझें।</p></div><label>pH value: <b id="phLabel">7</b></label><input id="phValue" type="range" min="0" max="14" value="7"><div class="ef-lab-result"><small>Solution nature</small><strong id="phResult">Neutral</strong><span id="phExplain">pH 7 पर solution neutral होता है।</span></div><p class="hint">यह एक शैक्षणिक मॉडल है, वास्तविक रसायन प्रयोग नहीं।</p>';}
 function math(){stage.innerHTML='<div class="ef-lab-title"><span>MATHEMATICS • COORDINATE GEOMETRY</span><h3>Linear Graph Explorer</h3><p>y = mx + c</p></div><label>Slope (m): <b id="slopeLabel">2</b></label><input id="slope" type="range" min="-5" max="5" value="2"><label>Intercept (c): <b id="interceptLabel">1</b></label><input id="intercept" type="range" min="-5" max="5" value="1"><div class="ef-graph-wrap"><svg id="lineGraph" viewBox="0 0 320 220" role="img" aria-label="Linear equation graph"><path d="M160 8V212 M8 110H312" stroke="#9aabc0" stroke-width="1.5"/><path id="graphLine" d="M8 0L312 0" stroke="#438fc9" stroke-width="3" fill="none"/></svg></div><p class="ef-lab-result"><small>Current equation</small><strong id="equationResult">y = 2x + 1</strong></p>';}

 function speed(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • MOTION</span><h3>Speed Lab</h3><p>Speed = Distance ÷ Time</p></div><label>Distance: <b id="speedDLabel">100 m</b></label><input id="speedD" type="range" min="10" max="500" value="100"><label>Time: <b id="speedTLabel">20 s</b></label><input id="speedT" type="range" min="1" max="100" value="20"><div class="ef-lab-result"><small>Average speed</small><strong id="speedResult">5 m/s</strong><span>एक ही दूरी कम समय में तय करने पर speed बढ़ती है।</span></div>';}
 function force(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • FORCE</span><h3>Newton’s Second Law</h3><p>F = m × a</p></div><label>Mass: <b id="massLabel">5 kg</b></label><input id="massValue" type="range" min="1" max="50" value="5"><label>Acceleration: <b id="accelLabel">2 m/s²</b></label><input id="accelValue" type="range" min="1" max="20" value="2"><div class="ef-lab-result"><small>Net force</small><strong id="forceResult">10 N</strong><span>Mass या acceleration बढ़ाने से force बदलता है।</span></div>';}
 function density(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • MATTER</span><h3>Density Lab</h3><p>Density = Mass ÷ Volume</p></div><label>Mass: <b id="densityMassLabel">200 g</b></label><input id="densityMass" type="range" min="10" max="1000" value="200"><label>Volume: <b id="densityVolumeLabel">100 cm³</b></label><input id="densityVolume" type="range" min="10" max="500" value="100"><div class="ef-lab-result"><small>Density</small><strong id="densityResult">2 g/cm³</strong><span>समान volume में अधिक mass का अर्थ अधिक density है।</span></div>';}
 function energy(){stage.innerHTML='<div class="ef-lab-title"><span>PHYSICS • ENERGY</span><h3>Kinetic Energy Lab</h3><p>KE = ½ × m × v²</p></div><label>Mass: <b id="energyMassLabel">2 kg</b></label><input id="energyMass" type="range" min="1" max="50" value="2"><label>Velocity: <b id="energyVelocityLabel">5 m/s</b></label><input id="energyVelocity" type="range" min="0" max="30" value="5"><div class="ef-lab-result"><small>Kinetic energy</small><strong id="energyResult">25 J</strong><span>Velocity दोगुनी होने पर kinetic energy चार गुनी होती है।</span></div>';}
 $("view").querySelectorAll("[data-lab]").forEach(b=>b.onclick=()=>{if(b.dataset.lab==="ohm")ohm();if(b.dataset.lab==="lens")lens();if(b.dataset.lab==="ph")ph();if(b.dataset.lab==="math")math();if(b.dataset.lab==="speed")speed();if(b.dataset.lab==="force")force();if(b.dataset.lab==="density")density();if(b.dataset.lab==="energy")energy();stage.scrollIntoView({behavior:"smooth",block:"start"});});

 const visual=document.createElement("div");visual.className="sm-lab-visual";visual.setAttribute("aria-live","polite");
 function updateVisual(){
  const active=stage.querySelector("input");if(!active)return;
  const val=id=>Number($(id)?.value||0);
  let label="",fraction=0;
  if($("ohmV")){label="Current (A)";fraction=Math.min(1,val("ohmV")/Math.max(1,val("ohmR"))/24);}
  else if($("phValue")){label="pH scale";fraction=val("phValue")/14;}
  else if($("speedD")){label="Distance (m)";fraction=val("speedD")/500;}
  else if($("massValue")){label="Mass (kg)";fraction=val("massValue")/Number($("massValue").max);}
  else if($("densityMass")){label="Mass (g)";fraction=val("densityMass")/Number($("densityMass").max);}
  else if($("energyVelocity")){label="Velocity (m/s)";fraction=val("energyVelocity")/Number($("energyVelocity").max);}
  else if($("lensF")){label="Focal length (cm)";fraction=val("lensF")/Number($("lensF").max);}
  else if($("slope")){label="Slope position";fraction=(val("slope")+5)/10;}
  if(!label)return;
  visual.innerHTML='<svg viewBox="0 0 300 42" role="img" aria-label="'+esc(label)+' visual scale"><rect x="2" y="12" width="296" height="18" rx="9" fill="#dbeafe"/><rect x="2" y="12" width="'+Math.max(0,Math.min(296,296*fraction))+'" height="18" rx="9" fill="#0284c7"/></svg><small>'+esc(label)+' · visual scale</small>';
  stage.append(visual);
 }
 stage.closest(".panel").querySelectorAll("[data-lab]").forEach(b=>b.addEventListener("click",updateVisual));
 stage.addEventListener("input",updateVisual);
 stage.addEventListener("input",e=>{
  if(e.target.id==="ohmV"||e.target.id==="ohmR"){const v=Number($("ohmV").value),r=Number($("ohmR").value);$("ohmVLabel").textContent=v+" V";$("ohmRLabel").textContent=r+" Ω";$("ohmResult").textContent=(v/r).toFixed(2)+" A";}
  if(e.target.id==="lensF"||e.target.id==="lensU"){const f=Number($("lensF").value),u=Number($("lensU").value);$("lensFLabel").textContent=f+" cm";$("lensULabel").textContent=u+" cm";const v=f*u/(u-f);$("lensResult").textContent=(u===f?"At infinity":v.toFixed(1)+" cm");$("lensNature").textContent=u>f?"Real, inverted image":"Virtual image (object inside focal length)";}
  if(e.target.id==="speedD"||e.target.id==="speedT"){const d=Number($("speedD").value),t=Number($("speedT").value);$("speedDLabel").textContent=d+" m";$("speedTLabel").textContent=t+" s";$("speedResult").textContent=(d/t).toFixed(2)+" m/s";}
  if(e.target.id==="massValue"||e.target.id==="accelValue"){const m=Number($("massValue").value),a=Number($("accelValue").value);$("massLabel").textContent=m+" kg";$("accelLabel").textContent=a+" m/s²";$("forceResult").textContent=(m*a)+" N";}
  if(e.target.id==="densityMass"||e.target.id==="densityVolume"){const m=Number($("densityMass").value),v=Number($("densityVolume").value);$("densityMassLabel").textContent=m+" g";$("densityVolumeLabel").textContent=v+" cm³";$("densityResult").textContent=(m/v).toFixed(2)+" g/cm³";}
  if(e.target.id==="energyMass"||e.target.id==="energyVelocity"){const m=Number($("energyMass").value),v=Number($("energyVelocity").value);$("energyMassLabel").textContent=m+" kg";$("energyVelocityLabel").textContent=v+" m/s";$("energyResult").textContent=(.5*m*v*v).toFixed(1)+" J";}
  if(e.target.id==="phValue"){const p=Number($("phValue").value);$("phLabel").textContent=p;$("phResult").textContent=p<7?"Acidic":p>7?"Basic / Alkaline":"Neutral";$("phExplain").textContent=p<7?"pH 7 से कम: acidity बढ़ने पर pH कम होता है।":p>7?"pH 7 से अधिक: basic nature दिखाता है।":"pH 7 पर neutral solution होता है।";}
  if(e.target.id==="slope"||e.target.id==="intercept"){const m=Number($("slope").value),c=Number($("intercept").value);$("slopeLabel").textContent=m;$("interceptLabel").textContent=c;$("equationResult").textContent="y = "+m+"x "+(c<0?"− "+Math.abs(c):"+ "+c);const y1=110-(m*-5+c)*18,y2=110-(m*5+c)*18;$("graphLine").setAttribute("d","M 8 "+Math.max(-200,Math.min(420,y1))+" L 312 "+Math.max(-200,Math.min(420,y2)));}
 });
 ohm();updateVisual();
};

window.studyPlanPage=async function(){
 const snap=await getDoc(doc(db,"roles",auth.currentUser.uid)),profile=snap.exists()?snap.data():{},className=String(profile.className||"");
 setPage("AI Personal Study Plan",'<p class="ef-page-lead">अपनी पढ़ाई की स्थिति बताइए। AI आपके लिए एक practical study plan बनाएगा।</p><div class="ef-plan-form"><div class="ef-form-grid"><div><label>Class</label><input id="planClass" value="'+esc(className)+'" placeholder="Class 10"></div><div><label>Daily study time</label><select id="planHours"><option value="1">1 hour</option><option value="2" selected>2 hours</option><option value="3">3 hours</option><option value="4">4 hours</option></select></div><div><label>Exam / target date</label><input id="planDate" type="date"></div></div><label>Subjects and weak chapters</label><textarea id="planWeak" rows="4" maxlength="1600" placeholder="Example: Maths – Trigonometry, Science – Electricity; English – Grammar"></textarea><label>What is your main goal?</label><input id="planGoal" maxlength="180" placeholder="Board exam revision, improve concepts, daily practice…"><button id="makeStudyPlan" class="primary">✦ Create My Study Plan</button><p id="planStatus" class="hint" role="status"></p></div><article id="studyPlanResult" class="ef-plan-result" hidden></article>');
 const key="ef-study-plan-"+auth.currentUser.uid;
 const old=localStorage.getItem(key);if(old){$("studyPlanResult").hidden=false;$("studyPlanResult").innerHTML='<h3>Your saved study plan</h3><pre>'+esc(old)+'</pre>';}
 $("makeStudyPlan").onclick=async()=>{const b=$("makeStudyPlan"),data={className:$("planClass").value.trim(),hours:$("planHours").value,date:$("planDate").value,weak:$("planWeak").value.trim(),goal:$("planGoal").value.trim()};if(!data.className||!data.weak){$("planStatus").textContent="Class और weak chapters भरें।";return;}b.disabled=true;$("planStatus").textContent="AI is preparing your plan…";try{const r=await api("generatePersonalStudyPlan",{className:data.className,hours:data.hours,date:data.date,weak:data.weak,goal:data.goal});const answer=String(r.answer||"Plan could not be generated.");localStorage.setItem(key,answer);$("studyPlanResult").hidden=false;$("studyPlanResult").innerHTML='<h3>Your personalised study plan</h3><pre>'+esc(answer)+'</pre><button id="refreshStudyPlan" class="secondary">Create another plan</button>';$("refreshStudyPlan").onclick=()=>$("makeStudyPlan").click();$("planStatus").textContent="Study plan saved on this device.";}catch(e){$("planStatus").textContent=e.message;}finally{b.disabled=false;}};
};

document.addEventListener("click",async event=>{
 const trigger=event.target.closest("[data-ai-custom-test]");if(!trigger)return;
 event.preventDefault();
 const chat=$("tutorChat");if(!chat)return;
 if($("customAiTestForm")){$("customAiTestForm").scrollIntoView({behavior:"smooth"});return;}
 const form=document.createElement("section");form.id="customAiTestForm";form.className="ef-custom-test-form";form.innerHTML='<div class="ef-lab-title"><span>EDUFUTURE • AI अभ्यास</span><h3>अपना अभ्यास टेस्ट बनाएँ</h3><p>यह निजी अभ्यास है। प्रश्न और विकल्प हर बार नए क्रम में दिखेंगे।</p></div><div class="ef-form-grid"><div><label>विषय</label><input id="customTestSubject" placeholder="जैसे: गणित / विज्ञान"></div><div><label>अध्याय / टॉपिक</label><input id="customTestTopic" placeholder="जैसे: प्रकाश / बीजगणित"></div><div><label>कठिनाई स्तर</label><select id="customTestDifficulty"><option value="Easy">आसान</option><option value="Medium" selected>मध्यम</option><option value="Hard">कठिन</option></select></div><div><label>प्रश्नों की संख्या</label><select id="customTestCount"><option>5</option><option selected>10</option><option>15</option><option>20</option><option>25</option><option>30</option><option>40</option><option>50</option></select></div></div><div class="ef-test-duration"><span>⏱ समय अपने-आप तय होगा</span><small>लगभग 1.2 मिनट प्रति प्रश्न • टेस्ट शुरू होते ही उलटी गिनती चलेगी</small></div><button id="generateCustomAiTest" class="primary">हिंदी में टेस्ट तैयार करें</button><p id="customTestStatus" class="hint" aria-live="polite"></p><div id="customTestQuestions"></div>';
 chat.append(form);form.scrollIntoView({behavior:"smooth"});

 $("generateCustomAiTest").onclick=async()=>{
  const b=$("generateCustomAiTest"),subject=$("customTestSubject").value.trim(),topic=$("customTestTopic").value.trim(),difficulty=$("customTestDifficulty").value,count=Number($("customTestCount").value),minutes=Math.max(5,Math.ceil(count*1.2)),className=$("tutorClass")?.value||"Class 10";
  if(!subject||!topic){$("customTestStatus").textContent="कृपया विषय और अध्याय दोनों भरें।";return;}
  b.disabled=true;$("customTestStatus").textContent="आपके लिए हिंदी में "+count+" प्रश्न तैयार हो रहे हैं…";
  try{
   const result=await api("generatePrivateCustomTest",{className,subject,topic,difficulty,count});
   const rawQuestions=(result.questions||[]).slice(0,count);
   if(rawQuestions.length!==count||rawQuestions.some(q=>!q.question||!Array.isArray(q.options)||q.options.length!==4||!Number.isInteger(q.answer)||q.answer<0||q.answer>3))throw Error("AI ने अधूरे प्रश्न दिए। फिर से प्रयास करें।");
   const shuffleArray=a=>{const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;};
   const qs=shuffleArray(rawQuestions).map(q=>{const opts=shuffleArray(q.options.map((label,i)=>({label,correct:i===q.answer})));return {...q,options:opts.map(x=>x.label),answer:opts.findIndex(x=>x.correct)};});
   let index=0,answers={},secondsLeft=minutes*60,timerId=null,finished=false;
   const resultBox=$("customTestQuestions");
   function finishTest(auto=false){
    if(finished)return;finished=true;if(timerId)clearInterval(timerId);
    const score=qs.reduce((n,q,i)=>n+(answers[i]===q.answer?1:0),0);
    const used=minutes*60-secondsLeft;
    resultBox.innerHTML='<div class="ef-lab-result"><small>'+(auto?'समय पूरा • टेस्ट अपने-आप जमा हुआ':'अभ्यास का परिणाम')+'</small><strong>'+score+' / '+qs.length+'</strong><span>समय: '+Math.floor(used/60)+' मिनट '+(used%60)+' सेकंड • कोई rank या leaderboard नहीं।</span></div>'+qs.map((q,i)=>'<article class="ef-test-review"><b>Q'+(i+1)+'. '+esc(q.question)+'</b><p>आपका उत्तर: '+(answers[i]===undefined?"उत्तर नहीं दिया":esc(q.options[answers[i]]))+'</p><p>सही उत्तर: '+esc(q.options[q.answer])+'</p><p>'+esc(q.explanation||"")+'</p></article>').join("");
   }
   function draw(){
    const q=qs[index];
    resultBox.innerHTML='<div class="ef-test-top"><div><small>प्रश्न '+(index+1)+' / '+qs.length+'</small><div class="ef-test-progress-track"><span style="width:'+((index+1)/qs.length*100)+'%"></span></div></div><div class="ef-test-clock" id="customTestTimer">⏱ '+Math.floor(secondsLeft/60)+':'+String(secondsLeft%60).padStart(2,"0")+'</div></div><h4>'+esc(q.question)+'</h4>'+q.options.map((o,i)=>'<label class="ef-test-option"><input type="radio" name="customTestAnswer" value="'+i+'" '+(answers[index]===i?"checked":"")+'>'+esc(o)+'</label>').join("")+'<div class="ef-test-nav">'+(index?'<button id="customTestPrev" class="secondary">पिछला</button>':'<span></span>')+(index<qs.length-1?'<button id="customTestNext" class="primary">अगला</button>':'<button id="customTestSubmit" class="primary">टेस्ट जमा करें</button>')+'</div>';
    resultBox.querySelectorAll('input[name="customTestAnswer"]').forEach(x=>x.onchange=()=>answers[index]=Number(x.value));
    $("customTestPrev")?.addEventListener("click",()=>{index--;draw()});
    $("customTestNext")?.addEventListener("click",()=>{index++;draw()});
    $("customTestSubmit")?.addEventListener("click",()=>finishTest(false));
   }
   draw();
   timerId=setInterval(()=>{if(finished)return;secondsLeft=Math.max(0,secondsLeft-1);const clock=$("customTestTimer");if(clock)clock.textContent="⏱ "+Math.floor(secondsLeft/60)+":"+String(secondsLeft%60).padStart(2,"0");if(secondsLeft===0)finishTest(true);},1000);
   $("customTestStatus").textContent="टेस्ट तैयार है। आपके पास "+minutes+" मिनट हैं। शुभकामनाएँ!";
  }catch(e){$("customTestStatus").textContent=e.message;}finally{b.disabled=false;}
 };
});

/* Educational models, rendered locally as SVG */
(()=>{
const models=[
["Atom",'<g fill="none" stroke="#0284c7" stroke-width="3"><ellipse cx="80" cy="65" rx="55" ry="21"/><ellipse cx="80" cy="65" rx="55" ry="21" transform="rotate(60 80 65)"/><ellipse cx="80" cy="65" rx="55" ry="21" transform="rotate(120 80 65)"/></g><circle cx="80" cy="65" r="15" fill="url(#G)"/><circle cx="28" cy="59" r="7" fill="#fbbf24"/>'],
["Solar System",'<circle cx="80" cy="65" r="24" fill="#fbbf24"/><g fill="none" stroke="#64748b" stroke-width="2"><ellipse cx="80" cy="65" rx="42" ry="30"/><ellipse cx="80" cy="65" rx="65" ry="47"/></g><circle cx="116" cy="48" r="9" fill="url(#G)"/><circle cx="25" cy="88" r="12" fill="#818cf8"/>'],
["Geometry Cube",'<path d="M80 12L133 40L80 68L27 40Z" fill="#a5f3fc"/><path d="M27 40L80 68V121L27 91Z" fill="#0284c7"/><path d="M80 68L133 40V91L80 121Z" fill="url(#G)"/>'],
["AI Neural Sphere",'<circle cx="80" cy="65" r="48" fill="url(#G)"/><path d="M40 48L70 32L105 43L119 75L89 103L48 87L40 48L80 66L105 43M70 32L80 66L89 103M48 87L80 66L119 75" fill="none" stroke="#fff" stroke-width="2"/><g fill="#fff"><circle cx="40" cy="48" r="5"/><circle cx="70" cy="32" r="5"/><circle cx="80" cy="66" r="7"/><circle cx="105" cy="43" r="5"/><circle cx="89" cy="103" r="5"/><circle cx="48" cy="87" r="5"/></g>'],
["Book Stack",'<g stroke="#fff" stroke-width="2"><path d="M25 88L99 70L139 88L64 109Z" fill="#38bdf8"/><path d="M25 88V102L64 121V109Z" fill="#0369a1"/><path d="M64 109L139 88V102L64 121Z" fill="#e0f2fe"/><path d="M22 65L96 47L136 65L61 86Z" fill="#fbbf24"/><path d="M22 65V79L61 98V86Z" fill="#d97706"/><path d="M61 86L136 65V79L61 98Z" fill="#fef3c7"/><path d="M27 42L101 24L141 42L66 63Z" fill="url(#G)"/><path d="M27 42V56L66 75V63Z" fill="#4338ca"/><path d="M66 63L141 42V56L66 75Z" fill="#e0e7ff"/></g>']
];
function gallery(){
const root=document.createElement("div");root.className="sm-model-gallery";root.setAttribute("aria-label","Explore educational models");
models.forEach(([name,art])=>{
const b=document.createElement("button");b.type="button";b.className="sm-model";b.setAttribute("aria-label","Tilt "+name+" model");b.setAttribute("aria-pressed","false");
const id="smModel"+Math.random().toString(36).slice(2);
b.innerHTML='<svg viewBox="0 0 160 130" aria-hidden="true"><defs><radialGradient id="'+id+'" cx=".3" cy=".25" r=".8"><stop stop-color="#a5f3fc"/><stop offset=".5" stop-color="#38bdf8"/><stop offset="1" stop-color="#4338ca"/></radialGradient></defs>'+art.replaceAll("url(#G)","url(#"+id+")")+'</svg><span>'+name+'</span>';
b.addEventListener("pointermove",e=>{if(e.pointerType==="touch"||matchMedia("(prefers-reduced-motion: reduce)").matches)return;const r=b.getBoundingClientRect();b.style.transform="rotateX("+((.5-(e.clientY-r.top)/r.height)*12)+"deg) rotateY("+(((e.clientX-r.left)/r.width-.5)*12)+"deg)";});
b.addEventListener("pointerleave",()=>b.style.transform="");b.addEventListener("blur",()=>b.style.transform="");
b.addEventListener("click",()=>{const on=b.getAttribute("aria-pressed")!=="true";b.setAttribute("aria-pressed",String(on));b.style.transform=on?"rotateY(10deg) rotateX(5deg)":"";});
root.append(b);
});return root;
}
function mount(){
const hero=document.querySelector(".sm-hero");if(hero&&!hero.querySelector(".sm-model-gallery"))hero.append(gallery());
const view=document.getElementById("view");if(view&&view.children.length&&!view.querySelector(".sm-model-gallery")){
const section=document.createElement("section");section.className="sm-model-section";const h=document.createElement("h2");h.textContent="3D Learning Lab";section.append(h,gallery());view.append(section);}
}
let queued=false;const schedule=()=>{if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;mount();});};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",schedule,{once:true});else schedule();
const view=document.getElementById("view");if(view)new MutationObserver(schedule).observe(view,{childList:true});
})();
