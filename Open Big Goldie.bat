@echo off
rem Starts Big Goldie on this PC and opens it in the browser. Close the small window to stop it.
cd /d "%~dp0"
start "Big Goldie" /min node serve.mjs --open
