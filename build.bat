@echo off
setlocal
cd /d "%~dp0"
if errorlevel 1 (
  echo Failed to enter the project directory.
  pause
  exit /b 1
)

call pnpm build
set "BUILD_EXIT_CODE=%ERRORLEVEL%"
echo.
if "%BUILD_EXIT_CODE%"=="0" (
  echo Build completed successfully.
) else (
  echo Build failed with exit code %BUILD_EXIT_CODE%.
)
echo.
pause
exit /b %BUILD_EXIT_CODE%
