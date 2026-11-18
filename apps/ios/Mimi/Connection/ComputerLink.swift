import Foundation

/// What a phone talks to: the computer over iroh, or the demo's pretend one.
nonisolated protocol ComputerLink: Sendable {
    func send(_ method: String, _ path: String, body: Data?, headers: [String: String]) async throws -> DaemonLink.Response
    /// A streamed response, line by line (the event feed).
    func lines(_ path: String, headers: [String: String]) async throws -> AsyncThrowingStream<String, Error>
    func setToken(_ token: String?) async
    /// Drops the connection, e.g. after the network changed or the app came back.
    func reset() async
    /// How the open connection reaches the computer, if one is open.
    func path() async -> LinkPath?
}

nonisolated extension ComputerLink {
    func send(_ method: String, _ path: String, body: Data? = nil) async throws -> DaemonLink.Response {
        try await send(method, path, body: body, headers: [:])
    }
}
