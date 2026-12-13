@echo off
title Google Flow Remote
set "GFR_TEMP=%LOCALAPPDATA%\GoogleFlowRemote\Temp"
if not exist "%GFR_TEMP%" mkdir "%GFR_TEMP%"
set "TEMP=%GFR_TEMP%"
set "TMP=%GFR_TEMP%"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install.ps1"
