// app/lib/resumePdf.tsx
// Plain presentation layer: renders already-resolved resume content to a
// PDF buffer. Has no tailoring logic of its own, so it works the same
// whether the content came from resumeTailorAi.ts or the untailored
// defaults — the caller (the API route) decides which.
import {
  Document,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";

const CONTACT = {
  name: "Ayokunle Ogunfidodo",
  email: "ayokunleogunfidodo@gmail.com",
  phone: "+358 44 523 7142",
  linkedin: "linkedin.com/in/ayokunle-ogunfidodo",
  github: "github.com/Fidodo",
  website: "ogunfidodoayokunle.vercel.app",
};

const EDUCATION = [
  {
    degree: "MSc, Human-Technology Interaction (UX Design)",
    detail:
      "University of Tampere, Tampere, Finland — Sept 2015 – June 2018. Focus on usability, accessibility, and user-centered design principles.",
  },
  {
    degree: "BEng, Information Technology",
    detail:
      "Savonia University of Applied Sciences, Kuopio, Finland — Sept 2008 – June 2012. Focus on embedded systems, networking.",
  },
];

const styles = StyleSheet.create({
  page: {
    padding: 40,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#1a1a1a",
  },
  name: { fontSize: 20, fontFamily: "Helvetica-Bold", marginBottom: 2 },
  contactLine: { fontSize: 9, color: "#444444", marginBottom: 16 },
  sectionTitle: {
    fontSize: 11,
    fontFamily: "Helvetica-Bold",
    marginTop: 14,
    marginBottom: 6,
    textTransform: "uppercase",
    letterSpacing: 1,
    borderBottom: "1pt solid #cccccc",
    paddingBottom: 3,
  },
  summary: { fontSize: 10, lineHeight: 1.4 },
  skillsLine: { fontSize: 9.5, marginBottom: 3, lineHeight: 1.4 },
  skillsCategory: { fontFamily: "Helvetica-Bold" },
  experienceEntry: { marginBottom: 10 },
  experienceHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 2,
  },
  experienceTitle: { fontFamily: "Helvetica-Bold", fontSize: 10.5 },
  experiencePeriod: { fontSize: 9, color: "#555555" },
  experienceCompany: { fontSize: 9.5, color: "#444444", marginBottom: 3 },
  experienceDescription: { fontSize: 9.5, lineHeight: 1.4 },
  certEntry: { fontSize: 9.5, marginBottom: 3, lineHeight: 1.4 },
  eduEntry: { marginBottom: 4 },
  eduDegree: { fontFamily: "Helvetica-Bold", fontSize: 9.5 },
  eduDetail: { fontSize: 9, color: "#444444" },
});

export interface ResumePdfExperience {
  id: string;
  title: string;
  company: string;
  period: string;
  description: string;
}

export interface ResumePdfSkillGroup {
  category: string;
  names: string[];
}

export interface ResumePdfCertification {
  name: string;
  issuer: string;
  status: string;
}

export interface ResumePdfData {
  summary: string;
  skillGroups: ResumePdfSkillGroup[];
  experience: ResumePdfExperience[];
  certifications: ResumePdfCertification[];
}

function ResumeDocument({
  summary,
  skillGroups,
  experience,
  certifications,
}: ResumePdfData) {
  return (
    <Document>
      <Page size="A4" style={styles.page}>
        <Text style={styles.name}>{CONTACT.name}</Text>
        <Text style={styles.contactLine}>
          {CONTACT.email} · {CONTACT.phone} · {CONTACT.linkedin} ·{" "}
          {CONTACT.github} · {CONTACT.website}
        </Text>

        <Text style={styles.sectionTitle}>Summary</Text>
        <Text style={styles.summary}>{summary}</Text>

        {skillGroups.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Skills</Text>
            {skillGroups.map((group) => (
              <Text key={group.category} style={styles.skillsLine}>
                <Text style={styles.skillsCategory}>{group.category}: </Text>
                {group.names.join(", ")}
              </Text>
            ))}
          </>
        )}

        {experience.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Experience</Text>
            {experience.map((entry) => (
              <View key={entry.id} style={styles.experienceEntry}>
                <View style={styles.experienceHeader}>
                  <Text style={styles.experienceTitle}>{entry.title}</Text>
                  <Text style={styles.experiencePeriod}>{entry.period}</Text>
                </View>
                <Text style={styles.experienceCompany}>{entry.company}</Text>
                <Text style={styles.experienceDescription}>
                  {entry.description}
                </Text>
              </View>
            ))}
          </>
        )}

        {certifications.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>Certifications</Text>
            {certifications.map((cert) => (
              <Text key={cert.name} style={styles.certEntry}>
                {cert.name} — {cert.issuer} ({cert.status})
              </Text>
            ))}
          </>
        )}

        <Text style={styles.sectionTitle}>Education</Text>
        {EDUCATION.map((edu) => (
          <View key={edu.degree} style={styles.eduEntry}>
            <Text style={styles.eduDegree}>{edu.degree}</Text>
            <Text style={styles.eduDetail}>{edu.detail}</Text>
          </View>
        ))}
      </Page>
    </Document>
  );
}

export async function generateResumePdfBuffer(
  data: ResumePdfData,
): Promise<Buffer> {
  return renderToBuffer(<ResumeDocument {...data} />);
}
