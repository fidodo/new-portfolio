// app/lib/phdApplicantBackground.ts
// Transcript-derived facts specific to the Tampere DPHAT application tool —
// kept separate from the DB-backed Experience/Skills/Certifications tables
// since this is historical-degree detail only this tool needs. Degree
// name/institution/dates are imported from educationData.ts (shared with
// resumePdf.tsx) so the two can't drift apart; thesis and coursework are
// additional facts from the applicant's real Tampere University transcript.
//
// Note on the Obafemi Awolowo University credit: the transcript records 15
// ECTS of prior Electronic and Electrical Engineering study (Obafemi
// Awolowo University, Nigeria) recognised toward the MSc's Common Core
// Studies in 2009 — this is credit recognition for prior study, not a
// separate completed degree, and must not be described as one.
import { EDUCATION } from "./educationData";
import { FieldId } from "./phdProgrammeData";

export const APPLICANT_EDUCATION = {
  degrees: EDUCATION,
  priorCreditedStudy:
    "15 ECTS of prior study in Electronic and Electrical Engineering (Obafemi Awolowo University, Nigeria) recognised toward the MSc's Common Core Studies in 2009 — credit recognition, not a separate completed degree.",
  thesis: {
    title: "Using ICT4D in Educative Training for Reducing Road Accidents",
    programme: "MDP in Human-Technology Interaction, University of Tampere",
    year: 2018,
  },
  relevantCoursework: {
    "human-technology-interaction": [
      "Principles of Usability, User Experience and User Interfaces",
      "Haptic User Interfaces",
      "Interaction Techniques",
      "Multimodal Interaction",
      "Usability Evaluation Methods",
      "Emotions and Sociality in Interactive Technology",
      "Graphical User Interface Design Project",
      "Human-Technology Interaction Project Work",
    ],
    "games-and-gamification": [
      "Introduction to Game Research",
      "Player and User Studies",
      "Multidisciplinary Games and Internet Research",
    ],
    "information-studies": [
      "Intermediate and Advanced Studies in Information Studies and Interactive Media",
    ],
    "cross-cutting": [
      "ICT for Development: A Technical and Socio-cultural Perspective",
      "Seminar in Human-Technology Interaction (Technical and Socio-cultural Perspectives for Digitalization)",
    ],
  } satisfies Record<FieldId | "cross-cutting", string[]>,
};
