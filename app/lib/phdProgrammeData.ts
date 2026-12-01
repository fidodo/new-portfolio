// app/lib/phdProgrammeData.ts
// Static, hand-reviewed facts about Tampere University's Doctoral Programme
// of Humans and Technologies (DPHAT) — admission criteria, research fields,
// research-plan requirements, supervisor list, and the supervisor-contact
// self-reflection questions. Sourced from:
//   https://opintopolku.fi/konfo/en/hakukohde/1.2.246.562.20.00000000000000093849/valintaperuste
//   https://www.tuni.fi/en/tau/doctoral-programmes/doctoral-programme-humans-and-technologies
//   https://www.tuni.fi/en/tau/doctoral-programmes/applying/responsible-supervisors-humans-and-technologies
// Fetched 2026-12-01 — re-verify before each admission round; Tampere can
// change these. Kept as static data (not live-fetched) because the
// admission-criteria page is JavaScript-rendered and a plain server fetch
// of it returns an empty shell — baking in reviewed content is more
// reliable than a fetch that can silently break.
//
// Language-proficiency requirements and the application-attachments list
// (CV, certified documents, passport, etc.) are intentionally not included
// here — out of scope for this tool.

export type FieldId =
  | "human-technology-interaction"
  | "information-studies"
  | "games-and-gamification";

export const ADMISSION_CRITERIA: string[] = [
  "the scientific level, clarity, relevance, feasibility and novelty value of your research plan and the fit of your proposed research topic within the scope of the doctoral programme",
  "your motivation to complete a doctoral dissertation including how the planned research project supports your career opportunities after the completion of the dissertation",
  "your funding plan and whether it is found to realistically cover the duration of your studies",
  "your study plan, previous degree, and the studies you have completed and how they fit in with your proposed dissertation topic",
  "your previous academic performance and possible research and work experience in the field of the dissertation",
  "the availability of competent supervision",
  "the availability of the required research infrastructure",
];

export const RESEARCH_FIELDS: {
  id: FieldId;
  name: string;
  scope: string;
  topics: string[];
}[] = [
  {
    id: "human-technology-interaction",
    name: "Human-Technology Interaction",
    scope:
      "Doctoral research on novel technology-mediated systems and applications that shape people's everyday life and work.",
    topics: [
      "Novel forms of human-technology interaction, including multimodal and multisensory interaction",
      "Interaction and applications on new platforms: Virtual Reality, social robots, autonomous vehicles",
      "Human-centred aspects of computing systems and Artificial Intelligence",
      "User experience, cognition, motivation and emotion in information technology systems",
      "Societal impact, accessibility and ethics of digital technology",
    ],
  },
  {
    id: "information-studies",
    name: "Information Studies",
    scope:
      "Four sub-areas: information practices, information management, information retrieval, or learning technologies.",
    topics: [
      "Information practices of individuals and organisations",
      "Information searching and retrieval",
      "Archives and registries in contemporary society and the future",
      "Educational technologies",
      "Information literacy",
      "Library studies and reading studies",
      "Knowledge management",
    ],
  },
  {
    id: "games-and-gamification",
    name: "Games and Gamification",
    scope:
      "Research on challenges related to society, ecology, economy, well-being, culture, literacy and technology through games, gamification, and game-related technologies.",
    topics: [
      "Gamification by application domain: education (serious games, game-based learning), media (esports, social media, journalism), commerce (business models, marketing), work (gameful work, leadership), health (quantified self, well-being)",
      "Gamification for societal phenomena: environment/climate, culture, governance, urban planning, smart and playable cities",
      "Gamification design principles and methods: playful and speculative design",
      "Critical approach to gamification: detrimental effects, extrinsic control, de-gamification",
    ],
  },
];

