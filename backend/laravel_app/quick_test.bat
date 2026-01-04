@echo off
REM Laravel API Quick Test Suite

setlocal enabledelayedexpansion

set BASE_URL=http://127.0.0.1:8000/api/v1
echo.
echo === Laravel API Quick Test ===
echo.

REM Test 1: Register
echo Step 1: User Registration
curl -s -X POST %BASE_URL%/auth/register ^
  -H "Content-Type: application/json" ^
  -d "{\"name\":\"Dr. Test\",\"email\":\"test@example.com\",\"password\":\"password123\"}" > response.json

for /f "tokens=2 delims='\"' " %%A in ('findstr "token" response.json') do set TOKEN=%%A
for /f "tokens=2 delims='\"' " %%A in ('findstr "patient" response.json') do set PATIENT_ID=%%A

if defined TOKEN (
    echo SUCCESS: User registered with token
    echo Token: !TOKEN!
) else (
    echo FAILED: Registration unsuccessful
)

echo.
echo.
echo Step 2: Patient List
curl -s -X GET %BASE_URL%/patients ^
  -H "Authorization: Bearer !TOKEN!" | findstr /C:"id"

echo.
echo === Test completed ===
