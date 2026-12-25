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
