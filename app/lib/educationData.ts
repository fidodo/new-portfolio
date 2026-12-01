// app/lib/educationData.ts
// Single source of truth for degree/institution/date facts, shared by
// resumePdf.tsx (PDF rendering) and phdApplicantBackground.ts (PhD
// application tooling) so the two can't silently drift apart.
export const EDUCATION = [
  {
    degree: "MSc, Human-Technology Interaction (UX Design)",
    institution: "University of Tampere, Tampere, Finland",
    period: "Sept 2015 – June 2018",
    detail:
      "University of Tampere, Tampere, Finland — Sept 2015 – June 2018. Focus on usability, accessibility, and user-centered design principles.",
  },
  {
    degree: "BEng, Information Technology",
    institution: "Savonia University of Applied Sciences, Kuopio, Finland",
    period: "Sept 2008 – June 2012",
    detail:
      "Savonia University of Applied Sciences, Kuopio, Finland — Sept 2008 – June 2012. Focus on embedded systems, networking.",
  },
];
