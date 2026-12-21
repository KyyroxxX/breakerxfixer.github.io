param([int]$Port = 8090, [string]$SupabaseOrigin = "https://qkeiajxyynvpybctxxuv.supabase.co")
# Servidor estático mínimo para probar la web en local sin Node ni Python:
#   powershell -ExecutionPolicy Bypass -File scripts\serve.ps1   ->   http://localhost:8090
# Reenvía /__supabase/ al proyecto de Supabase (main.js lo usa solo en localhost).
# No ejecuta Jekyll: las páginas de _writeups solo se ven renderizadas en GitHub Pages.
$root = Split-Path $PSScriptRoot -Parent
$mime = @{
  '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.mjs' = 'text/javascript; charset=utf-8'
  '.css' = 'text/css; charset=utf-8'; '.json' = 'application/json; charset=utf-8'; '.xml' = 'application/xml; charset=utf-8'
  '.txt' = 'text/plain; charset=utf-8'; '.md' = 'text/markdown; charset=utf-8'; '.svg' = 'image/svg+xml'
  '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.gif' = 'image/gif'; '.webp' = 'image/webp'
  '.ico' = 'image/x-icon'; '.woff' = 'font/woff'; '.woff2' = 'font/woff2'; '.ttf' = 'font/ttf'; '.otf' = 'font/otf'
  '.wav' = 'audio/wav'; '.webmanifest' = 'application/manifest+json'; '.wasm' = 'application/wasm'
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "Sirviendo $root en http://localhost:$Port"
while ($listener.IsListening) {
  $ctx = $listener.GetContext()
  try {
    $rawPath = $ctx.Request.Url.AbsolutePath
    if ($rawPath.StartsWith('/__supabase/')) {
      # El proyecto de Supabase solo acepta CORS desde el dominio real: en local se reenvía por aquí.
      $req = [System.Net.HttpWebRequest]::Create($SupabaseOrigin + $rawPath.Substring(11) + $ctx.Request.Url.Query)
      $req.Method = $ctx.Request.HttpMethod
      foreach ($h in 'apikey', 'authorization', 'prefer', 'accept-profile', 'content-profile', 'x-client-info') {
        if ($ctx.Request.Headers[$h]) { $req.Headers[$h] = $ctx.Request.Headers[$h] }
      }
      if ($ctx.Request.Headers['accept']) { $req.Accept = $ctx.Request.Headers['accept'] }
      if ($ctx.Request.HasEntityBody) {
        $req.ContentType = $ctx.Request.ContentType
        $up = $req.GetRequestStream(); $ctx.Request.InputStream.CopyTo($up); $up.Close()
      }
      try { $resp = $req.GetResponse() } catch [System.Net.WebException] { $resp = $_.Exception.Response }
      if ($resp) {
        $ctx.Response.StatusCode = [int]$resp.StatusCode
        $ctx.Response.ContentType = $resp.ContentType
        if ($resp.Headers['Content-Range']) { $ctx.Response.Headers.Add('Content-Range', $resp.Headers['Content-Range']) }
        $resp.GetResponseStream().CopyTo($ctx.Response.OutputStream)
        $resp.Close()
      } else {
        $ctx.Response.StatusCode = 502
      }
      $ctx.Response.Close()
      continue
    }
    $path = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart('/'))
    if ($path -eq '' -or $path.EndsWith('/')) { $path += 'index.html' }
    $file = [IO.Path]::GetFullPath((Join-Path $root $path))
    $status = 200
    if (-not ($file.StartsWith($root) -and (Test-Path -LiteralPath $file -PathType Leaf))) {
      $file = Join-Path $root '404.html'
      $status = 404
    }
    if (Test-Path -LiteralPath $file -PathType Leaf) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $ext = [IO.Path]::GetExtension($file).ToLower()
      $ctx.Response.StatusCode = $status
      $ctx.Response.ContentType = $(if ($mime[$ext]) { $mime[$ext] } else { 'application/octet-stream' })
      $ctx.Response.Headers.Add('Cache-Control', 'no-store')
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
    } else {
      $ctx.Response.StatusCode = 404
    }
  } catch {
    $ctx.Response.StatusCode = 500
  }
  $ctx.Response.Close()
}
