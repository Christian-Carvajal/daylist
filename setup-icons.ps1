# Quick Icon Setup Script for PowerShell
# This creates placeholder icons from your school logo

Write-Host "================================" -ForegroundColor Cyan
Write-Host "  PWA Icon Setup Script" -ForegroundColor Cyan
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""

# Check if school logo exists
$sourceLogo = "school\perps.jpg"
if (-Not (Test-Path $sourceLogo)) {
    Write-Host "ERROR: School logo not found at $sourceLogo" -ForegroundColor Red
    Write-Host "Please make sure the file exists." -ForegroundColor Red
    exit 1
}

Write-Host "Found school logo" -ForegroundColor Green
Write-Host ""

# Create icons directory if it doesn't exist
if (-Not (Test-Path "icons")) {
    New-Item -ItemType Directory -Path "icons" | Out-Null
    Write-Host "Created icons directory" -ForegroundColor Green
}

# List of required icon sizes
$sizes = @(72, 96, 128, 144, 152, 192, 384, 512)

Write-Host ""
Write-Host "Creating placeholder icons..." -ForegroundColor Yellow
Write-Host ""

# Copy logo for each size (as placeholder)
foreach ($size in $sizes) {
    $destFile = "icons\icon-$size" + "x$size.png"
    Copy-Item $sourceLogo $destFile -Force
    
    if ($size -eq 192 -or $size -eq 512) {
        Write-Host "Created $destFile (REQUIRED)" -ForegroundColor Green
    } else {
        Write-Host "Created $destFile" -ForegroundColor Gray
    }
}

Write-Host ""
Write-Host "================================" -ForegroundColor Cyan
Write-Host "  Setup Complete!" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "IMPORTANT NOTES:" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. These are PLACEHOLDER icons (not optimized)" -ForegroundColor Yellow
Write-Host "2. They work for testing but should be replaced" -ForegroundColor Yellow
Write-Host "3. For production, use properly sized PNG files" -ForegroundColor Yellow
Write-Host ""
Write-Host "To create proper icons:" -ForegroundColor Cyan
Write-Host "   Visit: https://www.pwabuilder.com/imageGenerator" -ForegroundColor White
Write-Host "   Upload: school\perps.jpg" -ForegroundColor White
Write-Host "   Download and extract to icons folder" -ForegroundColor White
Write-Host ""
Write-Host "Your PWA is now ready to test!" -ForegroundColor Green
Write-Host ""
Write-Host "Next steps:" -ForegroundColor Cyan
Write-Host "1. Start a local server (python -m http.server 8000)" -ForegroundColor White
Write-Host "2. Open http://localhost:8000 in Chrome" -ForegroundColor White
Write-Host "3. Look for install button in address bar" -ForegroundColor White
Write-Host "4. Test offline mode in DevTools Network tab" -ForegroundColor White
Write-Host ""
