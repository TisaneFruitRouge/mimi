import SwiftUI

/// The same 100×100 drawing as the desktop's AssistantAvatar and the icon. Only the
/// wool and the sprout are images. The face is drawn at the actual display scale.
struct AssistantAvatar: View {
    enum Mood { case idle, thinking, happy, listening, sleepy }

    var size: CGFloat = 96
    var mood: Mood = .idle

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.scenePhase) private var scenePhase
    @State private var entered = Date.now

    var body: some View {
        let paused = reduceMotion || scenePhase != .active
        TimelineView(.animation(minimumInterval: 1 / 30, paused: paused)) { context in
            let time = paused ? 0 : max(0, context.date.timeIntervalSince(entered))
            Canvas { ctx, canvasSize in
                let scale = canvasSize.width / 100
                ctx.scaleBy(x: scale, y: scale)
                draw(in: &ctx, time: time)
            }
        }
        .frame(width: size, height: size)
        .onChange(of: mood) { entered = .now }
        .accessibilityHidden(true)
    }

    private var breathPeriod: Double {
        switch mood {
        case .idle: 4.2
        case .thinking: 3.2
        case .happy: 3
        case .listening: 3.6
        case .sleepy: 6
        }
    }

    // One smooth rise and fall, zero outside the interval.
    private func pulse(_ time: Double, from start: Double, to end: Double) -> Double {
        guard time > start, time < end else { return 0 }
        return (1 - cos(2 * .pi * (time - start) / (end - start))) / 2
    }

    private func draw(in ctx: inout GraphicsContext, time: Double) {
        let breath = (1 - cos(time * 2 * .pi / breathPeriod)) / 2
        let greeting = mood == .happy ? time - 0.18 : 0
        let hop = 7 * pulse(greeting, from: 0.11, to: 0.49) + 2.5 * pulse(greeting, from: 0.49, to: 0.74)

        var shadow = ctx
        shadow.translateBy(x: 50, y: 92)
        shadow.scaleBy(x: 38 * (1 - 0.04 * breath - 0.03 * hop), y: 6)
        shadow.opacity = 1 - 0.07 * hop
        shadow.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)), with: .radialGradient(
            Gradient(colors: [Color(hex: 0x383007, opacity: 0.32), Color(hex: 0x383007, opacity: 0)]),
            center: .zero, startRadius: 0, endRadius: 1))

        ctx.translateBy(x: 50, y: 62 - hop)
        ctx.rotate(by: .degrees(mood == .thinking ? -4 : mood == .sleepy ? 2 : 0))
        ctx.translateBy(x: 0, y: 30)
        ctx.scaleBy(x: 1 - 0.008 * breath, y: 1 + 0.026 * breath)
        ctx.translateBy(x: -50, y: -92)

        // Hinge at the base of the stem. The leaves settle just after the second hop.
        var sprout = ctx
        let lean: Double = switch mood {
        case .thinking: 12
        case .listening: -10
        case .sleepy: -19
        default: 0
        }
        let sway = 5 * sin(time * 2 * .pi / 6.8)
        let follow = greeting > 0 ? -19 * sin(17 * greeting) * exp(-2.6 * greeting) : 0
        sprout.translateBy(x: 51, y: 24)
        sprout.rotate(by: .degrees(lean + sway + follow))
        sprout.draw(Image("MascotSprout"), in: CGRect(x: -24, y: -22, width: 44, height: 24))
        ctx.draw(Image("MascotBody"), in: CGRect(x: 6, y: 21, width: 88, height: 74))

        var face = ctx
        switch mood {
        case .thinking: face.translateBy(x: 2.2 * tanh(5 * cos(time * 1.55)), y: -3)
        case .sleepy: face.translateBy(x: 0, y: 1.6)
        case .happy: face.translateBy(x: 0, y: -1)
        case .listening: face.translateBy(x: 0, y: 1.2)
        case .idle:
            let cycle = time.truncatingRemainder(dividingBy: 17)
            let glance = pulse(cycle, from: 4, to: 6) - pulse(cycle, from: 12, to: 14)
            face.translateBy(x: 2.2 * glance, y: 0)
        }

        // Stagger the blinks and occasionally blink twice. No timer to run off screen.
        let cycle = time.truncatingRemainder(dividingBy: 12)
        let blink = pulse(cycle, from: 2.5, to: 2.72) + pulse(cycle, from: 6.8, to: 7.02)
            + pulse(cycle, from: 7.08, to: 7.3) + pulse(cycle, from: 10, to: 10.22)
        for side in [-1.0, 1.0] {
            var cheek = face
            cheek.translateBy(x: 50 + 23 * side, y: 63.5)
            cheek.scaleBy(x: 8.5, y: 6.8)
            cheek.opacity = mood == .sleepy ? 0.55 : mood == .thinking ? 0.78 : 0.96
            cheek.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)), with: .radialGradient(
                Gradient(stops: [
                    .init(color: Color(hex: 0xFF7990), location: 0.25),
                    .init(color: Color(hex: 0xFF858D, opacity: 0.75), location: 0.6),
                    .init(color: Color(hex: 0xFF9991, opacity: 0), location: 1),
                ]), center: .zero, startRadius: 0, endRadius: 1))

            var eye = face
            eye.translateBy(x: 50 + 12 * side, y: 55)
            drawEye(in: &eye, blink: blink)
        }
        drawMouth(in: &face)
    }

    private func drawEye(in eye: inout GraphicsContext, blink: Double) {
        let scale = (size < 40 ? 1.22 : 1.0) * (mood == .listening ? 1.16 : 1.0)
        eye.scaleBy(x: scale, y: scale)
        let ink = Color(hex: 0x171207)
        if mood == .sleepy {
            var lid = Path()
            lid.move(to: CGPoint(x: -5.6, y: 1.4))
            lid.addCurve(to: CGPoint(x: 5.6, y: 1.4), control1: CGPoint(x: -3, y: 3.4), control2: CGPoint(x: 3, y: 3.4))
            lid.addCurve(to: CGPoint(x: -5.6, y: 1.4), control1: CGPoint(x: 5.6, y: 8.8), control2: CGPoint(x: -5.6, y: 8.8))
            eye.fill(lid, with: .color(ink))
            return
        }
        eye.scaleBy(x: 1, y: 1 - 0.9 * blink)
        var rim = eye
        rim.translateBy(x: 0, y: 0.45)
        rim.scaleBy(x: 8, y: 10)
        rim.fill(Path(ellipseIn: CGRect(x: -1, y: -1, width: 2, height: 2)), with: .radialGradient(
            Gradient(colors: [Color(hex: 0x383007, opacity: 0.32), Color(hex: 0x383007, opacity: 0)]),
            center: .zero, startRadius: 0, endRadius: 1))
        let shape = Path(ellipseIn: CGRect(x: -5, y: -6.75, width: 10, height: 13.5))
        eye.fill(shape, with: .radialGradient(
            Gradient(colors: [Color(hex: 0x444048), Color(hex: 0x201E20), Color(hex: 0x100D09)]),
            center: CGPoint(x: -1.7, y: -2), startRadius: 0, endRadius: 8))
        eye.stroke(shape, with: .color(ink), lineWidth: 0.7)
        eye.fill(Path(ellipseIn: CGRect(x: -0.15, y: -4.95, width: 3.9, height: 3.9)), with: .color(.white.opacity(0.94)))
    }

    private func drawMouth(in face: inout GraphicsContext) {
        let (width, y, curve, rise): (CGFloat, CGFloat, CGFloat, CGFloat) = switch mood {
        case .happy: (5.3, 64.7, 72, 0)
        case .thinking: (2.5, 67.3, 67.1, 1.1)
        case .sleepy: (2.4, 66.8, 68.4, 0)
        case .listening: (3, 66.2, 68.8, 0)
        case .idle: (4.4, 65.4, 69.8, 0)
        }
        var mouth = Path()
        mouth.move(to: CGPoint(x: 50 - width, y: y))
        mouth.addQuadCurve(to: CGPoint(x: 50 + width, y: y - rise), control: CGPoint(x: 50, y: curve))
        face.stroke(mouth, with: .color(Color(hex: 0x171207)), style: StrokeStyle(lineWidth: size < 40 ? 3.2 : 2.1, lineCap: .round))
    }
}

#Preview {
    HStack {
        AssistantAvatar(size: 64)
        AssistantAvatar(size: 28, mood: .thinking)
        AssistantAvatar(size: 64, mood: .listening)
        AssistantAvatar(size: 64, mood: .happy)
        AssistantAvatar(size: 64, mood: .sleepy)
    }
}
