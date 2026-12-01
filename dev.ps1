# Starts the Spring Boot API and the Angular frontend in two new PowerShell windows.
$root = $PSScriptRoot
$backend = Join-Path $root "backend-springboot"
$frontend = Join-Path $root "frontend-angular"

if (-not (Test-Path (Join-Path $frontend "node_modules"))) {
    npm --prefix $frontend install
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$backend'; mvn spring-boot:run"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$frontend'; npm start"
Write-Host "Backend:  http://localhost:8080/api/graph"
Write-Host "Frontend: http://localhost:4200"
