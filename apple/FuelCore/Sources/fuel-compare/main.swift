import Foundation

do {
    let arguments = Array(CommandLine.arguments.dropFirst())
    print(
        try arguments.first == "apple"
            ? AppleTuning.run(Array(arguments.dropFirst())) : Compare.run(arguments))
} catch {
    FileHandle.standardError.write(Data("\(error)\n".utf8))
    exit(1)
}
