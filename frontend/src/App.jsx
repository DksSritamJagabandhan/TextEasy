import React, { useEffect, useRef, useState } from "react";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function App() {

  const [text, setText] = useState("");
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(false);
  const [correcting, setCorrecting] = useState(false);
  const [translating, setTranslating] = useState(false);

  const [showTranslate, setShowTranslate] = useState(false);
  const [language, setLanguage] = useState("Hindi");
  const [translatedText, setTranslatedText] = useState("");

  const [selectedIssue, setSelectedIssue] = useState(null);
  const [apiError, setApiError] = useState("");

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

    if (!text.trim()) {
      setIssues([]);
      setApiError("");
      return;
    }

    // Don't check extremely short text
    if (text.trim().length < 5) {
      setIssues([]);
      return;
    }

    // Don't send requests while API is in cooldown
    if (grammarCooldownRef.current) {
      return;
    }

    // Cancel previous timer
    clearTimeout(debounceRef.current);

    // Cancel previous grammar request
    if (grammarAbortRef.current) {
      grammarAbortRef.current.abort();
    }

    debounceRef.current = setTimeout(() => {
      checkGrammar(text);
    }, 1000);

    return () => {
      clearTimeout(debounceRef.current);
    };

  }, [text]);






          //  1






  const checkGrammar = async (value) => {
    if (!value.trim()) {
      setIssues([]);
      return;
    }

    // Don't make requests during cooldown
    if (grammarCooldownRef.current) {
      return;
    }

    // Cancel previous request
    if (grammarAbortRef.current) {
      grammarAbortRef.current.abort();
    }

    const controller = new AbortController();
    grammarAbortRef.current = controller;

    const requestId = ++grammarRequestIdRef.current;

    try {
      setLoading(true);
      setApiError("");

      const response = await fetch(
        `${API_URL}/grammar/check`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: value,
          }),
          signal: controller.signal,
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {

        if (response.status === 429) {

          grammarCooldownRef.current = true;

          setApiError(
            "Gemini request limit reached. Grammar checking is paused temporarily."
          );

          // Wait 30 seconds before allowing grammar requests again
          setTimeout(() => {
            grammarCooldownRef.current = false;
            setApiError("");
          }, 3000);

          return;
        }

        throw new Error(
          data.detail ||
          `Grammar API failed: ${response.status}`
        );
      }

      // Ignore old request result
      if (requestId !== grammarRequestIdRef.current) {
        return;
      }

      setIssues(data.issues || []);

    } catch (error) {

      if (error.name === "AbortError") {
        return;
      }

      console.error("Grammar check error:", error);

      setApiError(error.message);

      setIssues([]);

    } finally {

      if (requestId === grammarRequestIdRef.current) {
        setLoading(false);
      }
    }
  };






            //  2








  const correctText = async () => {
    if (!text.trim() || correcting) {
      return;
    }

    try {
      setCorrecting(true);
      setApiError("");

      const response = await fetch(
        `${API_URL}/grammar/correct`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: text,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {

        if (response.status === 429) {
          throw new Error(
            "Gemini request limit reached. Please wait a little before correcting again."
          );
        }

        throw new Error(
          data.detail ||
          `Correction API failed: ${response.status}`
        );
      }

      skipNextGrammarCheckRef.current = true;

      setText(data.corrected_text || text);
      setIssues([]);
      setSelectedIssue(null);

    } catch (error) {

      console.error("Correction error:", error);

      setApiError(error.message);

    } finally {
      setCorrecting(false);
    }
  };







          //  3







  const translateText = async () => {
    if (!text.trim() || translating) {
      return;
    }

    try {
      setTranslating(true);
      setApiError("");

      const response = await fetch(
        `${API_URL}/translate/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text: text,
            target_language: language,
          }),
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {

        if (response.status === 429) {
          throw new Error(
            "Gemini request limit reached. Please wait a little before translating again."
          );
        }

        throw new Error(
          data.detail ||
          `Translation API failed: ${response.status}`
        );
      }

      setTranslatedText(
        data.translated_text || ""
      );

    } catch (error) {

      console.error("Translation error:", error);

      setApiError(error.message);

    } finally {
      setTranslating(false);
    }
  };


  const getHighlightedText = () => {
    if (!text) {
      return <span>&nbsp;</span>;
    }

    if (!issues.length) {
      return text;
    }

    const matches = [];

    issues.forEach((issue, issueIndex) => {
      if (!issue.original) return;

      let start = 0;

      while (true) {
        const index = text
          .toLowerCase()
          .indexOf(issue.original.toLowerCase(), start);

        if (index === -1) break;

        matches.push({
          start: index,
          end: index + issue.original.length,
          issue,
          issueIndex,
        });

        start = index + issue.original.length;
      }
    });

    if (!matches.length) {
      return text;
    }

    matches.sort((a, b) => a.start - b.start);

    const result = [];
    let currentPosition = 0;

    matches.forEach((match, index) => {
      if (match.start < currentPosition) {
        return;
      }

      if (match.start > currentPosition) {
        result.push(
          <span key={`normal-${index}`}>
            {text.substring(currentPosition, match.start)}
          </span>
        );
      }

      result.push(
        <span
          key={`issue-${index}`}
          className="mistake"
          onClick={() => setSelectedIssue(match.issue)}
        >
          {text.substring(match.start, match.end)}
        </span>
      );

      currentPosition = match.end;
    });

    if (currentPosition < text.length) {
      result.push(
        <span key="remaining">
          {text.substring(currentPosition)}
        </span>
      );
    }

    return result;
  };

  const handleScroll = () => {
    if (!textareaRef.current || !highlightRef.current) return;

    highlightRef.current.scrollTop = textareaRef.current.scrollTop;
    highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
  };

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>TextEasy</h1>
          <p>Grammar, spelling and translation assistant</p>
        </div>

        <div className="status">
          <span className={loading ? "dot loading-dot" : "dot"}></span>
          {loading ? "Checking..." : "Ready"}
        </div>
      </header>

      <main className="container">
        <div className="editor-card">

          <div className="editor-header">
            <h2>Write your text</h2>

            <span className="character-count">
              {text.length} characters
            </span>
          </div>

          <div className="editor-wrapper">

            {/* Highlight layer */}
            <div
              ref={highlightRef}
              className="highlight-layer"
              aria-hidden="true"
            >
              {getHighlightedText()}
            </div>

            {/* Actual textarea */}
            <textarea
              ref={textareaRef}
              className="text-editor"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onScroll={handleScroll}
              placeholder="Start typing your sentence..."
              spellCheck="false"
            />
            </div>
          <>
              {issues.length > 0 && (
                <div className="suggestions">
                  <h3>Suggestions</h3>

                  {issues.map((issue, index) => (
                    <div className="suggestion-item" key={index}>
                      <div>
                        <span className="error-type">
                          {issue.type}
                        </span>

                        <p>{issue.message}</p>

                        <p>
                          <strong>Wrong:</strong>{" "}
                          <span className="wrong-text">
                            {issue.original}
                          </span>
                        </p>

                        <p>
                          <strong>Suggestion:</strong>{" "}
                          <span className="correct-text">
                            {issue.suggestion}
                          </span>
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>

        


          {/* Selected mistake */}
          {selectedIssue && (
            <div className="suggestion-box">
              <div>
                <strong>
                  {selectedIssue.type || "Grammar"}
                </strong>

                <p>{selectedIssue.message}</p>

                <div className="suggestion">
                  <span>Suggestion:</span>
                  <strong>{selectedIssue.suggestion}</strong>
                </div>
              </div>



              <button
                className="close-button"
                onClick={() => setSelectedIssue(null)}
              >
                ×
              </button>
            </div>
          )}

          {apiError && (
            <div className="api-error">
              {apiError}
            </div>
          )}

          {/* Buttons */}
          <div className="actions">

            <button
              className="correct-button"
              onClick={correctText}
              disabled={!text.trim() || correcting}
            >
              {correcting ? "Correcting..." : "✓ Correct Sentence"}
            </button>

            <button
              className="translate-button"
              onClick={() => setShowTranslate(!showTranslate)}
              disabled={!text.trim()}
            >
              🌐 Translate
            </button>

          </div>

          {/* Translation panel */}
          {showTranslate && (
            <div className="translation-panel">

              <div className="translation-controls">

                <label>
                  Translate to:
                </label>

                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                >
                  <option value="Hindi">Hindi</option>
                  <option value="Odia">Odia</option>
                  <option value="English">English</option>
                  <option value="Tamil">Tamil</option>
                  <option value="Telugu">Telugu</option>
                  <option value="Bengali">Bengali</option>
                  <option value="Marathi">Marathi</option>
                  <option value="Gujarati">Gujarati</option>
                  <option value="Kannada">Kannada</option>
                  <option value="Malayalam">Malayalam</option>
                  <option value="Punjabi">Punjabi</option>
                  <option value="French">French</option>
                  <option value="German">German</option>
                  <option value="Spanish">Spanish</option>
                  <option value="Japanese">Japanese</option>
                  <option value="Chinese">Chinese</option>
                  <option value="Arabic">Arabic</option>
                </select>

                <button
                  onClick={translateText}
                  disabled={translating || !text.trim()}
                >
                  {translating ? "Translating..." : "Translate"}
                </button>

              </div>

              {translatedText && (
                <div className="translation-result">
                  <h3>{language} Translation</h3>

                  <p>{translatedText}</p>
                </div>
              )}

            </div>
          )}

          {/* Issue count */}
          {!loading && text.trim() && (
            <div className="issue-summary">

              {issues.length === 0 && !apiError ? (
                <span className="no-errors">
                  ✓ No grammar or spelling mistakes found
                </span>
              ) : (
                <span className="has-errors">
                  ⚠ {issues.length} issue
                  {issues.length !== 1 ? "s" : ""} found
                </span>
              )}

            </div>
          )}

        </div>
      </main>
    </div>
  );
}

export default App;