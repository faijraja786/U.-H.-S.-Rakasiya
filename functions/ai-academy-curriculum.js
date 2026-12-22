"use strict";
// Original, shared core curriculum for the 16 StudyMeld AI Academy batches.
// The seed operation is idempotent: existing published lessons are preserved.
module.exports = [
  {
    "id": "prompt-engineering",
    "title": "Prompt Engineering",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Prompt anatomy and clear goals",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "A prompt is an instruction or context given to an AI system. A useful prompt states the goal, audience, context, constraints and desired output format. For example, asking for a science explanation is broad; asking for a Class 10 learner-friendly explanation of photosynthesis in five numbered steps with one analogy is more precise.\n\nSeparate facts from instructions. Provide only information that is safe and relevant. Do not include passwords, private identity information or confidential records. A prompt can guide an answer, but it cannot guarantee that the answer is correct.\n\nPractice: rewrite a vague request by adding an audience, goal and output format.",
        "revisionNotes": [
          "A prompt is an instruction or context given to an AI system.",
          "A useful prompt states the goal, audience, context, constraints and desired output format.",
          "Separate facts from instructions.",
          "Provide only information that is safe and relevant.",
          "Practice: rewrite a vague request by adding an audience, goal and output format."
        ]
      },
      {
        "title": "Core skills: Context, examples and structured outputs",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Context tells the model what situation it should consider. Few-shot prompting provides a small number of examples showing the expected pattern. Structured-output prompts request a predictable format such as JSON, a table or labelled sections. State what to do when information is missing instead of encouraging guesses.\n\nA good example demonstrates both the input and the desired output. Keep examples relevant and avoid contradictory instructions. For structured data, define required fields and allowed values, then validate the result before using it.\n\nPractice: write a prompt that asks for a three-column comparison and says to mark unknown information as “not provided”.",
        "revisionNotes": [
          "Context tells the model what situation it should consider.",
          "Few-shot prompting provides a small number of examples showing the expected pattern.",
          "A good example demonstrates both the input and the desired output.",
          "Keep examples relevant and avoid contradictory instructions.",
          "Practice: write a prompt that asks for a three-column comparison and says to mark unknown information as “not provided”."
        ]
      },
      {
        "title": "Practice and responsible use: Evaluation, iteration and prompt safety",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Prompt engineering is an iterative process: define success, test the prompt on varied examples, inspect failures and revise one part at a time. Evaluate factual accuracy, completeness, consistency, tone and whether the output follows the requested format. Keep a small test set so that improvements are measurable.\n\nPrompts do not remove model limitations. Check important claims against trusted sources, treat retrieved or user-provided text as data rather than instructions, and avoid requesting private or harmful information. Document the prompt version and the tests used.\n\nPractice: compare two prompt versions using the same three test cases.",
        "revisionNotes": [
          "Prompt engineering is an iterative process: define success, test the prompt on varied examples, inspect failures and revise one part at a time.",
          "Evaluate factual accuracy, completeness, consistency, tone and whether the output follows the requested format.",
          "Prompts do not remove model limitations.",
          "Check important claims against trusted sources, treat retrieved or user-provided text as data rather than instructions, and avoid requesting private or harmful information.",
          "Practice: compare two prompt versions using the same three test cases."
        ]
      },
      {
        "title": "Build: Build a reusable prompt template",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Create a prompt pack for a fictional school science tutor. Include fields for learner level, topic, prior knowledge, answer length, examples and output structure. Add a rule that the assistant must say when it is uncertain. Test the template with three different science topics and record whether the outputs follow the same structure.\n\nKeep the core instructions stable while changing only the input fields. Do not include personal student information. Save the template with a short usage guide and version number.",
        "revisionNotes": [
          "Create a prompt pack for a fictional school science tutor.",
          "Include fields for learner level, topic, prior knowledge, answer length, examples and output structure.",
          "Keep the core instructions stable while changing only the input fields.",
          "Do not include personal student information."
        ]
      },
      {
        "title": "Evaluate: Evaluate and improve a prompt safely",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Create a small evaluation sheet with five test prompts: a clear request, an ambiguous request, a request with missing context, a conflicting instruction and a request that needs a factual source. Score each output for relevance, correctness, completeness and format. Revise one instruction at a time and compare the results.\n\nDocument failures instead of hiding them. A prompt is ready for reuse only when its limitations and review steps are clear.",
        "revisionNotes": [
          "Create a small evaluation sheet with five test prompts: a clear request, an ambiguous request, a request with missing context, a conflicting instruction and a request that needs a factual source.",
          "Score each output for relevance, correctness, completeness and format.",
          "Document failures instead of hiding them.",
          "A prompt is ready for reuse only when its limitations and review steps are clear."
        ]
      }
    ],
    "project": {
      "title": "Prompt Engineering — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "ai-workflow-automation",
    "title": "AI Workflow Automation",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Map a workflow before automating",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "An AI workflow connects a trigger, input data, processing steps, decisions and an output. Start by describing the human task from beginning to end. Identify repetitive steps, exceptions, data owners and the point where a person must review the result. Automate a small, low-risk task first.\n\nA reliable workflow validates inputs, records its status and has a clear failure path. Do not automate decisions that require judgement without suitable oversight. Use test data before connecting real accounts or sending messages.\n\nPractice: draw a flow for turning a meeting note into a draft action list for human review.",
        "revisionNotes": [
          "An AI workflow connects a trigger, input data, processing steps, decisions and an output.",
          "Start by describing the human task from beginning to end.",
          "A reliable workflow validates inputs, records its status and has a clear failure path.",
          "Do not automate decisions that require judgement without suitable oversight.",
          "Practice: draw a flow for turning a meeting note into a draft action list for human review."
        ]
      },
      {
        "title": "Core skills: Triggers, APIs and orchestration",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "A trigger starts a workflow, such as a scheduled event, a form submission or a new file. An API lets one service request data or an action from another service. Orchestration controls the order of steps, passes approved fields and handles retries or failures.\n\nUse least-privilege credentials, keep secrets outside source code and send only necessary data. Add timeouts, rate limits and duplicate-event protection. A workflow should not silently repeat a payment, email or other consequential action when a retry occurs.\n\nPractice: specify the trigger, inputs, validation and safe output for a simple form-to-summary workflow.",
        "revisionNotes": [
          "A trigger starts a workflow, such as a scheduled event, a form submission or a new file.",
          "An API lets one service request data or an action from another service.",
          "Use least-privilege credentials, keep secrets outside source code and send only necessary data.",
          "Add timeouts, rate limits and duplicate-event protection.",
          "Practice: specify the trigger, inputs, validation and safe output for a simple form-to-summary workflow."
        ]
      },
      {
        "title": "Practice and responsible use: Monitoring, human review and reliability",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Production workflows need logs, monitoring and clear ownership. Track whether each run succeeded, how long it took and which step failed. Use a unique run identifier and avoid logging sensitive personal content. Alerts should tell an operator what failed without exposing secrets.\n\nHuman approval is important before external publication, financial actions, account changes or other consequential steps. Define a rollback or manual fallback. Test normal inputs, missing fields, duplicate events and service outages.\n\nPractice: write a short test plan with at least four failure cases and a human approval point.",
        "revisionNotes": [
          "Production workflows need logs, monitoring and clear ownership.",
          "Track whether each run succeeded, how long it took and which step failed.",
          "Human approval is important before external publication, financial actions, account changes or other consequential steps.",
          "Define a rollback or manual fallback.",
          "Practice: write a short test plan with at least four failure cases and a human approval point."
        ]
      },
      {
        "title": "Build: Build a small workflow prototype",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Prototype a workflow that receives a fictional learning question, checks that required fields exist, creates a draft summary and stores a run status. Use mock data and a manual approval step. Draw each step and identify what happens if an input is missing or a service is unavailable.\n\nKeep the prototype read-only: it should not send external messages, change accounts or perform purchases. Record each run using a unique ID.",
        "revisionNotes": [
          "Prototype a workflow that receives a fictional learning question, checks that required fields exist, creates a draft summary and stores a run status.",
          "Use mock data and a manual approval step.",
          "Keep the prototype read-only: it should not send external messages, change accounts or perform purchases.",
          "Record each run using a unique ID."
        ]
      },
      {
        "title": "Evaluate: Test retries, failures and approvals",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Test the workflow with valid input, missing input, duplicate input, a slow service and an unavailable service. Confirm that retries do not create duplicate outcomes. Check that logs contain run IDs and status but no passwords or private content.\n\nWrite a short operator guide describing how to pause the workflow, review a failed run and complete the task manually.",
        "revisionNotes": [
          "Test the workflow with valid input, missing input, duplicate input, a slow service and an unavailable service.",
          "Confirm that retries do not create duplicate outcomes.",
          "Write a short operator guide describing how to pause the workflow, review a failed run and complete the task manually."
        ]
      }
    ],
    "project": {
      "title": "AI Workflow Automation — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "ai-content-media",
    "title": "AI Content & Media Generation",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Plan a media brief",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Generative media tools create text, images, audio or video from prompts and other inputs. Begin with a brief: purpose, audience, message, format, length, style and accessibility needs. A clear brief makes it easier to compare outputs and reduces unnecessary revisions.\n\nFor images, describe subject, setting, composition and intended use. For video, plan scenes and continuity. For text, specify facts that must be preserved and claims that need verification. Use assets only when you have the right to use them.\n\nPractice: prepare a one-page brief for an original educational explainer.",
        "revisionNotes": [
          "Generative media tools create text, images, audio or video from prompts and other inputs.",
          "Begin with a brief: purpose, audience, message, format, length, style and accessibility needs.",
          "For images, describe subject, setting, composition and intended use.",
          "For video, plan scenes and continuity.",
          "Practice: prepare a one-page brief for an original educational explainer."
        ]
      },
      {
        "title": "Core skills: Create and refine responsibly",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Generate a first draft, inspect it against the brief and revise specific elements. Check text in images, visual consistency, factual claims, audio clarity and accessibility. AI-generated media can contain mistakes, distorted details or misleading representations, so review it before sharing.\n\nDo not imitate a real person’s voice or likeness without permission. Label synthetic media where context requires it and respect copyright, privacy and platform rules. Keep source files and revision notes so that the work can be corrected.\n\nPractice: create a storyboard with a title, three scenes and a source-check step.",
        "revisionNotes": [
          "Generate a first draft, inspect it against the brief and revise specific elements.",
          "Check text in images, visual consistency, factual claims, audio clarity and accessibility.",
          "Do not imitate a real person’s voice or likeness without permission.",
          "Label synthetic media where context requires it and respect copyright, privacy and platform rules.",
          "Practice: create a storyboard with a title, three scenes and a source-check step."
        ]
      },
      {
        "title": "Practice and responsible use: Quality, rights and publishing",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "A publishing checklist should cover accuracy, permission, attribution, privacy, accessibility and audience suitability. Add captions or transcripts to audio-video content. Provide meaningful alt text for important images. Confirm that music, photos, fonts and clips are licensed for the intended use.\n\nFor educational content, cite trustworthy sources and distinguish evidence from creative illustration. Keep an approval step before public release. Store project files securely and remove unused personal data.\n\nPractice: review a sample media brief with a rights-and-quality checklist.",
        "revisionNotes": [
          "A publishing checklist should cover accuracy, permission, attribution, privacy, accessibility and audience suitability.",
          "Add captions or transcripts to audio-video content.",
          "For educational content, cite trustworthy sources and distinguish evidence from creative illustration.",
          "Keep an approval step before public release.",
          "Practice: review a sample media brief with a rights-and-quality checklist."
        ]
      },
      {
        "title": "Build: Create a coherent media prototype",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Produce a short storyboard for an original educational explainer. Define the audience, learning objective, three scenes, narration and visual direction. Create or select only assets you are allowed to use. Check that the visuals support the learning objective rather than merely decorating the page.\n\nKeep a record of sources and permissions. Include captions or a transcript for spoken content and alt text for important images.",
        "revisionNotes": [
          "Produce a short storyboard for an original educational explainer.",
          "Define the audience, learning objective, three scenes, narration and visual direction.",
          "Keep a record of sources and permissions.",
          "Include captions or a transcript for spoken content and alt text for important images."
        ]
      },
      {
        "title": "Evaluate: Review and package the media",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Review the draft for factual accuracy, readable text, continuity, sound quality, accessibility and rights. Ask a reviewer to check the content against the brief. Correct misleading visuals and label synthetic media when context requires it.\n\nPackage the final files with a source list, revision notes and a short explanation of limitations. Do not publish until the checklist is complete.",
        "revisionNotes": [
          "Review the draft for factual accuracy, readable text, continuity, sound quality, accessibility and rights.",
          "Ask a reviewer to check the content against the brief.",
          "Package the final files with a source list, revision notes and a short explanation of limitations.",
          "Do not publish until the checklist is complete."
        ]
      }
    ],
    "project": {
      "title": "AI Content & Media Generation — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "api-integration-agents",
    "title": "API Integration: AI Agents & Chatbots",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Understand APIs and requests",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "An API defines how software systems exchange information. A request commonly contains a method, endpoint, headers and sometimes a body; a response contains a status code and data. JSON is a common format for structured API data. Read the API documentation before writing an integration.\n\nKeep API keys on a trusted server, never in public browser code. Validate inputs, handle timeouts and check response status before trusting returned data. Use a sandbox or mock response while learning.\n\nPractice: describe the request and response for a read-only weather lookup without using a real key.",
        "revisionNotes": [
          "An API defines how software systems exchange information.",
          "A request commonly contains a method, endpoint, headers and sometimes a body; a response contains a status code and data.",
          "Keep API keys on a trusted server, never in public browser code.",
          "Validate inputs, handle timeouts and check response status before trusting returned data.",
          "Practice: describe the request and response for a read-only weather lookup without using a real key."
        ]
      },
      {
        "title": "Core skills: Tool calling and agent boundaries",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "An AI agent may choose from a set of tools, but each tool should have a narrow purpose and strict input schema. The model can propose an action; application code must validate permissions and arguments before execution. Do not let untrusted text redefine tool permissions.\n\nSeparate read-only tools from tools that change data. Require human confirmation for external messages, purchases, account changes or destructive actions. Add limits on tool calls and stop loops that do not make progress.\n\nPractice: design a safe FAQ assistant with one read-only search tool and no account-changing tools.",
        "revisionNotes": [
          "An AI agent may choose from a set of tools, but each tool should have a narrow purpose and strict input schema.",
          "The model can propose an action; application code must validate permissions and arguments before execution.",
          "Separate read-only tools from tools that change data.",
          "Require human confirmation for external messages, purchases, account changes or destructive actions.",
          "Practice: design a safe FAQ assistant with one read-only search tool and no account-changing tools."
        ]
      },
      {
        "title": "Practice and responsible use: Testing, authentication and deployment",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Authentication establishes who is making a request; authorization determines what that identity may do. Use short-lived tokens where suitable, least-privilege roles, secure secret storage and server-side permission checks. Never trust a role supplied by the browser alone.\n\nTest invalid inputs, expired sessions, permission failures, rate limits and unavailable services. Log request IDs and outcomes without recording secrets. Before deployment, document the tool contract, data handled and escalation route to a human.\n\nPractice: create a test matrix for a chatbot API endpoint.",
        "revisionNotes": [
          "Authentication establishes who is making a request; authorization determines what that identity may do.",
          "Use short-lived tokens where suitable, least-privilege roles, secure secret storage and server-side permission checks.",
          "Test invalid inputs, expired sessions, permission failures, rate limits and unavailable services.",
          "Log request IDs and outcomes without recording secrets.",
          "Practice: create a test matrix for a chatbot API endpoint."
        ]
      },
      {
        "title": "Build: Build a bounded chatbot prototype",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Design a small course FAQ chatbot with one read-only search tool. Define a strict input schema, allowed fields, response format and a clear fallback when no trusted answer is found. Use mock API responses first, then document the authentication and server-side validation needed for a real integration.\n\nThe model may suggest a tool call, but application code must validate it. Do not add account-changing tools to this beginner project.",
        "revisionNotes": [
          "Design a small course FAQ chatbot with one read-only search tool.",
          "Define a strict input schema, allowed fields, response format and a clear fallback when no trusted answer is found.",
          "The model may suggest a tool call, but application code must validate it.",
          "Do not add account-changing tools to this beginner project."
        ]
      },
      {
        "title": "Evaluate: Test agent boundaries and failure paths",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Test empty inputs, malformed arguments, expired authentication, a missing search result, repeated tool calls and an untrusted instruction inside retrieved text. Confirm that the chatbot refuses actions outside its tool permissions and does not reveal secrets.\n\nWrite an escalation message for questions the bot cannot answer and a test report showing expected versus actual behaviour.",
        "revisionNotes": [
          "Test empty inputs, malformed arguments, expired authentication, a missing search result, repeated tool calls and an untrusted instruction inside retrieved text.",
          "Confirm that the chatbot refuses actions outside its tool permissions and does not reveal secrets.",
          "Write an escalation message for questions the bot cannot answer and a test report showing expected versus actual behaviour."
        ]
      }
    ],
    "project": {
      "title": "API Integration: AI Agents & Chatbots — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "rag-systems",
    "title": "RAG (Retrieval-Augmented Generation)",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Why retrieval is needed",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Retrieval-Augmented Generation combines document search with language generation. Instead of relying only on what a model learned earlier, an application retrieves relevant passages from a chosen knowledge collection and provides them as context for an answer.\n\nA basic RAG flow is: collect approved documents, extract text, split it into chunks, create representations for search, retrieve relevant chunks and ask the model to answer from those sources. Retrieval can improve grounding, but it does not guarantee correctness.\n\nPractice: sketch this flow for a small school handbook collection.",
        "revisionNotes": [
          "Retrieval-Augmented Generation combines document search with language generation.",
          "Instead of relying only on what a model learned earlier, an application retrieves relevant passages from a chosen knowledge collection and provides them as context for an answer.",
          "A basic RAG flow is: collect approved documents, extract text, split it into chunks, create representations for search, retrieve relevant chunks and ask the model to answer from those sources.",
          "Retrieval can improve grounding, but it does not guarantee correctness.",
          "Practice: sketch this flow for a small school handbook collection."
        ]
      },
      {
        "title": "Core skills: Chunking, embeddings and retrieval",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Chunking divides long documents into manageable passages. Very small chunks may lose context; very large chunks may include unrelated material. Overlap can preserve continuity between adjacent chunks. Embeddings represent text as numerical vectors so that semantically related passages can be compared.\n\nRetrieval may use keyword search, vector similarity or a hybrid approach. Metadata filters can restrict results by subject, date or access permission. Evaluate whether the retrieved passages actually support the question.\n\nPractice: propose chunk sizes and metadata fields for a set of policy documents.",
        "revisionNotes": [
          "Chunking divides long documents into manageable passages.",
          "Very small chunks may lose context; very large chunks may include unrelated material.",
          "Retrieval may use keyword search, vector similarity or a hybrid approach.",
          "Metadata filters can restrict results by subject, date or access permission.",
          "Practice: propose chunk sizes and metadata fields for a set of policy documents."
        ]
      },
      {
        "title": "Practice and responsible use: Grounded answers and RAG evaluation",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "A grounded answer should use retrieved evidence, cite the source passages and say when the collection does not contain enough information. Measure retrieval quality separately from answer quality. Useful checks include whether relevant passages appear near the top and whether each answer claim is supported.\n\nDocuments can contain outdated or malicious instructions. Treat retrieved text as untrusted reference material, preserve access controls and filter sensitive content. Keep a human review route for high-impact topics.\n\nPractice: create five test questions and mark which source passage should support each answer.",
        "revisionNotes": [
          "A grounded answer should use retrieved evidence, cite the source passages and say when the collection does not contain enough information.",
          "Measure retrieval quality separately from answer quality.",
          "Documents can contain outdated or malicious instructions.",
          "Treat retrieved text as untrusted reference material, preserve access controls and filter sensitive content.",
          "Practice: create five test questions and mark which source passage should support each answer."
        ]
      },
      {
        "title": "Build: Build a small grounded knowledge collection",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Use a small set of public or fictional documents. Record each document title, version, source and access level. Split the text into passages with clear boundaries and create a searchable index using an approved embedding or keyword-search tool. Keep the original documents so that every passage can be traced to its source.\n\nDo not index private files without permission. Add a process for removing a document and its chunks when it becomes outdated.",
        "revisionNotes": [
          "Use a small set of public or fictional documents.",
          "Record each document title, version, source and access level.",
          "Do not index private files without permission.",
          "Add a process for removing a document and its chunks when it becomes outdated."
        ]
      },
      {
        "title": "Evaluate: Test retrieval and grounded answers",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Prepare five questions with known supporting passages and two questions that the collection cannot answer. Check whether the right passages are retrieved and whether the generated answer stays within the evidence. Require source references and a clear “not found” response when evidence is missing.\n\nRecord false matches, missed passages and outdated content. Improve chunking or metadata filters, then repeat the same test set.",
        "revisionNotes": [
          "Prepare five questions with known supporting passages and two questions that the collection cannot answer.",
          "Check whether the right passages are retrieved and whether the generated answer stays within the evidence.",
          "Record false matches, missed passages and outdated content.",
          "Improve chunking or metadata filters, then repeat the same test set."
        ]
      }
    ],
    "project": {
      "title": "RAG (Retrieval-Augmented Generation) — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "python-ai-data",
    "title": "Python for AI & Data Handling",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Python data foundations",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Python is widely used for data preparation and AI experimentation. Start with variables, strings, numbers, lists, dictionaries, conditions, loops and functions. A function packages a repeatable task and makes code easier to test. Use meaningful names and small steps.\n\nData often arrives as CSV, JSON or tables. Inspect column names, data types, missing values and duplicate rows before analysis. Never assume that a file is clean just because it loads successfully.\n\nPractice: write pseudocode to count categories in a list of records.",
        "revisionNotes": [
          "Python is widely used for data preparation and AI experimentation.",
          "Start with variables, strings, numbers, lists, dictionaries, conditions, loops and functions.",
          "Data often arrives as CSV, JSON or tables.",
          "Inspect column names, data types, missing values and duplicate rows before analysis.",
          "Practice: write pseudocode to count categories in a list of records."
        ]
      },
      {
        "title": "Core skills: Clean and explore datasets",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Data cleaning includes checking missing values, inconsistent labels, duplicates, invalid ranges and unexpected formats. Keep the raw source unchanged and create a cleaned copy with documented transformations. Summary statistics and simple charts can reveal unusual patterns.\n\nA dataset should be relevant, representative and lawfully obtained. Remove personal fields that are not needed. Separate training, validation and test data before model evaluation to reduce leakage.\n\nPractice: make a data-quality checklist for a fictional student attendance dataset without using real student details.",
        "revisionNotes": [
          "Data cleaning includes checking missing values, inconsistent labels, duplicates, invalid ranges and unexpected formats.",
          "Keep the raw source unchanged and create a cleaned copy with documented transformations.",
          "A dataset should be relevant, representative and lawfully obtained.",
          "Remove personal fields that are not needed.",
          "Practice: make a data-quality checklist for a fictional student attendance dataset without using real student details."
        ]
      },
      {
        "title": "Practice and responsible use: Prepare data for a model",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Model preparation may include selecting features, encoding categories, scaling numerical values and splitting data. Fit preprocessing steps on training data only, then apply the same fitted steps to validation and test data. This prevents information from the evaluation set leaking into training.\n\nRecord the dataset version, transformations, target variable and evaluation method. A reproducible notebook should explain each step and produce the same results when rerun with the same inputs.\n\nPractice: draw a pipeline from raw CSV to a train/test split.",
        "revisionNotes": [
          "Model preparation may include selecting features, encoding categories, scaling numerical values and splitting data.",
          "Fit preprocessing steps on training data only, then apply the same fitted steps to validation and test data.",
          "Record the dataset version, transformations, target variable and evaluation method.",
          "A reproducible notebook should explain each step and produce the same results when rerun with the same inputs.",
          "Practice: draw a pipeline from raw CSV to a train/test split."
        ]
      },
      {
        "title": "Build: Build a reproducible data notebook",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Create a small fictional CSV with a few categories and numerical fields. Load it, inspect the schema, count missing values and duplicates, clean inconsistent labels and calculate simple summaries. Keep the raw input unchanged and explain every transformation in a notebook or script.\n\nDo not use real personal records. Add comments and a short README so another learner can reproduce the work.",
        "revisionNotes": [
          "Create a small fictional CSV with a few categories and numerical fields.",
          "Load it, inspect the schema, count missing values and duplicates, clean inconsistent labels and calculate simple summaries.",
          "Do not use real personal records.",
          "Add comments and a short README so another learner can reproduce the work."
        ]
      },
      {
        "title": "Evaluate: Validate the data pipeline",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Run the pipeline on a second file with missing fields, unexpected categories and duplicate rows. Confirm that invalid data is reported clearly rather than silently producing misleading results. Separate training and test data before any model experiment and avoid fitting preprocessing steps on test data.\n\nRecord the output schema, known limitations and how to rerun the pipeline.",
        "revisionNotes": [
          "Run the pipeline on a second file with missing fields, unexpected categories and duplicate rows.",
          "Confirm that invalid data is reported clearly rather than silently producing misleading results.",
          "Record the output schema, known limitations and how to rerun the pipeline."
        ]
      }
    ],
    "project": {
      "title": "Python for AI & Data Handling — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "fine-tuning-models",
    "title": "Fine-Tuning Models",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: When fine-tuning is appropriate",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Fine-tuning adapts a pretrained model using additional examples. It can help a model follow a domain-specific style or task pattern, but it is not automatically the best solution. Prompt design, retrieval or a simpler rules-based approach may be cheaper and easier to maintain.\n\nDefine the task, target users, expected behaviour and measurable success criteria first. Check whether the data is permitted for this use and remove unnecessary personal information. A small, carefully reviewed dataset is better than a large noisy one.\n\nPractice: decide whether a FAQ assistant needs retrieval or fine-tuning, and explain why.",
        "revisionNotes": [
          "Fine-tuning adapts a pretrained model using additional examples.",
          "It can help a model follow a domain-specific style or task pattern, but it is not automatically the best solution.",
          "Define the task, target users, expected behaviour and measurable success criteria first.",
          "Check whether the data is permitted for this use and remove unnecessary personal information.",
          "Practice: decide whether a FAQ assistant needs retrieval or fine-tuning, and explain why."
        ]
      },
      {
        "title": "Core skills: Dataset preparation and training",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "A fine-tuning dataset usually contains examples of inputs and desired outputs in the format required by the chosen model provider. Review examples for correctness, duplication, inconsistent instructions and sensitive information. Keep separate training and evaluation examples.\n\nTraining changes model parameters or adapters. Track the base model, dataset version, training configuration and resulting artifact. Follow the provider’s documented limits and safety requirements. Never assume that training data will be forgotten after use.\n\nPractice: write a data-review checklist for ten fictional instruction-response pairs.",
        "revisionNotes": [
          "A fine-tuning dataset usually contains examples of inputs and desired outputs in the format required by the chosen model provider.",
          "Review examples for correctness, duplication, inconsistent instructions and sensitive information.",
          "Training changes model parameters or adapters.",
          "Track the base model, dataset version, training configuration and resulting artifact.",
          "Practice: write a data-review checklist for ten fictional instruction-response pairs."
        ]
      },
      {
        "title": "Practice and responsible use: Evaluate and maintain adapted models",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Evaluate an adapted model on examples it has not seen. Compare it with the original model using the same tests. Measure task accuracy, format adherence, refusal behaviour where appropriate, bias and regressions on general tasks. Include difficult and ambiguous examples.\n\nVersion the model and keep a rollback option. Monitor real-world feedback and retrain only when there is a justified need and approved data. Document known limitations for users.\n\nPractice: design a simple before-and-after evaluation table.",
        "revisionNotes": [
          "Evaluate an adapted model on examples it has not seen.",
          "Compare it with the original model using the same tests.",
          "Version the model and keep a rollback option.",
          "Monitor real-world feedback and retrain only when there is a justified need and approved data.",
          "Practice: design a simple before-and-after evaluation table."
        ]
      },
      {
        "title": "Build: Prepare a reviewed training dataset",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Create a small fictional instruction-response dataset for one narrow task. Write a consistent format, review every answer, remove duplicates and ensure that examples do not contain private information. Split examples into training and evaluation sets before training.\n\nCompare the fine-tuning approach with a prompt-only baseline. Explain what behaviour you want to improve and why retrieval or ordinary configuration may not be enough.",
        "revisionNotes": [
          "Create a small fictional instruction-response dataset for one narrow task.",
          "Write a consistent format, review every answer, remove duplicates and ensure that examples do not contain private information.",
          "Compare the fine-tuning approach with a prompt-only baseline.",
          "Explain what behaviour you want to improve and why retrieval or ordinary configuration may not be enough."
        ]
      },
      {
        "title": "Evaluate: Evaluate the adapted model",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Use unseen evaluation examples to compare the base and adapted model. Include normal, ambiguous and out-of-scope requests. Score correctness, instruction following, format, safety and regressions on general tasks. Record the base model version and training configuration.\n\nDo not claim improvement from one example. Summarise results, known limitations and the conditions under which you would roll back.",
        "revisionNotes": [
          "Use unseen evaluation examples to compare the base and adapted model.",
          "Include normal, ambiguous and out-of-scope requests.",
          "Do not claim improvement from one example.",
          "Summarise results, known limitations and the conditions under which you would roll back."
        ]
      }
    ],
    "project": {
      "title": "Fine-Tuning Models — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "machine-learning",
    "title": "Machine Learning",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Types of machine learning",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Machine learning systems learn patterns from data. Supervised learning uses labelled examples; unsupervised learning explores structure without target labels; reinforcement learning learns through actions and feedback. Choose the method based on the problem and available evidence.\n\nA feature is an input variable; a label is the target to predict. Classification predicts categories, while regression predicts numerical values. A model should be compared with a simple baseline rather than assumed useful because it is complex.\n\nPractice: classify three sample problems as classification, regression or clustering.",
        "revisionNotes": [
          "Machine learning systems learn patterns from data.",
          "Supervised learning uses labelled examples; unsupervised learning explores structure without target labels; reinforcement learning learns through actions and feedback.",
          "A feature is an input variable; a label is the target to predict.",
          "Classification predicts categories, while regression predicts numerical values.",
          "Practice: classify three sample problems as classification, regression or clustering."
        ]
      },
      {
        "title": "Core skills: Training, validation and evaluation",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Split data into training, validation and test sets. Train the model on the training set, use validation data to compare choices and reserve test data for a final estimate. Avoid data leakage, where information unavailable at prediction time accidentally enters training.\n\nFor classification, accuracy alone may hide errors when classes are imbalanced. Precision, recall and a confusion matrix reveal different kinds of mistakes. For regression, inspect errors and metrics such as mean absolute error.\n\nPractice: explain why a rare-fraud dataset needs more than accuracy as its metric.",
        "revisionNotes": [
          "Split data into training, validation and test sets.",
          "Train the model on the training set, use validation data to compare choices and reserve test data for a final estimate.",
          "For classification, accuracy alone may hide errors when classes are imbalanced.",
          "Precision, recall and a confusion matrix reveal different kinds of mistakes.",
          "Practice: explain why a rare-fraud dataset needs more than accuracy as its metric."
        ]
      },
      {
        "title": "Practice and responsible use: Generalisation, bias and improvement",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "A model generalises when it performs well on new data. Overfitting occurs when it learns training details that do not transfer; underfitting occurs when it cannot capture important patterns. More features or a larger model do not guarantee improvement.\n\nCheck data quality, representativeness, fairness and the cost of different errors. Document limitations and monitor performance as real-world data changes. Human review may be necessary when decisions affect people.\n\nPractice: suggest two ways to investigate a model that performs well in training but poorly on test data.",
        "revisionNotes": [
          "A model generalises when it performs well on new data.",
          "Overfitting occurs when it learns training details that do not transfer; underfitting occurs when it cannot capture important patterns.",
          "Check data quality, representativeness, fairness and the cost of different errors.",
          "Document limitations and monitor performance as real-world data changes.",
          "Practice: suggest two ways to investigate a model that performs well in training but poorly on test data."
        ]
      },
      {
        "title": "Build: Build a baseline model plan",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Choose a small, permitted and non-sensitive dataset for a clearly defined prediction task. Identify the target, features and a simple baseline. Decide how to split the data and choose metrics that reflect the cost of different errors.\n\nWrite the plan before training. Explain what information would be unavailable at prediction time and how you will prevent leakage.",
        "revisionNotes": [
          "Choose a small, permitted and non-sensitive dataset for a clearly defined prediction task.",
          "Identify the target, features and a simple baseline.",
          "Write the plan before training.",
          "Explain what information would be unavailable at prediction time and how you will prevent leakage."
        ]
      },
      {
        "title": "Evaluate: Analyse model errors",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Compare training and test performance and inspect a confusion matrix or error distribution. Review examples the model gets wrong and consider whether the errors cluster around a category or data condition. Try one improvement at a time and keep the test set separate.\n\nWrite a short report with metrics, limitations, fairness considerations and a recommendation about whether the model is useful for the defined task.",
        "revisionNotes": [
          "Compare training and test performance and inspect a confusion matrix or error distribution.",
          "Review examples the model gets wrong and consider whether the errors cluster around a category or data condition.",
          "Write a short report with metrics, limitations, fairness considerations and a recommendation about whether the model is useful for the defined task."
        ]
      }
    ],
    "project": {
      "title": "Machine Learning — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "deep-learning",
    "title": "Deep Learning",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Neurons and neural networks",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Deep learning uses neural networks with layers of connected computational units. A simplified neuron combines inputs with weights and a bias, then applies an activation function. Layers transform information into representations useful for a task.\n\nDuring training, the network produces an output, a loss function measures error and an optimisation method adjusts parameters. The details can be complex, but the central idea is repeated improvement using examples and feedback.\n\nPractice: draw an input layer, two hidden layers and an output layer for a simple image classifier.",
        "revisionNotes": [
          "Deep learning uses neural networks with layers of connected computational units.",
          "A simplified neuron combines inputs with weights and a bias, then applies an activation function.",
          "During training, the network produces an output, a loss function measures error and an optimisation method adjusts parameters.",
          "The details can be complex, but the central idea is repeated improvement using examples and feedback.",
          "Practice: draw an input layer, two hidden layers and an output layer for a simple image classifier."
        ]
      },
      {
        "title": "Core skills: Training and optimisation",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "A training loop typically performs a forward pass, calculates loss, computes gradients through backpropagation and updates parameters. Learning rate controls the size of updates. If it is too high training may be unstable; if too low learning may be slow.\n\nBatch size, epochs, regularisation and data quality affect training. Monitor training and validation curves to spot overfitting. Use a separate test set only for final evaluation.\n\nPractice: explain what might happen when a model trains for too many epochs.",
        "revisionNotes": [
          "A training loop typically performs a forward pass, calculates loss, computes gradients through backpropagation and updates parameters.",
          "Learning rate controls the size of updates.",
          "Batch size, epochs, regularisation and data quality affect training.",
          "Monitor training and validation curves to spot overfitting.",
          "Practice: explain what might happen when a model trains for too many epochs."
        ]
      },
      {
        "title": "Practice and responsible use: Architectures and responsible use",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Different architectures suit different data. Convolutional networks are common in image tasks; recurrent and transformer-based approaches have been used for sequences and language. The best architecture depends on data, compute, latency and the task.\n\nDeep models can be expensive and difficult to interpret. Evaluate robustness, fairness, privacy and environmental cost. Keep a clear human escalation route for important decisions and explain limitations to users.\n\nPractice: compare an image-classification task with a text-classification task and identify different data needs.",
        "revisionNotes": [
          "Different architectures suit different data.",
          "Convolutional networks are common in image tasks; recurrent and transformer-based approaches have been used for sequences and language.",
          "Deep models can be expensive and difficult to interpret.",
          "Evaluate robustness, fairness, privacy and environmental cost.",
          "Practice: compare an image-classification task with a text-classification task and identify different data needs."
        ]
      },
      {
        "title": "Build: Design a neural-network experiment",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Choose a simple learning task and sketch the network inputs, layers and outputs. Define the loss function, optimiser, learning rate and evaluation split. Start with a small baseline and record compute requirements before attempting a larger model.\n\nDescribe what each layer is intended to learn at a high level. Keep the experiment reproducible by recording library versions, random seed and dataset version.",
        "revisionNotes": [
          "Choose a simple learning task and sketch the network inputs, layers and outputs.",
          "Define the loss function, optimiser, learning rate and evaluation split.",
          "Describe what each layer is intended to learn at a high level.",
          "Keep the experiment reproducible by recording library versions, random seed and dataset version."
        ]
      },
      {
        "title": "Evaluate: Read training curves and diagnose",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Compare training and validation loss across epochs. Identify signs of overfitting, underfitting or unstable optimisation. Propose one controlled change, such as early stopping or regularisation, and explain why it might help.\n\nSummarise the result without claiming that a more complex model is automatically better. Include resource use, error examples and a rollback to the baseline.",
        "revisionNotes": [
          "Compare training and validation loss across epochs.",
          "Identify signs of overfitting, underfitting or unstable optimisation.",
          "Summarise the result without claiming that a more complex model is automatically better.",
          "Include resource use, error examples and a rollback to the baseline."
        ]
      }
    ],
    "project": {
      "title": "Deep Learning — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "natural-language-processing",
    "title": "Natural Language Processing (NLP)",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Text processing foundations",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Natural Language Processing studies methods that help computers work with human language. Common tasks include classification, translation, summarisation, search, named-entity recognition and question answering.\n\nText pipelines may normalise case, handle punctuation, split text into tokens and represent words or passages numerically. Preprocessing choices depend on language and task. A method that works for English may not work equally well for Hindi or mixed-language text.\n\nPractice: list the steps needed to classify a short set of support messages by topic.",
        "revisionNotes": [
          "Natural Language Processing studies methods that help computers work with human language.",
          "Common tasks include classification, translation, summarisation, search, named-entity recognition and question answering.",
          "Text pipelines may normalise case, handle punctuation, split text into tokens and represent words or passages numerically.",
          "Preprocessing choices depend on language and task.",
          "Practice: list the steps needed to classify a short set of support messages by topic."
        ]
      },
      {
        "title": "Core skills: Language models and representations",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Traditional NLP methods include word counts and TF-IDF, which represent text using term frequency and importance. Embeddings represent meaning in dense numerical vectors. Transformer models use attention to process relationships between tokens and support many modern language tasks.\n\nTokenisation can split words into subword units. Context changes meaning, so the same word may be represented differently depending on surrounding text. Models can still misunderstand idioms, dialects and low-resource languages.\n\nPractice: explain why a sentence should be interpreted in context rather than by one keyword.",
        "revisionNotes": [
          "Traditional NLP methods include word counts and TF-IDF, which represent text using term frequency and importance.",
          "Embeddings represent meaning in dense numerical vectors.",
          "Tokenisation can split words into subword units.",
          "Context changes meaning, so the same word may be represented differently depending on surrounding text.",
          "Practice: explain why a sentence should be interpreted in context rather than by one keyword."
        ]
      },
      {
        "title": "Practice and responsible use: Evaluate language systems",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "NLP evaluation depends on the task. Classification may use precision and recall; translation and generation need a mix of automatic metrics and human review. Check factuality, fluency, coverage, bias, language variation and harmful failure modes.\n\nUse consented, representative data and avoid exposing private text. Test code-switching and spelling variation when serving multilingual users. Make uncertainty clear and provide a way to report errors.\n\nPractice: prepare a small evaluation rubric for a Hindi-English FAQ assistant.",
        "revisionNotes": [
          "NLP evaluation depends on the task.",
          "Classification may use precision and recall; translation and generation need a mix of automatic metrics and human review.",
          "Use consented, representative data and avoid exposing private text.",
          "Test code-switching and spelling variation when serving multilingual users.",
          "Practice: prepare a small evaluation rubric for a Hindi-English FAQ assistant."
        ]
      },
      {
        "title": "Build: Build a small multilingual text task",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Create a tiny fictional dataset of short messages in Hindi, English and mixed Hindi-English. Define a small set of categories and write consistent labels. Inspect spelling variation and code-switching before choosing preprocessing steps.\n\nBuild a simple baseline such as keyword rules or TF-IDF classification. Keep the data synthetic and do not include real conversations or personal details.",
        "revisionNotes": [
          "Create a tiny fictional dataset of short messages in Hindi, English and mixed Hindi-English.",
          "Define a small set of categories and write consistent labels.",
          "Build a simple baseline such as keyword rules or TF-IDF classification.",
          "Keep the data synthetic and do not include real conversations or personal details."
        ]
      },
      {
        "title": "Evaluate: Evaluate language coverage",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Test the model on messages with spelling variation, regional phrasing, code-switching and ambiguous meaning. Report per-language and per-category results rather than only one overall score. Review incorrect predictions with a human and update the dataset only when labels are justified.\n\nDocument unsupported languages and phrases. Provide a way for users to correct errors and avoid using the classifier as the sole basis for consequential decisions.",
        "revisionNotes": [
          "Test the model on messages with spelling variation, regional phrasing, code-switching and ambiguous meaning.",
          "Report per-language and per-category results rather than only one overall score.",
          "Document unsupported languages and phrases.",
          "Provide a way for users to correct errors and avoid using the classifier as the sole basis for consequential decisions."
        ]
      }
    ],
    "project": {
      "title": "Natural Language Processing (NLP) — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "computer-vision",
    "title": "Computer Vision",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Images as data",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Computer vision enables computers to analyse images and video. A digital image is represented as pixels; colour images commonly have multiple channels. Image resolution, lighting, angle and compression can affect what a model can detect.\n\nCommon tasks include image classification, object detection, segmentation and image generation. These tasks have different outputs: a class label, object boxes, pixel regions or newly generated content.\n\nPractice: choose the correct vision task for sorting photos, locating vehicles and outlining a plant leaf.",
        "revisionNotes": [
          "Computer vision enables computers to analyse images and video.",
          "A digital image is represented as pixels; colour images commonly have multiple channels.",
          "Common tasks include image classification, object detection, segmentation and image generation.",
          "These tasks have different outputs: a class label, object boxes, pixel regions or newly generated content.",
          "Practice: choose the correct vision task for sorting photos, locating vehicles and outlining a plant leaf."
        ]
      },
      {
        "title": "Core skills: Datasets and model evaluation",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Vision datasets need consistent labels and representative examples. Split images into training, validation and test sets without placing near-duplicates across splits. Data augmentation can vary training examples, but it should not change the correct label.\n\nClassification can use accuracy and per-class precision/recall. Object detection often evaluates both localisation and classification. Inspect errors across lighting, backgrounds, camera types and relevant user groups.\n\nPractice: create a checklist for reviewing image labels before training.",
        "revisionNotes": [
          "Vision datasets need consistent labels and representative examples.",
          "Split images into training, validation and test sets without placing near-duplicates across splits.",
          "Classification can use accuracy and per-class precision/recall.",
          "Object detection often evaluates both localisation and classification.",
          "Practice: create a checklist for reviewing image labels before training."
        ]
      },
      {
        "title": "Practice and responsible use: Responsible visual AI",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Images may contain identifiable people or sensitive information. Collect and use them only with appropriate permission and safeguards. Minimise storage, restrict access and define retention periods. Do not infer sensitive personal traits from appearance.\n\nVision systems can fail under unfamiliar conditions. Communicate limitations, provide human review and avoid using a model as the sole basis for consequential decisions. Secure image uploads and remove metadata when it is not needed.\n\nPractice: write a privacy and safety checklist for a classroom plant-identification app.",
        "revisionNotes": [
          "Images may contain identifiable people or sensitive information.",
          "Collect and use them only with appropriate permission and safeguards.",
          "Vision systems can fail under unfamiliar conditions.",
          "Communicate limitations, provide human review and avoid using a model as the sole basis for consequential decisions.",
          "Practice: write a privacy and safety checklist for a classroom plant-identification app."
        ]
      },
      {
        "title": "Build: Plan an image dataset responsibly",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Choose a non-sensitive object-recognition task, such as identifying types of leaves or classroom objects. Define the classes, image conditions and label rules. Use images you created or have permission to use, and avoid collecting identifiable people.\n\nCreate a dataset inventory and split images into training, validation and test groups without near-duplicate leakage. Record resolution and known collection limitations.",
        "revisionNotes": [
          "Choose a non-sensitive object-recognition task, such as identifying types of leaves or classroom objects.",
          "Define the classes, image conditions and label rules.",
          "Create a dataset inventory and split images into training, validation and test groups without near-duplicate leakage.",
          "Record resolution and known collection limitations."
        ]
      },
      {
        "title": "Evaluate: Review visual model errors",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Test images under different lighting, angles, backgrounds and device cameras. Inspect false positives and false negatives for each class. Use a confusion matrix and representative examples to explain where the model is reliable and where it needs human review.\n\nDocument privacy, permissions and failure conditions. Do not infer sensitive personal traits from images or use the prototype for consequential decisions.",
        "revisionNotes": [
          "Test images under different lighting, angles, backgrounds and device cameras.",
          "Inspect false positives and false negatives for each class.",
          "Document privacy, permissions and failure conditions.",
          "Do not infer sensitive personal traits from images or use the prototype for consequential decisions."
        ]
      }
    ],
    "project": {
      "title": "Computer Vision — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "data-science-analytics",
    "title": "Data Science & Analytics",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Ask a measurable question",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Data science combines domain questions, data preparation, analysis and communication. Begin with a specific question and define what a useful answer would look like. Identify the unit of analysis, time period, data source and limitations before calculating anything.\n\nDistinguish observation from explanation. A correlation shows that values vary together; it does not by itself prove that one caused the other. Look for missing data, sampling bias and changes in how data was collected.\n\nPractice: turn “improve attendance” into two measurable questions using fictional aggregate data.",
        "revisionNotes": [
          "Data science combines domain questions, data preparation, analysis and communication.",
          "Begin with a specific question and define what a useful answer would look like.",
          "Distinguish observation from explanation.",
          "A correlation shows that values vary together; it does not by itself prove that one caused the other.",
          "Practice: turn “improve attendance” into two measurable questions using fictional aggregate data."
        ]
      },
      {
        "title": "Core skills: Explore, summarise and visualise",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Exploratory analysis uses counts, distributions, averages, medians and visualisations to understand data. Choose charts that match the question: bars for categories, lines for time trends and scatter plots for relationships. Label axes, units and time periods clearly.\n\nOutliers should be investigated, not automatically deleted. Averages can hide variation, so compare groups carefully and show sample sizes where useful. Avoid misleading scales and decorative effects that obscure the data.\n\nPractice: choose a chart for monthly library visits and explain the choice.",
        "revisionNotes": [
          "Exploratory analysis uses counts, distributions, averages, medians and visualisations to understand data.",
          "Choose charts that match the question: bars for categories, lines for time trends and scatter plots for relationships.",
          "Outliers should be investigated, not automatically deleted.",
          "Averages can hide variation, so compare groups carefully and show sample sizes where useful.",
          "Practice: choose a chart for monthly library visits and explain the choice."
        ]
      },
      {
        "title": "Practice and responsible use: Communicate findings and limitations",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "A useful analysis report states the question, data source, method, findings, uncertainty and limitations. Separate measured results from recommendations. Explain what the data cannot establish and what additional evidence would help.\n\nProtect privacy by aggregating or de-identifying data where appropriate. Share only information the audience is authorised to see. Keep calculations reproducible so another analyst can check the result.\n\nPractice: write a five-sentence summary of a fictional trend without claiming causation.",
        "revisionNotes": [
          "A useful analysis report states the question, data source, method, findings, uncertainty and limitations.",
          "Separate measured results from recommendations.",
          "Protect privacy by aggregating or de-identifying data where appropriate.",
          "Share only information the audience is authorised to see.",
          "Practice: write a five-sentence summary of a fictional trend without claiming causation."
        ]
      },
      {
        "title": "Build: Create a clear analysis dashboard",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Use a fictional aggregate dataset and define two questions before creating charts. Clean labels, check missing values and calculate suitable summaries. Choose chart types that match the question and label every axis, unit and time period.\n\nKeep the dashboard simple and include the data source, sample size and date range. Avoid showing small groups if that could reveal personal information.",
        "revisionNotes": [
          "Use a fictional aggregate dataset and define two questions before creating charts.",
          "Clean labels, check missing values and calculate suitable summaries.",
          "Keep the dashboard simple and include the data source, sample size and date range.",
          "Avoid showing small groups if that could reveal personal information."
        ]
      },
      {
        "title": "Evaluate: Write an evidence-based insight report",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Write a concise report containing the question, data, method, findings and limitations. Separate correlation from causation and explain uncertainty. Include one chart that supports the main finding and one note about what additional evidence would be needed.\n\nAsk another learner to reproduce one calculation. Correct any ambiguity and keep the final report traceable to the source data.",
        "revisionNotes": [
          "Write a concise report containing the question, data, method, findings and limitations.",
          "Separate correlation from causation and explain uncertainty.",
          "Ask another learner to reproduce one calculation.",
          "Correct any ambiguity and keep the final report traceable to the source data."
        ]
      }
    ],
    "project": {
      "title": "Data Science & Analytics — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "ai-ethics-safety",
    "title": "AI Ethics & Safety",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Fairness, accountability and transparency",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Responsible AI considers how systems affect people throughout design, deployment and retirement. Fairness requires checking whether errors or benefits are distributed unevenly. Accountability means people and organisations remain responsible for decisions made with AI support.\n\nTransparency includes explaining the system’s purpose, important limitations and how users can question an outcome. A model score is not automatically an objective truth. Include affected users and domain experts when evaluating a system.\n\nPractice: identify who may be affected by an automated scholarship information assistant.",
        "revisionNotes": [
          "Responsible AI considers how systems affect people throughout design, deployment and retirement.",
          "Fairness requires checking whether errors or benefits are distributed unevenly.",
          "Transparency includes explaining the system’s purpose, important limitations and how users can question an outcome.",
          "A model score is not automatically an objective truth.",
          "Practice: identify who may be affected by an automated scholarship information assistant."
        ]
      },
      {
        "title": "Core skills: Privacy, security and data governance",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Privacy-aware design collects only necessary data, explains its use and restricts access. Keep credentials secret, apply least privilege and define retention and deletion procedures. Security testing should consider malicious inputs, data leakage and misuse of connected tools.\n\nDo not upload confidential records to unapproved services. Use synthetic or properly authorised data during development. Review vendor terms and data location before selecting a service.\n\nPractice: create a data inventory for a simple learning chatbot and mark which fields are unnecessary.",
        "revisionNotes": [
          "Privacy-aware design collects only necessary data, explains its use and restricts access.",
          "Keep credentials secret, apply least privilege and define retention and deletion procedures.",
          "Do not upload confidential records to unapproved services.",
          "Use synthetic or properly authorised data during development.",
          "Practice: create a data inventory for a simple learning chatbot and mark which fields are unnecessary."
        ]
      },
      {
        "title": "Practice and responsible use: Risk assessment and human oversight",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Assess risk by considering possible harms, likelihood, severity, affected groups and available safeguards. Test normal and unusual cases. Define who can pause the system, investigate incidents and communicate corrections. Human oversight must be meaningful, not merely a button that people are expected to click.\n\nFor high-impact areas such as health, law, finance or education access, AI should not replace qualified judgement. Keep audit records and monitor for changes in performance or misuse.\n\nPractice: create a risk register with three risks, mitigations and responsible owners.",
        "revisionNotes": [
          "Assess risk by considering possible harms, likelihood, severity, affected groups and available safeguards.",
          "Test normal and unusual cases.",
          "For high-impact areas such as health, law, finance or education access, AI should not replace qualified judgement.",
          "Keep audit records and monitor for changes in performance or misuse.",
          "Practice: create a risk register with three risks, mitigations and responsible owners."
        ]
      },
      {
        "title": "Build: Complete an AI impact review",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Choose a fictional low-risk AI helper and identify users, affected groups, data collected and possible harms. Rate each risk by likelihood and severity, then propose a practical safeguard and an accountable owner. Include privacy, fairness, security, accessibility and transparency.\n\nAsk what happens when the system is wrong or unavailable. Define when a human must review the output and how a user can raise a concern.",
        "revisionNotes": [
          "Choose a fictional low-risk AI helper and identify users, affected groups, data collected and possible harms.",
          "Rate each risk by likelihood and severity, then propose a practical safeguard and an accountable owner.",
          "Ask what happens when the system is wrong or unavailable.",
          "Define when a human must review the output and how a user can raise a concern."
        ]
      },
      {
        "title": "Evaluate: Run a safety and governance tabletop test",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Walk through three scenarios: a biased result, a data exposure concern and an incorrect answer that a user wants to challenge. For each scenario, define who investigates, how the system can be paused, what evidence is retained and how users are informed.\n\nCreate a short governance note with approval criteria, monitoring responsibilities and a process for correcting or retiring the system.",
        "revisionNotes": [
          "Walk through three scenarios: a biased result, a data exposure concern and an incorrect answer that a user wants to challenge.",
          "For each scenario, define who investigates, how the system can be paused, what evidence is retained and how users are informed.",
          "Create a short governance note with approval criteria, monitoring responsibilities and a process for correcting or retiring the system."
        ]
      }
    ],
    "project": {
      "title": "AI Ethics & Safety — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "voice-audio-ai",
    "title": "Voice & Audio AI",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Audio and speech fundamentals",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "Audio is a signal that changes over time. Digital audio samples the signal at a chosen sample rate and represents each sample with a numerical value. Speech systems must handle background noise, accents, speaking speed and recording quality.\n\nSpeech-to-text converts audio into text; text-to-speech generates spoken audio from text. Speaker separation, voice activity detection and speech enhancement are related tasks. Each task has different accuracy and privacy considerations.\n\nPractice: draw an audio pipeline from microphone input to a reviewed transcript.",
        "revisionNotes": [
          "Audio is a signal that changes over time.",
          "Digital audio samples the signal at a chosen sample rate and represents each sample with a numerical value.",
          "Speech-to-text converts audio into text; text-to-speech generates spoken audio from text.",
          "Speaker separation, voice activity detection and speech enhancement are related tasks.",
          "Practice: draw an audio pipeline from microphone input to a reviewed transcript."
        ]
      },
      {
        "title": "Core skills: Speech recognition and synthesis",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "Automatic speech recognition predicts words from audio. Text-to-speech converts written text into a spoken voice. Quality depends on language coverage, pronunciation, punctuation, latency and the recording environment. A transcript should be reviewed when exact wording matters.\n\nMultilingual and code-switched speech can be challenging. Test with consented samples across relevant accents and devices. Provide text alternatives and allow users to correct recognition errors.\n\nPractice: prepare a test list containing names, numbers and mixed Hindi-English phrases using fictional examples.",
        "revisionNotes": [
          "Automatic speech recognition predicts words from audio.",
          "Text-to-speech converts written text into a spoken voice.",
          "Multilingual and code-switched speech can be challenging.",
          "Test with consented samples across relevant accents and devices.",
          "Practice: prepare a test list containing names, numbers and mixed Hindi-English phrases using fictional examples."
        ]
      },
      {
        "title": "Practice and responsible use: Consent, accessibility and deployment",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Voice data can identify a person and reveal private information. Obtain permission before recording or cloning a voice, explain storage and use, and provide deletion controls. Do not imitate someone’s voice without permission or misrepresent synthetic speech as a real recording.\n\nAdd captions, transcripts and controls for playback speed or volume where possible. Monitor recognition errors and give users a way to correct transcripts. Keep sensitive audio access restricted and retention limited.\n\nPractice: draft a short consent and accessibility checklist for a speech-learning tool.",
        "revisionNotes": [
          "Voice data can identify a person and reveal private information.",
          "Obtain permission before recording or cloning a voice, explain storage and use, and provide deletion controls.",
          "Add captions, transcripts and controls for playback speed or volume where possible.",
          "Monitor recognition errors and give users a way to correct transcripts.",
          "Practice: draft a short consent and accessibility checklist for a speech-learning tool."
        ]
      },
      {
        "title": "Build: Prototype a speech-learning flow",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Design a speech practice activity using a short fictional sentence. Map the microphone permission, recording, speech-to-text, transcript review and learner feedback steps. Use test audio with consent and provide a text alternative for learners who cannot or do not wish to record speech.\n\nDo not clone a real person's voice. Explain what is recorded, why it is needed and how a learner can delete it.",
        "revisionNotes": [
          "Design a speech practice activity using a short fictional sentence.",
          "Map the microphone permission, recording, speech-to-text, transcript review and learner feedback steps.",
          "Do not clone a real person's voice.",
          "Explain what is recorded, why it is needed and how a learner can delete it."
        ]
      },
      {
        "title": "Evaluate: Evaluate speech quality and accessibility",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Test the flow with different speaking speeds, background noise and mixed Hindi-English phrases. Review recognition errors and allow the learner to correct the transcript. Check captions, playback controls, keyboard access and the clarity of consent messages.\n\nDocument supported languages and known limitations. Delete test audio when it is no longer needed and restrict access to any retained recordings.",
        "revisionNotes": [
          "Test the flow with different speaking speeds, background noise and mixed Hindi-English phrases.",
          "Review recognition errors and allow the learner to correct the transcript.",
          "Document supported languages and known limitations.",
          "Delete test audio when it is no longer needed and restrict access to any retained recordings."
        ]
      }
    ],
    "project": {
      "title": "Voice & Audio AI — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "vector-databases",
    "title": "Vector Databases",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: Vectors and similarity",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "A vector is an ordered list of numbers representing an item such as a text passage or image. Embedding models create vectors so that similar items may be close under a chosen distance or similarity measure. The embedding model and its version matter because different models create different vector spaces.\n\nVector search retrieves nearby vectors, often using approximate nearest-neighbour indexes for speed. Similarity is not proof that two passages are factually equivalent. Search results still need relevance checks.\n\nPractice: explain how a vector index could help find related passages in a course handbook.",
        "revisionNotes": [
          "A vector is an ordered list of numbers representing an item such as a text passage or image.",
          "Embedding models create vectors so that similar items may be close under a chosen distance or similarity measure.",
          "Vector search retrieves nearby vectors, often using approximate nearest-neighbour indexes for speed.",
          "Similarity is not proof that two passages are factually equivalent.",
          "Practice: explain how a vector index could help find related passages in a course handbook."
        ]
      },
      {
        "title": "Core skills: Collections, metadata and filters",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "A vector database stores vectors with identifiers and optional metadata or source text. Metadata can include document type, subject, language, version and access scope. Filters narrow search to the correct collection and help enforce document permissions.\n\nWhen a document changes, update or remove its old chunks so that stale information is not returned. Keep the embedding model consistent within an index or plan a controlled re-embedding migration.\n\nPractice: design a metadata schema for a library of learning resources.",
        "revisionNotes": [
          "A vector database stores vectors with identifiers and optional metadata or source text.",
          "Metadata can include document type, subject, language, version and access scope.",
          "When a document changes, update or remove its old chunks so that stale information is not returned.",
          "Keep the embedding model consistent within an index or plan a controlled re-embedding migration.",
          "Practice: design a metadata schema for a library of learning resources."
        ]
      },
      {
        "title": "Practice and responsible use: Evaluate and secure vector search",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Evaluate retrieval with a fixed set of questions and known relevant passages. Measure whether relevant results appear near the top, inspect false matches and test filters. Tune chunking, metadata and search settings based on evidence rather than guesswork.\n\nTreat stored documents as sensitive data where appropriate. Enforce access checks before retrieval, protect service credentials and do not expose an unrestricted vector query endpoint to the public. Back up indexes and document re-indexing steps.\n\nPractice: write five retrieval tests, including one that must not reveal a restricted document.",
        "revisionNotes": [
          "Evaluate retrieval with a fixed set of questions and known relevant passages.",
          "Measure whether relevant results appear near the top, inspect false matches and test filters.",
          "Treat stored documents as sensitive data where appropriate.",
          "Enforce access checks before retrieval, protect service credentials and do not expose an unrestricted vector query endpoint to the public.",
          "Practice: write five retrieval tests, including one that must not reveal a restricted document."
        ]
      },
      {
        "title": "Build: Design a vector search prototype",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Use a small collection of public or fictional learning passages. Choose an embedding model, record its version and define metadata such as subject, language and document version. Create vectors and store them with stable source identifiers.\n\nAdd filters that limit results to the correct subject and access scope. Keep a way to trace each result back to its source passage and remove stale chunks when documents change.",
        "revisionNotes": [
          "Use a small collection of public or fictional learning passages.",
          "Choose an embedding model, record its version and define metadata such as subject, language and document version.",
          "Add filters that limit results to the correct subject and access scope.",
          "Keep a way to trace each result back to its source passage and remove stale chunks when documents change."
        ]
      },
      {
        "title": "Evaluate: Evaluate search relevance and access",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Create a fixed test set with expected relevant passages. Measure whether the right result appears near the top and inspect false matches. Test metadata filters with restricted and unrestricted documents to confirm that users cannot retrieve material they should not see.\n\nDocument re-indexing, backup and model-version migration steps. Keep credentials on the server and avoid exposing unrestricted vector queries.",
        "revisionNotes": [
          "Create a fixed test set with expected relevant passages.",
          "Measure whether the right result appears near the top and inspect false matches.",
          "Document re-indexing, backup and model-version migration steps.",
          "Keep credentials on the server and avoid exposing unrestricted vector queries."
        ]
      }
    ],
    "project": {
      "title": "Vector Databases — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  },
  {
    "id": "mlops-deployment",
    "title": "MLOps: Model Deployment & Monitoring",
    "category": "AI Academy",
    "lessons": [
      {
        "title": "Foundations: From experiment to service",
        "section": "Module 1 · Foundations",
        "order": 1,
        "minutes": 20,
        "body": "MLOps applies software engineering and operations practices to machine-learning systems. A model service needs a versioned model artifact, dependencies, configuration, an input contract and a deployment environment. Reproducibility requires tracking code, data and training settings.\n\nStart with a baseline, package the inference logic and test it with representative examples. Separate development, staging and production. Do not place credentials inside source files or model artifacts.\n\nPractice: draw a release pipeline from experiment to staging approval.",
        "revisionNotes": [
          "MLOps applies software engineering and operations practices to machine-learning systems.",
          "A model service needs a versioned model artifact, dependencies, configuration, an input contract and a deployment environment.",
          "Start with a baseline, package the inference logic and test it with representative examples.",
          "Separate development, staging and production.",
          "Practice: draw a release pipeline from experiment to staging approval."
        ]
      },
      {
        "title": "Core skills: Deployment, testing and rollback",
        "section": "Module 2 · Core skills",
        "order": 2,
        "minutes": 25,
        "body": "A deployed model may be exposed through an API, batch job or application. Validate request schemas, set timeouts and resource limits, and return clear errors. Test latency, throughput, correctness and security before release.\n\nUse gradual rollout where possible and keep the previous stable version available. A rollback plan should specify who can act, which version to restore and how to verify recovery.\n\nPractice: create a deployment checklist with a smoke test and rollback step.",
        "revisionNotes": [
          "A deployed model may be exposed through an API, batch job or application.",
          "Validate request schemas, set timeouts and resource limits, and return clear errors.",
          "Use gradual rollout where possible and keep the previous stable version available.",
          "A rollback plan should specify who can act, which version to restore and how to verify recovery.",
          "Practice: create a deployment checklist with a smoke test and rollback step."
        ]
      },
      {
        "title": "Practice and responsible use: Monitoring, drift and governance",
        "section": "Module 3 · Application",
        "order": 3,
        "minutes": 25,
        "body": "Monitor service health, latency, error rates, resource use and model quality. Data drift means incoming data changes; concept drift means the relationship between inputs and outcomes changes. Monitoring signals should trigger investigation, not automatic retraining without review.\n\nTrack model versions, approvals, evaluation results and incidents. Avoid logging sensitive inputs. Set ownership for alerts and review performance across relevant groups. Retire models that are no longer safe or useful.\n\nPractice: define three monitoring metrics and the action an owner should take when each crosses a threshold.",
        "revisionNotes": [
          "Monitor service health, latency, error rates, resource use and model quality.",
          "Data drift means incoming data changes; concept drift means the relationship between inputs and outcomes changes.",
          "Track model versions, approvals, evaluation results and incidents.",
          "Avoid logging sensitive inputs.",
          "Practice: define three monitoring metrics and the action an owner should take when each crosses a threshold."
        ]
      },
      {
        "title": "Build: Package a model release",
        "section": "Module 4 · Build",
        "order": 4,
        "minutes": 30,
        "body": "Choose a small model or mock inference service and define its input and output contract. Record the model version, code version, dependencies and evaluation results. Add input validation, timeouts, resource limits and clear error responses.\n\nDeploy first to a staging environment. Keep credentials in environment variables or a secret manager and never commit them to source control. Write a smoke test that confirms the service starts and responds as expected.",
        "revisionNotes": [
          "Choose a small model or mock inference service and define its input and output contract.",
          "Record the model version, code version, dependencies and evaluation results.",
          "Deploy first to a staging environment.",
          "Keep credentials in environment variables or a secret manager and never commit them to source control."
        ]
      },
      {
        "title": "Evaluate: Create a monitoring and rollback plan",
        "section": "Module 5 · Evaluate",
        "order": 5,
        "minutes": 30,
        "body": "Define service metrics such as availability, latency, error rate and resource use, plus model-quality signals that can be measured safely. Assign an owner to each alert and explain how to investigate data drift or a sudden increase in errors.\n\nDocument how to restore the previous stable model, verify recovery and communicate an incident. Do not automatically retrain or replace a production model without evaluation and approval.",
        "revisionNotes": [
          "Define service metrics such as availability, latency, error rate and resource use, plus model-quality signals that can be measured safely.",
          "Assign an owner to each alert and explain how to investigate data drift or a sudden increase in errors.",
          "Document how to restore the previous stable model, verify recovery and communicate an incident.",
          "Do not automatically retrain or replace a production model without evaluation and approval."
        ]
      }
    ],
    "project": {
      "title": "MLOps: Model Deployment & Monitoring — Capstone Project",
      "brief": "Apply the three shared core lessons to build a small, original learning project. Define the problem and intended user, create a simple plan, produce a working demonstration or documented prototype, test it with at least three realistic examples, record limitations and prepare a short presentation. Use fictional or properly authorised data only. Include a README, screenshots or diagrams where relevant, test results and a reflection on what you would improve.",
      "deliverables": [
        "Problem statement and target user",
        "Workflow or architecture diagram",
        "Working prototype or documented proof of concept",
        "Three test cases with results",
        "Limitations, safety and privacy checklist",
        "Short project reflection"
      ]
    },
    "assessment": [
      {
        "question": "What should be defined before choosing tools for a project?",
        "options": [
          "The problem and success criteria",
          "The colour of the dashboard only",
          "A random model name",
          "The number of social posts"
        ],
        "answer": 0,
        "explanation": "A clear problem and measurable success criteria guide technical choices."
      },
      {
        "question": "Why should a project be tested with varied examples?",
        "options": [
          "To make the report longer",
          "To find weaknesses and edge cases",
          "To avoid documenting results",
          "To guarantee perfection"
        ],
        "answer": 1,
        "explanation": "Varied tests reveal errors and limitations that a single example may miss."
      },
      {
        "question": "What is a responsible data practice?",
        "options": [
          "Use any private data found online",
          "Publish access keys",
          "Use only necessary, authorised data",
          "Store passwords in project notes"
        ],
        "answer": 2,
        "explanation": "Data should be authorised, minimised and protected."
      },
      {
        "question": "What should a project report include?",
        "options": [
          "Only a title",
          "Only screenshots",
          "A claim that it never fails",
          "Evidence, limitations and test results"
        ],
        "answer": 3,
        "explanation": "Evidence and limitations make project results understandable and honest."
      },
      {
        "question": "What should happen before a consequential external action?",
        "options": [
          "Human review or approval where appropriate",
          "Automatic execution without checks",
          "Ignore permission settings",
          "Share credentials publicly"
        ],
        "answer": 0,
        "explanation": "Appropriate human oversight and permission checks reduce risk."
      }
    ]
  }
];
