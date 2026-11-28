Add-Type -AssemblyName System.Drawing

$sizes = @(16, 32, 48, 64, 128, 256)
$images = @()

foreach ($sz in $sizes) {
    $bmp = New-Object System.Drawing.Bitmap($sz, $sz, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic

    # Background circle
    $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 15, 17, 21))
    $borderWidth = [float][Math]::Max(1.0, [double]$sz * 0.05)
    $borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 46, 52, 64), $borderWidth)
    $pad = [float]([double]$sz * 0.04)
    $dim = [float]([double]$sz - (2.0 * $pad))
    $g.FillEllipse($bgBrush, $pad, $pad, $dim, $dim)
    $g.DrawEllipse($borderPen, $pad, $pad, $dim, $dim)

    # Red accent dot
    $redBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 227, 6, 19))
    $dotSize = [float]([double]$sz * 0.16)
    $dotX = [float]([double]$sz * 0.72)
    $dotY = [float]([double]$sz * 0.16)
    $g.FillEllipse($redBrush, $dotX, $dotY, $dotSize, $dotSize)

    # CMC Text
    $fontFamily = [System.Drawing.FontFamily]::GenericSansSerif
    $fontSize = [float][Math]::Max(5.0, [double]$sz * 0.32)
    $font = New-Object System.Drawing.Font($fontFamily, $fontSize, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
    $textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)

    $sf = New-Object System.Drawing.StringFormat
    $sf.Alignment = [System.Drawing.StringAlignment]::Center
    $sf.LineAlignment = [System.Drawing.StringAlignment]::Center

    # Draw centered text
    $rx = [float]0.0
    $ry = [float]([double]$sz * 0.08)
    $rw = [float]$sz
    $rh = [float]([double]$sz * 0.75)
    $textRect = [System.Drawing.RectangleF]::new($rx, $ry, $rw, $rh)
    $g.DrawString("CMC", $font, $textBrush, $textRect, $sf)

    # Red accent bar underneath
    if ($sz -ge 32) {
        $barW = [float]([double]$sz * 0.35)
        $barH = [float][Math]::Max(2.0, [double]$sz * 0.035)
        $barX = [float](([double]$sz - $barW) / 2.0)
        $barY = [float]([double]$sz * 0.72)
        $g.FillRectangle($redBrush, $barX, $barY, $barW, $barH)
    }

    $g.Dispose()
    $images += $bmp
}

# Write multi-resolution ICO file
$icoPath = 'C:\CMC\public\icon.ico'
$fs = [System.IO.File]::Create($icoPath)
$bw = New-Object System.IO.BinaryWriter($fs)

# ICONDIR
$bw.Write([UInt16]0) # Reserved
$bw.Write([UInt16]1) # Image type (1 = ICO)
$bw.Write([UInt16]$images.Count) # Number of images

$pngStreams = @()
foreach ($img in $images) {
    $ms = New-Object System.IO.MemoryStream
    $img.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $pngStreams += $ms
}

$offset = 6 + (16 * $images.Count)

for ($i = 0; $i -lt $images.Count; $i++) {
    $img = $images[$i]
    $stream = $pngStreams[$i]
    $w = if ($img.Width -ge 256) { [Byte]0 } else { [Byte]$img.Width }
    $h = if ($img.Height -ge 256) { [Byte]0 } else { [Byte]$img.Height }

    $bw.Write([Byte]$w)
    $bw.Write([Byte]$h)
    $bw.Write([Byte]0) # Color palette
    $bw.Write([Byte]0) # Reserved
    $bw.Write([UInt16]1) # Color planes
    $bw.Write([UInt16]32) # Bits per pixel
    $bw.Write([UInt32]$stream.Length) # Size of image data
    $bw.Write([UInt32]$offset) # Offset of image data
    $offset += [int]$stream.Length
}

for ($i = 0; $i -lt $images.Count; $i++) {
    $bytes = $pngStreams[$i].ToArray()
    $bw.Write($bytes, 0, $bytes.Length)
    $pngStreams[$i].Dispose()
    $images[$i].Dispose()
}

$bw.Flush()
$bw.Close()
$fs.Close()

Write-Output ("Successfully generated ICO at " + $icoPath + " (" + (Get-Item $icoPath).Length + " bytes)")
