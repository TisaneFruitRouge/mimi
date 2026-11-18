import Foundation

/// A pretend computer for "Try the demo": it answers the same `/v1` calls as the real
/// one, from sample data kept in memory, so every screen works without pairing. Nothing
/// leaves the phone, nothing is saved, and anything that would act for real (sending an
/// email, changing a calendar) is refused with a message saying this is a demo.
///
/// The fixed answers (settings, model sources, permissions…) are in `DemoData.json`,
/// taken from a real computer; the rest is built here so its dates stay around today.
actor DemoLink: ComputerLink {
    static let endpointId = "demo"
    static let deviceId = UUID(uuidString: "0D5A1E00-0000-4000-8000-000000000001")!
    static let refusal = "This is a demo with sample data, so this can't be done here. Pair this phone with your computer to use Mimi for real."

    private typealias J = [String: Any]

    private let deviceName: String
    private var fixed: J
    private var conversations: [J] = []
    private var messages: [String: [J]] = [:]
    private var threads: [J] = []
    private var mail: [Int: [J]] = [:]
    private var schedule: [J] = []
    private var feed: AsyncThrowingStream<String, Error>.Continuation?
    private var replies: [String: Task<Void, Never>] = [:]

    init(deviceName: String) {
        self.deviceName = deviceName
        let data = Bundle.main.url(forResource: "DemoData", withExtension: "json").flatMap { try? Data(contentsOf: $0) }
        fixed = data.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? J ?? [:]
        let now = Self.now
        if var memory = fixed["memory"] as? J, var notes = memory["notes"] as? [J] {
            for i in notes.indices { notes[i]["updated_at"] = now - (i + 2) * Self.day }
            memory["notes"] = notes
            fixed["memory"] = memory
        }
        schedule = Self.sampleSchedule(now)
        (threads, mail) = Self.sampleMail(now)
        (conversations, messages) = Self.sampleChats(now)
    }

    // MARK: ComputerLink

    func setToken(_ token: String?) {}
    func reset() {}
    func path() -> LinkPath? { .direct }

    func send(_ method: String, _ path: String, body: Data?, headers: [String: String]) async throws -> DaemonLink.Response {
        // A computer takes a moment to answer; without it screens flash.
        try? await Task.sleep(for: .milliseconds(80))
        let parts = path.split(separator: "?", maxSplits: 1).map(String.init)
        var route = parts.first ?? ""
        if route.hasPrefix("/v1/") { route.removeFirst(4) }
        var query: [String: String] = [:]
        for pair in (parts.count > 1 ? parts[1] : "").split(separator: "&") {
            let kv = pair.split(separator: "=", maxSplits: 1).map(String.init)
            query[kv[0]] = kv.count > 1 ? (kv[1].removingPercentEncoding ?? kv[1]) : ""
        }
        let json = body.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? J ?? [:]
        switch answer(method, route, query, json) {
        case .json(let value):
            let data = (try? JSONSerialization.data(withJSONObject: value, options: [.fragmentsAllowed])) ?? Data("null".utf8)
            return .init(status: 200, headers: ["content-type": "application/json"], body: data)
        case .done:
            return .init(status: 204, headers: [:], body: Data())
        case .refused(let message):
            let data = (try? JSONSerialization.data(withJSONObject: ["code": "demo", "message": message])) ?? Data()
            return .init(status: 403, headers: ["content-type": "application/json"], body: data)
        }
    }

    func lines(_ path: String, headers: [String: String]) async throws -> AsyncThrowingStream<String, Error> {
        let (stream, continuation) = AsyncThrowingStream<String, Error>.makeStream()
        feed = continuation
        return stream
    }

    private func emit(_ event: J) {
        guard let data = try? JSONSerialization.data(withJSONObject: event) else { return }
        feed?.yield(String(decoding: data, as: UTF8.self))
    }

    // MARK: Routes

    nonisolated private enum Reply {
        case json(Any)
        case done
        case refused(String)
    }

    private func answer(_ method: String, _ route: String, _ query: [String: String], _ body: J) -> Reply {
        let p = route.split(separator: "/").map(String.init)
        /// The `*` parts of `pattern` when the request matches it.
        func on(_ verb: String, _ pattern: String) -> [String]? {
            let want = pattern.split(separator: "/").map(String.init)
            guard verb == method, want.count == p.count else { return nil }
            var found: [String] = []
            for (w, got) in zip(want, p) {
                if w == "*" { found.append(got) } else if w != got { return nil }
            }
            return found
        }
        let now = Self.now

        // Settings and the other fixed answers.
        if on("PUT", "settings") != nil {
            fixed["settings"] = body
            emit(["type": "settings_changed", "settings": body])
            return .json(body)
        }
        if method == "GET", let value = fixed[route] { return .json(value) }
        if on("GET", "remote") != nil {
            let device: J = [
                "id": Self.deviceId.uuidString.lowercased(), "name": deviceName, "created_at": now - 12 * Self.day,
                "last_seen_at": now, "connection": "direct", "this_device": true,
            ]
            return .json([
                "running": true, "endpoint_id": Self.endpointId, "relay": ["kind": "default"],
                "relay_connected": true, "devices": [device], "error": NSNull(),
            ] as J)
        }
        if on("GET", "connections") != nil {
            return .json([
                ["id": Self.mailAccount, "integration": "email", "name": Self.me["email"]!, "status": "ok", "detail": ""],
                ["id": Self.calendarAccount, "integration": "caldav", "name": "Home and Work", "status": "ok", "detail": ""],
            ])
        }
        if on("PUT", "memory/learning") != nil { return .done }
        if on("GET", "memory/note") != nil {
            return note(where: { $0["path"] as? String == query["path"] }).first.map { .json($0) } ?? .refused(Self.refusal)
        }

        // Chat.
        if on("GET", "conversations") != nil { return .json(conversations) }
        if on("POST", "conversations") != nil {
            let c: J = ["id": Self.newId(), "title": "New conversation", "created_at": now, "updated_at": now]
            conversations.insert(c, at: 0)
            messages[c["id"] as! String] = []
            return .json(c)
        }
        if let id = on("GET", "conversations/*")?.first, let c = conversations.first(where: { $0["id"] as? String == id }) {
            return .json(["conversation": c, "messages": messages[id] ?? []] as J)
        }
        if let id = on("PATCH", "conversations/*")?.first, let i = conversations.firstIndex(where: { $0["id"] as? String == id }) {
            conversations[i]["title"] = body["title"] as? String ?? conversations[i]["title"]
            return .json(conversations[i])
        }
        if let id = on("DELETE", "conversations/*")?.first {
            replies[id]?.cancel()
            conversations.removeAll { $0["id"] as? String == id }
            messages[id] = nil
            return .done
        }
        if let id = on("POST", "conversations/*/messages")?.first, messages[id] != nil {
            return .json(say(body["content"] as? String ?? "", mentions: body["mentions"] as? [Any] ?? [], in: id))
        }
        if let id = on("POST", "conversations/*/cancel")?.first {
            replies[id]?.cancel()
            return .done
        }
        if let id = on("POST", "actions/*/approve")?.first { return decide(id, approved: true) }
        if let id = on("POST", "actions/*/reject")?.first { return decide(id, approved: false) }
        if on("GET", "mentions") != nil { return .json(mentions(query["q"] ?? "", mail: query["kind"] == "mail")) }

        // Calendar, reminders and routines.
        if on("GET", "calendars") != nil { return .json(Self.calendars) }
        if on("GET", "calendar/events") != nil {
            let from = Int(query["from"] ?? "") ?? now, to = Int(query["to"] ?? "") ?? now
            let events = Self.events(now).filter { ($0["start"] as! Int) < to && ($0["end"] as! Int) > from }
            return .json(["events": events, "unavailable": [String]()] as J)
        }
        if on("GET", "calendar/guests") != nil {
            let q = (query["q"] ?? "").lowercased()
            return .json(Self.people.filter { q.isEmpty || $0.name.lowercased().contains(q) || $0.email.contains(q) }
                .map { ["person_id": $0.id, "name": $0.name, "email": $0.email] })
        }
        if on("GET", "schedule") != nil { return .json(schedule.map { Self.withNext($0, now) }) }
        if on("GET", "schedule/occurrences") != nil {
            let from = Int(query["from"] ?? "") ?? now, to = Int(query["to"] ?? "") ?? now
            return .json(schedule.flatMap { item in
                Self.occurrences(of: item, from: from, to: to).map {
                    ["item_id": item["id"]!, "at": $0, "until": $0, "count": 1, "status": NSNull(), "snoozed": false] as J
                }
            }.sorted { ($0["at"] as! Int) < ($1["at"] as! Int) })
        }
        if on("GET", "schedule/deliveries") != nil {
            guard let briefing = schedule.first(where: { $0["kind"] as? String == "routine" }),
                  let at = Self.occurrences(of: briefing, from: now - 7 * Self.day, to: now).last else { return .json([J]()) }
            return .json([[
                "id": "0d5a1e00-0000-4000-8000-000000000401", "item_id": briefing["id"]!, "kind": "routine",
                "title": briefing["title"]!, "due_at": at, "at": at, "status": "delivered", "detail": NSNull(),
                "conversation_id": Self.briefingChat,
            ] as J])
        }
        if let id = on("PATCH", "schedule/*")?.first, let i = schedule.firstIndex(where: { $0["id"] as? String == id }) {
            // Pausing and renaming work; a new time would need the computer's own wording.
            guard body["schedule"] == nil || body["schedule"] is NSNull else { return .refused(Self.refusal) }
            if let paused = body["paused"] as? Bool { schedule[i]["paused"] = paused }
            if let title = body["title"] as? String { schedule[i]["title"] = title }
            emit(["type": "schedule_changed"])
            return .json(Self.withNext(schedule[i], now))
        }
        if let id = on("DELETE", "schedule/*")?.first {
            schedule.removeAll { $0["id"] as? String == id }
            emit(["type": "schedule_changed"])
            return .done
        }
        if on("POST", "schedule/deliveries/*/done") != nil || on("POST", "schedule/deliveries/*/snooze") != nil { return .done }

        // People.
        if on("GET", "people") != nil {
            let q = (query["q"] ?? "").lowercased()
            return .json(Self.people.filter { q.isEmpty || $0.name.lowercased().contains(q) }.map(\.summary))
        }
        if on("GET", "people/removed") != nil || on("GET", "people/duplicates") != nil { return .json([J]()) }
        if on("POST", "people/sync") != nil { return .done }
        if let id = on("GET", "people/*")?.first, let person = Self.people.first(where: { $0.id == id }) {
            return .json(person.card)
        }
        if let id = on("GET", "people/*/events")?.first, let person = Self.people.first(where: { $0.id == id }) {
            let from = Int(query["from"] ?? "") ?? now, to = Int(query["to"] ?? "") ?? now
            return .json(Self.events(now).filter { event in
                (event["start"] as! Int) < to && (event["end"] as! Int) > from
                    && (event["attendees"] as! [J]).contains { $0["email"] as? String == person.email }
            })
        }
        if on("GET", "people/*/conversations") != nil { return .json([J]()) }
        if let id = on("GET", "people/*/memory")?.first { return .json(note(where: { $0["subject"] as? String == id })) }

        // Mail.
        if on("GET", "mail") != nil { return .json(mailOverview()) }
        if on("GET", "mail/threads") != nil { return .json(mailThreads(query)) }
        if on("POST", "mail/refresh") != nil { return .done }
        if let id = on("GET", "mail/threads/*")?.first.flatMap(Int.init), let t = threads.first(where: { $0["id"] as? Int == id }) {
            return .json(["thread": t, "messages": mail[id] ?? []] as J)
        }
        if let id = (on("GET", "mail/messages/*/content") ?? on("POST", "mail/messages/*/images"))?.first.flatMap(Int.init),
           let message = mail.values.joined().first(where: { $0["id"] as? Int == id }) {
            return .json(["html": NSNull(), "formatted": message["body"]!, "remote_images": 0, "images_loaded": false] as J)
        }
        if let id = on("POST", "mail/threads/*/read")?.first.flatMap(Int.init) {
            return changeThread(id) { $0["unread"] = !(body["read"] as? Bool ?? true) }
        }
        if let id = on("POST", "mail/threads/*/archive")?.first.flatMap(Int.init) {
            return changeThread(id) { $0["archived"] = true }
        }
        if let id = on("DELETE", "mail/threads/*")?.first.flatMap(Int.init) {
            threads.removeAll { $0["id"] as? Int == id }
            emit(["type": "mail_changed"])
            return .done
        }
        if let id = on("POST", "mail/threads/*/summarize")?.first.flatMap(Int.init), let t = threads.first(where: { $0["id"] as? Int == id }) {
            return .json(["summary": t["summary"] as? String ?? t["snippet"]!])
        }
        if let id = on("POST", "mail/threads/*/draft")?.first.flatMap(Int.init), let t = threads.first(where: { $0["id"] as? Int == id }) {
            let from = (t["participants"] as! [J]).first!
            let name = (from["name"] as? String)?.split(separator: " ").first.map(String.init) ?? "there"
            return .json([
                "connection_id": Self.mailAccount, "from": Self.me["email"]!, "to": [from["email"]!], "cc": [String](),
                "subject": "Re: \(t["subject"]!)",
                "body": "Hi \(name),\n\nThanks for your message. That works for me.\n\nBest,\nAlex",
                "reply_to": mail[id]?.last?["id"] ?? NSNull(), "forward_of": NSNull(),
            ] as J)
        }
        if on("POST", "mail/send") != nil {
            return .refused("This is a demo, so no email is sent. Pair this phone with your computer to send from your own account.")
        }

        return .refused(Self.refusal)
    }

    // MARK: Chat

    /// Takes the user's message and starts a scripted reply, streamed like a model's.
    private func say(_ text: String, mentions: [Any], in id: String) -> J {
        let now = Self.now
        let user = Self.message(in: id, role: "user", text, at: now, mentions: mentions)
        var reply = Self.message(in: id, role: "assistant", "", at: now + 1)
        reply["status"] = "streaming"
        messages[id, default: []] += [user, reply]
        if let i = conversations.firstIndex(where: { $0["id"] as? String == id }) {
            if conversations[i]["title"] as? String == "New conversation" {
                conversations[i]["title"] = String(text.prefix(40))
            }
            conversations[i]["updated_at"] = now
            emit(["type": "conversation_updated", "conversation": conversations[i]])
        }
        let words = scriptedReply(to: text).split(separator: " ", omittingEmptySubsequences: false).map(String.init)
        let replyId = reply["id"] as! String
        replies[id]?.cancel()
        replies[id] = Task {
            try? await Task.sleep(for: .milliseconds(500))
            var i = 0
            while i < words.count, !Task.isCancelled {
                let chunk = words[i..<min(i + 3, words.count)].joined(separator: " ") + (i + 3 < words.count ? " " : "")
                self.grow(replyId, in: id, by: chunk)
                i += 3
                try? await Task.sleep(for: .milliseconds(45))
            }
            self.finish(replyId, in: id, cancelled: Task.isCancelled)
        }
        return ["user_message": user, "assistant_message": reply]
    }

    private func grow(_ message: String, in id: String, by chunk: String) {
        guard let i = messages[id]?.firstIndex(where: { $0["id"] as? String == message }) else { return }
        messages[id]![i]["content"] = (messages[id]![i]["content"] as! String) + chunk
        emit(["type": "message_delta", "conversation_id": id, "message_id": message, "content": chunk, "reasoning": ""])
    }

    private func finish(_ message: String, in id: String, cancelled: Bool) {
        guard let i = messages[id]?.firstIndex(where: { $0["id"] as? String == message }) else { return }
        messages[id]![i]["status"] = cancelled ? "cancelled" : "complete"
        emit(["type": "message_updated", "message": messages[id]![i]])
    }

    private func scriptedReply(to text: String) -> String {
        let t = text.lowercased()
        func has(_ words: String...) -> Bool { words.contains { t.contains($0) } }
        let now = Self.now
        if has("calendar", "today", "tomorrow", "my day", "week", "agenda", "meeting") {
            let start = Self.dayStart(now)
            let today = Self.events(now).filter { ($0["start"] as! Int) >= start && ($0["start"] as! Int) < start + Self.day }
            let lines = today.map { "- **\(Self.clock($0["start"] as! Int))** \($0["title"]!)" }.joined(separator: "\n")
            return "Here's today from the sample calendar:\n\n\(lines)\n\nTomorrow starts with the dentist at 10:00. On your own computer I'd read your real calendars instead."
        }
        if has("mail", "email", "inbox", "reply") {
            let waiting = threads.filter { $0["category"] as? String == "needs_reply" && $0["archived"] == nil }
            let lines = waiting.map { t in "- **\(((t["participants"] as! [J]).first!["name"])!)**: \(t["summary"]!)" }.joined(separator: "\n")
            return "\(waiting.count) sample emails are waiting for an answer:\n\n\(lines)\n\nOpen one in Mail and I can draft a reply. Nothing is sent without your OK."
        }
        if has("remind", "reminder", "routine") {
            return "On your own computer I'd set that up and it would show in Calendar › Reminders. In this demo the reminders are samples, so I can't add one."
        }
        return "This is a demo, so I'm answering from a script, not a real model.\n\nOnce this phone is paired with Mimi on your computer, your questions go to the model you chose there, and I can use your calendar, email, people and reminders. Everything stays on your computer.\n\nTry asking about **my day** or **my email** to see what that looks like."
    }

    /// The user's answer to an approval card. Nothing is really done.
    private func decide(_ action: String, approved: Bool) -> Reply {
        for (id, list) in messages {
            for (m, message) in list.enumerated() {
                guard var actions = message["actions"] as? [J], let a = actions.firstIndex(where: { $0["id"] as? String == action }) else { continue }
                actions[a]["status"] = approved ? "done" : "rejected"
                actions[a]["result"] = approved ? "Approved. This is a demo, so nothing was really sent." : NSNull()
                messages[id]![m]["actions"] = actions
                emit(["type": "message_updated", "message": messages[id]![m]])
                return .done
            }
        }
        return .refused(Self.refusal)
    }

    private func mentions(_ query: String, mail: Bool) -> [J] {
        let q = query.lowercased()
        if mail {
            return threads.filter { q.isEmpty || ($0["subject"] as! String).lowercased().contains(q) }.prefix(6).map {
                ["kind": "mail_thread", "id": String($0["id"] as! Int), "label": $0["subject"]!,
                 "detail": ((($0["participants"] as! [J]).first?["name"]) ?? NSNull()) as Any, "starts_at": NSNull()]
            }
        }
        let now = Self.now
        let people: [J] = Self.people.filter { q.isEmpty || $0.name.lowercased().contains(q) }.map {
            ["kind": "person", "id": $0.id, "label": $0.name, "detail": $0.email, "starts_at": NSNull()]
        }
        let events: [J] = Self.events(now).filter {
            ($0["start"] as! Int) > now && ($0["start"] as! Int) < now + 7 * Self.day && $0["repeats"] as? Bool != true
                && (q.isEmpty || ($0["title"] as! String).lowercased().contains(q))
        }.prefix(4).map {
            ["kind": "event", "id": $0["id"]!, "label": $0["title"]!, "detail": $0["calendar"]!, "starts_at": $0["start"]!]
        }
        return people + events
    }

    private func note(where matches: (J) -> Bool) -> [J] {
        let notes = (fixed["memory"] as? J)?["notes"] as? [J] ?? []
        return notes.filter(matches).map { summary in
            var note = summary
            note["body"] = summary["preview"]
            note["preview"] = nil
            return note
        }
    }

    // MARK: Mail

    private func changeThread(_ id: Int, _ change: (inout J) -> Void) -> Reply {
        guard let i = threads.firstIndex(where: { $0["id"] as? Int == id }) else { return .refused(Self.refusal) }
        change(&threads[i])
        emit(["type": "mail_changed"])
        return .done
    }

    private var inbox: [J] { threads.filter { $0["archived"] == nil && $0["last_from_me"] as? Bool != true } }

    private func mailOverview() -> J {
        func count(_ category: String) -> Int { inbox.filter { $0["category"] as? String == category }.count }
        let unread = inbox.filter { $0["unread"] as? Bool == true }.count
        return [
            "accounts": [[
                "connection_id": Self.mailAccount, "email": Self.me["email"]!, "name": Self.me["name"]!,
                "addresses": [["email": Self.me["email"]!, "threads": inbox.count, "unread": unread] as J],
            ] as J],
            "needs_reply": count("needs_reply"), "important": count("important"), "unread": unread,
            "sorting": true, "model_locality": "device", "sorter": "model", "sorter_locality": "device",
            "jev_connected": false, "folders": [J](),
        ]
    }

    private func mailThreads(_ query: [String: String]) -> [J] {
        var list: [J]
        if let q = query["q"]?.lowercased(), !q.isEmpty {
            list = threads.filter { t in
                ((t["subject"] as! String) + " " + (t["snippet"] as! String)).lowercased().contains(q)
                    || (t["participants"] as! [J]).contains { ($0["name"] as? String ?? "").lowercased().contains(q) }
            }
        } else if let person = query["person"], let email = Self.people.first(where: { $0.id == person })?.email {
            list = threads.filter { ($0["participants"] as! [J]).contains { $0["email"] as? String == email } }
        } else if query["folder"] != nil {
            list = []
        } else {
            switch query["view"] ?? "inbox" {
            case "sent": list = threads.filter { $0["last_from_me"] as? Bool == true }
            case "archive": list = threads.filter { $0["archived"] != nil }
            case "inbox": list = inbox
            case let category: list = inbox.filter { $0["category"] as? String == category }
            }
        }
        if let before = query["before"].flatMap(Int.init) { list = list.filter { ($0["last_at"] as! Int) < before } }
        return list.sorted { ($0["last_at"] as! Int) > ($1["last_at"] as! Int) }
    }
}
