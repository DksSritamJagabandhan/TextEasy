from google import genai
from dotenv import load_dotenv
import os

load_dotenv()

client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

for model in client.models.list():
    name = model.name
    if "gemini" in name.lower() and "tts" not in name.lower() and "image" not in name.lower():
        try:
            print(f"\nTesting {name}...")
            response = client.models.generate_content(
                model=name,
                contents="Correct this sentence: I has a apple."
            )
            print("SUCCESS:", response.text)
        except Exception as e:
            print("FAILED:", type(e).__name__, str(e)[:250])