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
