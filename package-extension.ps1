param(
    [string]$OutputZip = "cosmic-clock-tab-v2.1.0.zip"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$DestZip = Join-Path $Root $OutputZip
if (Test-Path $DestZip) { Remove-Item $DestZip -Force }

$IncludeItems = @(
    "manifest.json",
    "index.html",
    "boot.js",
    "style.css",
    "styles",
    "src",
    "icons"
)

$ZipStream = [System.IO.File]::Open($DestZip, [System.IO.FileMode]::Create)
$Archive = New-Object System.IO.Compression.ZipArchive($ZipStream, [System.IO.Compression.ZipArchiveMode]::Create)

try {
    foreach ($item in $IncludeItems) {
        $fullPath = Join-Path $Root $item
        if (-not (Test-Path $fullPath)) {
            throw "Missing required package item: $item"
        }

        if ((Get-Item $fullPath).PSIsContainer) {
            Get-ChildItem -Path $fullPath -Recurse -File | ForEach-Object {
                $relPath = $_.FullName.Substring($Root.Length + 1).Replace("\", "/")
                # Exclude legacy unused hardcoded card files; cards are downloaded on demand
                if ($relPath -match "^src/data/japanese/(kanji|kanjiAdvanced|vocab|vocabAdvanced)\.js$") { return }
                [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $_.FullName, $relPath, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
            }
        } else {
            $relPath = $item.Replace("\", "/")
            [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($Archive, $fullPath, $relPath, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
        }
    }
} finally {
    $Archive.Dispose()
    $ZipStream.Dispose()
}

Write-Host "Packaged extension (POSIX paths) -> $DestZip"
