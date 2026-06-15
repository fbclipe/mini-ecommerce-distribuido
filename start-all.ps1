param(
    [switch]$Tls
)

$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$jwt = 'super-secret-jwt-key'

function Start-ServiceWindow($command) {
    Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root'; $command"
    Start-Sleep -Seconds 1
}

if ($Tls) {
    $certsDir = Join-Path $root 'certs'
    if (-not (Test-Path (Join-Path $certsDir 'server.key'))) {
        node (Join-Path $root 'scripts\generate-certs.js')
    }

    $proto = 'https'
    Start-ServiceWindow "Set-Location '$root\users'; `$env:JWT_SECRET='$jwt'; `$env:USE_TLS='true'; `$env:TLS_CERT_DIR='$certsDir'; `$env:PORT='5001'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\products'; `$env:JWT_SECRET='$jwt'; `$env:USE_TLS='true'; `$env:TLS_CERT_DIR='$certsDir'; `$env:PORT='5012'; `$env:DATA_FILE='$root\products\data\products-replica.json'; `$env:PEER_URL='${proto}://localhost:5002'; `$env:REPLICA_ID='replica'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\products'; `$env:JWT_SECRET='$jwt'; `$env:USE_TLS='true'; `$env:TLS_CERT_DIR='$certsDir'; `$env:PORT='5002'; `$env:DATA_FILE='$root\products\data\products-primary.json'; `$env:PEER_URL='${proto}://localhost:5012'; `$env:REPLICA_ID='primary'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\orders'; `$env:JWT_SECRET='$jwt'; `$env:USE_TLS='true'; `$env:TLS_CERT_DIR='$certsDir'; `$env:PORT='5003'; `$env:USERS_URL='${proto}://localhost:5001'; `$env:PRODUCTS_URL='${proto}://localhost:5002'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\gateway'; `$env:PORT='8080'; `$env:USE_TLS='true'; `$env:USERS_URL='${proto}://localhost:5001'; `$env:PRODUCTS_PRIMARY_URL='${proto}://localhost:5002'; `$env:PRODUCTS_REPLICA_URL='${proto}://localhost:5012'; `$env:ORDERS_URL='${proto}://localhost:5003'; node src/index.js"
    Write-Host 'Modo TLS. Gateway: http://localhost:8080/dashboard'
} else {
    Start-ServiceWindow "Set-Location '$root\users'; `$env:JWT_SECRET='$jwt'; `$env:PORT='5001'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\products'; `$env:JWT_SECRET='$jwt'; `$env:PORT='5012'; `$env:DATA_FILE='$root\products\data\products-replica.json'; `$env:PEER_URL='http://localhost:5002'; `$env:REPLICA_ID='replica'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\products'; `$env:JWT_SECRET='$jwt'; `$env:PORT='5002'; `$env:DATA_FILE='$root\products\data\products-primary.json'; `$env:PEER_URL='http://localhost:5012'; `$env:REPLICA_ID='primary'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\orders'; `$env:JWT_SECRET='$jwt'; `$env:PORT='5003'; node src/index.js"
    Start-ServiceWindow "Set-Location '$root\gateway'; `$env:PORT='8080'; node src/index.js"
    Write-Host 'Modo HTTP. Gateway: http://localhost:8080/dashboard'
}
