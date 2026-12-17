from fastapi import APIRouter, HTTPException
from schemas import TextRequest
from services.gemini_services import ask_gemini, parse_json

router = APIRouter(
    prefix="/grammar",
    tags=["Grammar"]
)


def handle_gemini_error(error: Exception, operation: str):
    error_message = str(error)

    print("\n========== GEMINI ERROR ==========")
    print("Operation:", operation)
    print("Error type:", type(error).__name__)
    print("Error:", error_message)
    print("==================================\n")

    if "429" in error_message or "RESOURCE_EXHAUSTED" in error_message or "quota" in error_message.lower():
        raise HTTPException(
            status_code=429,
            detail="Gemini request limit reached. Please try again later."
        )

    if "503" in error_message or "UNAVAILABLE" in error_message:
        raise HTTPException(
            status_code=503,
            detail="Gemini is temporarily unavailable. Please try again shortly."
        )

    raise HTTPException(
        status_code=500,
        detail=f"{operation} failed: {error_message}"
    )


@router.post("/check")
def check_grammar(request: TextRequest):
    text=request.text.strip()
    if not text:
        return {"issues":[]}
    prompt=f"""
You are an English grammar checker.
Analyze the user's text and identify only genuine errors.
Check for:
- spelling
- grammar
- punctuation
- verb tense
- subject-verb agreement
- incorrect word usage
- articles
- prepositions
- pronouns
- sentence structure
- singular/plural errors
- capitalization
Rules:
- Understand the complete context before identifying an error.
- Preserve the user's intended meaning.
- Do not report correct text as an error.
- Do not make stylistic changes unless the sentence is grammatically incorrect.
- Do not mark informal but grammatically acceptable English as an error.
- Do not create duplicate issues.
- The "original" value must exactly match the incorrect text.
- The "suggestion" value must contain the corrected text.
- Keep messages in details as you are a grammer teacher and explain to your student for learning purpose.
- If there are no errors, return an empty issues array.
Each issue type must be one of:
- spelling
- grammar
- punctuation
- word_usage
- sentence_structure
Return ONLY valid JSON.
Do not use Markdown.
Do not use ```json.
Do not add explanations.
Required format:
{{
    "issues": [
        {{
            "type": "grammar",
            "message": "Subject and verb do not agree.",
            "original": "He go",
            "suggestion": "He goes"
        }}
    ]
}}
If there are no errors:
{{
    "issues": []
}}
USER TEXT:
{text}
"""
    try:
        response=ask_gemini(prompt)
        result=parse_json(response)
        if not isinstance(result,dict):
            raise ValueError("Invalid grammar response format")
        if "issues" not in result:
            result["issues"]=[]
        if not isinstance(result["issues"],list):
            raise ValueError("Invalid issues format")
        return result
    except HTTPException:
        raise
    except Exception as e:
        handle_gemini_error(e,"Grammar checking")


@router.post("/correct")
def correct_text(request: TextRequest):
    text = request.text.strip()

    if not text:
        return {
            "corrected_text": ""
        }

    prompt = f"""
Correct the English text.

Fix only genuine grammar, spelling, punctuation, tense, word usage, article, preposition, capitalization, and sentence structure errors.

Preserve:
- original meaning
- original tone
- names
- numbers
- dates
- technical terms
- facts

Do not add or remove information.
Do not make stylistic changes.
If the text is already correct, return it unchanged.

Return ONLY this JSON:
{{
    "corrected_text": "corrected text"
}}

TEXT:
{text}
"""

    try:
        response = ask_gemini(prompt)
        result = parse_json(response)

        if not isinstance(result, dict):
            raise ValueError("Invalid correction response format")

        if "corrected_text" not in result:
            raise ValueError(
                "Gemini response does not contain corrected_text"
            )

        if not isinstance(result["corrected_text"], str):
            raise ValueError(
                "corrected_text must be a string"
            )

        return result

    except HTTPException:
        raise

    except Exception as e:
        handle_gemini_error(e, "Text correction")