package expo.modules.textreader

import android.net.Uri
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class TextReaderModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("TextReader")

    AsyncFunction("read") Coroutine { uri: String, pagesMost: Int, pixelsMost: Int, pdfScale: Double ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      withContext(Dispatchers.IO) {
        val file = Uri.parse(uri)
        try {
          TextReader(context, pagesMost, pixelsMost, pdfScale).read(file)
        } catch (_: FileLocked) {
          throw CodedException("file_locked", "The file needs a password.", null)
        } catch (_: Exception) {
          // The cause is left out, since it can hold the file's name.
          throw CodedException("file_unreadable", "The file couldn't be read.", null)
        } catch (_: OutOfMemoryError) {
          throw CodedException("file_unreadable", "The file is too large to read.", null)
        } finally {
          deleteCopy(context, file)
        }
      }
    }
  }
}
