import json
import os
import time
from dotenv import load_dotenv
from google import genai
load_dotenv()
API_KEY = os.getenv("GEMINI_API_KEY")
if not API_KEY:
    raise RuntimeError("GEMINI_API_KEY is not set")
client = genai.Client(
    api_key=API_KEY
)

MODEL = "gemini-3.5-flash-lite"

# def ask_gemini(prompt: str) -> str:
#     try:
#         response = client.models.generate_content(
#             model=MODEL,
#             contents=prompt
#         )

#         if not response.text:
#             raise RuntimeError("Gemini returned an empty response")

#         return response.text.strip()

#     except Exception as e:
#         print("\n========== GEMINI ERROR ==========")
#         print("Error type:", type(e).__name__)
#         print("Error:", str(e))
#         print("==================================\n")
#         raise

def ask_gemini(prompt:str)->str:
    max_retries=3
    for attempt in range(max_retries):
        start=time.time()
        try:
            response=client.models.generate_content(
                model=MODEL,
                contents=prompt
            )
            elapsed=time.time()-start
            print(f"Gemini response time: {elapsed:.2f} seconds")
            if not response.text:
                raise RuntimeError("Gemini returned an empty response")
            return response.text.strip()
        except Exception as e:
            elapsed=time.time()-start
            error_text=str(e)
            print("\n========== GEMINI ERROR ==========")
            print(f"Attempt: {attempt+1}/{max_retries}")
            print(f"Gemini failed after: {elapsed:.2f} seconds")
            print("Error type:",type(e).__name__)
            print("Error:",error_text)
            print("==================================\n")
            if ("503" in error_text or "UNAVAILABLE" in error_text or "429" in error_text) and attempt<max_retries-1:
                wait_time=2**attempt
                print(f"Retrying Gemini request in {wait_time} seconds...")
                time.sleep(wait_time)
                continue
            raise

def parse_json(response_text: str) -> dict:
    text = response_text.strip()
    if text.startswith("```json"):
        text = text[7:].strip()
    elif text.startswith("```"):
        text = text[3:].strip()
    if text.endswith("```"):
        text = text[:-3].strip()
    try:
        return json.loads(text)
    except json.JSONDecodeError as e:
        print("\n========== JSON PARSE ERROR ==========")
        print("Gemini response:")
        print(response_text)
        print("======================================\n")
        raise ValueError(f"Gemini returned invalid JSON: {str(e)}")