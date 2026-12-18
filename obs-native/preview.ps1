# Build local image evidence from the frames read back from libobs.
param([string]$ClipPath='')
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    foreach($n in @('demo','manual','idle','file','invalid','snapshot')){
        ffmpeg.exe -loglevel error -y -f rawvideo -pix_fmt bgra -s 1920x1080 -i "build/$n.bgra" -frames:v 1 "evidence/$n.png"
        if($LASTEXITCODE){throw "Failed to export $n"}
    }
    if($ClipPath -and (Test-Path -LiteralPath $ClipPath)){
        ffmpeg.exe -v error -y -ss 95.5 -i $ClipPath -vf "drawbox=x=1110:y=675:w=170:h=45:color=0x121418:t=fill,drawbox=x=502:y=0:w=171:h=54:color=0x121418:t=fill" -frames:v 1 build/game.png
    } else {
        ffmpeg.exe -v error -y -f lavfi -i "smptebars=size=1280x720" -frames:v 1 build/game.png
    }
    if($LASTEXITCODE){throw "Game plate missing"}
    ffmpeg.exe -v error -y -i build/game.png -i evidence/demo.png -filter_complex "[0:v]pad=1920:1080:164:176,format=rgb24[bg];[bg][1:v]overlay=0:0:format=rgb" -frames:v 1 evidence/preview.png
    if($LASTEXITCODE){throw "Composite failed"}
} finally {Pop-Location}
