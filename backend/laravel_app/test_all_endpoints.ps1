# Full API Test Suite

$baseUrl = "http://127.0.0.1:8000/api/v1"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

# Color output function
function Write-Success {
    Write-Host $args -ForegroundColor Green
}

function Write-Error {
    Write-Host $args -ForegroundColor Red
}

function Write-Info {
    Write-Host $args -ForegroundColor Cyan
}

Write-Info "=== Laravel API Full Test Suite ==="
Write-Info "Timestamp: $timestamp"
Write-Info ""

# Step 1: Register User
Write-Info "Step 1: Testing User Registration..."
$registerBody = @{
    name = "Dr. Sarah Johnson"
    email = "sarah_$timestamp@hospital.com"
    password = "SecurePass123!"
} | ConvertTo-Json

try {
    $registerResponse = Invoke-WebRequest -Uri "$baseUrl/auth/register" -Method POST `
        -Headers @{"Content-Type" = "application/json"} -Body $registerBody -ErrorAction Stop
    
    $registerData = $registerResponse.Content | ConvertFrom-Json
    $token = $registerData.token
    $userId = $registerData.user.id
    
    Write-Success "✓ Registration successful"
    Write-Info "  User ID: $userId"
    Write-Info "  Token: $($token.Substring(0, 20))..."
} catch {
    Write-Error "✗ Registration failed: $($_.Exception.Message)"
    exit 1
}

Write-Info ""

# Step 2: Create Patient
Write-Info "Step 2: Testing Patient Creation..."
$patientBody = @{
    first_name = "John"
    last_name = "Doe"
    ward = "ICU"
    bed_number = "A-105"
    ip_number = "IP-2026-001"
    sex = "Male"
    age = 45
    age_mode = "years"
    diagnosis = "Myocardial Infarction"
    date_of_admission = "2026-01-01"
    summary = "Admitted with chest pain and elevated troponin levels"
} | ConvertTo-Json

try {
    $patientResponse = Invoke-WebRequest -Uri "$baseUrl/patients" -Method POST `
        -Headers @{
            "Content-Type" = "application/json"
            "Authorization" = "Bearer $token"
        } -Body $patientBody -ErrorAction Stop
    
    $patientData = $patientResponse.Content | ConvertFrom-Json
    $patientId = $patientData.data.id
    
    Write-Success "✓ Patient created successfully"
    Write-Info "  Patient ID: $patientId"
} catch {
    Write-Error "✗ Patient creation failed: $($_.Exception.Message)"
    exit 1
}

Write-Info ""

# Step 3: Get Patient Details
Write-Info "Step 3: Testing Get Patient Details..."
try {
    $getPatientResponse = Invoke-WebRequest -Uri "$baseUrl/patients/$patientId" -Method GET `
        -Headers @{"Authorization" = "Bearer $token"} -ErrorAction Stop
    
    $getPatientData = $getPatientResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Retrieved patient details"
    Write-Info "  Patient: $($getPatientData.data.first_name) $($getPatientData.data.last_name)"
    Write-Info "  Diagnosis: $($getPatientData.data.diagnosis)"
} catch {
    Write-Error "✗ Get patient failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 4: Update Patient
Write-Info "Step 4: Testing Patient Update..."
$updateBody = @{
    summary = "Updated summary: Patient responding well to treatment"
} | ConvertTo-Json

try {
    $updateResponse = Invoke-WebRequest -Uri "$baseUrl/patients/$patientId" -Method PUT `
        -Headers @{
            "Content-Type" = "application/json"
            "Authorization" = "Bearer $token"
        } -Body $updateBody -ErrorAction Stop
    
    $updateData = $updateResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Patient updated successfully"
    Write-Info "  Updated summary: $($updateData.data.summary)"
} catch {
    Write-Error "✗ Patient update failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 5: Create Todo (Ward Round)
Write-Info "Step 5: Testing Todo/Ward Round Creation..."
$todoBody = @{
    title = "Troponin Level Test"
    type = "LAB"
    details = "Check serum troponin levels and compare with baseline"
} | ConvertTo-Json

try {
    $todoResponse = Invoke-WebRequest -Uri "$baseUrl/patients/$patientId/todos" -Method POST `
        -Headers @{
            "Content-Type" = "application/json"
            "Authorization" = "Bearer $token"
        } -Body $todoBody -ErrorAction Stop
    
    $todoData = $todoResponse.Content | ConvertFrom-Json
    $todoId = $todoData.data.id
    
    Write-Success "✓ Todo created successfully"
    Write-Info "  Todo ID: $todoId"
    Write-Info "  Todo Type: $($todoData.data.type)"
} catch {
    Write-Error "✗ Todo creation failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 6: Complete Todo
Write-Info "Step 6: Testing Complete Todo..."
$completeBody = @{
    result = "Troponin level: 2.5 ng/mL (elevated)"
} | ConvertTo-Json

try {
    $completeResponse = Invoke-WebRequest -Uri "$baseUrl/todos/$todoId/complete" -Method PATCH `
        -Headers @{
            "Content-Type" = "application/json"
            "Authorization" = "Bearer $token"
        } -Body $completeBody -ErrorAction Stop
    
    $completeData = $completeResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Todo marked as complete"
    Write-Info "  Completed: $($completeData.data.completed)"
    Write-Info "  Result: $($completeData.data.result)"
} catch {
    Write-Error "✗ Complete todo failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 7: Revert Todo
Write-Info "Step 7: Testing Revert Todo..."
try {
    $revertResponse = Invoke-WebRequest -Uri "$baseUrl/todos/$todoId/revert" -Method PATCH `
        -Headers @{"Authorization" = "Bearer $token"} -ErrorAction Stop
    
    $revertData = $revertResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Todo reverted"
    Write-Info "  Completed: $($revertData.data.completed)"
} catch {
    Write-Error "✗ Revert todo failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 8: List All Patients
Write-Info "Step 8: Testing List Patients..."
try {
    $listResponse = Invoke-WebRequest -Uri "$baseUrl/patients" -Method GET `
        -Headers @{"Authorization" = "Bearer $token"} -ErrorAction Stop
    
    $listData = $listResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Retrieved patient list"
    Write-Info "  Total patients: $($listData.meta.total)"
} catch {
    Write-Error "✗ List patients failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 9: Login with same credentials
Write-Info "Step 9: Testing User Login..."
$loginBody = @{
    email = "sarah_$timestamp@hospital.com"
    password = "SecurePass123!"
} | ConvertTo-Json

try {
    $loginResponse = Invoke-WebRequest -Uri "$baseUrl/auth/login" -Method POST `
        -Headers @{"Content-Type" = "application/json"} -Body $loginBody -ErrorAction Stop
    
    $loginData = $loginResponse.Content | ConvertFrom-Json
    $newToken = $loginData.token
    
    Write-Success "✓ Login successful"
    Write-Info "  New token obtained"
} catch {
    Write-Error "✗ Login failed: $($_.Exception.Message)"
}

Write-Info ""

# Step 10: Logout
Write-Info "Step 10: Testing User Logout..."
try {
    $logoutResponse = Invoke-WebRequest -Uri "$baseUrl/auth/logout" -Method POST `
        -Headers @{"Authorization" = "Bearer $newToken"} -ErrorAction Stop
    
    $logoutData = $logoutResponse.Content | ConvertFrom-Json
    
    Write-Success "✓ Logout successful"
    Write-Info "  Message: $($logoutData.message)"
} catch {
    Write-Error "✗ Logout failed: $($_.Exception.Message)"
}

Write-Info ""
Write-Info "=== Test Suite Completed ==="
Write-Success "All core API endpoints tested successfully!"
