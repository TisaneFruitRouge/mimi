import Foundation
import Testing
@testable import Mimi

/// The demo's pretend computer must answer everything the screens read, in shapes the
/// app's own models decode: a wrong field here is a broken screen for whoever tries the
/// demo (and for App Review).
struct DemoTests {
    private let api = MimiAPI(link: DemoLink(deviceName: "iPhone"))

    @Test func everyScreenCanLoad() async throws {
        let now = Int64(Date().timeIntervalSince1970 * 1000), week: Int64 = 7 * 86_400_000

        let settings = try await api.settingsJSON()
        #expect(settings["default_model"]?.object != nil)
        #expect(try await api.providers().first?.locality == .device)
        #expect(try await api.remote().devices.count == 1)

        // Chats.
        let chats = try await api.conversations()
        #expect(chats.count == 3)
        for chat in chats { _ = try await api.conversation(chat.id) }
        #expect(try await !api.mentions("", mail: false).isEmpty)
        #expect(try await !api.mentions("", mail: true).isEmpty)

        // Calendar, reminders and routines.
        #expect(try await api.calendars().count == 2)
        #expect(try await api.events(from: now - week, to: now + week).events.count > 8)
        #expect(try await !api.guestSuggestions("sam").isEmpty)
        let items = try await api.scheduleItems()
        #expect(items.count == 3)
        #expect(items.allSatisfy { $0.nextAt != nil })
        #expect(try await !api.scheduleOccurrences(from: now, to: now + week).isEmpty)
        #expect(try await api.deliveries().count == 1)
        #expect(try await api.connectionSummaries().count == 2)

        // People.
        let people = try await api.people()
        #expect(people.count == 5)
        for person in people {
            _ = try await api.person(person.id)
            _ = try await api.personEvents(person.id, from: now - week, to: now + week)
            _ = try await api.personConversations(person.id)
            _ = try await api.personMemory(person.id)
            _ = try await api.personMail(person.id)
        }
        _ = try await api.removedPeople()
        _ = try await api.duplicates()

        // Mail.
        #expect(try await api.mailOverview().needsReply == 2)
        for box in MailBox.allCases {
            for thread in try await api.mailThreads(view: box) {
                for message in try await api.mailThread(thread.id).messages {
                    #expect(try await !api.mailContent(message.id).formatted.isEmpty)
                }
            }
        }
        #expect(try await api.mailThreads(view: .needsReply).count == 2)
        #expect(try await api.mailThreads(view: .sent).count == 1)
        #expect(try await !api.summarizeMail(1).isEmpty)
        #expect(try await api.draftMailReply(1, instructions: nil).to == ["priya@example.com"])
        #expect(try await api.mailConnections().count == 1)

        // Settings pages.
        let memory = try await api.memory()
        #expect(memory.notes.count == 3)
        for note in memory.notes { _ = try await api.memoryNote(note.path) }
        #expect(try await !api.permissions().isEmpty)
        _ = try await api.calendarsForPermissions()
        for source in try await api.modelSources() {
            #expect(try await !api.models(source.id).isEmpty)
        }
        #expect(try await !api.presets().isEmpty)
        _ = try await api.pulls()
        _ = try await api.runtime()
        #expect(try await !api.catalog().isEmpty)
        _ = try await api.recommendations()
        #expect(try await !api.integrations().isEmpty)
        #expect(try await api.connections().count == 2)
        _ = try await api.googleSignInInfo()
        _ = try await api.updates()
    }

    @Test func aChatGetsAStreamedReply() async throws {
        let feed = try await api.events()
        let chat = try await api.createConversation()
        let sent = try await api.send(chat.id, SendMessage(content: "What's on my calendar today?", mentions: []))
        #expect(sent.assistantMessage.status == .streaming)
        var text = ""
        for try await event in feed {
            if case .messageDelta(_, let id, let content, _) = event, id == sent.assistantMessage.id { text += content }
            if case .messageUpdated(let message) = event, message.id == sent.assistantMessage.id {
                #expect(message.status == .complete)
                #expect(message.content == text)
                break
            }
        }
        #expect(text.contains("Lunch with Sam"))
    }

    @Test func approvingChangesTheCardAndSendsNothing() async throws {
        let chat = try #require(try await api.conversations().first { $0.title.contains("Priya") })
        let action = try #require(try await api.conversation(chat.id).messages.last?.actions.first)
        #expect(action.status == .pendingApproval)
        try await api.approve(action.id)
        let after = try await api.conversation(chat.id).messages.last?.actions.first
        #expect(after?.status == .done)
        #expect(after?.result?.contains("demo") == true)
    }

    @Test func whatWouldActForRealIsRefusedInPlainWords() async throws {
        let draft = MailDraft(connectionId: nil, from: nil, to: ["a@example.com"], cc: [], subject: "Hi", body: "Hi", replyTo: nil, forwardOf: nil)
        do {
            try await api.sendMail(draft)
            Issue.record("the demo sent an email")
        } catch let MimiError.api(code, message) {
            #expect(code == "demo")
            #expect(message.contains("demo"))
        }
        // Reading mail and tidying it away works, on the sample data only.
        try await api.archiveMail(1)
        #expect(try await api.mailThreads(view: .needsReply).count == 1)
        #expect(try await api.mailThreads(view: .archive).count == 1)
    }
}
