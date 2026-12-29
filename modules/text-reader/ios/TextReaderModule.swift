import ExpoModulesCore

public class TextReaderModule: Module {
  public func definition() -> ModuleDefinition {
    Name("TextReader")

    // Expo runs this off the main thread.
    AsyncFunction("read") { (url: URL, pagesMost: Int, pixelsMost: Int, pdfScale: Double) -> [[String: Any]] in
      defer {
        deleteCopy(url)
      }
      do {
        return try TextReader(pagesMost: pagesMost, pixelsMost: pixelsMost, pdfScale: pdfScale).read(url)
      } catch TextReaderError.locked {
        throw Exception(name: "FileLocked", description: "The file needs a password.", code: "file_locked")
      } catch {
        // The cause is left out, since it can hold the file's name.
        throw Exception(name: "FileUnreadable", description: "The file couldn't be read.", code: "file_unreadable")
      }
    }
  }
}
