// Starter curriculum outlines. These are drafts, not published courses.
// Dynamic courses must be supplied by the application's course data source.
const outlines = [
  [
    "prompt-engineering",
    "Prompt Engineering",
    "Prompt structure",
    "Write a prompt with context and a clear output format.",
    "How does context change an answer?"
  ],
  [
    "ai-workflow-automation",
    "AI Workflow Automation",
    "Workflow design",
    "Map a task into trigger, steps and output.",
    "When should a workflow require human review?"
  ],
  [
    "ai-content-media",
    "AI Content and Media",
    "Media planning",
    "Create a storyboard for an educational explainer.",
    "How do you check media accuracy?"
  ],
  [
    "api-integration-agents",
    "AI Agents and Chatbots",
    "Conversation design",
    "Design a support chatbot conversation.",
    "How is an agent different from a scripted bot?"
  ],
  [
    "rag-systems",
    "Retrieval-Augmented Generation (RAG)",
    "Retrieval basics",
    "Sketch a document question-answering pipeline.",
    "Why retrieve sources before answering?"
  ],
  [
    "python-ai-data",
    "Python for AI and Data",
    "Python data types",
    "Summarize a small CSV using Python.",
    "How do lists and dictionaries differ?"
  ],
  [
    "fine-tuning-models",
    "AI Fine-Tuning",
    "Training examples",
    "Prepare a small labeled example dataset.",
    "When is fine-tuning useful?"
  ],
  [
    "machine-learning",
    "Machine Learning",
    "Supervised learning",
    "Plan a train and test split for a classifier.",
    "What is overfitting?"
  ],
  [
    "deep-learning",
    "Deep Learning",
    "Neural networks",
    "Draw a network for a simple classification task.",
    "What does a hidden layer do?"
  ],
  [
    "natural-language-processing",
    "Natural Language Processing (NLP)",
    "Text processing",
    "Design a text classification exercise.",
    "What is tokenization?"
  ],
  [
    "computer-vision",
    "Computer Vision",
    "Image classification",
    "Plan an image classification dataset.",
    "How can lighting affect a model?"
  ],
  [
    "data-science-analytics",
    "Data Analytics",
    "Data cleaning",
    "Clean a sample table and summarize its columns.",
    "How do missing values affect analysis?"
  ],
  [
    "ai-ethics-safety",
    "AI Ethics and Safety",
    "Fairness and privacy",
    "Review a hypothetical AI system for bias.",
    "What is a fairness trade-off?"
  ],
  [
    "voice-audio-ai",
    "Voice, TTS and STT",
    "Speech fundamentals",
    "Design a speech-to-text evaluation exercise.",
    "How do TTS and STT differ?"
  ],
  [
    "vector-databases",
    "Vector Databases (Pinecone & ChromaDB)",
    "Embeddings",
    "Plan a semantic search collection.",
    "What does vector similarity measure?"
  ],
  [
    "mlops-deployment",
    "MLOps",
    "Model lifecycle",
    "Sketch a model monitoring plan.",
    "Why monitor a deployed model?"
  ],
  [
    "spoken-english",
    "Spoken English",
    "Everyday introductions",
    "Write and practice a short self-introduction.",
    "How do you ask a polite follow-up question?"
  ]
];

export const skillsCatalogue = outlines.map(([id,title,topic,practical,viva]) => ({
  id, title, track: "skills", status: "draft",
  modules: [
    {title: "Foundations", lessons: [{title: topic, status: "draft"}]},
    {title: "Practice and review", lessons: [{title: "Apply " + topic, status: "draft"}],
      practical, viva: [viva]}
  ]
}));

export function mergeSkillsCatalogue(adminCourses = []) {
  const courses = new Map(skillsCatalogue.map(course => [course.id, course]));
  for (const course of adminCourses) {
    if (!course || typeof course.id !== "string" || course.track !== "skills") continue;
    courses.set(course.id, course);
  }
  return [...courses.values()];
}

export function catalogueStatus(course) {
  return course.status === "published" ? "Published" : "In Review";
}


// Presentation helpers. The caller must supply records from the existing
// certificate service; these helpers do not issue or approve certificates.
export function renderApprovedCertificate(container, record) {
  container.replaceChildren();
  if (!record || record.status !== "approved" || record.track !== "skills" ||
      !record.certificateId) {
    container.textContent = "Certificate is not available.";
    return false;
  }
  const sheet = document.createElement("section");
  sheet.className = "studymeld-certificate-sheet";
  sheet.style.cssText = "background:#fff;color:#142c51;border:6px double #3375b8;padding:32px;text-align:center;font-family:Georgia,serif;";
  const add = (tag, text, css = "") => {
    const el = document.createElement(tag);
    el.textContent = text;
    el.style.cssText = css;
    sheet.append(el);
  };
  add("p", "StudyMeld", "font:700 22px system-ui;color:#2672b5;");
  add("h1", "Certificate of Completion");
  add("p", "This certifies that");
  add("h2", record.studentName || "");
  add("p", "has completed the skills course");
  add("h3", record.courseTitle || "");
  add("p", "Certificate ID: " + record.certificateId);
  if (record.approvedAt) add("p", "Approved: " + String(record.approvedAt));
  container.append(sheet);
  return true;
}

// Print only the rendered certificate in a separate document. The browser's
// print dialog also offers Save as PDF where supported.
export function printCertificate(sheet) {
  if (!sheet || !sheet.classList.contains("studymeld-certificate-sheet")) return;
  const frame = document.createElement("iframe");
  frame.title = "Print certificate";
  frame.style.cssText = "position:fixed;width:0;height:0;border:0;";
  document.body.append(frame);
  const doc = frame.contentDocument;
  doc.title = "StudyMeld Certificate";
  doc.body.append(doc.importNode(sheet, true));
  frame.contentWindow.addEventListener("afterprint", () => frame.remove(), {once:true});
  frame.contentWindow.focus();
  frame.contentWindow.print();
}

// Public lookup UI. Supply the existing verification service as lookup(id).
// It should return a public certificate record or null, not a student profile.
export function mountCertificateLookup(container, lookup) {
  container.replaceChildren();
  const form = document.createElement("form");
  const label = document.createElement("label");
  label.textContent = "Certificate ID ";
  const input = document.createElement("input");
  input.required = true;
  input.placeholder = "Enter certificate ID";
  label.append(input);
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Verify certificate";
  const result = document.createElement("div");
  result.setAttribute("aria-live", "polite");
  form.append(label, submit);
  container.append(form, result);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    const id = input.value.trim();
    if (!id) return;
    submit.disabled = true;
    result.textContent = "Checking…";
    try {
      const record = await lookup(id);
      if (!record || record.status !== "approved" || record.track !== "skills") {
        result.textContent = "No approved certificate found.";
      } else {
        renderApprovedCertificate(result, record);
      }
    } catch {
      result.textContent = "Unable to verify right now. Please try again.";
    } finally {
      submit.disabled = false;
    }
  });
}
