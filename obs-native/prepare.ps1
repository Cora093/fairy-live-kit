# Optional on a new checkout. Uses project-local dependencies only.
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    New-Item -ItemType Directory -Force -Path tools,sdk|Out-Null
    function Get-VerifiedArchive([string]$Url,[string]$File,[string]$Hash){
        if(!(Test-Path -LiteralPath $File)){
            curl.exe -fsSL --retry 2 -o $File $Url
            if($LASTEXITCODE){throw "Download failed: $Url"}
        }
        if((Get-FileHash $File).Hash -ne $Hash){throw "Checksum mismatch: $File"}
    }
    Get-VerifiedArchive 'https://codeload.github.com/obsproject/obs-studio/zip/refs/tags/30.1.2' 'sdk/obs.zip' 'C2DD03FA7FD01FAD5BEAFCE8F7156DA11F9ED9A588373FD40B44A06F4C03B867'
    Get-VerifiedArchive 'https://github.com/mstorsjo/llvm-mingw/releases/download/20261202/llvm-mingw-20261202-ucrt-x86_64.zip' 'tools/toolchain.zip' '89853ceeae5863c9e69b13576d0da910b586aff5b250a3a4c2951cd71b497158'
    if(!(Test-Path sdk/obs-studio-30.1.2/libobs/obs-module.h)){
        tar.exe -xf sdk/obs.zip -C sdk obs-studio-30.1.2/libobs
        if($LASTEXITCODE){throw 'OBS archive extraction failed'}
    }
    if(!(Test-Path tools/llvm-mingw-20261202-ucrt-x86_64/bin/clang++.exe)){
        tar.exe -xf tools/toolchain.zip -C tools
        if($LASTEXITCODE){throw 'Compiler extraction failed'}
    }
    if(!$env:PLAYWRIGHT_PATH -and !(Test-Path tools/node_modules/playwright)){
        npm.cmd install --prefix tools --no-save --no-fund --no-audit --ignore-scripts playwright@1.58.2
        if($LASTEXITCODE){throw 'Playwright setup failed'}
    }
}finally{Pop-Location}
