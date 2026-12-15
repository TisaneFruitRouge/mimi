import Foundation

/// The demo's sample life: one person ("Alex"), their people, calendar, mail, reminders
/// and chats. Dates are worked out from today, so the demo never looks stale.
nonisolated extension DemoLink {
    typealias Sample = [String: Any]

    static let day = 86_400_000
    static var now: Int { Int(Date().timeIntervalSince1970 * 1000) }
    static func newId() -> String { UUID().uuidString.lowercased() }

    static let me = ["name": "Alex Martin", "email": "alex@example.com"]
    static let mailAccount = "0d5a1e00-0000-4000-8000-000000000201"
    static let calendarAccount = "0d5a1e00-0000-4000-8000-000000000202"
    static let briefingChat = "0d5a1e00-0000-4000-8000-000000000301"

    // MARK: Time

    static func dayStart(_ ms: Int, plus days: Int = 0) -> Int {
        let calendar = Calendar.current
        let start = calendar.startOfDay(for: Date(timeIntervalSince1970: Double(ms) / 1000))
        let moved = calendar.date(byAdding: .day, value: days, to: start) ?? start
        return Int(moved.timeIntervalSince1970 * 1000)
    }

    /// `hours` after midnight of the day `days` from today (9.5 is 9:30).
    static func at(_ now: Int, day days: Int, _ hours: Double) -> Int {
        dayStart(now, plus: days) + Int(hours * 3_600_000)
    }

    static func clock(_ ms: Int) -> String {
        Date(timeIntervalSince1970: Double(ms) / 1000).formatted(date: .omitted, time: .shortened)
    }

    /// 1 is Sunday … 7 is Saturday.
    static func weekday(_ ms: Int) -> Int {
        Calendar.current.component(.weekday, from: Date(timeIntervalSince1970: Double(ms) / 1000))
    }

    // MARK: People

    struct SamplePerson {
        var id: String
        var name: String
        var nickname: String?
        var email: String
        var phone: String?

        private var handles: [Sample] {
            var list: [Sample] = [[
                "id": id.replacingOccurrences(of: "-4000-", with: "-4001-"), "channel": "email", "value": email,
                "label": NSNull(), "source_id": NSNull(), "source_name": "Added by you",
            ]]
            if let phone {
                list.append([
                    "id": id.replacingOccurrences(of: "-4000-", with: "-4002-"), "channel": "phone", "value": phone,
                    "label": NSNull(), "source_id": NSNull(), "source_name": "Added by you",
                ])
            }
            return list
        }

        var summary: Sample {
            ["id": id, "name": name, "nickname": nickname ?? NSNull() as Any,
             "channels": phone == nil ? ["email"] : ["email", "phone"], "reach": [email] + (phone.map { [$0] } ?? [])]
        }

        var card: Sample {
            ["id": id, "name": name, "nickname": nickname ?? NSNull() as Any, "handles": handles,
             "sources": [Sample](), "manual": true]
        }

        var address: Sample { ["name": name, "email": email] }
    }

    static let sam = SamplePerson(id: "0d5a1e00-0000-4000-8000-000000000101", name: "Sam Rivera", nickname: "Sam", email: "sam@example.com", phone: "+1 (555) 010-0142")
    static let priya = SamplePerson(id: "0d5a1e00-0000-4000-8000-000000000102", name: "Priya Shah", email: "priya@example.com", phone: "+1 (555) 010-0117")
    static let marco = SamplePerson(id: "0d5a1e00-0000-4000-8000-000000000103", name: "Marco Rossi", email: "marco@example.com", phone: "+1 (555) 010-0163")
    static let lena = SamplePerson(id: "0d5a1e00-0000-4000-8000-000000000104", name: "Dr. Lena Weber", email: "office@weber-dental.example", phone: "+1 (555) 010-0188")
    static let jules = SamplePerson(id: "0d5a1e00-0000-4000-8000-000000000105", name: "Jules Martin", email: "jules@example.com")
    static let people = [jules, lena, marco, priya, sam]

    // MARK: Calendar

    static var calendars: [Sample] { [
        ["id": "home", "name": "Home", "color": "#34c759", "writable": true, "google": false, "guests": true],
        ["id": "work", "name": "Work", "color": "#0a84ff", "writable": true, "google": false, "guests": true],
    ] }

    static func events(_ now: Int) -> [Sample] {
        func event(
            _ id: String, _ calendar: String, _ title: String, day: Int, _ hour: Double, hours: Double,
            allDay: Bool = false, place: String? = nil, notes: String? = nil, with guests: [SamplePerson] = [], repeats: Bool = false
        ) -> Sample {
            let start = allDay ? dayStart(now, plus: day) : at(now, day: day, hour)
            let end = allDay ? dayStart(now, plus: day + 1) : start + Int(hours * 3_600_000)
            let attendees: [Sample] = guests.map {
                ["name": $0.name, "email": $0.email, "person_id": $0.id, "person_name": $0.name, "response": "accepted"]
            }
            return [
                "id": id, "calendar_id": calendar, "calendar": calendar == "home" ? "Home" : "Work", "title": title,
                "start": start, "end": end, "all_day": allDay, "location": place ?? NSNull() as Any,
                "notes": notes ?? NSNull() as Any, "organizer": guests.isEmpty ? NSNull() as Any : me,
                "attendees": attendees, "repeats": repeats, "mine": true,
            ]
        }
        var list = [
            event("demo-critique", "work", "Design critique", day: -1, 14, hours: 1, place: "Meeting room 2", with: [priya]),
            event("demo-lunch", "home", "Lunch with Sam", day: 0, 12.5, hours: 1, place: "Café Lumière", with: [sam]),
            event("demo-yoga", "home", "Yoga", day: 0, 18.5, hours: 1),
            event("demo-dentist", "home", "Dentist", day: 1, 10, hours: 0.75, place: "Dr. Weber, 12 rue des Lilas", notes: "Bring the insurance card."),
            event("demo-review", "work", "Project review", day: 1, 15, hours: 1, place: "Meeting room 2", notes: "Slides 4 to 7: the new onboarding flow.", with: [priya]),
            event("demo-dinner", "home", "Dinner at home with Marco and Sam", day: 2, 19.5, hours: 2.5, with: [marco, sam]),
            event("demo-birthday", "home", "Sam's birthday", day: 4, 0, hours: 24, allDay: true),
            event("demo-train", "home", "Train to Marseille", day: 6, 8.25, hours: 1.75, place: "Lyon Part-Dieu"),
        ]
        for offset in -14...45 where (2...6).contains(weekday(dayStart(now, plus: offset))) {
            list.append(event("demo-standup-\(offset + 14)", "work", "Team stand-up", day: offset, 9.5, hours: 0.25, repeats: true))
        }
        return list.sorted { ($0["start"] as! Int) < ($1["start"] as! Int) }
    }

    // MARK: Reminders and routines

    static func sampleSchedule(_ now: Int) -> [Sample] {
        func item(_ n: Int, _ kind: String, _ title: String, _ schedule: Sample, _ description: String, instruction: String? = nil) -> Sample {
            ["id": "0d5a1e00-0000-4000-8000-00000000050\(n)", "kind": kind, "title": title,
             "instruction": instruction ?? NSNull() as Any, "schedule": schedule, "description": description,
             "paused": false, "last_at": NSNull(), "ended": NSNull(),
             "conversation_id": kind == "routine" ? briefingChat : NSNull() as Any, "created_at": now - 30 * day]
        }
        return [
            item(1, "routine", "Morning briefing", ["type": "weekdays", "time": "08:00"], "Every weekday at 8:00",
                 instruction: "Tell me what's on my calendar today and which emails need a reply."),
            item(2, "reminder", "Water the monstera", ["type": "weekly", "days": ["sat"], "time": "10:00"], "Every Saturday at 10:00"),
            item(3, "reminder", "Pay the rent", ["type": "monthly", "day": 1, "time": "09:00"], "Every month on the 1st at 9:00"),
        ]
    }

    /// When `item` goes off between two instants.
    static func occurrences(of item: Sample, from: Int, to: Int) -> [Int] {
        guard item["paused"] as? Bool != true, let schedule = item["schedule"] as? Sample,
              let time = schedule["time"] as? String else { return [] }
        let clock = time.split(separator: ":").compactMap { Double($0) }
        let hours = (clock.first ?? 9) + (clock.count > 1 ? clock[1] / 60 : 0)
        var found: [Int] = []
        var start = dayStart(from)
        var guardrail = 0
        while start < to, guardrail < 800 {
            let at = start + Int(hours * 3_600_000)
            let matches: Bool
            switch schedule["type"] as? String {
            case "weekdays": matches = (2...6).contains(weekday(start))
            case "weekly": matches = weekday(start) == 7
            case "monthly":
                matches = Calendar.current.component(.day, from: Date(timeIntervalSince1970: Double(start) / 1000)) == schedule["day"] as? Int
            default: matches = false
            }
            if matches, at >= from, at < to { found.append(at) }
            start = dayStart(start, plus: 1)
            guardrail += 1
        }
        return found
    }

    static func withNext(_ item: Sample, _ now: Int) -> Sample {
        var item = item
        item["next_at"] = occurrences(of: item, from: now, to: now + 40 * day).first ?? NSNull() as Any
        return item
    }

    // MARK: Mail

    static func sampleMail(_ now: Int) -> ([Sample], [Int: [Sample]]) {
        var threads: [Sample] = []
        var messages: [Int: [Sample]] = [:]
        func thread(
            _ id: Int, from: Sample, _ subject: String, ago hours: Double, category: String?, unread: Bool = false,
            automated: Bool = false, sent: Bool = false, summary: String, _ body: String
        ) {
            let at = now - Int(hours * 3_600_000)
            threads.append([
                "id": id, "connection_id": mailAccount, "received_on": me["email"]!, "suspicious": false,
                "folders": [Int](), "subject": subject, "participants": [from], "last_at": at, "message_count": 1,
                "unread": unread, "flagged": false, "category": category ?? NSNull() as Any, "summary": summary,
                "snippet": String(body.replacingOccurrences(of: "\n", with: " ").prefix(120)), "automated": automated,
                "last_from_me": sent,
            ])
            messages[id] = [[
                "id": id * 10 + 1, "from": sent ? me : from, "to": [sent ? from : me], "cc": [Sample](), "date": at,
                "body": body, "seen": !unread, "from_me": sent, "attachments": [String](), "suspicious": false,
                "has_html": false,
            ]]
        }
        thread(1, from: priya.address, "Slides for Thursday's review", ago: 1.5, category: "needs_reply", unread: true,
               summary: "Priya asks you to look at slides 4 to 7 before the review and say whether the new onboarding flow goes in.",
               "Hi Alex,\n\nI've put the deck together for the project review. Could you look at slides 4 to 7 before then? I'm not sure whether we should include the new onboarding flow or keep it for next month.\n\nThanks!\nPriya")
        thread(2, from: jules.address, "Boiler inspection next week", ago: 20, category: "needs_reply", unread: true,
               summary: "Your landlord needs to know whether Tuesday or Wednesday morning suits you for the boiler inspection.",
               "Hello Alex,\n\nThe yearly boiler inspection is due. The technician can come on Tuesday or Wednesday morning next week, between 9 and 11. Which day suits you?\n\nBest regards,\nJules Martin")
        thread(3, from: ["name": "Rail Tickets", "email": "tickets@rail.example"], "Your tickets to Marseille", ago: 5, category: "important", unread: true, automated: true,
               summary: "Your train to Marseille leaves Lyon Part-Dieu at 8:15, coach 7, seat 42.",
               "Thank you for your booking.\n\nLyon Part-Dieu to Marseille Saint-Charles\nDeparture 8:15, arrival 10:00\nCoach 7, seat 42\n\nShow this email or your ticket on board.")
        thread(4, from: sam.address, "Photos from the weekend", ago: 50, category: "important",
               summary: "Sam sent the photos from the hike and asks what you'd like for the birthday dinner.",
               "Hey!\n\nHere are the photos from the hike, the one at the top came out great. Also: any wishes for my birthday dinner? I'm cooking.\n\nSam")
        thread(5, from: ["name": "The Weekly Digest", "email": "hello@digest.example"], "Five ideas for a slower weekend", ago: 30, category: "other", automated: true,
               summary: "A newsletter with weekend ideas.",
               "This week: five ideas for a slower weekend, a recipe for lemon pasta, and three books we liked.")
        thread(6, from: ["name": "Corner Bookshop", "email": "orders@bookshop.example"], "Your order is on its way", ago: 74, category: "other", automated: true,
               summary: "Your book order was sent and should arrive within three days.",
               "Good news: your order was sent today and should arrive within three days.")
        thread(7, from: marco.address, "Saturday dinner", ago: 26, category: nil, sent: true,
               summary: "You invited Marco for dinner on Saturday at 7:30.",
               "Hi Marco,\n\nDinner at mine on Saturday, 7:30? Sam is coming too.\n\nAlex")
        return (threads, messages)
    }

    // MARK: Chats

    static func message(in conversation: String, role: String, _ text: String, at: Int, mentions: [Any] = [], actions: [Sample] = []) -> Sample {
        ["id": newId(), "conversation_id": conversation, "role": role, "content": text, "reasoning": "",
         "status": "complete", "locality": role == "assistant" ? "device" : NSNull() as Any, "error": NSNull(),
         "created_at": at, "actions": actions, "mentions": mentions]
    }

    static func sampleChats(_ now: Int) -> ([Sample], [String: [Sample]]) {
        let reply = "0d5a1e00-0000-4000-8000-000000000302", dinner = "0d5a1e00-0000-4000-8000-000000000303"
        func chat(_ id: String, _ title: String, ago hours: Double) -> Sample {
            let at = now - Int(hours * 3_600_000)
            return ["id": id, "title": title, "created_at": at, "updated_at": at]
        }
        let answer = "Here's the reply, ready to go once you approve it."
        let send: Sample = [
            "id": "0d5a1e00-0000-4000-8000-000000000601", "tool": "mail_send", "summary": "Send an email to Priya Shah",
            "arguments": [
                "to": "Priya Shah <priya@example.com>", "subject": "Re: Slides for Thursday's review",
                "body": "Hi Priya,\n\nSlides 4 to 7 look good to me. Yes, let's include the new onboarding flow.\n\nSee you at the review,\nAlex",
            ] as Sample,
            "requires_approval": true, "status": "pending_approval", "result": NSNull(), "error": NSNull(),
            "output": NSNull(), "content_offset": answer.count, "always_allow": NSNull(),
        ]
        let chats = [
            chat(reply, "Reply to Priya about the slides", ago: 1),
            chat(briefingChat, "Morning briefing", ago: 4),
            chat(dinner, "Dinner ideas for Saturday", ago: 27),
        ]
        let t = now - 3_600_000
        return (chats, [
            reply: [
                message(in: reply, role: "user", "Answer Priya: the slides look good, and yes, include the new onboarding flow.", at: t),
                message(in: reply, role: "assistant", answer, at: t + 4000, actions: [send]),
            ],
            briefingChat: [
                message(in: briefingChat, role: "assistant", "Good morning! Here's your day:\n\n- **9:30** Team stand-up\n- **12:30** Lunch with Sam at Café Lumière\n- **18:30** Yoga\n\nTwo emails need a reply: Priya about the slides for the review, and Jules about the boiler inspection. Your train tickets to Marseille also arrived.", at: now - 4 * 3_600_000),
            ],
            dinner: [
                message(in: dinner, role: "user", "Marco and Sam are coming for dinner on Saturday. Sam is vegetarian. Any ideas?", at: now - 27 * 3_600_000),
                message(in: dinner, role: "assistant", "Three ideas that work for everyone:\n\n1. **Mushroom risotto** with a green salad. Easy to make ahead.\n2. **Aubergine parmigiana**, which Marco will like too.\n3. **Lemon pasta** with roasted vegetables, ready in 30 minutes.\n\nWant me to add the shopping to your reminders for Saturday morning?", at: now - 27 * 3_600_000 + 6000),
            ],
        ])
    }
}
