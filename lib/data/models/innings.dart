import 'batting_entry.dart';
import 'bowling_entry.dart';
import 'extras.dart';
import 'over_summary.dart';
import 'team.dart';

class Partnership {
  const Partnership({required this.runs, required this.balls});

  final int runs;
  final int balls;

  factory Partnership.fromJson(Map<String, dynamic> json) => Partnership(
        runs: (json['runs'] as num).toInt(),
        balls: (json['balls'] as num).toInt(),
      );
}

class Innings {
  const Innings({
    required this.battingTeam,
    required this.runs,
    required this.wickets,
    required this.balls,
    required this.batting,
    required this.bowling,
    this.extras = const Extras(),
    this.yetToBat = const [],
    this.overs = const [],
    this.partnership,
  });

  final Team battingTeam;
  final int runs;
  final int wickets;

  /// Legal deliveries bowled in the innings.
  final int balls;

  final List<BattingEntry> batting;
  final List<BowlingEntry> bowling;
  final Extras extras;
  final List<String> yetToBat;

  /// Recent overs in chronological order (may be empty).
  final List<OverSummary> overs;

  /// Current partnership (only for an innings in progress).
  final Partnership? partnership;

  /// "18.2"
  String get oversText => '${balls ~/ 6}.${balls % 6}';

  /// "178/4"
  String get scoreText => '$runs/$wickets';

  double get runRate => balls == 0 ? 0 : runs * 6 / balls;

  List<BattingEntry> get currentBatters =>
      batting.where((b) => b.isNotOut).toList();

  BowlingEntry? get currentBowler {
    for (final b in bowling) {
      if (b.isBowling) return b;
    }
    return null;
  }

  factory Innings.fromJson(Map<String, dynamic> json) => Innings(
        battingTeam: Team.fromJson(json['battingTeam'] as Map<String, dynamic>),
        runs: (json['runs'] as num).toInt(),
        wickets: (json['wickets'] as num).toInt(),
        balls: (json['balls'] as num).toInt(),
        batting: (json['batting'] as List<dynamic>? ?? [])
            .map((e) => BattingEntry.fromJson(e as Map<String, dynamic>))
            .toList(),
        bowling: (json['bowling'] as List<dynamic>? ?? [])
            .map((e) => BowlingEntry.fromJson(e as Map<String, dynamic>))
            .toList(),
        extras: json['extras'] != null
            ? Extras.fromJson(json['extras'] as Map<String, dynamic>)
            : const Extras(),
        yetToBat: (json['yetToBat'] as List<dynamic>? ?? [])
            .map((e) => e.toString())
            .toList(),
        overs: (json['overs'] as List<dynamic>? ?? [])
            .map((e) => OverSummary.fromJson(e as Map<String, dynamic>))
            .toList(),
        partnership: json['partnership'] != null
            ? Partnership.fromJson(json['partnership'] as Map<String, dynamic>)
            : null,
      );
}
