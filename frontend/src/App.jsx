import React, { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

const tools = [
  { id: "grammar", number: "01", icon: "✍️", title: "Learn from Errors", description: "Correct grammar and spelling, and understand your mistakes.", tag: "Existing", color: "blue" },
  { id: "translate", number: "02", icon: "🌐", title: "Translation", description: "Translate your text into the language you need.", tag: "Existing", color: "green" },
  { id: "email", number: "03", icon: "✉️", title: "Email Generator", description: "Create clear, professional emails for any situation.", tag: "New", color: "purple" },
  { id: "message", number: "04", icon: "💬", title: "Message Writer", description: "Write official, WhatsApp and everyday messages.", tag: "New", color: "orange" },
  { id: "work", number: "05", icon: "💼", title: "Daily Work Update", description: "Turn your tasks into a structured progress update.", tag: "New", color: "cyan" },
  { id: "professional", number: "06", icon: "✨", title: "Make It Professional", description: "Make casual sentences sound clear, polite and professional.", tag: "New", color: "pink" },
  { id: "structured", number: "07", icon: "📋", title: "Structured Text", description: "Organize rough thoughts into clear points and paragraphs.", tag: "New", color: "yellow" },
  { id: "suggest", number: "08", icon: "💡", title: "What Should I Say?", description: "Explain your situation and get message ideas you can use.", tag: "New", color: "violet" },
];

const languages = ["Hindi", "Odia", "English", "Tamil", "Telugu", "Bengali", "Marathi", "Gujarati", "Kannada", "Malayalam", "Punjabi", "French", "German", "Spanish", "Japanese", "Chinese", "Arabic"];

function App() {
  const [activeTool, setActiveTool] = useState("home");
  const [text, setText] = useState("");
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [language, setLanguage] = useState("Hindi");
  const [translatedText, setTranslatedText] = useState("");
  const [selectedIssue, setSelectedIssue] = useState(null);
  const [apiError, setApiError] = useState("");
  const [notice, setNotice] = useState("");
  const [communicationLoading, setCommunicationLoading] = useState(false);
  const [communicationResult, setCommunicationResult] = useState(null);
  const [formValues, setFormValues] = useState({
    situation: "", recipient: "Manager", purpose: "Leave request", details: "", tone: "Professional", length: "Medium",
    channel: "Official message", completed: "", ongoing: "", pending: "", blockers: "", format: "Bullet points", instruction: ""
  });

  const textareaRef = useRef(null);
  const highlightRef = useRef(null);
  const debounceRef = useRef(null);
  const grammarAbortRef = useRef(null);
  const grammarRequestIdRef = useRef(0);
  const skipNextGrammarCheckRef = useRef(false);
  const grammarCooldownRef = useRef(false);

  useEffect(() => {
    if (skipNextGrammarCheckRef.current) {
      skipNextGrammarCheckRef.current = false;
      return;
    }
    if (activeTool !== "grammar" || !text.trim()) {
      setIssues([]);
      if (!text.trim()) setApiError("");
      return;
    }
    if (text.trim().length < 5 || grammarCooldownRef.current) {
      setIssues([]);
      return;
    }
    clearTimeout(debounceRef.current);
    grammarAbortRef.current?.abort();
    debounceRef.current = setTimeout(() => checkGrammar(text), 1000);
    return () => clearTimeout(debounceRef.current);
    // Grammar checking is intentionally debounced while the user types.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, activeTool]);

  const checkGrammar = async (value) => {
    if (!value.trim() || grammarCooldownRef.current) return;
    grammarAbortRef.current?.abort();
    const controller = new AbortController();
    grammarAbortRef.current = controller;
    const requestId = ++grammarRequestIdRef.current;
    try {
      setLoading(true);
      setApiError("");
      const response = await fetch(`${API_URL}/grammar/check`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: value }), signal: controller.signal,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 429) {
          grammarCooldownRef.current = true;
          setApiError("Gemini request limit reached. Grammar checking is paused temporarily.");
          setTimeout(() => { grammarCooldownRef.current = false; setApiError(""); }, 30000);
          return;
        }
        throw new Error(data.detail || `Grammar API failed: ${response.status}`);
      }
      if (requestId !== grammarRequestIdRef.current) return;
      setIssues(data.issues || []);
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("Grammar check error:", error);
      setApiError(error.message);
      setIssues([]);
    } finally {
      if (requestId === grammarRequestIdRef.current) setLoading(false);
    }
  };

  const correctText = async () => {
    if (!text.trim() || correcting) return;
    try {
      setCorrecting(true); setApiError("");
      const response = await fetch(`${API_URL}/grammar/correct`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Correction API failed: ${response.status}`);
      skipNextGrammarCheckRef.current = true;
      setText(data.corrected_text || text); setIssues([]); setSelectedIssue(null);
    } catch (error) {
      console.error("Correction error:", error); setApiError(error.message);
    } finally { setCorrecting(false); }
  };

  const translateText = async () => {
    if (!text.trim() || translating) return;
    try {
      setTranslating(true); setApiError("");
      const response = await fetch(`${API_URL}/translate/`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, target_language: language }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Translation API failed: ${response.status}`);
      setTranslatedText(data.translated_text || "");
    } catch (error) {
      console.error("Translation error:", error); setApiError(error.message);
    } finally { setTranslating(false); }
  };

  const updateForm = (key, value) => setFormValues((current) => ({ ...current, [key]: value }));

  const getHighlightedText = () => {
    if (!text) return <span>&nbsp;</span>;
    if (!issues.length) return text;
    const matches = [];
    issues.forEach((issue) => {
      if (!issue.original) return;
      let start = 0;
      while (true) {
        const index = text.toLowerCase().indexOf(issue.original.toLowerCase(), start);
        if (index === -1) break;
        matches.push({ start: index, end: index + issue.original.length, issue });
        start = index + issue.original.length;
      }
    });
    if (!matches.length) return text;
    matches.sort((a, b) => a.start - b.start);
    const result = []; let currentPosition = 0;
    matches.forEach((match, index) => {
      if (match.start < currentPosition) return;
      if (match.start > currentPosition) result.push(<span key={`normal-${index}`}>{text.substring(currentPosition, match.start)}</span>);
      result.push(<span key={`issue-${index}`} className="mistake" onClick={() => setSelectedIssue(match.issue)}>{text.substring(match.start, match.end)}</span>);
      currentPosition = match.end;
    });
    if (currentPosition < text.length) result.push(<span key="remaining">{text.substring(currentPosition)}</span>);
    return result;
  };

  const handleScroll = () => {
    if (!textareaRef.current || !highlightRef.current) return;
    highlightRef.current.scrollTop = textareaRef.current.scrollTop;
    highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
  };

  const selectTool = (id) => {
    setActiveTool(id); setApiError(""); setNotice(""); setCommunicationResult(null);
    if (id === "grammar" || id === "translate") setTranslatedText("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const copyText = async (value) => {
    try { await navigator.clipboard.writeText(value); setNotice("Copied to clipboard."); }
    catch { setNotice("Copy is not available in this browser. Please select and copy the text."); }
  };

  const active = tools.find((tool) => tool.id === activeTool);

  const renderTextEditor = (placeholder = "Start typing your sentence...") => (
    <>
      <div className="editor-topline"><label htmlFor="main-text">Your text</label><span>{text.length} characters</span></div>
      <div className="editor-wrapper">
        <div ref={highlightRef} className="highlight-layer" aria-hidden="true">{getHighlightedText()}</div>
        <textarea ref={textareaRef} id="main-text" className="text-editor" value={text} onChange={(e) => setText(e.target.value)} onScroll={handleScroll} placeholder={placeholder} spellCheck="false" />
      </div>
    </>
  );

  const renderGrammar = () => (
    <div className="workspace-card">
      {renderTextEditor("Write or paste your sentence here. We'll highlight possible mistakes...")}
      {issues.length > 0 && <div className="suggestions"><h3>Suggestions to learn from</h3>{issues.map((issue, index) => (
        <div className="suggestion-item" key={index}><span className="error-type">{issue.type || "Writing issue"}</span><p>{issue.message}</p><p><strong>Incorrect:</strong> <span className="wrong-text">{issue.original}</span></p><p><strong>Suggestion:</strong> <span className="correct-text">{issue.suggestion}</span></p></div>
      ))}</div>}
      {selectedIssue && <div className="selected-issue"><div><strong>{selectedIssue.type || "Grammar"}</strong><p>{selectedIssue.message}</p><p><b>Suggested correction:</b> <span className="correct-text">{selectedIssue.suggestion}</span></p></div><button className="icon-button" onClick={() => setSelectedIssue(null)} aria-label="Close">×</button></div>}
      {apiError && <div className="api-error">{apiError}</div>}
      <div className="button-row"><button className="button button-primary" onClick={correctText} disabled={!text.trim() || correcting}>{correcting ? "Correcting..." : "✓ Correct sentence"}</button><button className="button button-secondary" onClick={() => checkGrammar(text)} disabled={!text.trim() || loading}>{loading ? "Checking..." : "↻ Check again"}</button></div>
      {!loading && text.trim() && <div className={`issue-summary ${issues.length ? "has-errors" : "no-errors"}`}>{issues.length ? `⚠ ${issues.length} possible issue${issues.length === 1 ? "" : "s"} found. Select an underlined word to learn more.` : "✓ No grammar or spelling mistakes found"}</div>}
    </div>
  );

  const renderTranslation = () => (
    <div className="workspace-card">
      {renderTextEditor("Enter the text you want to translate...")}
      <div className="field-row translation-row"><div className="field-group"><label htmlFor="target-language">Translate into</label><select id="target-language" value={language} onChange={(e) => setLanguage(e.target.value)}>{languages.map((item) => <option key={item}>{item}</option>)}</select></div><button className="button button-primary" onClick={translateText} disabled={!text.trim() || translating}>{translating ? "Translating..." : "Translate text →"}</button></div>
      {apiError && <div className="api-error">{apiError}</div>}
      {translatedText && <div className="result-card"><div className="result-heading"><div><span className="eyebrow">TRANSLATION RESULT</span><h3>{language}</h3></div><button className="button button-copy" onClick={() => copyText(translatedText)}>Copy text</button></div><p className="result-text">{translatedText}</p></div>}
    </div>
  );

  const generateCommunication = async (event) => {
    event.preventDefault();
    if (communicationLoading) return;

    const payload = {
      task: activeTool,
      situation: formValues.situation,
      recipient: formValues.recipient,
      purpose: formValues.purpose,
      details: activeTool === "professional" ? text : formValues.details,
      tone: formValues.tone,
      length: formValues.length,
      channel: formValues.channel,
      completed: formValues.completed,
      ongoing: formValues.ongoing,
      pending: formValues.pending,
      blockers: formValues.blockers,
      format: formValues.format,
      instruction: formValues.instruction,
    };

    const requiredText = activeTool === "work"
      ? [payload.completed, payload.ongoing, payload.pending, payload.blockers].join("").trim()
      : activeTool === "professional"
        ? payload.details.trim()
        : activeTool === "email"
          ? payload.details.trim()
          : activeTool === "structured"
            ? payload.details.trim()
            : payload.situation.trim();

    if (!requiredText) {
      setApiError("Please enter some information before generating your text.");
      setCommunicationResult(null);
      return;
    }

    try {
      setCommunicationLoading(true);
      setApiError("");
      setNotice("");
      setCommunicationResult(null);

      const response = await fetch(`${API_URL}/communication/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.detail || `Communication API failed: ${response.status}`);
      }

      if (!data.content) {
        throw new Error("The API response did not contain generated content.");
      }

      setCommunicationResult(data);
    } catch (error) {
      console.error("Communication generation error:", error);
      setApiError(error.message || "Could not generate your text. Please try again.");
    } finally {
      setCommunicationLoading(false);
    }
  };

  const renderNewTool = () => {
    return <div className="workspace-card">
      <form className="tool-form" onSubmit={generateCommunication}>
        {activeTool === "email" && <>
          <div className="field-group"><label>Email purpose</label><select value={formValues.purpose} onChange={(e) => updateForm("purpose", e.target.value)}>{["Leave request", "Job application", "Meeting request", "Assignment submission", "Interview follow-up", "Apology", "Request for information", "Complaint", "Thank-you email", "Other"].map((v) => <option key={v}>{v}</option>)}</select></div>
          <div className="field-group"><label>Who are you writing to?</label><input value={formValues.recipient} onChange={(e) => updateForm("recipient", e.target.value)} placeholder="e.g. Manager, HR, Professor" /></div>
          <div className="field-group"><label>What do you want to communicate?</label><textarea value={formValues.details} onChange={(e) => updateForm("details", e.target.value)} placeholder="Explain your reason in simple words..." rows={5} /></div>
        </>}
        {activeTool === "message" && <>
          <div className="field-row"><div className="field-group"><label>Message type</label><select value={formValues.channel} onChange={(e) => updateForm("channel", e.target.value)}>{["Official message", "WhatsApp message", "Message to teacher", "Message to manager", "Message to colleague", "Personal message", "Reminder", "Apology", "Thank you"].map((v) => <option key={v}>{v}</option>)}</select></div><div className="field-group"><label>Tone</label><select value={formValues.tone} onChange={(e) => updateForm("tone", e.target.value)}>{["Professional", "Formal", "Polite", "Friendly", "Casual"].map((v) => <option key={v}>{v}</option>)}</select></div></div>
          <div className="field-group"><label>Explain what you want to say</label><textarea value={formValues.situation} onChange={(e) => updateForm("situation", e.target.value)} placeholder="Write your thoughts in your own words..." rows={5} /></div>
        </>}
        {activeTool === "work" && <>
          <p className="form-intro">Add a few rough notes. TextEasy will organize them into a clear daily update.</p>
          <div className="field-group"><label>Completed today</label><textarea value={formValues.completed} onChange={(e) => updateForm("completed", e.target.value)} placeholder="What did you finish today?" rows={3} /></div>
          <div className="field-group"><label>Currently working on</label><textarea value={formValues.ongoing} onChange={(e) => updateForm("ongoing", e.target.value)} placeholder="What are you working on now?" rows={3} /></div>
          <div className="field-group"><label>Pending tasks</label><textarea value={formValues.pending} onChange={(e) => updateForm("pending", e.target.value)} placeholder="What is left to do?" rows={3} /></div>
          <div className="field-group"><label>Blockers (optional)</label><textarea value={formValues.blockers} onChange={(e) => updateForm("blockers", e.target.value)} placeholder="Any issue or dependency?" rows={2} /></div>
        </>}
        {activeTool === "professional" && <>
          {renderTextEditor("Paste your casual or rough message here...")}
          <div className="field-group"><label>Choose a tone</label><select value={formValues.tone} onChange={(e) => updateForm("tone", e.target.value)}>{["Professional", "Formal", "Polite", "Friendly", "Short and direct"].map((v) => <option key={v}>{v}</option>)}</select></div>
        </>}
        {activeTool === "structured" && <>
          <div className="field-group"><label>Your rough thoughts or notes</label><textarea value={formValues.details} onChange={(e) => updateForm("details", e.target.value)} placeholder="Write anything you want to organize. It doesn't need to be grammatically correct..." rows={7} /></div>
          <div className="field-row"><div className="field-group"><label>Output format</label><select value={formValues.format} onChange={(e) => updateForm("format", e.target.value)}>{["Bullet points", "Paragraphs", "Step-by-step instructions", "Announcement", "Meeting notes", "Task list"].map((v) => <option key={v}>{v}</option>)}</select></div><div className="field-group"><label>Tone</label><select value={formValues.tone} onChange={(e) => updateForm("tone", e.target.value)}>{["Professional", "Formal", "Simple", "Friendly"].map((v) => <option key={v}>{v}</option>)}</select></div></div>
        </>}
        {activeTool === "suggest" && <>
          <div className="field-group"><label>Describe your situation</label><textarea value={formValues.situation} onChange={(e) => updateForm("situation", e.target.value)} placeholder="Example: I want to ask my teacher for an extension, but I don't know how to ask politely..." rows={6} /></div>
          <div className="field-row"><div className="field-group"><label>Who are you speaking to?</label><select value={formValues.recipient} onChange={(e) => updateForm("recipient", e.target.value)}>{["Teacher", "Manager", "Colleague", "Client", "Friend", "Family member", "Other"].map((v) => <option key={v}>{v}</option>)}</select></div><div className="field-group"><label>Preferred tone</label><select value={formValues.tone} onChange={(e) => updateForm("tone", e.target.value)}>{["Professional", "Polite", "Friendly", "Formal", "Casual"].map((v) => <option key={v}>{v}</option>)}</select></div></div>
        </>}
        <div className="field-row optional-settings"><div className="field-group"><label>Response length</label><select value={formValues.length} onChange={(e) => updateForm("length", e.target.value)}>{["Short", "Medium", "Detailed"].map((v) => <option key={v}>{v}</option>)}</select></div></div>
        <button className="button button-primary generate-button" type="submit" disabled={communicationLoading}>
          {communicationLoading ? "Generating..." : `✨ Generate ${active?.title}`} <span>→</span>
        </button>
      </form>

      {apiError && <div className="api-error" role="alert">{apiError}</div>}

      {communicationResult && (
        <div className="result-card" aria-live="polite">
          <div className="result-heading">
            <div>
              <span className="eyebrow">AI GENERATED RESULT</span>
              <h3>{communicationResult.title || "Your generated text"}</h3>
              {communicationResult.subject && <p className="result-subject"><strong>Subject:</strong> {communicationResult.subject}</p>}
            </div>
            <button className="button button-copy" type="button" onClick={() => copyText([communicationResult.subject ? `Subject: ${communicationResult.subject}` : "", communicationResult.content].filter(Boolean).join("\\n\\n"))}>Copy</button>
          </div>
          <p className="result-text">{communicationResult.content}</p>
          {communicationResult.alternatives?.length > 0 && (
            <div className="alternatives-list">
              <h4>Alternative versions</h4>
              {communicationResult.alternatives.map((alternative, index) => (
                <div className="alternative-item" key={`${index}-${alternative.slice(0, 20)}`}>
                  <p>{alternative}</p>
                  <button className="button button-copy" type="button" onClick={() => copyText(alternative)}>Copy option {index + 1}</button>
                </div>
              ))}
            </div>
          )}
          <button className="button button-secondary regenerate-button" type="button" onClick={generateCommunication} disabled={communicationLoading}>
            ↻ Regenerate
          </button>
        </div>
      )}
      <div className="privacy-note">Review the generated text before sending it. You can edit or copy the result.</div>
    </div>;
  };

  return (
    <div className="app-shell">
      <header className="site-header">
        <button className="brand" onClick={() => selectTool("home")} aria-label="TextEasy home"><span className="brand-mark">T</span><span><strong>TextEasy <em>AI</em></strong><small>Write better. Communicate confidently.</small></span></button>
        <div className="header-status"><span className="status-dot" /> All tools ready</div>
      </header>
      <main className="page-container">
        {activeTool === "home" ? <>
          <section className="welcome-section"><div><span className="eyebrow">YOUR EVERYDAY COMMUNICATION ASSISTANT</span><h1>What would you like to<br className="desktop-break" /> <span>write today?</span></h1><p>Don't worry about perfect English. Just explain what you want to say — we'll help you express it clearly.</p></div><div className="welcome-art" aria-hidden="true"><div className="art-bubble bubble-one">✉</div><div className="art-bubble bubble-two">Aa</div><div className="art-bubble bubble-three">✓</div><div className="art-orbit" /></div></section>
          <section className="quick-writer"><div className="quick-writer-heading"><div><span className="eyebrow">START ANYWHERE</span><h2>Quick AI Writer</h2><p>Tell us what you want to communicate in your own words.</p></div><span className="sparkle-icon">✦</span></div><textarea value={formValues.instruction} onChange={(e) => updateForm("instruction", e.target.value)} placeholder="e.g. I want to request leave from my manager because I am not feeling well..." rows={3} /><div className="quick-writer-footer"><span>Simple words are perfectly fine.</span><button className="button button-primary" onClick={() => { updateForm("situation", formValues.instruction); selectTool("suggest"); }}>Generate my message <span>→</span></button></div></section>
          <section className="tools-section"><div className="section-heading"><div><span className="eyebrow">EXPLORE TEXT EASY</span><h2>Writing & learning tools</h2><p>Choose a tool to get started.</p></div><span className="tool-count">08 tools</span></div><div className="tool-grid">{tools.map((tool) => <button className="tool-card" key={tool.id} onClick={() => selectTool(tool.id)}><div className="tool-card-top"><span className={`tool-icon ${tool.color}`}>{tool.icon}</span><span className={`tool-tag ${tool.tag === "Existing" ? "existing" : "new"}`}>{tool.tag}</span></div><span className="tool-number">TOOL {tool.number}</span><strong>{tool.title}</strong><p>{tool.description}</p><span className="tool-open">Open tool <span>↗</span></span></button>)}</div></section>
          <section className="confidence-banner"><span className="confidence-icon">✦</span><div><strong>Write with confidence.</strong><p>You don't need perfect English. You just need something to say.</p></div></section>
        </> : <>
          <button className="back-link" onClick={() => selectTool("home")}>← Back to all tools</button>
          <section className="tool-page-heading"><div className={`large-tool-icon ${active?.color}`}>{active?.icon}</div><div><span className="eyebrow">TEXT EASY TOOL {active?.number}</span><h1>{active?.title}</h1><p>{active?.description}</p></div></section>
          {activeTool === "grammar" ? renderGrammar() : activeTool === "translate" ? renderTranslation() : renderNewTool()}
        </>}
      </main>
      <footer className="site-footer"><strong>TextEasy AI</strong><span>Simple thoughts. Clear communication.</span></footer>
    </div>
  );
}

export default App;
