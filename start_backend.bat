@echo off
cd /d "%~dp0backend"
if not exist .venv (
  py -m venv .venv
)
call .venv\Scripts\activate
if not exist .env (
  copy .env.example .env
  echo Created backend\.env. Add your Gemini API key, then run this file again.
  notepad .env
  pause
  exit /b
)
python -m pip install -r requirements.txt
uvicorn main:app --reload
