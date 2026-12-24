// What NSH has no command for: it records a window that belongs to one process, lays frames out in one picture and
// compares two pictures. verify.ts compiles and calls it.
import AppKit
import CoreMedia
import ScreenCaptureKit

func fail(_ message: String) -> Never {
	FileHandle.standardError.write(Data((message + "\n").utf8))
	exit(1)
}

func read(_ path: String) -> CGImage {
	guard let data = FileManager.default.contents(atPath: path), let image = NSBitmapImageRep(data: data)?.cgImage else {
		fail("\(path) is not a picture")
	}

	return image
}

func write(_ image: CGImage, to path: String) throws {
	guard let data = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:]) else {
		fail("\(path) could not be written")
	}

	try data.write(to: URL(fileURLWithPath: path))
}

func canvas(width: Int, height: Int) -> CGContext {
	CGContext(
		data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: width * 4,
		space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
}

/// Writes each frame of the stream with the moment it was shown, in milliseconds since 1970, as its name.
final class FrameWriter: NSObject, SCStreamOutput {
	let folder: String
	let context = CIContext()

	init(folder: String) {
		self.folder = folder
	}

	func stream(_ stream: SCStream, didOutputSampleBuffer sample: CMSampleBuffer, of type: SCStreamOutputType) {
		guard let buffer = sample.imageBuffer else { return }

		let picture = CIImage(cvPixelBuffer: buffer)
		guard let image = context.createCGImage(picture, from: picture.extent) else { return }

		let age = CMClockGetTime(CMClockGetHostTimeClock()).seconds - sample.presentationTimeStamp.seconds
		let moment = Int((Date().timeIntervalSince1970 - age) * 1000)
		try? write(image, to: "\(folder)/\(moment).png")
	}
}

/// Begins to film the window of a process. It fails while the window opens, and now and then for no reason that it gives.
func startStream(process: pid_t, writer: FrameWriter) async throws -> SCStream? {
	let content = try await SCShareableContent.excludingDesktopWindows(false, onScreenWindowsOnly: false)
	guard let window = content.windows.first(where: { $0.owningApplication?.processID == process && $0.title?.isEmpty == false })
	else { return nil }

	let configuration = SCStreamConfiguration()
	configuration.width = Int(window.frame.width * 2)
	configuration.height = Int(window.frame.height * 2)
	configuration.minimumFrameInterval = CMTime(value: 1, timescale: 60)
	configuration.pixelFormat = kCVPixelFormatType_32BGRA
	configuration.showsCursor = false
	configuration.ignoreShadowsSingleWindow = true
	configuration.queueDepth = 8

	let stream = SCStream(filter: SCContentFilter(desktopIndependentWindow: window), configuration: configuration, delegate: nil)
	try stream.addStreamOutput(writer, type: .screen, sampleHandlerQueue: DispatchQueue(label: "frames"))
	try await stream.startCapture()

	return stream
}

/// record <process> <folder>: films until standard input ends.
func record(_ arguments: [String]) async throws {
	guard let process = pid_t(arguments[0]) else { fail("record takes a process") }

	let writer = FrameWriter(folder: arguments[1])
	var stream: SCStream?
	var problem = "it opened no window"
	for _ in 0..<50 where stream == nil {
		do {
			stream = try await startStream(process: process, writer: writer)
		} catch {
			problem = error.localizedDescription
		}

		if stream == nil { try await Task.sleep(for: .milliseconds(50)) }
	}

	guard let stream else { fail("process \(process) could not be filmed: \(problem)") }

	while readLine() != nil {}

	// The window can be gone by now, which ends the stream with an error.
	try? await stream.stopCapture()
}

/// sheet <picture to write> <columns> <largest width of a frame> <width of the window, in points>
/// <x,y,width,height of the part to show, in points, or window> <moment of the start> <frame>...: each frame carries its
/// milliseconds since the start.
func sheet(_ arguments: [String]) throws {
	guard let columns = Int(arguments[1]), let largest = Double(arguments[2]), let points = Double(arguments[3]),
		let start = Int(arguments[5])
	else { fail("sheet takes columns, two widths, a region and a start") }

	let files = Array(arguments.dropFirst(6))
	let label = 22
	let first = read(files[0])
	let scale = Double(first.width) / points
	let region = arguments[4].split(separator: ",").compactMap { Double($0) }.map { $0 * scale }
	let part = region.count == 4
		? CGRect(x: region[0], y: region[1], width: region[2], height: region[3])
		: CGRect(x: 0, y: 0, width: first.width, height: first.height)
	let shrinking = min(1, largest / part.width)
	let size = CGSize(width: (part.width * shrinking).rounded(), height: (part.height * shrinking).rounded())
	let (width, height) = (Int(size.width) + 8, Int(size.height) + label + 8)
	let rows = (files.count + columns - 1) / columns
	let context = canvas(width: width * columns, height: height * rows)
	context.setFillColor(CGColor(gray: 0.45, alpha: 1))
	context.fill(CGRect(x: 0, y: 0, width: context.width, height: context.height))
	NSGraphicsContext.current = NSGraphicsContext(cgContext: context, flipped: false)

	for (index, file) in files.enumerated() {
		let left = index % columns * width
		let bottom = (rows - 1 - index / columns) * height
		guard let frame = read(file).cropping(to: part) else { fail("\(file) has nothing in that region") }
		context.draw(frame, in: CGRect(origin: CGPoint(x: left + 4, y: bottom + 4), size: size))
		let moment = file.split(separator: ".").dropLast().last.flatMap { Int($0.split(separator: "/").last ?? "") } ?? start
		("\(moment - start) ms" as NSString).draw(
			at: CGPoint(x: left + 6, y: bottom + Int(size.height) + 5),
			withAttributes: [.font: NSFont.monospacedDigitSystemFont(ofSize: 15, weight: .medium), .foregroundColor: NSColor.white])
	}

	try write(context.makeImage()!, to: arguments[0])
}

func pixels(_ image: CGImage) -> CGContext {
	let context = canvas(width: image.width, height: image.height)
	context.draw(image, in: CGRect(x: 0, y: 0, width: image.width, height: image.height))

	return context
}

/// compare <before> <after> <picture to write> [<x,y,width,height> to leave out, in pixels]...: prints how many pixels
/// changed and the box around them, and writes the second picture faded with what changed in red.
func compare(_ arguments: [String]) throws {
	let (before, after) = (pixels(read(arguments[0])), pixels(read(arguments[1])))
	guard before.width == after.width, before.height == after.height else {
		print("another size: \(before.width)x\(before.height) and \(after.width)x\(after.height)")
		return
	}

	let (width, height) = (before.width, before.height)
	var ignored = [Bool](repeating: false, count: width * height)
	for region in arguments.dropFirst(3).map({ $0.split(separator: ",").compactMap { Int($0) } }) where region.count == 4 {
		for y in max(0, region[1])..<min(height, region[1] + region[3]) {
			for x in max(0, region[0])..<min(width, region[0] + region[2]) { ignored[y * width + x] = true }
		}
	}

	let old = before.data!.assumingMemoryBound(to: UInt8.self)
	let new = after.data!.assumingMemoryBound(to: UInt8.self)
	var (count, left, right, top, bottom) = (0, width, 0, height, 0)
	for y in 0..<height {
		for x in 0..<width {
			let start = (y * width + x) * 4
			let changed = !ignored[y * width + x] && (0..<3).contains { abs(Int(old[start + $0]) - Int(new[start + $0])) > 8 }
			if changed {
				count += 1
				(left, right, top, bottom) = (min(left, x), max(right, x), min(top, y), max(bottom, y))
			}

			for channel in 0..<3 { new[start + channel] = changed ? (channel == 0 ? 255 : 0) : new[start + channel] / 4 + 160 }
		}
	}

	if count == 0 {
		print("same")
		return
	}

	print("\(count) pixels, x \(left)-\(right) y \(top)-\(bottom)")
	try write(after.makeImage()!, to: arguments[2])
}

let arguments = Array(CommandLine.arguments.dropFirst(2))
switch CommandLine.arguments.dropFirst().first {
case "permission": print(CGPreflightScreenCaptureAccess() ? "granted" : "missing")
case "record": try await record(arguments)
case "sheet": try sheet(arguments)
case "compare": try compare(arguments)
default: fail("record, sheet, compare or permission")
}
