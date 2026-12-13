<#
.SYNOPSIS
    Converts any ZIP archive into chunked Base64 manifest text files.

.DESCRIPTION
    Reads every directory and file entry from a ZIP archive, computes its
    uncompressed size and SHA-256 checksum, Base64-encodes the file bytes,
    and writes UTF-8 (no BOM) manifest chunks under the specified size limit.

    If .NET ZipFile encounters an unsupported compression method (such as
    legacy Shrink/Implode, Deflate64, BZip2, or LZMA), the script
    automatically falls back to 7-Zip (7z.exe) or Windows tar.exe to extract
    to a temporary directory. If no local extractor supports the archive,
    it falls back to chunking the raw .zip file as Base64 (RAWZIP format)
    so it can still be reconstructed byte-for-byte.

.PARAMETER ZipPath
    Path to the input .zip file.

.PARAMETER OutDir
    Output directory for the generated .b64.txt chunk files.
    Defaults to ".\<ZipFileName>_Chunks".

.PARAMETER Prefix
    Filename prefix for chunk files (<Prefix>_part1.b64.txt, etc.).
    Defaults to the input ZIP file's base name.

.PARAMETER MaxChunkKB
    Maximum target size per chunk file in kilobytes. Defaults to 220.

.EXAMPLE
    .\Convert-ZipToBase64-v2.ps1 -ZipPath ".\Terramex (1988)(Grand Slam).zip"

.EXAMPLE
    .\Convert-ZipToBase64-v2.ps1 -ZipPath ".\Twinworld (1991)(Ubi Soft).zip"
#>
[CmdletBinding()]
param(
    [Parameter(Mandatory = $true, Position = 0)]
    [string]$ZipPath,

    [Parameter(Position = 1)]
    [string]$OutDir,

    [string]$Prefix,

    [int]$MaxChunkKB = 220
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

$resolvedZip = (Resolve-Path -LiteralPath $ZipPath).Path
$zipFileName = [System.IO.Path]::GetFileName($resolvedZip)
$zipBaseName = [System.IO.Path]::GetFileNameWithoutExtension($resolvedZip)

if ([string]::IsNullOrWhiteSpace($Prefix)) {
    $Prefix = $zipBaseName
}

if ([string]::IsNullOrWhiteSpace($OutDir)) {
    $OutDir = Join-Path -Path (Get-Location).Path -ChildPath ("{0}_Chunks" -f $zipBaseName)
}

$maxBytes = $MaxChunkKB * 1KB
$utf8NoBom = [System.Text.UTF8Encoding]::new($false)

New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$script:part = 1
$chunk = [System.Collections.Generic.List[string]]::new()
$script:chunkBytes = 0

function Flush-Chunk {
    if ($chunk.Count -eq 0) { return }
    $path = Join-Path $OutDir ("{0}_part{1}.b64.txt" -f $Prefix, $script:part)
    $header = @(
        "# ZIP-B64-MANIFEST v1 (PART $($script:part))"
        "# ENCODING: UTF-8 (no BOM) | PAYLOAD: Base64 (7-bit ASCII)"
    )
    [System.IO.File]::WriteAllLines($path, ($header + $chunk), $utf8NoBom)
    $kb = [Math]::Round(([System.IO.FileInfo]::new($path).Length / 1KB), 1)
    Write-Host "Wrote $path ($kb KB, $($chunk.Count) entries)"
    $chunk.Clear()
    $script:chunkBytes = 0
    $script:part++
}

function Add-ManifestLine([string]$line) {
    $lineBytes = $utf8NoBom.GetByteCount($line) + 2
    if ($chunk.Count -gt 0 -and ($script:chunkBytes + $lineBytes) -gt $maxBytes) {
        Flush-Chunk
    }
    $chunk.Add($line)
    $script:chunkBytes += $lineBytes
}

function Get-Sha256Hex([byte[]]$bytes) {
    $sha256 = [System.Security.Cryptography.SHA256]::Create()
    try {
        $hashBytes = $sha256.ComputeHash($bytes)
        return ([System.BitConverter]::ToString($hashBytes)).Replace("-", "").ToLowerInvariant()
    } finally {
        $sha256.Dispose()
    }
}

function Find-SevenZip {
    $cmd = Get-Command "7z.exe" -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
    $candidates = @(
        "$env:ProgramFiles\7-Zip\7z.exe",
        "${env:ProgramFiles(x86)}\7-Zip\7z.exe"
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path -LiteralPath $c)) { return $c }
    }
    return $null
}

