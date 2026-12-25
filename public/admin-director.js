import {el,action,readRows,writeRow,uid} from "./skills-certification.js";
// Teaching Director presentation. Persistence and publishing are supplied
// by the application's existing course service, not by this UI module.
export function mountTeachingDirector(container, {generateDraft, saveDraft, publishDraft}) {
  container.replaceChildren();
  const title = document.createElement("h2");
  title.textContent = "AI Teaching Director";
  const form = document.createElement("form");
  const topic = document.createElement("input");
  topic.placeholder = "Course topic";
  topic.required = true;
  const generate = document.createElement("button");
  generate.type = "submit";
  generate.textContent = "Generate draft";
  const editor = document.createElement("textarea");
  editor.rows = 14;
  editor.placeholder = "Review the syllabus, lessons, practicals, quizzes and notes here.";
  const save = document.createElement("button");
  save.type = "button";
  save.textContent = "Save draft";
  const publish = document.createElement("button");
  publish.type = "button";
  publish.textContent = "Approve & Publish";
  const status = document.createElement("p");
  status.setAttribute("aria-live", "polite");
  let draftId = null;
  publish.disabled = true;
  const busy = value => {
    generate.disabled = value;
    save.disabled = value;
    publish.disabled = value || !draftId;
  };
  const persist = async () => {
    const content = JSON.parse(editor.value);
    const result = await saveDraft({id:draftId, title:topic.value.trim(), content, status:"draft"});
    if (!result || !result.id) throw new Error("Draft was not saved.");
    draftId = result.id;
  };
  form.append(topic, generate);
  container.append(title, form, editor, save, publish, status);
  form.addEventListener("submit", async e => {
    e.preventDefault();
    busy(true);
    draftId = null;
    try {
      const draft = await generateDraft(topic.value.trim());
      editor.value = JSON.stringify(draft, null, 2);
      status.textContent = "Review the draft, then save it.";
    } catch { status.textContent = "Draft generation failed."; }
    finally { busy(false); }
  });
  save.addEventListener("click", async () => {
    busy(true);
    try { await persist(); status.textContent = "Draft saved."; }
    catch { status.textContent = "Could not save. Check the draft JSON."; }
    finally { busy(false); }
  });
  publish.addEventListener("click", async () => {
    if (!draftId || !confirm("Publish this reviewed draft to students?")) return;
    busy(true);
    try {
      await persist();
      await publishDraft(draftId);
      status.textContent = "Published.";
      draftId = null;
    } catch { status.textContent = "Publishing failed."; }
    finally { busy(false); }
  });
}


// Admin workspace UI. The application's data service determines access.
export function mountAdminWorkspace(container) {
  container.replaceChildren();
  const message=el("p","",container);
  message.setAttribute("aria-live","polite");
  const report=(s)=>{message.textContent=s;};
  const editor=el("section",null,container);
  const collections=["courses","batches","lessons","enrollments","practicalSubmissions","vivaSubmissions","certificates"];
  const select=el("select",null,editor);
  collections.forEach(name=>{const o=el("option",name,select);o.value=name;});
  const list=el("div",null,editor);
  const id=el("input",null,editor); id.placeholder="Record ID (blank for new)";
  const json=el("textarea",null,editor); json.rows=10;
  json.value=JSON.stringify({title:"",status:"draft",track:"skills",coverUrl:"",logoUrl:"",modules:[],questions:[]},null,2);
  const load=async()=>{
    list.replaceChildren();
    const rows=await readRows(select.value);
    rows.forEach(row=>{
      const item=el("article",null,list);
      el("p",(row.title||row.studentName||row.id)+" — "+(row.status||""),item);
      action(item,"Edit",()=>{id.value=row.id;json.value=JSON.stringify(row,null,2);});
      if(["enrollments","practicalSubmissions","vivaSubmissions","certificates"].includes(select.value)){
        for(const status of ["approved","rejected"]) action(item,status,async()=>{
          if(!confirm("Update this review status?"))return;
          const patch={status};
          if(select.value==="certificates" && status==="approved"){
            patch.certificateId="SM-"+crypto.randomUUID().replaceAll("-","").toUpperCase();
            patch.approvedAt=new Date().toISOString();
          }
          await writeRow(select.value,row.id,patch);report("Review saved.");await load();
        });
        if(select.value==="enrollments") action(item,"Grant extra attempt",async()=>{
          await writeRow("enrollments",row.id,{extraAttempts:Number(row.extraAttempts||0)+1});
          report("Extra attempt recorded.");await load();
        });
      }
    });
    if(!rows.length)el("p","No records.",list);
  };
  select.onchange=()=>{id.value="";load().catch(e=>report(e.message));};
  action(editor,"Refresh records",load);
  action(editor,"New record",()=>{id.value="";json.value=JSON.stringify({title:"",status:"draft"},null,2);});
  const save=async status=>{
    const data=JSON.parse(json.value);
    const key=id.value.trim()||crypto.randomUUID();
    if(status) data.status=status;
    delete data.id;
    await writeRow(select.value,key,data);id.value=key;report("Record saved.");await load();
  };
  action(editor,"Save record",()=>save());
  action(editor,"Publish",()=>save("published"));
  action(editor,"Unpublish",()=>save("draft"));
  const director=el("section",null,container);
  mountTeachingDirector(director,{
    generateDraft:async topic=>({title:topic,track:"skills",modules:[
      {title:"Foundations",lessons:[{title:"Introduction to "+topic,notes:""}]},
      {title:"Practice",lessons:[{title:"Apply "+topic,notes:""}],practical:"",viva:[]}
    ],questions:[],revisionNotes:""}),
    saveDraft:async draft=>{
      const key=draft.id||crypto.randomUUID();
      await writeRow("aiDrafts",key,{title:draft.title,content:draft.content,status:"draft"});
      return {id:key};
    },
    publishDraft:async key=>{
      const row=(await readRows("aiDrafts")).find(r=>r.id===key);
      if(!row)throw new Error("Draft not found.");
      await writeRow("courses","draft-"+key,{...row.content,status:"published"});
      await writeRow("aiDrafts",key,{status:"published"});
      report("Draft published as a course.");
    }
  });
}
