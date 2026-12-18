# Run only a staged copy. No installation or existing OBS profile required.
param([string]$ObsRoot="$env:ProgramFiles\obs-studio",[switch]$Baseline)
$ErrorActionPreference='Stop'
Push-Location $PSScriptRoot
try {
    if(Get-Process obs64 -ErrorAction SilentlyContinue){throw 'OBS is already running. Skipping the separate host test.'}
    if(!(Test-Path build/game.png)){throw "Missing the offline game still."}
    if((Get-Item "$ObsRoot\bin\64bit\obs64.exe").VersionInfo.ProductVersion -ne '30.1.2'){throw "Expected OBS 30.1.2"}
    $r=Join-Path $PSScriptRoot ("build\host-"+[guid]::NewGuid().ToString("N").Substring(0,8))
    $config="$r\config\obs-studio"
    $profile="$config\basic\profiles\FairyTest"
    $scenes="$config\basic\scenes"
    New-Item -ItemType Directory -Path "$r\bin","$r\data\obs-plugins","$r\obs-plugins\64bit",$scenes,$profile -Force |Out-Null
    Copy-Item "$ObsRoot\bin\64bit" "$r\bin" -Recurse
    foreach($d in @("libobs","obs-studio")){Copy-Item "$ObsRoot\data\$d" "$r\data" -Recurse}
    # No audio devices, browser, websocket, desktop or game capture modules.
    foreach($d in @("image-source","obs-transitions","obs-x264","obs-outputs","rtmp-services","obs-ffmpeg")){
        Copy-Item "$ObsRoot\obs-plugins\64bit\$d.dll" "$r\obs-plugins\64bit"
        Copy-Item "$ObsRoot\data\obs-plugins\$d" "$r\data\obs-plugins" -Recurse
    }
    if(!$Baseline){Copy-Item dist/fairy-terminal/bin/64bit/fairy-terminal.dll "$r\obs-plugins\64bit"}
    New-Item "$r\portable_mode.txt" -ItemType File | Out-Null
    @'
[General]
FirstRun=true
EnableAutoUpdates=false
Language=zh-CN
[Basic]
Profile=FairyTest
ProfileDir=FairyTest
SceneCollection=FairyTest
SceneCollectionFile=FairyTest
'@ | Set-Content "$config\global.ini" -Encoding utf8
    @'
[General]
Name=FairyTest
[Video]
BaseCX=1920
BaseCY=1080
OutputCX=1920
OutputCY=1080
FPSCommon=60
[Output]
Mode=Simple
'@ |Set-Content "$profile\basic.ini" -Encoding utf8
    $picture=(Resolve-Path build/game.png).Path
    $items=@(
        @{name="Game";id=1;visible=$true;align=5;pos=@{x=164.0;y=176.0};scale=@{x=1.0;y=1.0}},
        @{name="Fairy";id=2;visible=$true;align=5;pos=@{x=0.0;y=0.0};scale=@{x=1.0;y=1.0}}
    )
    $collection=@{name="FairyTest";current_scene="Preview";current_program_scene="Preview";scene_order=@(@{name='Preview'});sources=@(
        @{id="image_source";name="Game";settings=@{file=$picture}},
        @{id="fairy_host_terminal";name="Fairy";settings=@{mode=1;animate=$true}},
        @{id="scene";name="Preview";settings=@{items=$items;id_counter=2}}
    )}
    $expected='fairy_host_terminal'
    $output='evidence/host.txt'
    if($Baseline){
        $collection.sources[2].settings.items=@($items[0])
        $collection.sources=@($collection.sources[0],$collection.sources[2])
        $expected='Game.*image_source'
        $output='evidence/baseline.txt'
    }
    $collection|ConvertTo-Json -Depth 12|Set-Content "$scenes\FairyTest.json" -Encoding utf8
    $program="$r\bin\64bit\obs64.exe"
    # CloseMainWindow skips hidden Qt windows. Match only this temporary PID.
    if(!('TestHostWindow' -as [type])){
        Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
using System.Text;
public static class TestHostWindow {
    delegate bool Callback(IntPtr hwnd, IntPtr state);
    [DllImport("user32.dll")] static extern bool EnumWindows(Callback cb, IntPtr state);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint pid);
    [DllImport("user32.dll", CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd,StringBuilder title,int limit);
    [DllImport("user32.dll")] static extern bool PostMessage(IntPtr hwnd,uint msg,IntPtr w,IntPtr l);
    public static void Close(uint id){
        EnumWindows((h,s)=>{
            uint p;
            GetWindowThreadProcessId(h,out p);
            if(p==id){
                var title=new StringBuilder(512);
                GetWindowText(h,title,512);
                if(title.ToString().Contains("FairyTest")) PostMessage(h,16,IntPtr.Zero,IntPtr.Zero);
            }
            return true;
        },IntPtr.Zero);
    }
}
'@
    }
    $app=Start-Process -FilePath $program -WorkingDirectory "$r\bin\64bit" -ArgumentList '--portable','--disable-updater','--disable-shutdown-check' -WindowStyle Hidden -PassThru
    Write-Output "Test copy $r / PID $($app.Id)"
    try {
        for($i=0;$i -lt 26 -and !$app.HasExited;$i++){
            Start-Sleep -Milliseconds 550
            $log=Get-ChildItem "$config\logs" -Filter *.txt -ErrorAction SilentlyContinue|Select-Object -First 1
            if($log -and (Select-String -Path $log.FullName -Pattern $expected -Quiet)){break}
        }
        if(!$log){throw 'No portable log'}
        Start-Sleep -Seconds 2
    } finally {
        $app.Refresh()
        if(!$app.HasExited -and $app.Path -eq $program){
            [TestHostWindow]::Close($app.Id)
            if(!$app.WaitForExit(8000)){
                if(!$app.HasExited -and $app.Path -eq $program){$app.Kill(); $app.WaitForExit()}
            }
        }
    }
    $report=Get-Content $log.FullName |Where-Object {$_ -match 'Portable mode|fairy|Game.*image_source|scene .Preview|Loaded scenes|startup complete|failed|error:|leaks|shutdown'}
    $report |Tee-Object $output
    if(($report -match 'Portable mode: true') -and ($report -match $expected) -and ($report -match 'Game.*image_source') -and $app.ExitCode -eq 0){'PASS portable OBS'}
    else{throw "Check host log ($($app.ExitCode))"}
} finally {Pop-Location}