export const RESEARCH_PLAN_SECTIONS: { id: string; title: string; guidance: string }[] = [
  {
    id: "abstract",
    title: "Abstract",
    guidance:
      "A short abstract summing up your research goals and research questions and the rationale explaining why your research is important.",
  },
  {
    id: "background",
    title: "Background, objectives and research questions",
    guidance:
      "Present the key scientific literature relating to your study so it supports your objectives and shows the novelty of your research. Include clear, specific, answerable research questions and the methodological approach.",
  },
  {
    id: "approach",
    title: "Research approach, studies, methods, and research ethics",
    guidance:
      "Describe the kind of knowledge you're looking to generate, your overarching methodology, specific methods and data, how you'll access/collect data and recruit participants, how data will be analysed, and any research-ethics considerations.",
  },
  {
    id: "results",
    title: "Expected results and their novelty and impact",
    guidance:
      "Describe the type of new knowledge you expect your research to generate, and its expected scientific and practical impact relative to the existing body of knowledge.",
  },
  {
    id: "schedule",
    title: "Research schedule and initial publication plan",
    guidance:
      "A schedule for how and when you'll carry out your research and publish findings, within the 3-4 year target duration (full-time); note potential publication venues and the relationship between publications and research questions.",
  },
  {
    id: "resources",
    title: "Resources, collaboration and funding",
    guidance:
      "Describe the resources you need (infrastructure, supervisors, research environment/group, collaborations) and how you'll fund your studies, including full-time/part-time status.",
  },
  {
    id: "references",
    title: "References",
    guidance:
      "Approximately 15-25 scientific references showing the background and novelty (research gap) of your research, with DOIs where available. Not counted toward the 6-page limit.",
  },
  {
    id: "ai-use",
    title: "Use of AI",
    guidance:
      "If you use AI to write any part of your plan (including grammar correction), explain how you used it.",
  },
];

export const SUPERVISOR_CONTACT_QUESTIONS: string[] = [
  "Why do you want to become a doctoral student and complete a doctoral degree?",
  "In which field do you want to create new knowledge?",
  "What learning needs do you have in that research field?",
  "What learning needs do you have on scientific methods?",
  "Which empirical problem or a question you have in mind for (a) research question(s) and to which scientific field they belong?",
  "From where and how are you intending to acquire your research data?",
  "What is your intended schedule for completing your doctoral dissertation, i.e. when do you think you will have your public defence?",
  "How much of your time are you able to dedicate for your studies and writing your doctoral dissertation?",
  "How does your work community and your situation in life support your doctoral studies?",
  "Explore different ways of funding and plan how to fund your research.",
];

// Indices (0-based) into SUPERVISOR_CONTACT_QUESTIONS that are purely
// personal/logistical and must never be AI-drafted — only the applicant can
// answer these honestly. Decided in code, not left to the model.
export const PERSONAL_ONLY_QUESTION_INDICES = [0, 6, 7, 8, 9];

export interface Supervisor {
  name: string;
  title: string;
  field: FieldId;
  topics: string[];
  researchGroup?: string;
  profileUrl?: string;
  acceptingStudents: boolean;
}

