import Foundation
import ImageIO
import PDFKit
import UIKit
import Vision

internal enum TextReaderError: Error {
  case locked
  case unreadable
}

/// Reads the words of a picture or a PDF, and where they are. Blocks, so call it off the main thread.
internal struct TextReader {
  let pagesMost: Int
  let pixelsMost: Int
  let pdfScale: Double

  /// Smaller text than this, in pixels, can't be read anyway.
  private let smallestText: CGFloat = 8

  func read(_ url: URL) throws -> [[String: Any]] {
    return try isPdf(url) ? readPdf(url) : readPicture(url)
  }

  /// Its first bytes say so, whatever the file is called.
  private func isPdf(_ url: URL) throws -> Bool {
    let file = try FileHandle(forReadingFrom: url)
    defer {
      try? file.close()
    }
    return try file.read(upToCount: 4) == Data("%PDF".utf8)
  }

  private func readPdf(_ url: URL) throws -> [[String: Any]] {
    guard let pdf = PDFDocument(url: url) else {
      throw TextReaderError.unreadable
    }
    if pdf.isLocked {
      throw TextReaderError.locked
    }
    var found: [[String: Any]] = []
    for index in 0..<min(pdf.pageCount, pagesMost) {
      // Lets go of each page's picture before the next one is drawn.
      try autoreleasepool {
        guard let page = pdf.page(at: index) else {
          throw TextReaderError.unreadable
        }
        // The bounds don't follow the page's own rotation, but the drawn page does.
        let bounds = page.bounds(for: .cropBox).size
        let size = page.rotation % 180 == 0 ? bounds : CGSize(width: bounds.height, height: bounds.width)
        guard size.width > 0, size.height > 0 else {
          throw TextReaderError.unreadable
        }
        let scale = min(pdfScale, (Double(pixelsMost) / (size.width * size.height)).squareRoot())
        let drawn = page.thumbnail(of: CGSize(width: size.width * scale, height: size.height * scale), for: .cropBox)
        guard let picture = drawn.cgImage else {
          throw TextReaderError.unreadable
        }
        // Back to the page's own size, so that pages drawn at different sizes still agree.
        found += try words(in: picture, page: index, unit: size.width / CGFloat(picture.width))
      }
    }
    return found
  }

  private func readPicture(_ url: URL) throws -> [[String: Any]] {
    guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
      let properties = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
      let width = (properties[kCGImagePropertyPixelWidth] as? NSNumber)?.doubleValue,
      let height = (properties[kCGImagePropertyPixelHeight] as? NSNumber)?.doubleValue,
      width > 0, height > 0 else {
      throw TextReaderError.unreadable
    }
    // Small enough for memory, and the right way up.
    let scale = min(1, (Double(pixelsMost) / (width * height)).squareRoot())
    let options: [CFString: Any] = [
      kCGImageSourceCreateThumbnailFromImageAlways: true,
      kCGImageSourceCreateThumbnailWithTransform: true,
      kCGImageSourceThumbnailMaxPixelSize: Int(max(width, height) * scale)
    ]
    guard let picture = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else {
      throw TextReaderError.unreadable
    }
    return try words(in: picture, page: 0, unit: 1)
  }

  private func words(in picture: CGImage, page: Int, unit: CGFloat) throws -> [[String: Any]] {
    let width = CGFloat(picture.width)
    let height = CGFloat(picture.height)

    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.recognitionLanguages = ["en-US"]
    // It would turn codes such as "NH" and "PKH" into words.
    request.usesLanguageCorrection = false
    // Left alone, Vision skips text under 1/32 of the picture, which is most of a tall screenshot.
    request.minimumTextHeight = Float(min(1, smallestText / height))
    try VNImageRequestHandler(cgImage: picture, options: [:]).perform([request])

    return (request.results ?? []).flatMap { line -> [[String: Any]] in
      guard let best = line.topCandidates(1).first else {
        return []
      }
      var pieces = best.string.split(whereSeparator: \.isWhitespace).compactMap { word -> (String, CGRect)? in
        guard let box = try? best.boundingBox(for: word.startIndex..<word.endIndex) else {
          return nil
        }
        return (String(word), box.boundingBox)
      }
      // If any word has no box, give the whole line: the class finder can cut it.
      if pieces.count != best.string.split(whereSeparator: \.isWhitespace).count {
        pieces = [(best.string, line.boundingBox)]
      }
      // The class finder judges gaps and lines by height, so a "-" gets the height of its line's tallest.
      let tallest: CGFloat = pieces.map { $0.1.height }.max() ?? 0
      return pieces.map { (text: String, box: CGRect) -> [String: Any] in
        // Vision counts from 0 to 1, and from the bottom up.
        let top: CGFloat = 1 - box.midY - tallest / 2
        let x: CGFloat = box.minX * width * unit
        let y: CGFloat = top * height * unit
        let wide: CGFloat = box.width * width * unit
        let high: CGFloat = tallest * height * unit
        return ["text": text, "x": Double(x), "y": Double(y), "width": Double(wide), "height": Double(high), "page": page]
      }
    }
  }
}

/// Deletes a picker's copy. A file outside the app's cache belongs to the student, so it stays.
internal func deleteCopy(_ url: URL) {
  guard url.isFileURL, let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask).first else {
    return
  }
  let file = url.resolvingSymlinksInPath()
  if file.path.hasPrefix(caches.resolvingSymlinksInPath().path + "/") {
    try? FileManager.default.removeItem(at: file)
  }
}
