import AppIntents
internal import ExpoAppIntents

/// Shortcuts / Siri action: open the app on a Philadelphia property by address, OPA account or DOR number.
struct LookUpPropertyIntent: AppIntent {
  static let title: LocalizedStringResource = "Look Up Philly Property"
  static let description = IntentDescription(
    "Opens Philly Atlas Improved on a Philadelphia property. Accepts an address, an OPA account number or a DOR map registry number."
  )
  static let openAppWhenRun: Bool = true

  @Parameter(
    title: "Address",
    description: "A Philadelphia street address, OPA account number or DOR number",
    requestValueDialog: "Which Philadelphia address?"
  )
  var address: String

  static var parameterSummary: some ParameterSummary {
    Summary("Look up \(\.$address) in Philly Atlas")
  }

  @MainActor
  func perform() async throws -> some IntentResult {
    let query = address.trimmingCharacters(in: .whitespacesAndNewlines)
    guard !query.isEmpty else {
      throw $address.needsValueError("Which Philadelphia address?")
    }
    await AppIntentDispatcher.shared.dispatch(
      name: "lookUpProperty",
      params: ["query": .string(query)]
    )
    return .result()
  }
}

struct PhillyAtlasShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: LookUpPropertyIntent(),
      phrases: [
        "Look up a property in \(.applicationName)",
        "Look up a Philly property with \(.applicationName)",
      ],
      shortTitle: "Look Up Property",
      systemImageName: "house.and.flag"
    )
  }
}
