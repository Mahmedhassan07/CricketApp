class BattingEntry {
  const BattingEntry({
    required this.playerName,
    required this.runs,
    required this.balls,
    this.fours = 0,
    this.sixes = 0,
    this.dismissal,
    this.onStrike = false,
  });

  final String playerName;
  final int runs;
  final int balls;
  final int fours;
  final int sixes;

  /// How the batter got out, e.g. "c Rizwan b Shaheen Afridi".
  /// Null means not out (still batting, or not out at the end).
  final String? dismissal;

  /// True for the batter currently facing (shown with a *).
  final bool onStrike;

  bool get isNotOut => dismissal == null;

  double get strikeRate => balls == 0 ? 0 : runs * 100 / balls;

  factory BattingEntry.fromJson(Map<String, dynamic> json) => BattingEntry(
        playerName: json['playerName'] as String,
        runs: (json['runs'] as num).toInt(),
        balls: (json['balls'] as num).toInt(),
        fours: (json['fours'] as num?)?.toInt() ?? 0,
        sixes: (json['sixes'] as num?)?.toInt() ?? 0,
        dismissal: json['dismissal'] as String?,
        onStrike: json['onStrike'] as bool? ?? false,
      );
}