function Try-ProcessWithDotNet {
    $archive = [System.IO.Compression.ZipFile]::OpenRead($resolvedZip)
    $lines = [System.Collections.Generic.List[string]]::new()
    try {
        foreach ($entry in $archive.Entries) {
            $entryPath = $entry.FullName -replace '\\', '/'
            if ($entryPath.EndsWith('/')) {
                $lines.Add(("DIR|{0}" -f $entryPath))
            } else {
                $stream = $entry.Open()
                try {
                    $ms = [System.IO.MemoryStream]::new()
                    try {
                        $stream.CopyTo($ms)
                        $bytes = $ms.ToArray()
                    } finally {
                        $ms.Dispose()
                    }
                } finally {
                    $stream.Dispose()
                }
                $shaHex = Get-Sha256Hex $bytes
                $b64 = [System.Convert]::ToBase64String($bytes)
                $lines.Add(("FILE|{0}|{1}|{2}|{3}" -f $entryPath, $bytes.Length, $shaHex, $b64))
            }
        }
        return ,$lines
    } finally {
        $archive.Dispose()
    }
}

function Try-ProcessWithExternalExtractor {
    $tempDir = Join-Path ([System.IO.Path]::GetTempPath()) ("zipb64_" + [System.Guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Force -Path $tempDir | Out-Null
    try {
        $extracted = $false

        $sevenZip = Find-SevenZip
        if ($sevenZip) {
            & $sevenZip x -y ("-o{0}" -f $tempDir) $resolvedZip *> $null
            if ($LASTEXITCODE -eq 0) { $extracted = $true }
        }

        if (-not $extracted) {
            $tarCmd = Get-Command "tar.exe" -ErrorAction SilentlyContinue
            if ($tarCmd) {
                & $tarCmd.Source -xf $resolvedZip -C $tempDir *> $null
                if ($LASTEXITCODE -eq 0) { $extracted = $true }
            }
        }

        if (-not $extracted) { return $null }

        $items = Get-ChildItem -LiteralPath $tempDir -Recurse -Force
        if (-not $items -or $items.Count -eq 0) { return $null }

        $lines = [System.Collections.Generic.List[string]]::new()
        $baseLen = $tempDir.TrimEnd('\', '/').Length + 1
        foreach ($item in $items) {
            $relPath = $item.FullName.Substring($baseLen) -replace '\\', '/'
            if ($item.PSIsContainer) {
                $lines.Add(("DIR|{0}/" -f $relPath.TrimEnd('/')))
            } else {
                $bytes = [System.IO.File]::ReadAllBytes($item.FullName)
                $shaHex = Get-Sha256Hex $bytes
                $b64 = [System.Convert]::ToBase64String($bytes)
                $lines.Add(("FILE|{0}|{1}|{2}|{3}" -f $relPath, $bytes.Length, $shaHex, $b64))
            }
        }
        return ,$lines
    } finally {
        if (Test-Path -LiteralPath $tempDir) {
            Remove-Item -LiteralPath $tempDir -Recurse -Force -ErrorAction SilentlyContinue
        }
    }
}

$manifestLines = $null
try {
    $manifestLines = Try-ProcessWithDotNet
} catch {
    Write-Warning "Standard .NET ZipFile could not read '$zipFileName' ($($_.Exception.Message)). Trying fallback extractors..."
}

if (-not $manifestLines) {
    $manifestLines = Try-ProcessWithExternalExtractor
}

if ($manifestLines) {
    foreach ($line in $manifestLines) {
        Add-ManifestLine $line
    }
    Flush-Chunk
    Write-Host "Done. Processed $($manifestLines.Count) entries from '$resolvedZip' into $($script:part - 1) part(s)."
} else {
    Write-Warning "No local extractor could decompress '$zipFileName'. Encoding raw ZIP archive in Base64 chunks..."
    $rawBytes = [System.IO.File]::ReadAllBytes($resolvedZip)
    $shaHex = Get-Sha256Hex $rawBytes
    $rawB64 = [System.Convert]::ToBase64String($rawBytes)

    $sliceLen = [Math]::Max(4096, ($maxBytes - 512))
    $totalParts = [int][Math]::Ceiling($rawB64.Length / $sliceLen)
    for ($i = 0; $i -lt $totalParts; $i++) {
        $start = $i * $sliceLen
        $len = [Math]::Min($sliceLen, $rawB64.Length - $start)
        $slice = $rawB64.Substring($start, $len)
        $line = "RAWZIP|{0}|{1}|{2}|{3}|{4}|{5}" -f $zipFileName, ($i + 1), $totalParts, $rawBytes.Length, $shaHex, $slice
        Add-ManifestLine $line
        Flush-Chunk
    }
    Write-Host "Done. Encoded raw ZIP '$zipFileName' ($($rawBytes.Length) bytes) into $($script:part - 1) part(s)."
}
