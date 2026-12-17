from difflib import SequenceMatcher
import re
from fastapi import APIRouter, HTTPException
from schemas import TextRequest, ToneRequest, EmailRequest, SimilarityRequest
from services.gemini_services import generate_json

router = APIRouter(prefix="/tools", tags=["AI Writing Tools"])

@router.post("/explain")
def explain(request: TextRequest):
    return _run("Explain the important grammar, spelling and punctuation issues in this text. Return {explanation: string, points: [{issue, explanation, example}]}. If there are no issues, say so.", request.text)

@router.post("/rewrite")
def rewrite(request: TextRequest):
    return _run("Rewrite the text to be clearer and more natural without changing its meaning. Return {rewritten_text: string, changes: [string]}.", request.text)

@router.post("/tone")
def tone(request: ToneRequest):
    allowed = {"professional", "formal", "informal", "friendly", "polite", "academic", "casual"}
    if request.tone.lower() not in allowed:
        raise HTTPException(422, "Choose a supported writing tone.")
    return _run(f"Rewrite the text in a {request.tone} tone. Preserve meaning and details. Return {{rewritten_text: string, tone: string}}.", request.text)

@router.post("/vocabulary")
def vocabulary(request: TextRequest):
    return _run("Suggest up to five useful vocabulary improvements from the text. Do not force changes. Return {suggestions: [{word, alternatives: [string], meaning: string, example: string}]}.", request.text)

@router.post("/detect-language")
def detect_language(request: TextRequest):
    return _run("Identify the main language and whether the text mixes languages. Return {language: string, language_code: string, mixed_language: boolean, detected_languages: [string]}.", request.text)

@router.post("/hinglish")
def hinglish(request: TextRequest):
    return _run("Understand this mixed Hindi-English/Hinglish text. Return {corrected_english: string, corrected_hindi: string, explanation: string}. Preserve names and intended meaning. If the input is not Hinglish, still provide the most useful outputs.", request.text)

@router.post("/summarize")
def summarize(request: TextRequest):
    return _run("Summarize the text accurately. Return {short_summary: string, one_line_summary: string, key_points: [string]}. Do not add facts.", request.text)

@router.post("/email")
def email(request: EmailRequest):
    combined = f"Purpose: {request.purpose}\nDetails: {request.details}\nTone: {request.tone}"
    return _run("Write a complete email based only on the provided details. Return {subject: string, email: string}. Do not invent dates, names or commitments.", combined)

@router.post("/similarity")
def similarity(request: SimilarityRequest):
    ratio = SequenceMatcher(None, request.text_a.lower(), request.text_b.lower()).ratio()
    return {"similarity_percentage": round(ratio * 100, 1), "note": "This is a basic text similarity estimate, not a plagiarism verdict."}

@router.post("/readability")
def readability(request: TextRequest):
    text = request.text.strip()
    words = re.findall(r"\b[\w’'-]+\b", text)
    sentences = [s for s in re.split(r"[.!?]+", text) if s.strip()]
    paragraphs = [p for p in re.split(r"\n\s*\n", text) if p.strip()]
    avg = round(len(words) / max(len(sentences), 1), 1)
    if avg < 12: level = "Easy to read"
    elif avg < 20: level = "Moderate"
    else: level = "Dense – consider shorter sentences"
    return {"words": len(words), "characters": len(text), "characters_without_spaces": len(re.sub(r"\s", "", text)), "sentences": len(sentences), "paragraphs": len(paragraphs), "average_words_per_sentence": avg, "estimated_reading_minutes": round(len(words) / 200, 1), "readability_hint": level}

def _run(task: str, text: str):
    try:
        return generate_json(task, text)
    except RuntimeError as exc:
        message = str(exc)
        if "GEMINI_API_KEY" in message:
            raise HTTPException(503, message)
        raise HTTPException(503, "AI service is temporarily unavailable.")
    except Exception as exc:
        message = str(exc).lower()
        if "429" in message or "quota" in message or "resource_exhausted" in message:
            raise HTTPException(429, "AI request quota reached. Please try again later.")
        raise HTTPException(502, "The AI service could not process this request. Please try again.")
