package me.ibrahybrid.nightfall.launcher.apps

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.drawable.AdaptiveIconDrawable
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.Process
import android.util.LruCache
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.asImageBitmap
import androidx.core.graphics.createBitmap
import me.ibrahybrid.nightfall.launcher.data.IconShape
import me.ibrahybrid.nightfall.launcher.data.IconStyle
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sign
import kotlin.math.sin

/** Look of every icon; part of the cache key, so changing a setting re-renders icons. */
data class IconSpec(val style: IconStyle, val shape: IconShape, val accent: Int, val sizePx: Int)

/**
 * Renders app icons in the NIGHTFALL style:
 *  - MONOCHROME: the app's own monochrome layer (Android 13+ "themed icon") in the accent colour
 *    on a graphite tile; apps without one fall back to a desaturated, dimmed icon.
 *  - GRAYSCALE: the full icon desaturated.
 *  - ORIGINAL: the app's colours, clipped to the chosen shape.
 */
class IconProvider(private val context: Context) {

    private val cache = object : LruCache<String, ImageBitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: ImageBitmap) = value.width * value.height * 4
    }

    fun cached(id: String, spec: IconSpec): ImageBitmap? = cache.get(key(id, spec))

    fun appIcon(entry: AppEntry, spec: IconSpec): ImageBitmap {
        val k = key(entry.key.id, spec)
        cache.get(k)?.let { return it }
        val density = context.resources.displayMetrics.densityDpi
        val drawable = runCatching { entry.info.getIcon(density) }.getOrNull()
            ?: context.packageManager.defaultActivityIcon
        var bmp = render(drawable, spec)
        if (entry.user != Process.myUserHandle()) bmp = badge(bmp, entry, spec)
        return bmp.asImageBitmap().also { cache.put(k, it) }
    }

    fun drawableIcon(id: String, drawable: Drawable, spec: IconSpec): ImageBitmap {
        val k = key(id, spec)
        cache.get(k)?.let { return it }
        return render(drawable, spec).asImageBitmap().also { cache.put(k, it) }
    }

    fun clear() = cache.evictAll()

    private fun key(id: String, s: IconSpec) = "$id|${s.style}|${s.shape}|${s.accent}|${s.sizePx}"

    // ------------------------------------------------------------------ rendering

    fun render(source: Drawable, spec: IconSpec): Bitmap {
        val size = spec.sizePx
        val bmp = createBitmap(size, size)
        val canvas = Canvas(bmp)
        val d = source.mutate()
        val gray = if (spec.style == IconStyle.ORIGINAL) null else grayscale(dim = spec.style == IconStyle.MONOCHROME)

        if (d is AdaptiveIconDrawable) {
            // Adaptive layers are 108dp with a 72dp visible area: draw them 25% larger on each side.
            val inset = size / 4
            val bounds = Rect(-inset, -inset, size + inset, size + inset)
            val mono = if (spec.style == IconStyle.MONOCHROME && Build.VERSION.SDK_INT >= 33) d.monochrome else null
            if (mono != null) {
                canvas.drawColor(GRAPHITE)
                mono.mutate().apply { this.bounds = bounds; setTint(spec.accent); draw(canvas) }
            } else if (spec.style == IconStyle.MONOCHROME) {
                // No monochrome layer: keep only the desaturated foreground on graphite, like themed icons.
                canvas.drawColor(GRAPHITE)
                d.foreground?.mutate()?.apply { this.bounds = bounds; colorFilter = gray; draw(canvas) }
            } else {
                d.background?.mutate()?.apply { this.bounds = bounds; colorFilter = gray; draw(canvas) }
                d.foreground?.mutate()?.apply { this.bounds = bounds; colorFilter = gray; draw(canvas) }
            }
            applyMask(bmp, shapePath(spec.shape, size, d))
        } else if (spec.style == IconStyle.ORIGINAL) {
            d.setBounds(0, 0, size, size)
            d.draw(canvas)
        } else {
            // Legacy (non-adaptive) icon: place it on a graphite tile so the grid stays uniform.
            canvas.drawColor(GRAPHITE)
            val pad = (size * 0.16f).toInt()
            d.setBounds(pad, pad, size - pad, size - pad)
            d.colorFilter = gray
            d.draw(canvas)
            applyMask(bmp, shapePath(spec.shape, size, null))
        }
        return bmp
    }

    /** Anti-aliased shape mask (Canvas.clipPath would leave jagged edges). */
    private fun applyMask(bmp: Bitmap, path: Path) {
        val mask = createBitmap(bmp.width, bmp.height)
        Canvas(mask).drawPath(path, Paint(Paint.ANTI_ALIAS_FLAG))
        Canvas(bmp).drawBitmap(mask, 0f, 0f, Paint(Paint.ANTI_ALIAS_FLAG).apply {
            xfermode = PorterDuffXfermode(PorterDuff.Mode.DST_IN)
        })
        mask.recycle()
    }

    private fun badge(bmp: Bitmap, entry: AppEntry, spec: IconSpec): Bitmap {
        val badged = context.packageManager.getUserBadgedIcon(BitmapDrawable(context.resources, bmp), entry.user)
        val out = createBitmap(spec.sizePx, spec.sizePx)
        badged.setBounds(0, 0, spec.sizePx, spec.sizePx)
        if (spec.style != IconStyle.ORIGINAL) badged.colorFilter = grayscale(dim = false)
        badged.draw(Canvas(out))
        return out
    }

    private fun grayscale(dim: Boolean): ColorMatrixColorFilter {
        val m = ColorMatrix().apply { setSaturation(0f) }
        if (dim) {
            // Compress towards silver-on-graphite so colourful legacy icons don't shout.
            val scale = 0.78f
            m.postConcat(ColorMatrix(floatArrayOf(
                scale, 0f, 0f, 0f, 20f,
                0f, scale, 0f, 0f, 20f,
                0f, 0f, scale, 0f, 22f,
                0f, 0f, 0f, 1f, 0f,
            )))
        }
        return ColorMatrixColorFilter(m)
    }

    companion object {
        const val GRAPHITE = 0xFF1C1C1E.toInt()

        fun shapePath(shape: IconShape, size: Int, adaptive: AdaptiveIconDrawable?): Path {
            val s = size.toFloat()
            return when (shape) {
                IconShape.SYSTEM -> adaptive?.iconMask?.let { mask ->
                    Path(mask).apply { transform(Matrix().apply { setScale(s / 100f, s / 100f) }) }
                } ?: Path().apply { addRoundRect(RectF(0f, 0f, s, s), s * 0.24f, s * 0.24f, Path.Direction.CW) }
                IconShape.CIRCLE -> Path().apply { addCircle(s / 2, s / 2, s / 2, Path.Direction.CW) }
                IconShape.ROUNDED -> Path().apply { addRoundRect(RectF(0f, 0f, s, s), s * 0.22f, s * 0.22f, Path.Direction.CW) }
                IconShape.SQUIRCLE -> squircle(s)
            }
        }

        /** Superellipse |x|^n + |y|^n = 1 with n = 4. */
        private fun squircle(s: Float): Path {
            val path = Path()
            val r = s / 2
            val n = 4.0
            val steps = 96
            for (i in 0..steps) {
                val t = 2 * Math.PI * i / steps
                val c = cos(t); val sn = sin(t)
                val x = r + r * (abs(c).pow(2 / n) * sign(c)).toFloat()
                val y = r + r * (abs(sn).pow(2 / n) * sign(sn)).toFloat()
                if (i == 0) path.moveTo(x, y) else path.lineTo(x, y)
            }
            path.close()
            return path
        }
    }
}