export const SUPERVISORS: Supervisor[] = [
  {
    name: "Juho Hamari",
    title: "Professor",
    field: "games-and-gamification",
    topics: [
      "gamification",
      "games",
      "esports",
      "motivational information systems",
      "XR (VR, AR, MR, wearables)",
      "game-based learning",
      "technology use for sustainability",
      "user/consumer psychology and behaviour",
    ],
    researchGroup: "Gamification Group",
    profileUrl: "http://gamification.group/",
    acceptingStudents: true,
  },
  {
    name: "Tuomas Harviainen",
    title: "Professor",
    field: "information-studies",
    topics: [
      "information practices",
      "the Dark Web",
      "games as information systems",
      "service design",
      "information in marginalised communities",
      "blockchain applications",
    ],
    researchGroup: "RIME",
    profileUrl: "https://www.tuni.fi/fi/tuomas-harviainen",
    acceptingStudents: true,
  },
  {
    name: "Pekka Henttonen",
    title: "University Lecturer",
    field: "information-studies",
    topics: [
      "archival science",
      "archives management",
      "records management",
      "electronic records management systems",
      "metadata",
      "knowledge organisation",
    ],
    acceptingStudents: true,
  },
  {
    name: "Sanna Kumpulainen",
    title: "Professor",
    field: "information-studies",
    topics: [
      "information interaction",
      "interactive information retrieval",
      "information seeking, needs and uses",
      "human information behaviour",
    ],
    researchGroup: "FIRE",
    profileUrl: "https://research.tuni.fi/trim/fire/",
    acceptingStudents: true,
  },
  {
    name: "Mikael Laakso",
    title: "Associate Professor",
    field: "information-studies",
    topics: [
      "scholarly information and communication",
      "publishing",
      "bibliometrics",
      "open science practices",
      "open access",
      "research assessment and impact",
    ],
    acceptingStudents: true,
  },
  {
    name: "Jussi Okkonen",
    title: "Senior Research Fellow",
    field: "human-technology-interaction",
    topics: [
      "digital literacy",
      "sociotechnical environments",
      "information ergonomics",
      "sustainable digital existence",
      "human-technology interaction in sociotechnical contexts",
    ],
    acceptingStudents: true,
  },
  {
    name: "Thomas Olsson",
    title: "Professor",
    field: "human-technology-interaction",
    topics: [
      "interaction design",
      "computer-supported cooperative work",
      "socio-technical systems",
      "social computing",
      "user experience",
      "design ethics",
    ],
    researchGroup: "Technology x Social Interaction",
    acceptingStudents: true,
  },
  {
    name: "Roope Raisamo",
    title: "Professor",
    field: "human-technology-interaction",
    topics: [
      "multimodal interaction",
      "interaction technologies",
      "haptics",
      "gaze",
      "XR (AR/MR/VR)",
      "human augmentation",
      "wearable computing",
      "autonomous driving",
      "in-vehicle interaction",
    ],
    researchGroup: "TAUCHI / Multimodal Interaction Research Group",
    profileUrl: "https://research.tuni.fi/mmig/",
    acceptingStudents: true,
  },
  {
    name: "Ismo Rakkolainen",
    title: "Senior Research Fellow",
    field: "human-technology-interaction",
    topics: [
      "novel user interfaces",
      "VR",
      "emerging technologies and displays",
      "3D",
      "multisensory and multimodal interaction",
    ],
    acceptingStudents: true,
  },
  {
    name: "Veikko Surakka",
    title: "Professor",
    field: "human-technology-interaction",
    topics: [
      "psychology (emotion, cognition)",
      "psychophysiology (facial EMG, skin conductance, eye tracking)",
      "behavioural/reaction-time research",
      "multisensory and multimodal processing",
      "haptics",
    ],
    profileUrl: "https://research.tuni.fi/esc/",
    acceptingStudents: true,
  },
  {
    name: "Sanna Talja",
    title: "University Lecturer",
    field: "information-studies",
    topics: [
      "scholarly communication",
      "science and technology studies",
      "scholars' reading practices",
      "information philosophy",
      "information practice research",
    ],
    acceptingStudents: true,
  },
  {
    name: "Mattia Thibault",
    title: "Professor",
    field: "games-and-gamification",
    topics: [
      "semiotics and media",
      "play and gamification research",
      "translation and XR",
      "urban studies",
      "speculative and critical design",
    ],
    acceptingStudents: true,
  },
  {
    name: "Markku Turunen",
    title: "Professor",
    field: "human-technology-interaction",
    topics: [
      "multimodal interaction",
      "spoken, auditory and conversational interaction",
      "VR",
      "AR",
      "gestural interaction",
      "accessibility",
      "professional user interfaces",
      "interaction analysis",
      "living labs",
      "societal sustainability",
    ],
    researchGroup: "Pervasive Interaction",
    profileUrl: "https://homepages.tuni.fi/markku.turunen/",
    acceptingStudents: true,
  },
  {
    name: "Johanna Virkki",
    title: "Associate Professor",
    field: "games-and-gamification",
    topics: [
      "assistive technology",
      "augmentative and alternative communication",
      "smart clothing",
      "textile-integrated electronics",
      "wearables",
    ],
    researchGroup: "Intelligent Clothing Research Group",
    profileUrl: "https://research.tuni.fi/intelligent-clothing/",
    acceptingStudents: true,
  },
  {
    name: "Kaisa Väänänen",
    title: "Professor",
    field: "human-technology-interaction",
    topics: [
      "human-technology interaction",
      "digital technologies for societal impact and sustainability",
      "user experience in real-life contexts",
      "human-centred AI",
    ],
    profileUrl: "https://research.tuni.fi/kaisa-vaananen/",
    // Page states: "Prof. Väänänen does not currently take new doctoral
    // students." Excluded from the AI's candidate pool via this flag, not
    // just caveated in display text.
    acceptingStudents: false,
  },
];

export function getSupervisorCandidates(fieldId: FieldId): Supervisor[] {
  return SUPERVISORS.filter((s) => s.field === fieldId && s.acceptingStudents);
}
