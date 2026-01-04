$headers = @{
    "Content-Type" = "application/json"
}

$body = ConvertTo-Json @{
    name = "Test Doctor"
    email = "doctor@example.com"
    password = "Password123!"
}

try {
    $response = Invoke-WebRequest -Uri "http://127.0.0.1:8000/api/v1/auth/register" `
        -Method POST `
        -Headers $headers `
        -Body $body `
        -ErrorAction Stop
    
    Write-Host "Status: $($response.StatusCode)"
    Write-Host "Response:"
    $response.Content | ConvertFrom-Json | ConvertTo-Json -Depth 10 | Write-Host
} catch {
    Write-Host "Error Status: $($_.Exception.Response.StatusCode)"
    Write-Host "Error Message: $($_.Exception.Message)"
    if ($_.ErrorDetails.Message) {
        Write-Host "Details: $($_.ErrorDetails.Message)"
    }
}
