// app/admin/page.tsx
"use client";
import { useEffect, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useAdminSession } from "../lib/useAdminSession";

interface BlogPost {
  id: string;
  title: string;
  content: string;
  createdAt: string;
  updatedAt: string;
}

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

  useEffect(() => {
    if (isAdmin) {
      loadPendingChanges();
      loadPosts();
    }
  }, [isAdmin]);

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
    return <div className="min-h-screen bg-gray-50" />;
  }

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <form
          onSubmit={handleLogin}
          className="bg-white p-8 rounded-lg shadow-md"
        >
          <h2 className="text-2xl font-bold mb-4">Admin Login</h2>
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
              className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
          {loginError && (
            <p className="text-sm text-red-500 mb-4">{loginError}</p>
          )}
          <button
            type="submit"
            className="w-full py-2 bg-blue-500 text-white rounded-lg"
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
    <div className="min-h-screen bg-gray-50 py-12">
      <div className="max-w-3xl mx-auto px-4">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-bold">Add Development Log</h1>
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
          >
            Log out
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-medium mb-2">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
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
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
              placeholder="Write your progress notes here... (supports markdown)"
              required
            />
            <p className="text-xs text-gray-500 mt-1">
              You can use markdown: **bold**, *italic*, - lists, etc.
            </p>
          </div>

          <button
            type="submit"
            className="w-full py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600"
          >
            Save Progress
          </button>

          {status && (
            <div className="text-center text-sm text-gray-600">{status}</div>
          )}
        </form>

        <div className="bg-white p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2">Manage Blog Posts</h2>
          <p className="text-sm text-gray-500 mb-6">
            Edit or delete existing posts. Changes apply immediately on the
            live site.
          </p>

          {blogActionStatus && (
            <div className="text-sm text-red-500 mb-4">
              {blogActionStatus}
            </div>
          )}

          {posts.length === 0 ? (
            <p className="text-sm text-gray-500">No posts yet.</p>
          ) : (
            <div className="space-y-4">
              {posts.map((post) =>
                editingPostId === post.id ? (
                  <div
                    key={post.id}
                    className="border border-gray-200 rounded-lg p-4 space-y-3"
                  >
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Title"
                      required
                    />
                    <textarea
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      rows={8}
                      className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono"
                      placeholder="Notes (Markdown supported)"
                      required
                    />
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleSaveEditPost(post.id)}
                        className="px-4 py-2 text-sm bg-blue-500 text-white rounded-lg hover:bg-blue-600"
                      >
                        Save
                      </button>
                      <button
                        onClick={handleCancelEditPost}
                        className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    key={post.id}
                    className="border border-gray-200 rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between gap-4 mb-2">
                      <h3 className="font-semibold">{post.title}</h3>
                      <span className="text-xs text-gray-500 whitespace-nowrap">
                        {new Date(post.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                      {post.content}
                    </p>
                    <div className="flex gap-3">
                      <button
                        onClick={() => handleEditPostClick(post)}
                        className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeletePost(post.id)}
                        className="px-4 py-2 text-sm text-red-600 border border-red-200 rounded-lg hover:bg-red-50"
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

        <div className="bg-white p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2">Resume Updates</h2>
          <p className="text-sm text-gray-500 mb-6">
            Paste new info to incorporate (LinkedIn export, new role, new
            certification, a notable post, etc.) — nothing changes on the
            live site until you approve a proposal below.
          </p>

          <form onSubmit={handleGenerateChanges} className="space-y-4">
            <textarea
              value={resumeSourceText}
              onChange={(e) => setResumeSourceText(e.target.value)}
              rows={6}
              className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Paste the new information here..."
              required
            />
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
            >
              {isGenerating ? "Generating..." : "Generate Proposed Changes"}
            </button>
            {resumeStatus && (
              <div className="text-center text-sm text-gray-600">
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
                  className="border border-gray-200 rounded-lg p-4"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium uppercase tracking-wide text-blue-600">
                      {change.changeType} {change.targetType}
                    </span>
                  </div>

                  {change.previousData && (
                    <div className="text-xs text-gray-500 mb-2">
                      <span className="font-medium">Before: </span>
                      {JSON.stringify(change.previousData)}
                    </div>
                  )}
                  <div className="text-sm text-gray-800 mb-3">
                    <span className="font-medium">Proposed: </span>
                    {JSON.stringify(change.proposedData)}
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => handleDecision(change.id, "approve")}
                      className="px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecision(change.id, "reject")}
                      className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white p-8 rounded-lg shadow-md mt-8">
          <h2 className="text-2xl font-bold mb-2">Application Materials</h2>
          <p className="text-sm text-gray-500 mb-6">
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
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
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
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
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
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="https://..."
              />
              <p className="text-xs text-gray-500 mt-1">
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
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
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
                className="w-full px-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="In your own words — the draft will organize and polish this, not invent motivation on its own..."
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleAnalyzeFit}
                disabled={isAnalyzingFit}
                className="flex-1 min-w-[160px] py-3 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50"
              >
                {isAnalyzingFit ? "Analyzing..." : "Analyze Fit for This Role"}
              </button>
              <button
                type="submit"
                disabled={isGeneratingCoverLetter}
                className="flex-1 min-w-[160px] py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50"
              >
                {isGeneratingCoverLetter ? "Drafting..." : "Generate Cover Letter"}
              </button>
              <button
                type="button"
                onClick={handleGenerateResearchStatement}
                disabled={isGeneratingResearchStatement}
                className="flex-1 min-w-[160px] py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50"
              >
                {isGeneratingResearchStatement
                  ? "Drafting..."
                  : "Generate Research Statement"}
              </button>
              <button
                type="button"
                onClick={handleGenerateResumePdf}
                disabled={isGeneratingResumePdf}
                className="flex-1 min-w-[160px] py-3 bg-gray-800 text-white rounded-lg hover:bg-gray-900 disabled:opacity-50"
              >
                {isGeneratingResumePdf
                  ? "Building..."
                  : "Generate Tailored Resume PDF"}
              </button>
            </div>
            {fitAnalysisStatus && (
              <div className="text-center text-sm text-gray-600">
                {fitAnalysisStatus}
              </div>
            )}
            {coverLetterStatus && (
              <div className="text-center text-sm text-gray-600">
                {coverLetterStatus}
              </div>
            )}
            {researchStatementStatus && (
              <div className="text-center text-sm text-gray-600">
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
            <div className="mt-6 space-y-4 border border-gray-200 rounded-lg p-5 bg-gray-50">
              <div>
                <h3 className="text-sm font-bold text-gray-800 mb-2">Strengths</h3>
                <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                  {fitAnalysis.strengths.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-800 mb-2">Gaps</h3>
                <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                  {fitAnalysis.gaps.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-sm font-bold text-gray-800 mb-2">Suggestions</h3>
                <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                  {fitAnalysis.suggestions.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-gray-500 border-t border-gray-200 pt-3">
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
                className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleCopyCoverLetter}
                  className="px-4 py-2 text-sm bg-gray-800 text-white rounded-lg hover:bg-gray-900"
                >
                  {coverLetterCopied ? "Copied!" : "Copy to clipboard"}
                </button>
                <button
                  onClick={handleDownloadCoverLetter}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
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
                className="w-full px-4 py-3 border rounded-lg focus:ring-2 focus:ring-blue-500 font-mono text-sm"
              />
              <div className="flex gap-3">
                <button
                  onClick={handleCopyResearchStatement}
                  className="px-4 py-2 text-sm bg-purple-600 text-white rounded-lg hover:bg-purple-700"
                >
                  {researchStatementCopied ? "Copied!" : "Copy to clipboard"}
                </button>
                <button
                  onClick={handleDownloadResearchStatement}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-100"
                >
                  Download .txt
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
