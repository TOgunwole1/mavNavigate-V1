package expo.modules.textreader

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.pdf.PdfRenderer
import android.media.ExifInterface
import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.io.File
import java.io.IOException
import java.io.InputStream
import kotlin.math.min
import kotlin.math.sqrt

/** The PDF needs a password. */
internal class FileLocked : Exception()

/** Reads the words of a picture or a PDF, and where they are. Blocks, so call it off the main thread. */
internal class TextReader(
  private val context: Context,
  private val pagesMost: Int,
  private val pixelsMost: Int,
  private val pdfScale: Double
) {
  fun read(uri: Uri): List<Map<String, Any>> {
    val recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
    return try {
      if (isPdf(uri)) readPdf(uri, recognizer) else readPicture(uri, recognizer)
    } finally {
      recognizer.close()
    }
  }

  private fun open(uri: Uri): InputStream =
    context.contentResolver.openInputStream(uri) ?: throw IOException()

  /** Its first bytes say so, whatever the file is called. */
  private fun isPdf(uri: Uri) = open(uri).use { stream -> "%PDF".all { stream.read() == it.code } }

  private fun readPdf(uri: Uri, recognizer: TextRecognizer): List<Map<String, Any>> {
    val file = context.contentResolver.openFileDescriptor(uri, "r") ?: throw IOException()
    return file.use {
      val opened = try {
        PdfRenderer(it)
      } catch (_: SecurityException) {
        throw FileLocked()
      }
      opened.use { pdf ->
        (0 until min(pdf.pageCount, pagesMost)).flatMap { index ->
          pdf.openPage(index).use { page ->
            val area = page.width.toDouble() * page.height
            val scale = min(pdfScale, sqrt(pixelsMost / area))
            val width = (page.width * scale).toInt().coerceAtLeast(1)
            val height = (page.height * scale).toInt().coerceAtLeast(1)
            val picture = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            try {
              // A page has no background of its own.
              picture.eraseColor(Color.WHITE)
              page.render(picture, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
              // Back to the page's own size, so that pages drawn at different sizes still agree.
              words(picture, recognizer, index, page.width.toDouble() / width)
            } finally {
              picture.recycle()
            }
          }
        }
      }
    }
  }

  private fun readPicture(uri: Uri, recognizer: TextRecognizer): List<Map<String, Any>> {
    val picture = decode(uri)
    return try {
      words(picture, recognizer, 0, 1.0)
    } finally {
      picture.recycle()
    }
  }

  /** Small enough for memory, and the right way up. */
  private fun decode(uri: Uri): Bitmap {
    val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open(uri).use { BitmapFactory.decodeStream(it, null, options) }
    if (options.outWidth <= 0 || options.outHeight <= 0) throw IOException()

    val area = options.outWidth.toLong() * options.outHeight
    var smaller = 1
    while (area / (smaller.toLong() * smaller) > pixelsMost) smaller *= 2
    options.inJustDecodeBounds = false
    options.inSampleSize = smaller
    val picture = open(uri).use { BitmapFactory.decodeStream(it, null, options) } ?: throw IOException()

    val degrees = turned(uri)
    if (degrees == 0f) return picture
    val turn = Matrix().apply { postRotate(degrees) }
    val upright = Bitmap.createBitmap(picture, 0, 0, picture.width, picture.height, turn, true)
    if (upright !== picture) picture.recycle()
    return upright
  }

  private fun turned(uri: Uri): Float {
    val orientation = try {
      open(uri).use {
        ExifInterface(it).getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
      }
    } catch (_: IOException) {
      // Many screenshots have no such data.
      ExifInterface.ORIENTATION_NORMAL
    }
    return when (orientation) {
      ExifInterface.ORIENTATION_ROTATE_90 -> 90f
      ExifInterface.ORIENTATION_ROTATE_180 -> 180f
      ExifInterface.ORIENTATION_ROTATE_270 -> 270f
      else -> 0f
    }
  }

  private fun words(picture: Bitmap, recognizer: TextRecognizer, page: Int, unit: Double): List<Map<String, Any>> {
    val found = Tasks.await(recognizer.process(InputImage.fromBitmap(picture, 0)))
    return found.textBlocks.flatMap { it.lines }.flatMap { line ->
      val words = line.elements.mapNotNull { word -> word.boundingBox?.let { word.text to it } }
      // The box of a "-" is only as tall as its ink. The class finder judges gaps and lines by height,
      // so every word gets the height of its line's tallest.
      val height = words.maxOfOrNull { (_, box) -> box.height() } ?: 0
      words.map { (text, box) ->
        mapOf(
          "text" to text,
          "x" to box.left * unit,
          "y" to (box.exactCenterY() - height / 2.0) * unit,
          "width" to box.width() * unit,
          "height" to height * unit,
          "page" to page
        )
      }
    }
  }
}

/** Deletes a picker's copy. A file outside the app's cache belongs to the student, so it stays. */
internal fun deleteCopy(context: Context, uri: Uri) {
  if (uri.scheme != "file") return
  try {
    val file = File(uri.path ?: return).canonicalFile
    if (file.startsWith(context.cacheDir.canonicalFile)) file.delete()
  } catch (_: IOException) {
    // Android empties the cache itself.
  }
}
