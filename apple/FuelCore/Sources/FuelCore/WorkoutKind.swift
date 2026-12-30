/// The words for a kind of workout that `HealthReader` names only "Workout". Apple Health gives a number for the kind
/// (`HKWorkoutActivityType`). The name stays "Workout": two records of one session are joined by it and the effort
/// scale learns by it, so new words there would change Load. The kind is only said and drawn (`kindOf` in
/// `page/today.js`, which has the words of the other names). Nil for Other, and for a number Apple adds later.
public enum WorkoutKind {
    public static func words(_ activity: UInt) -> String? { all[activity] }

    /// The words the iPhone shows for any kind, also one `HealthReader` has a name for. The watch's line goes by these.
    /// Nil for Other, and for a number Apple adds later.
    public static func shown(_ activity: UInt) -> String? { named[activity] ?? all[activity] }

    /// Those `HealthReader` names, in the words `kindOf` puts them in.
    private static let named: [UInt: String] = [
        6: "Basketball", 8: "Boxing", 9: "Climbing", 11: "Cross training", 13: "Bike", 16: "Elliptical",
        20: "Functional strength", 21: "Golf", 24: "Hike", 28: "Martial arts", 35: "Rowing", 37: "Run", 41: "Soccer",
        44: "Stairs", 46: "Swim", 48: "Tennis", 50: "Weights", 52: "Walk", 57: "Yoga", 59: "Core", 60: "Skiing",
        61: "Skiing", 62: "Flexibility", 63: "HIIT", 65: "Boxing", 66: "Pilates", 67: "Snowboarding", 68: "Stairs",
        73: "Mixed cardio", 77: "Dance", 78: "Dance", 79: "Pickleball", 80: "Cooldown",
    ]

    private static let all: [UInt: String] = [
        1: "American football", 2: "Archery", 3: "Australian football", 4: "Badminton", 5: "Baseball",
        7: "Bowling", 10: "Cricket", 12: "Curling", 14: "Dance", 15: "Dance", 17: "Horse riding", 18: "Fencing",
        19: "Fishing", 22: "Gymnastics", 23: "Handball", 25: "Hockey", 26: "Hunting", 27: "Lacrosse",
        29: "Mind and body", 30: "Cardio", 31: "Paddling", 32: "Play", 33: "Recovery", 34: "Racquetball",
        36: "Rugby", 38: "Sailing", 39: "Skating", 40: "Snow sports", 42: "Softball", 43: "Squash", 45: "Surfing",
        47: "Table tennis", 49: "Track and field", 51: "Volleyball", 53: "Water fitness", 54: "Water polo",
        55: "Water sports", 56: "Wrestling", 58: "Barre", 64: "Jump rope", 69: "Step training",
        70: "Wheelchair walk", 71: "Wheelchair run", 72: "Tai chi", 74: "Hand cycling", 75: "Disc sports",
        76: "Fitness game", 82: "Triathlon", 83: "Transition", 84: "Diving",
    ]
}
