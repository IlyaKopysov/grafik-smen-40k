param([switch]$SmokeTest)
$ErrorActionPreference = 'Stop'
Push-Location -LiteralPath $PSScriptRoot
function Invoke-SmenaBuildTool {
    param([string]$Tool, [string[]]$Arguments)
    & $Tool @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Tool failed with code $LASTEXITCODE" }
}
try {
    $runtime = (Get-ChildItem -Directory 'zulu*-win_x64' | Select-Object -First 1).FullName
    $java = Join-Path $runtime 'bin/java.exe'
    $keytool = Join-Path $runtime 'bin/keytool.exe'
    $assets = '../shiftquest/dist'
    $name = 'Smena'
    New-Item -ItemType Directory -Force -Path 'build/res/values','build/res/drawable-nodpi','build/dex','build/classes','private' | Out-Null
    Copy-Item -LiteralPath 'styles.xml' -Destination 'build/res/values/styles.xml'
    Copy-Item -LiteralPath "$assets/icon-512.png" -Destination 'build/res/drawable-nodpi/hero.png'
    if ($SmokeTest) {
        $assets = 'build/smoke'
        $name = 'smoke-test'
        New-Item -ItemType Directory -Force -Path $assets | Out-Null
        Set-Content -LiteralPath "$assets/index.html" -Encoding UTF8 -Value '<!doctype html><title>Build check</title>'
    }
    if (!(Test-Path -LiteralPath "$assets/index.html")) { throw 'Application entrypoint missing.' }
    Invoke-SmenaBuildTool $java @('-Dfile.encoding=UTF-8','-jar','ecj.jar','-encoding','UTF-8','-1.8','-proc:none','-bootclasspath','android-35/android.jar;android-15/core-lambda-stubs.jar','-d','build/classes','MainActivity.java')
    $classes = Get-ChildItem -Path 'build/classes/app/smena/quest/*.class' | ForEach-Object { "build/classes/app/smena/quest/$($_.Name)" }
    Invoke-SmenaBuildTool $java (@('-cp','android-15/lib/d8.jar','com.android.tools.r8.D8','--min-api','26','--lib','android-35/android.jar','--release','--output','build/dex') + $classes)
    Invoke-SmenaBuildTool '.\android-15\aapt2.exe' @('compile','--dir','build/res','-o','build/res.zip')
    Invoke-SmenaBuildTool '.\android-15\aapt2.exe' @('link','-o','build/base.apk','--manifest','AndroidManifest.xml','-I','android-35/android.jar','-A',$assets,'build/res.zip')
    $base = (Resolve-Path -LiteralPath 'build/base.apk').Path
    $dex = (Resolve-Path -LiteralPath 'build/dex/classes.dex').Path
    $apk = [IO.Compression.ZipFile]::Open($base, [IO.Compression.ZipArchiveMode]::Update)
    try { [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($apk,$dex,'classes.dex') | Out-Null }
    finally { $apk.Dispose() }
    Invoke-SmenaBuildTool '.\android-15\zipalign.exe' @('-P','16','-f','4','build/base.apk','build/aligned.apk')
    # Local signing key protected by the current Windows user. No signing material in the APK assets.
    $key = 'private/local.p12'
    $pinFile = 'private/local.dpapi'
    if (!(Test-Path -LiteralPath $pinFile)) {
        if (Test-Path -LiteralPath $key) { throw 'Missing local signing credentials.' }
        $secret = [Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
        $secret | ConvertTo-SecureString -AsPlainText -Force | ConvertFrom-SecureString | Set-Content -LiteralPath $pinFile
    }
    $protected = Get-Content -LiteralPath $pinFile | ConvertTo-SecureString
    $env:SMENA_BUILD_KEY_PASS = [Net.NetworkCredential]::new('', $protected).Password
    if (!(Test-Path -LiteralPath $key)) {
        Invoke-SmenaBuildTool $keytool @('-genkeypair','-keystore',$key,'-storetype','PKCS12','-storepass:env','SMENA_BUILD_KEY_PASS','-alias','smena','-keyalg','RSA','-keysize','3072','-validity','10950','-dname','CN=Smena Local')
    }
    $signed = "build/$name.apk"
    Invoke-SmenaBuildTool $java @('-jar','android-15/lib/apksigner.jar','sign','--ks',$key,'--ks-pass','env:SMENA_BUILD_KEY_PASS','--ks-key-alias','smena','--v4-signing-enabled','false','--out',$signed,'build/aligned.apk')
    Invoke-SmenaBuildTool $java @('-jar','android-15/lib/apksigner.jar','verify','--verbose','--print-certs',$signed)
    Invoke-SmenaBuildTool '.\android-15\zipalign.exe' @('-c','-P','16','4',$signed)
    $check = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $signed).Path)
    try {
        $packaged = @($check.Entries | Where-Object { $_.FullName.StartsWith('assets/') })
        $files = @(Get-ChildItem -LiteralPath $assets -File -Recurse)
        if ($files.Count -ne $packaged.Count) { throw 'Unexpected asset count' }
        $root = (Resolve-Path -LiteralPath $assets).Path
        foreach ($file in $files) {
            $path = 'assets/' + [IO.Path]::GetRelativePath($root, $file.FullName).Replace('\','/')
            $stream = $check.GetEntry($path).Open()
            try { $assetHash = (Get-FileHash -InputStream $stream).Hash }
            finally { $stream.Dispose() }
            if ($assetHash -ne (Get-FileHash -LiteralPath $file.FullName).Hash) { throw "Payload mismatch in $path" }
        }
        Write-Output "Verified $($packaged.Count) application asset(s)."
    } finally { $check.Dispose() }
    Get-FileHash -LiteralPath $signed | Format-List
} finally {
    Remove-Item -LiteralPath Env:SMENA_BUILD_KEY_PASS -ErrorAction SilentlyContinue
    Pop-Location
}
