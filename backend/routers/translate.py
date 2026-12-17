from fastapi import APIRouter, HTTPException

from schemas import TranslateRequest
from services.gemini_services import ask_gemini, parse_json


router = APIRouter(
    prefix="/translate",
    tags=["Translation"]
)


def handle_gemini_error(error: Exception):
    error_message = str(error)

    if (
        "429" in error_message
        or "RESOURCE_EXHAUSTED" in error_message
        or "quota" in error_message.lower()
        or "rate limit" in error_message.lower()
    ):
        raise HTTPException(
            status_code=429,
            detail=(
                "Gemini request limit reached. "
                "Please wait a little before trying again."
            )
        )

    raise HTTPException(
        status_code=500,
        detail=f"Translation failed: {error_message}"
    )


@router.post("/")
def translate_text(request: TranslateRequest):

    text = request.text.strip()
    target_language = request.target_language.strip()

    if not text:
        return {
            "translated_text": ""
        }

    if not target_language:
        raise HTTPException(
            status_code=400,
            detail="Target language is required."
        )

    prompt = f"""
You are a professional translator.

Translate the user's text from its original language into {target_language}.

RULES:

1. Preserve the exact meaning.
2. Preserve the original tone and intent.
3. Do not add information.
4. Do not remove information.
5. Do not explain the translation.
6. Do not summarize the text.
7. Translate naturally and fluently for a native speaker of the target language.
8. Preserve names, numbers, dates, URLs, email addresses, and technical terms unless they should naturally be translated.
9. Preserve paragraph structure where possible.
10. If the original text is already in the target language, return it naturally without unnecessary changes.

Return ONLY valid JSON.
Do not use Markdown.
Do not use ```json.
Do not add explanations.

Required format:

{{
    "translated_text": "Translated text"
}}

SOURCE TEXT:
{text}

TARGET LANGUAGE:
{target_language}
"""

    try:
        response = ask_gemini(prompt)
        result = parse_json(response)

        if not isinstance(result, dict):
            raise ValueError("Invalid translation response format")

        if "translated_text" not in result:
            raise ValueError(
                "Gemini response does not contain translated_text"
            )

        return result

    except HTTPException:
        raise

    except Exception as e:
        handle_gemini_error(e)