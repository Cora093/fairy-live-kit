param([string]$ObsRoot="$env:ProgramFiles\obs-studio",[string]$DemoClip="",[switch]$Bake,[switch]$Test)
$ErrorActionPreference="Stop"
Push-Location $PSScriptRoot
try {
    $tc=(Resolve-Path 'tools/llvm-mingw-20261202-ucrt-x86_64/bin').Path
    $obs=Join-Path $ObsRoot 'bin\64bit'
    $dll=Join-Path $obs 'obs.dll'
    $out='dist/fairy-terminal/bin/64bit'
    New-Item -Path build,$out,evidence -ItemType Directory -Force |Out-Null
    if($Bake -or !(Test-Path build/skin.h)){
        $bakeArgs=@('bake.cjs')
        if($DemoClip){ $bakeArgs+=@('--demo-clip',$DemoClip) }
        & node @bakeArgs
        if($LASTEXITCODE){throw "Asset baking failed"}
    }
    $symbols=& "$tc\llvm-readobj.exe" --coff-exports $dll | ForEach-Object {if($_ -match '^  Name: (\w+)$'){$Matches[1]}}
    if(!($symbols -contains "obs_register_source_s")){throw "Missing obs.dll exports"}
    @('LIBRARY obs.dll','EXPORTS')+$symbols | Set-Content build/obs.def -Encoding ascii
    & "$tc\llvm-dlltool.exe" -m i386:x86-64 -d build/obs.def -l build/libobs.a
    if($LASTEXITCODE){throw "Import library failed"}
    & "$tc\windres.exe" -I . -i src/skin.rc -o build/skin.o
    if($LASTEXITCODE){throw "Resources failed"}
    $flags=@('-std=c++20','-O2','-Wall','-Wextra','-static','-DNOMINMAX','-DUNICODE','-D_UNICODE','-Ibuild','-isystem','sdk/obs-studio-30.1.2/libobs')
    $libs=@('build/libobs.a','-lgdiplus','-lole32','-lshlwapi','-luuid')
    & "$tc\clang++.exe" @flags -shared src/plugin.cpp src/exports.def build/skin.o @libs -o "$out/fairy-terminal.dll"
    if($LASTEXITCODE){throw "Plugin build failed"}
    if($Test){
        & "$tc\clang++.exe" @flags src/verify.cpp @libs -o build/verify.exe
        if($LASTEXITCODE){throw "Harness build failed"}
        $oldPath=$env:PATH
        try{
            $env:PATH="$obs;$oldPath"
            & .\build\verify.exe "$ObsRoot" 2>&1 | Tee-Object -FilePath evidence/verify.log
            if($LASTEXITCODE){throw "libobs test failed, exit $LASTEXITCODE"}
        }finally{$env:PATH=$oldPath}
    }
} finally {Pop-Location}
