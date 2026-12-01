// app/admin/page.tsx
"use client";
import { useEffect, useRef, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAdminSession } from "../lib/useAdminSession";
import ThemeToggle from "../components/ThemeToggle";

interface BlogPost {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

const PHD_FIELD_OPTIONS = [
  { id: "human-technology-interaction", name: "Human-Technology Interaction" },
  { id: "information-studies", name: "Information Studies" },
  { id: "games-and-gamification", name: "Games and Gamification" },
];

interface PhdChecklist {
  admissionCriteria: string[];
  researchFields: { id: string; name: string; scope: string; topics: string[] }[];
  researchPlanSections: { id: string; title: string; guidance: string }[];
}

interface PhdFitAnalysisResult {
  fieldComparison: { field: string; strengths: string[]; gaps: string[] }[];
  recommendedField: string;
  admissionCriteriaAssessment: { criterion: string; assessment: string }[];
  suggestedSupervisors: { name: string; title: string; profileUrl?: string; reasoning: string }[];
  suggestedResearchQuestions: {
    field: string;
    question: string;
    relatedSupervisors: string[];
    rationale: string;
  }[];
  researchPlanGuidance: { section: string; guidance: string }[];
  preContactReflection: { question: string; draft: string; needsPersonalInput: boolean }[];
  otherSuggestions: string[];
  warnings: string[];
}

const PHD_DRAFT_STORAGE_KEY = "phd-assistant-draft";

interface PendingResumeChange {
  id: string;
  targetType: "experience" | "skill" | "certification";
  targetId: string | null;
  changeType: "create" | "update";
  proposedData: Record<string, unknown>;
  previousData: Record<string, unknown> | null;
  sourceNote: string;
  status: string;
  createdAt: string;
}

export default function AdminPage() {
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [status, setStatus] = useState("");
  const { isAdmin, isLoading, setIsAdmin } = useAdminSession();
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [resumeSourceText, setResumeSourceText] = useState("");
  const [resumeStatus, setResumeStatus] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [pendingChanges, setPendingChanges] = useState<PendingResumeChange[]>(
    [],
  );
  const [showPdfReminder, setShowPdfReminder] = useState(false);

  const [coverRole, setCoverRole] = useState("");
  const [coverCompany, setCoverCompany] = useState("");
  const [coverJobUrl, setCoverJobUrl] = useState("");
  const [coverJobDescription, setCoverJobDescription] = useState("");
  const [coverLetter, setCoverLetter] = useState("");
  const [isGeneratingCoverLetter, setIsGeneratingCoverLetter] = useState(false);
  const [coverLetterStatus, setCoverLetterStatus] = useState("");
  const [coverLetterJobUrlWarning, setCoverLetterJobUrlWarning] = useState("");
  const [coverLetterCopied, setCoverLetterCopied] = useState(false);
  const [isGeneratingResumePdf, setIsGeneratingResumePdf] = useState(false);
  const [resumePdfStatus, setResumePdfStatus] = useState("");
  const [isAnalyzingFit, setIsAnalyzingFit] = useState(false);
  const [fitAnalysisStatus, setFitAnalysisStatus] = useState("");
  const [fitAnalysisJobUrlWarning, setFitAnalysisJobUrlWarning] = useState("");
  const [fitAnalysis, setFitAnalysis] = useState<{
    strengths: string[];
    gaps: string[];
    suggestions: string[];
  } | null>(null);
  const [personalMotivation, setPersonalMotivation] = useState("");
  const [researchStatement, setResearchStatement] = useState("");
  const [isGeneratingResearchStatement, setIsGeneratingResearchStatement] = useState(false);
  const [researchStatementStatus, setResearchStatementStatus] = useState("");
  const [researchStatementJobUrlWarning, setResearchStatementJobUrlWarning] = useState("");
  const [researchStatementCopied, setResearchStatementCopied] = useState(false);

  const [phdChecklist, setPhdChecklist] = useState<PhdChecklist | null>(null);
  const [phdResearchInterest, setPhdResearchInterest] = useState("");
  const [phdPreferredField, setPhdPreferredField] = useState("");
  const [isAnalyzingPhdFit, setIsAnalyzingPhdFit] = useState(false);
  const [phdFitStatus, setPhdFitStatus] = useState("");
  const [phdFitAnalysis, setPhdFitAnalysis] = useState<PhdFitAnalysisResult | null>(null);
  const [phdQuestionDrafts, setPhdQuestionDrafts] = useState<Record<string, string>>({});
  const [phdQuestionFeedback, setPhdQuestionFeedback] = useState<Record<string, string>>({});
  const [refiningPhdField, setRefiningPhdField] = useState<string | null>(null);
  const [isGeneratingPhdTopic, setIsGeneratingPhdTopic] = useState(false);
  const [phdReflectionDrafts, setPhdReflectionDrafts] = useState<Record<number, string>>({});
  const [phdDraftRestored, setPhdDraftRestored] = useState(false);
  const phdSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [blogActionStatus, setBlogActionStatus] = useState("");
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState("");

  const loadPendingChanges = async () => {
    try {
      const res = await fetch("/api/admin/resume-changes?status=pending");
      if (res.ok) setPendingChanges(await res.json());
    } catch (error) {
      console.error("Error loading pending resume changes:", error);
    }
  };

  const loadPosts = async () => {
    try {
      const res = await fetch("/api/blog");
      if (res.ok) setPosts(await res.json());
    } catch (error) {
      console.error("Error loading blog posts:", error);
    }
  };

  const loadPhdChecklist = async () => {
    try {
      const res = await fetch("/api/admin/phd-fit-analysis");
      if (res.ok) setPhdChecklist(await res.json());
    } catch (error) {
      console.error("Error loading PhD checklist:", error);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      loadPendingChanges();
      loadPosts();
      loadPhdChecklist();
    }
  }, [isAdmin]);

