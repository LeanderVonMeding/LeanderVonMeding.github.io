@echo off
chcp 65001 >nul
cd /d "%~dp0"
setlocal

REM ============================================================
REM  Veroeffentlichen.bat
REM  1) Manifest neu erzeugen (bilder-cache auffrischen)
REM  2) Website committen und nach GitHub pushen
REM  GitHub Pages veroeffentlicht nach dem Push automatisch.
REM ============================================================

REM === Hier deine Repo-Adresse eintragen ===
set "REPO=https://github.com/LeanderVonMeding/LeanderVonMeding.github.io.git"

where node >nul 2>nul || (echo Node.js nicht gefunden - bitte LTS von nodejs.org installieren. & pause & exit /b 1)
where git  >nul 2>nul || (echo Git nicht gefunden - bitte von git-scm.com installieren. & pause & exit /b 1)

echo %REPO% | find "DEIN-NUTZERNAME" >nul && (
    echo Bitte oben in dieser Datei deine echte Repo-Adresse eintragen.
    pause
    exit /b 1
)

echo [1/3] Manifest neu erzeugen...
node manifest-erzeugen.mjs || (pause & exit /b 1)

if not exist .git (
    echo [2/3] Git-Repo zum ersten Mal einrichten...
    git init
    git config core.autocrlf false
    git branch -M main
) else (
    echo [2/3] Git-Repo vorhanden, Ziel auf REPO-Adresse umgestellt.
)
git remote set-url origin "%REPO%" 2>nul || git remote add origin "%REPO%"

echo [3/3] Aenderungen hochladen...
git add -A
git commit -m "Website aktualisiert" 2>nul
git push -u origin main

echo.
echo Fertig. GitHub Pages baut die Seite jetzt neu.
pause