  // Restore any in-progress PhD assistant draft (research interest, edited
  // questions, hand-typed reflection answers) once on mount — protects the
  // personal reflection answers in particular from an accidental refresh.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(PHD_DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.researchInterest === "string") setPhdResearchInterest(parsed.researchInterest);
        if (typeof parsed.preferredField === "string") setPhdPreferredField(parsed.preferredField);
        if (parsed.questionDrafts && typeof parsed.questionDrafts === "object") {
          setPhdQuestionDrafts(parsed.questionDrafts);
        }
        if (parsed.reflectionDrafts && typeof parsed.reflectionDrafts === "object") {
          setPhdReflectionDrafts(parsed.reflectionDrafts);
        }
      }
    } catch (error) {
      console.error("Error restoring PhD assistant draft:", error);
    } finally {
      setPhdDraftRestored(true);
    }
  }, []);

  // Debounced auto-save, skipped until the restore above has run so we
  // never overwrite a saved draft with the initial empty state.
  useEffect(() => {
    if (!phdDraftRestored) return;
    if (phdSaveTimer.current) clearTimeout(phdSaveTimer.current);
    phdSaveTimer.current = setTimeout(() => {
      try {
        localStorage.setItem(
          PHD_DRAFT_STORAGE_KEY,
          JSON.stringify({
            researchInterest: phdResearchInterest,
            preferredField: phdPreferredField,
            questionDrafts: phdQuestionDrafts,
            reflectionDrafts: phdReflectionDrafts,
          }),
        );
      } catch (error) {
        console.error("Error saving PhD assistant draft:", error);
      }
    }, 500);
    return () => {
      if (phdSaveTimer.current) clearTimeout(phdSaveTimer.current);
    };
  }, [phdDraftRestored, phdResearchInterest, phdPreferredField, phdQuestionDrafts, phdReflectionDrafts]);

  const handleGenerateChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGenerating(true);
    setResumeStatus("Generating proposed changes...");

    try {
      const res = await fetch("/api/admin/resume-changes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceText: resumeSourceText }),
      });
      const data = await res.json();

      if (!res.ok) {
        setResumeStatus(data.error || "Failed to generate proposed changes");
      } else if (data.length === 0) {
        setResumeStatus(
          "No changes proposed — nothing in that text seemed to warrant an update.",
        );
        setResumeSourceText("");
      } else {
        setResumeStatus(`${data.length} change(s) proposed — review below.`);
        setResumeSourceText("");
        await loadPendingChanges();
      }
    } catch (error) {
      console.error("Error generating resume changes:", error);
      setResumeStatus("Failed to generate proposed changes");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleDecision = async (
    id: string,
    action: "approve" | "reject",
  ) => {
    try {
      const res = await fetch(`/api/admin/resume-changes/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      if (res.ok) {
        setPendingChanges((prev) => prev.filter((c) => c.id !== id));
        if (action === "approve") setShowPdfReminder(true);
      }
    } catch (error) {
      console.error(`Error applying ${action}:`, error);
    }
  };

  const handleEditPostClick = (post: BlogPost) => {
    setEditingPostId(post.id);
    setEditTitle(post.title);
    setEditContent(post.content);
    setBlogActionStatus("");
  };

  const handleCancelEditPost = () => {
    setEditingPostId(null);
    setEditTitle("");
    setEditContent("");
  };

  const handleSaveEditPost = async (id: string) => {
    try {
      const res = await fetch("/api/blog", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, title: editTitle, content: editContent }),
      });
      const data = await res.json();

      if (!res.ok) {
        setBlogActionStatus(data.error || "Failed to save post");
        return;
      }

      setPosts((prev) => prev.map((p) => (p.id === id ? data : p)));
      handleCancelEditPost();
    } catch (error) {
      console.error("Error saving post:", error);
      setBlogActionStatus("Failed to save post");
    }
  };

  const handleDeletePost = async (id: string) => {
    if (!window.confirm("Delete this post? This can't be undone.")) return;

    try {
      const res = await fetch("/api/blog", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });

      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== id));
        if (editingPostId === id) handleCancelEditPost();
      } else {
        const data = await res.json();
        setBlogActionStatus(data.error || "Failed to delete post");
      }
    } catch (error) {
      console.error("Error deleting post:", error);
      setBlogActionStatus("Failed to delete post");
    }
  };

  const handleGenerateCoverLetter = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsGeneratingCoverLetter(true);
    setCoverLetterStatus("Drafting cover letter...");
    setCoverLetterCopied(false);
    setCoverLetterJobUrlWarning("");

    try {
      const res = await fetch("/api/admin/cover-letter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: coverRole,
          company: coverCompany,
          jobUrl: coverJobUrl,
          jobDescription: coverJobDescription,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setCoverLetterStatus(data.error || "Failed to generate cover letter");
      } else {
        setCoverLetter(data.letter);
        setCoverLetterStatus("");
        setCoverLetterJobUrlWarning(data.jobUrlWarning || "");
      }
    } catch (error) {
      console.error("Error generating cover letter:", error);
      setCoverLetterStatus("Failed to generate cover letter");
    } finally {
      setIsGeneratingCoverLetter(false);
    }
  };

  const handleCopyCoverLetter = async () => {
    try {
      await navigator.clipboard.writeText(coverLetter);
      setCoverLetterCopied(true);
      setTimeout(() => setCoverLetterCopied(false), 2000);
    } catch (error) {
      console.error("Error copying cover letter:", error);
    }
  };

  const handleDownloadCoverLetter = () => {
    const slug = (coverCompany || coverRole || "cover-letter")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const blob = new Blob([coverLetter], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ayokunleogunfidodo-cover-letter-${slug || "draft"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateResearchStatement = async () => {
    if (!coverRole.trim()) {
      setResearchStatementStatus("Add a role first.");
      return;
    }

    setIsGeneratingResearchStatement(true);
    setResearchStatementStatus("Drafting research statement...");
    setResearchStatementCopied(false);
    setResearchStatementJobUrlWarning("");

    try {
      const res = await fetch("/api/admin/research-statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: coverRole,
          company: coverCompany,
          jobUrl: coverJobUrl,
          jobDescription: coverJobDescription,
          personalMotivation,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setResearchStatementStatus(data.error || "Failed to generate research statement");
      } else {
        setResearchStatement(data.statement);
        setResearchStatementStatus("");
        setResearchStatementJobUrlWarning(data.jobUrlWarning || "");
      }
    } catch (error) {
      console.error("Error generating research statement:", error);
      setResearchStatementStatus("Failed to generate research statement");
    } finally {
      setIsGeneratingResearchStatement(false);
    }
  };

  const handleCopyResearchStatement = async () => {
    try {
      await navigator.clipboard.writeText(researchStatement);
      setResearchStatementCopied(true);
      setTimeout(() => setResearchStatementCopied(false), 2000);
    } catch (error) {
      console.error("Error copying research statement:", error);
    }
  };

  const handleDownloadResearchStatement = () => {
    const slug = (coverCompany || coverRole || "research-statement")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const blob = new Blob([researchStatement], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ayokunleogunfidodo-research-statement-${slug || "draft"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleGenerateResumePdf = async () => {
    setIsGeneratingResumePdf(true);
    setResumePdfStatus("Building resume PDF...");

    try {
      const res = await fetch("/api/admin/resume-pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: coverRole,
          company: coverCompany,
          jobUrl: coverJobUrl,
          jobDescription: coverJobDescription,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        setResumePdfStatus(data.error || "Failed to build resume PDF");
        return;
      }

      const jobUrlWarning = res.headers.get("X-Job-Url-Warning");
      const tailorWarning = res.headers.get("X-Tailor-Warning");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "ayokunleogunfidodo-resume.pdf";
      a.click();
      URL.revokeObjectURL(url);

      setResumePdfStatus([jobUrlWarning, tailorWarning].filter(Boolean).join(" "));
    } catch (error) {
      console.error("Error building resume PDF:", error);
      setResumePdfStatus("Failed to build resume PDF");
    } finally {
      setIsGeneratingResumePdf(false);
    }
  };

  const handleAnalyzeFit = async () => {
    if (!coverRole.trim() && !coverJobUrl.trim() && !coverJobDescription.trim()) {
      setFitAnalysisStatus("Add a role or paste/link the job posting first.");
      return;
    }

    setIsAnalyzingFit(true);
    setFitAnalysisStatus("Analyzing fit...");
    setFitAnalysisJobUrlWarning("");
    setFitAnalysis(null);

    try {
      const res = await fetch("/api/admin/resume-fit-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          role: coverRole,
          company: coverCompany,
          jobUrl: coverJobUrl,
          jobDescription: coverJobDescription,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setFitAnalysisStatus(data.error || "Failed to analyze fit");
        return;
      }

      setFitAnalysis(data.analysis);
      setFitAnalysisJobUrlWarning(data.jobUrlWarning || "");
      setFitAnalysisStatus("");
    } catch (error) {
      console.error("Error analyzing resume fit:", error);
      setFitAnalysisStatus("Failed to analyze fit");
    } finally {
      setIsAnalyzingFit(false);
    }
  };

  const handleGeneratePhdTopic = async () => {
    setIsGeneratingPhdTopic(true);
    setPhdFitStatus("");

    try {
      const res = await fetch("/api/admin/phd-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentTopic: phdResearchInterest,
          field: phdPreferredField,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPhdFitStatus(data.error || "Failed to generate a topic");
        return;
      }

      setPhdResearchInterest(data.topic);
    } catch (error) {
      console.error("Error generating PhD topic:", error);
      setPhdFitStatus("Failed to generate a topic");
    } finally {
      setIsGeneratingPhdTopic(false);
    }
  };

  const handleAnalyzePhdFit = async () => {
    setIsAnalyzingPhdFit(true);
    setPhdFitStatus("Analyzing PhD fit...");
    setPhdFitAnalysis(null);

    try {
      const res = await fetch("/api/admin/phd-fit-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          researchInterest: phdResearchInterest,
          preferredField: phdPreferredField,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPhdFitStatus(data.error || "Failed to analyze PhD fit");
        return;
      }

      const analysis: PhdFitAnalysisResult = data.analysis;
      setPhdFitAnalysis(analysis);
      setPhdFitStatus("");

      setPhdQuestionDrafts(
        Object.fromEntries(analysis.suggestedResearchQuestions.map((q) => [q.field, q.question])),
      );
      setPhdReflectionDrafts((prev) => {
        const next: Record<number, string> = { ...prev };
        analysis.preContactReflection.forEach((item, i) => {
          if (item.needsPersonalInput) {
            if (next[i] === undefined) next[i] = "";
          } else {
            next[i] = item.draft;
          }
        });
        return next;
      });
    } catch (error) {
      console.error("Error analyzing PhD fit:", error);
      setPhdFitStatus("Failed to analyze PhD fit");
    } finally {
      setIsAnalyzingPhdFit(false);
    }
  };

  const handleRefinePhdQuestion = async (field: string) => {
    setRefiningPhdField(field);

    try {
      const res = await fetch("/api/admin/phd-research-question", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentQuestion: phdQuestionDrafts[field] || "",
          feedback: phdQuestionFeedback[field] || "",
          field,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        setPhdFitStatus(data.error || "Failed to refine question");
        return;
      }

      setPhdQuestionDrafts((prev) => ({ ...prev, [field]: data.question }));
    } catch (error) {
      console.error("Error refining PhD question:", error);
      setPhdFitStatus("Failed to refine question");
    } finally {
      setRefiningPhdField(null);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError("");

    try {
      const response = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });

      if (response.ok) {
        setIsAdmin(true);
        setPassword("");
      } else if (response.status === 429) {
        setLoginError("Too many attempts. Try again later.");
      } else {
        setLoginError("Wrong password");
      }
    } catch (error) {
      console.error("Error logging in:", error);
      setLoginError("Login failed");
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } catch (error) {
      console.error("Error logging out:", error);
    } finally {
      setIsAdmin(false);
    }
  };

  if (isLoading) {
    return <div className="min-h-screen bg-background" />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background relative">
        <div className="absolute top-4 right-4">
          <ThemeToggle />
        </div>
        <form
          onSubmit={handleLogin}
          className="bg-card text-card-foreground p-8 rounded-lg shadow-md"
        >
          <h2 className="text-2xl font-bold mb-4 text-foreground">Admin Login</h2>
          <div className="relative mb-4">
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full px-4 py-2 pr-10 border rounded-lg"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {loginError && (
            <p className="text-sm text-destructive mb-4">{loginError}</p>
          )}
          <button
            type="submit"
            className="w-full py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
          >
            Login
          </button>
        </form>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus("Saving...");

    try {
      const response = await fetch("/api/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content }),
      });

      const data = await response.json();
      console.log("Response from API:", data);

      if (response.ok) {
        setStatus("Saved successfully!");
        setTitle("");
        setContent("");
        setTimeout(() => setStatus(""), 3000);
        await loadPosts();
      } else {
        setStatus("Error saving post");
        console.error("Error saving post:", data);
      }
    } catch (error) {
      setStatus("Error saving post");
      console.error("Error saving post:", error);
    }
  };

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-3xl mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold text-foreground">Add Development Log</h1>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              onClick={handleLogout}
              className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
            >
              Log out
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg"
              placeholder="What did you work on today?"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">
              Notes (Markdown supported)
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={10}
              className="w-full px-4 py-2 border rounded-lg font-mono"
              placeholder="Write your progress notes here... (supports markdown)"
              required
            />
            <p className="text-xs text-muted-foreground mt-1">
              You can use markdown: **bold**, *italic*, - lists, etc.
            </p>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
          >
            Save Progress
          </button>

          {status && (
            <div className="text-center text-sm text-muted-foreground">{status}</div>
          )}
        </form>

        <div className="bg-card text-card-foreground p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2 text-foreground">Manage Blog Posts</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Edit or delete existing posts. Changes apply immediately on the
            live site.
          </p>

          {blogActionStatus && (
            <div className="text-sm text-destructive mb-4">
              {blogActionStatus}
            </div>
          )}

          {posts.length === 0 ? (
            <p className="text-sm text-muted-foreground">No posts yet.</p>
          ) : (
            <div className="space-y-4">
              {posts.map((post) =>
                editingPostId === post.id ? (
                  <div
                    key={post.id}
                    className="border border-border rounded-lg p-4 space-y-3"
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-4 py-2 border rounded-lg"
                      placeholder="Title"
                      required
                    />
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      rows={8}
                      className="w-full px-4 py-2 border rounded-lg font-mono"
                      placeholder="Notes (Markdown supported)"
                      required
                    />
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleSaveEditPost(post.id)}
                        className="px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90"
                      >
                        Save
                      </button>
                      <button
                        onClick={handleCancelEditPost}
                        className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={post.id}
                    className="border border-border rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="font-semibold">{post.title}</h3>
                      <span className="text-xs text-muted-foreground whitespace-nowrap">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                      {post.content}
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleEditPostClick(post)}
                        className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeletePost(post.id)}
                        className="px-4 py-2 text-sm text-destructive border border-destructive/30 rounded-lg hover:bg-destructive/10"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ),
              )}
            </div>
          )}
        </div>

        <div className="bg-card text-card-foreground p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2 text-foreground">Resume Updates</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Paste new info to incorporate (LinkedIn export, new role, new
            certification, a notable post, etc.) — nothing changes on the
            live site until you approve a proposal below.
          </p>

          <form onSubmit={handleGenerateChanges} className="space-y-4">
            <textarea
              value={resumeSourceText}
              onChange={(e) => setResumeSourceText(e.target.value)}
              rows={6}
              className="w-full px-4 py-2 border rounded-lg"
              placeholder="Paste the new information here..."
              required
            />
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
            >
              {isGenerating ? "Generating..." : "Generate Proposed Changes"}
            </button>
            {resumeStatus && (
              <div className="text-center text-sm text-muted-foreground">
                {resumeStatus}
              </div>
            )}
          </form>

          {showPdfReminder && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-6">
              Resume PDF may now be out of date — update{" "}
              <code>public/resume.pdf</code> yourself. To refresh the
              chatbot&apos;s knowledge, update{" "}
              <code>data/portfolio-data.txt</code> and re-run{" "}
              <code>npx tsx scripts/ingest-data.ts</code>.
            </p>
          )}

          {pendingChanges.length > 0 && (
            <div className="mt-8 space-y-4">
              <h3 className="font-semibold text-lg">
                Pending Changes ({pendingChanges.length})
              </h3>
              {pendingChanges.map((change) => (
                <div
                  key={change.id}
                  className="border border-border rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-primary">
                      {change.changeType} {change.targetType}
                    </span>
                  </div>

                  {change.previousData && (
                    <div className="text-xs text-muted-foreground mb-2">
                      <span className="font-medium">Before: </span>
                      {JSON.stringify(change.previousData)}
                    </div>
                  )}
                  <div className="text-sm text-foreground mb-3">
                    <span className="font-medium">Proposed: </span>
                    {JSON.stringify(change.proposedData)}
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleDecision(change.id, "approve")}
                      className="px-4 py-2 text-sm bg-success text-white rounded-lg hover:bg-success/90"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecision(change.id, "reject")}
                      className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card text-card-foreground p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2 text-foreground">Application Materials</h2>
          <p className="text-sm text-muted-foreground mb-6">
            Drafts a cover letter and/or a role-tailored resume PDF from your
            current experience/skills data — review before sending. Leave the
            role/job fields blank to get your current (untailored) resume.
          </p>

          <form onSubmit={handleGenerateCoverLetter} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Role / job title
              </label>
              <input
                type="text"
                value={coverRole}
                onChange={(e) => setCoverRole(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="e.g. Senior Frontend Engineer"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Company (optional)
              </label>
              <input
                type="text"
                value={coverCompany}
                onChange={(e) => setCoverCompany(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="e.g. Acme Inc."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Job posting URL (optional)
              </label>
              <input
                type="url"
                value={coverJobUrl}
                onChange={(e) => setCoverJobUrl(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="https://..."
              />
              <p className="text-xs text-muted-foreground mt-1">
                We&apos;ll read the requirements straight from the page. If a
                site won&apos;t let us read it (common on JS-heavy listings),
                paste the description below instead.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Job description (optional, improves relevance)
              </label>
              <textarea
                value={coverJobDescription}
                onChange={(e) => setCoverJobDescription(e.target.value)}
                rows={5}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="Paste the job posting here, or add extra notes alongside the URL above..."
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Your own notes on why this interests you (optional — used for a research statement)
              </label>
              <textarea
                value={personalMotivation}
                onChange={(e) => setPersonalMotivation(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="In your own words — the draft will organize and polish this, not invent motivation on its own..."
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAnalyzeFit}
                disabled={isAnalyzingFit}
                className="flex-1 min-w-[160px] py-3 border border-border rounded-lg hover:bg-muted disabled:opacity-50"
              >
                {isAnalyzingFit ? "Analyzing..." : "Analyze Fit for This Role"}
              </button>
              <button
                type="submit"
                disabled={isGeneratingCoverLetter}
                className="flex-1 min-w-[160px] py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
              >
                {isGeneratingCoverLetter ? "Drafting..." : "Generate Cover Letter"}
              </button>
              <button
                type="button"
                onClick={handleGenerateResearchStatement}
                disabled={isGeneratingResearchStatement}
                className="flex-1 min-w-[160px] py-3 bg-accent text-accent-foreground rounded-lg hover:bg-accent/90 disabled:opacity-50"
              >
                {isGeneratingResearchStatement
                  ? "Drafting..."
                  : "Generate Research Statement"}
              </button>
              <button
                type="button"
                onClick={handleGenerateResumePdf}
                disabled={isGeneratingResumePdf}
                className="flex-1 min-w-[160px] py-3 bg-foreground text-background rounded-lg hover:bg-foreground/90 disabled:opacity-50"
              >
                {isGeneratingResumePdf
                  ? "Building..."
                  : "Generate Tailored Resume PDF"}
              </button>
            </div>
            {fitAnalysisStatus && (
              <div className="text-center text-sm text-muted-foreground">
                {fitAnalysisStatus}
              </div>
            )}
            {coverLetterStatus && (
              <div className="text-center text-sm text-muted-foreground">
                {coverLetterStatus}
              </div>
            )}
            {researchStatementStatus && (
              <div className="text-center text-sm text-muted-foreground">
                {researchStatementStatus}
              </div>
            )}
            {resumePdfStatus && (
              <div className="text-center text-sm text-amber-700">
                {resumePdfStatus}
              </div>
            )}
          </form>

          {fitAnalysisJobUrlWarning && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-6">
              {fitAnalysisJobUrlWarning}
            </p>
          )}

          {fitAnalysis && (
            <div className="mt-6 space-y-4 border border-border rounded-lg p-5 bg-muted">
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2">Strengths</h3>
                <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                  {fitAnalysis.strengths.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2">Gaps</h3>
                <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                  {fitAnalysis.gaps.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground mb-2">Suggestions</h3>
                <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                  {fitAnalysis.suggestions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Suggestions describe honest reframing of your real experience. To
                add genuinely new facts, update Experience/Skills above first,
                then regenerate.
              </p>
            </div>
          )}

          {coverLetterJobUrlWarning && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-6">
              {coverLetterJobUrlWarning}
            </p>
          )}

          {coverLetter && (
            <div className="mt-6 space-y-3">
              <textarea
                value={coverLetter}
                onChange={(e) => setCoverLetter(e.target.value)}
                rows={14}
                className="w-full px-4 py-3 border rounded-lg font-mono text-sm"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleCopyCoverLetter}
                  className="px-4 py-2 text-sm bg-foreground text-background rounded-lg hover:bg-foreground/90"
                >
                  {coverLetterCopied ? "Copied!" : "Copy to clipboard"}
                </button>
                <button
                  onClick={handleDownloadCoverLetter}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
                >
                  Download .txt
                </button>
              </div>
            </div>
          )}

          {researchStatementJobUrlWarning && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-6">
              {researchStatementJobUrlWarning}
            </p>
          )}

          {researchStatement && (
            <div className="mt-6 space-y-3">
              <textarea
                value={researchStatement}
                onChange={(e) => setResearchStatement(e.target.value)}
                rows={14}
                className="w-full px-4 py-3 border rounded-lg font-mono text-sm"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleCopyResearchStatement}
                  className="px-4 py-2 text-sm bg-accent text-accent-foreground rounded-lg hover:bg-accent/90"
                >
                  {researchStatementCopied ? "Copied!" : "Copy to clipboard"}
                </button>
                <button
                  onClick={handleDownloadResearchStatement}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted"
                >
                  Download .txt
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="bg-card text-card-foreground p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2 text-foreground">
            PhD Application Assistant — Tampere DPHAT
          </h2>
          <p className="text-sm text-muted-foreground mb-6">
            Advisory tool for the Doctoral Programme of Humans and
            Technologies application, grounded in your real MSc thesis,
            coursework, and current experience. Review everything before
            using it — nothing here is submitted anywhere automatically.
          </p>

          {phdChecklist && (
            <div className="mb-6 border border-border rounded-lg p-4 bg-muted text-sm text-foreground space-y-3">
              <div>
                <h3 className="font-semibold text-foreground mb-1">
                  Admission criteria (academic aptitude, excluding language
                  proficiency)
                </h3>
                <ul className="list-disc list-inside space-y-0.5">
                  {phdChecklist.admissionCriteria.map((c, i) => (
                    <li key={i}>{c}</li>
                  ))}
                </ul>
              </div>
              <details>
                <summary className="font-semibold text-foreground cursor-pointer">
                  Required research plan sections (8)
                </summary>
                <ul className="list-disc list-inside space-y-1 mt-2">
                  {phdChecklist.researchPlanSections.map((s) => (
                    <li key={s.id}>
                      <span className="font-medium">{s.title}:</span>{" "}
                      {s.guidance}
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">
                Research field
              </label>
              <select
                value={phdPreferredField}
                onChange={(e) => setPhdPreferredField(e.target.value)}
                className="w-full px-4 py-2 border rounded-lg"
              >
                <option value="">Let the analysis suggest the best fit</option>
                {PHD_FIELD_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="block text-sm font-medium">
                  Your research interest, question, or PhD topic (optional)
                </label>
                <button
                  type="button"
                  onClick={handleGeneratePhdTopic}
                  disabled={isGeneratingPhdTopic}
                  className="px-3 py-1 text-xs border border-border rounded-lg hover:bg-muted disabled:opacity-50 whitespace-nowrap"
                >
                  {isGeneratingPhdTopic ? "Generating..." : "Generate topic"}
                </button>
              </div>
              <textarea
                value={phdResearchInterest}
                onChange={(e) => setPhdResearchInterest(e.target.value)}
                rows={3}
                className="w-full px-4 py-2 border rounded-lg"
                placeholder="e.g. gamification for behavior change in road-safety education... or click Generate topic for an AI suggestion"
              />
              <p className="text-xs text-muted-foreground mt-1">
                Click &quot;Generate topic&quot; for an AI-proposed topic grounded in your thesis,
                coursework, and current AI-relevant directions — click again to refine it, or edit
                freely.
              </p>
            </div>

            <button
              type="button"
              onClick={handleAnalyzePhdFit}
              disabled={isAnalyzingPhdFit}
              className="w-full py-3 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 disabled:opacity-50"
            >
              {isAnalyzingPhdFit ? "Analyzing..." : "Analyze PhD Fit"}
            </button>

            {phdFitStatus && (
              <div className="text-center text-sm text-muted-foreground">
                {phdFitStatus}
              </div>
            )}
          </div>

          {phdFitAnalysis && (
            <div className="mt-6 space-y-6">
              {phdFitAnalysis.warnings.length > 0 && (
                <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3">
                  Couldn&apos;t fully generate: {phdFitAnalysis.warnings.join(", ")}.
                  Try running the analysis again.
                </p>
              )}

              <div className="border border-border rounded-lg p-5 bg-muted">
                <h3 className="text-sm font-bold text-foreground mb-2">
                  Recommended field:{" "}
                  <span className="text-primary">
                    {PHD_FIELD_OPTIONS.find(
                      (f) => f.id === phdFitAnalysis.recommendedField,
                    )?.name || phdFitAnalysis.recommendedField}
                  </span>
                </h3>
                <div className="grid gap-4 sm:grid-cols-3 mt-3">
                  {phdFitAnalysis.fieldComparison.map((fc) => (
                    <div
                      key={fc.field}
                      className={`rounded-lg border p-3 text-sm ${
                        fc.field === phdFitAnalysis.recommendedField
                          ? "border-primary/40 bg-primary/10"
                          : "border-border"
                      }`}
                    >
                      <p className="font-semibold text-foreground mb-1">
                        {PHD_FIELD_OPTIONS.find((f) => f.id === fc.field)?.name ||
                          fc.field}
                      </p>
                      {fc.strengths.length > 0 && (
                        <>
                          <p className="text-xs font-medium text-muted-foreground mt-2">
                            Strengths
                          </p>
                          <ul className="list-disc list-inside text-foreground">
                            {fc.strengths.map((s, i) => (
                              <li key={i}>{s}</li>
                            ))}
                          </ul>
                        </>
                      )}
                      {fc.gaps.length > 0 && (
                        <>
                          <p className="text-xs font-medium text-muted-foreground mt-2">
                            Gaps
                          </p>
                          <ul className="list-disc list-inside text-foreground">
                            {fc.gaps.map((g, i) => (
                              <li key={i}>{g}</li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {phdFitAnalysis.admissionCriteriaAssessment.length > 0 && (
                <div className="border border-border rounded-lg p-5 bg-muted">
                  <h3 className="text-sm font-bold text-foreground mb-2">
                    Admission criteria assessment
                  </h3>
                  <ul className="text-sm text-foreground space-y-2">
                    {phdFitAnalysis.admissionCriteriaAssessment.map((a, i) => (
                      <li key={i}>
                        <span className="font-medium">{a.criterion}:</span>{" "}
                        {a.assessment}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {phdFitAnalysis.suggestedSupervisors.length > 0 && (
                <div className="border border-border rounded-lg p-5 bg-muted">
                  <h3 className="text-sm font-bold text-foreground mb-2">
                    Suggested supervisors
                  </h3>
                  <ul className="text-sm text-foreground space-y-3">
                    {phdFitAnalysis.suggestedSupervisors.map((s, i) => (
                      <li key={i}>
                        <span className="font-medium">{s.name}</span> — {s.title}
                        {s.profileUrl && (
                          <>
                            {" "}
                            (
                            <a
                              href={s.profileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline"
                            >
                              profile
                            </a>
                            )
                          </>
                        )}
                        <p className="text-muted-foreground">{s.reasoning}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {phdFitAnalysis.suggestedResearchQuestions.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-foreground mb-3">
                    Research questions — edit freely, refine with feedback
                  </h3>
                  <div className="space-y-4">
                    {phdFitAnalysis.suggestedResearchQuestions.map((q) => (
                      <div
                        key={q.field}
                        className="border border-border rounded-lg p-4 bg-muted"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-primary mb-2">
                          {PHD_FIELD_OPTIONS.find((f) => f.id === q.field)?.name ||
                            q.field}
                        </p>
                        <textarea
                          value={phdQuestionDrafts[q.field] ?? q.question}
                          onChange={(e) =>
                            setPhdQuestionDrafts((prev) => ({
                              ...prev,
                              [q.field]: e.target.value,
                            }))
                          }
                          rows={2}
                          className="w-full px-3 py-2 border rounded-lg text-sm"
                        />
                        {q.rationale && (
                          <p className="text-xs text-muted-foreground mt-2">{q.rationale}</p>
                        )}
                        {q.relatedSupervisors.length > 0 && (
                          <p className="text-xs text-muted-foreground mt-1">
                            Related supervisors: {q.relatedSupervisors.join(", ")}
                          </p>
                        )}
                        <div className="flex gap-2 mt-3">
                          <input
                            type="text"
                            value={phdQuestionFeedback[q.field] || ""}
                            onChange={(e) =>
                              setPhdQuestionFeedback((prev) => ({
                                ...prev,
                                [q.field]: e.target.value,
                              }))
                            }
                            placeholder="Feedback to refine with (optional)..."
                            className="flex-1 px-3 py-2 border rounded-lg text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => handleRefinePhdQuestion(q.field)}
                            disabled={refiningPhdField === q.field}
                            className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted disabled:opacity-50"
                          >
                            {refiningPhdField === q.field ? "Refining..." : "Refine"}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {phdFitAnalysis.researchPlanGuidance.length > 0 && (
                <details className="border border-border rounded-lg p-5 bg-muted">
                  <summary className="text-sm font-bold text-foreground cursor-pointer">
                    Research plan guidance, section by section
                  </summary>
                  <div className="mt-3 space-y-3 text-sm text-foreground">
                    {phdFitAnalysis.researchPlanGuidance.map((g, i) => (
                      <div key={i}>
                        <p className="font-medium text-foreground">{g.section}</p>
                        <p>{g.guidance}</p>
                      </div>
                    ))}
                  </div>
                </details>
              )}

              <details className="border border-border rounded-lg p-5 bg-muted">
                <summary className="text-sm font-bold text-foreground cursor-pointer">
                  Supervisor pre-contact reflection (10 questions)
                </summary>
                <div className="mt-3 space-y-4">
                  {phdFitAnalysis.preContactReflection.map((item, i) => (
                    <div key={i}>
                      <label className="block text-sm font-medium text-foreground mb-1">
                        {item.question}
                      </label>
                      {item.needsPersonalInput && (
                        <p className="text-xs text-amber-700 mb-1">
                          Only you can answer this — not AI-drafted.
                        </p>
                      )}
                      <textarea
                        value={phdReflectionDrafts[i] ?? item.draft}
                        onChange={(e) =>
                          setPhdReflectionDrafts((prev) => ({
                            ...prev,
                            [i]: e.target.value,
                          }))
                        }
                        rows={item.needsPersonalInput ? 2 : 3}
                        placeholder={
                          item.needsPersonalInput
                            ? "Write your own answer here..."
                            : undefined
                        }
                        className="w-full px-3 py-2 border rounded-lg text-sm"
                      />
                    </div>
                  ))}
                </div>
              </details>

              {phdFitAnalysis.otherSuggestions.length > 0 && (
                <div className="border border-border rounded-lg p-5 bg-muted">
                  <h3 className="text-sm font-bold text-foreground mb-2">
                    Other suggestions
                  </h3>
                  <ul className="list-disc list-inside text-sm text-foreground space-y-1">
                    {phdFitAnalysis.otherSuggestions.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="text-xs text-muted-foreground border-t border-border pt-3">
                Advisory only — grounded in your real thesis, coursework, and
                experience, but review every section (especially supervisor
                names and research questions) before using it in an actual
                application. Drafts in this card are saved to your browser
                automatically; nothing is submitted anywhere.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
