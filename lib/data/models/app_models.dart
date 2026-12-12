class AppUser {
  const AppUser({
    required this.id,
    required this.username,
    required this.email,
    required this.mobileNumber,
    required this.country,
    required this.role,
    required this.totalPoints,
    this.createdAt,
  });

  final int id;
  final String username;
  final String email;
  final String mobileNumber;
  final String country;
  final String role;
  final int totalPoints;
  final String? createdAt;

  bool get isAdmin => role == 'admin';

  factory AppUser.fromJson(Map<String, dynamic> json) => AppUser(
        id: (json['id'] as num).toInt(),
        username: json['username'] as String,
        email: json['email'] as String,
        mobileNumber: json['mobileNumber'] as String? ?? '',
        country: json['country'] as String? ?? '',
        role: json['role'] as String? ?? 'user',
        totalPoints: (json['totalPoints'] as num?)?.toInt() ?? 0,
        createdAt: json['createdAt'] as String?,
      );
}

enum PredictionType {
  winner('winner', 'Match Winner'),
  teamScore('team_score', 'Final Team Score'),
  playerRuns('player_runs', 'Player Runs'),
  topBowler('top_bowler', 'Top Bowler');

  const PredictionType(this.apiValue, this.label);

  final String apiValue;
  final String label;

  static PredictionType fromApi(String value) => switch (value) {
        'winner' => PredictionType.winner,
        'team_score' => PredictionType.teamScore,
        'player_runs' => PredictionType.playerRuns,
        'top_bowler' => PredictionType.topBowler,
        _ => PredictionType.winner,
      };
}

class PredictionRecord {
  const PredictionRecord({
    required this.id,
    required this.matchId,
    required this.type,
    required this.predictedValue,
    this.targetTeamId,
    this.targetPlayerName,
    this.pointsAwarded,
    this.scoringBreakdown,
    required this.status,
    required this.monthKey,
    required this.createdAt,
    required this.matchTitle,
    this.series,
    this.stage,
    this.matchStatus,
    this.matchResult,
  });

  final int id;
  final String matchId;
  final PredictionType type;
  final String predictedValue;
  final String? targetTeamId;
  final String? targetPlayerName;
  final int? pointsAwarded;
  final String? scoringBreakdown;
  final String status;
  final String monthKey;
  final String createdAt;
  final String matchTitle;
  final String? series;
  final String? stage;
  final String? matchStatus;
  final String? matchResult;

  bool get isEvaluated => status == 'evaluated';

  factory PredictionRecord.fromJson(Map<String, dynamic> json) =>
      PredictionRecord(
        id: (json['id'] as num).toInt(),
        matchId: json['matchId'] as String,
        type: PredictionType.fromApi(json['predictionType'] as String),
        predictedValue: json['predictedValue'] as String,
        targetTeamId: json['targetTeamId'] as String?,
        targetPlayerName: json['targetPlayerName'] as String?,
        pointsAwarded: (json['pointsAwarded'] as num?)?.toInt(),
        scoringBreakdown: json['scoringBreakdown'] as String?,
        status: json['status'] as String? ?? 'pending',
        monthKey: json['monthKey'] as String? ?? '',
        createdAt: json['createdAt'] as String? ?? '',
        matchTitle: json['matchTitle'] as String? ?? json['matchId'] as String,
        series: json['series'] as String?,
        stage: json['stage'] as String?,
        matchStatus: json['matchStatus'] as String?,
        matchResult: json['matchResult'] as String?,
      );
}

class ScoringRules {
  const ScoringRules({
    required this.winnerExactPoints,
    required this.teamScoreMaxPoints,
    required this.teamScoreExactBonus,
    required this.teamScoreMaxDiff,
    required this.playerRunsMaxPoints,
    required this.playerRunsExactBonus,
    required this.playerRunsMaxDiff,
    required this.topBowlerTop1Points,
    required this.topBowlerTop2Points,
    required this.topBowlerTop3Points,
  });

  final int winnerExactPoints;
  final int teamScoreMaxPoints;
  final int teamScoreExactBonus;
  final int teamScoreMaxDiff;
  final int playerRunsMaxPoints;
  final int playerRunsExactBonus;
  final int playerRunsMaxDiff;
  final int topBowlerTop1Points;
  final int topBowlerTop2Points;
  final int topBowlerTop3Points;

  factory ScoringRules.fromJson(Map<String, dynamic> json) {
    final w = json['winner'] as Map<String, dynamic>? ?? {};
    final ts = json['team_score'] as Map<String, dynamic>? ?? {};
    final pr = json['player_runs'] as Map<String, dynamic>? ?? {};
    final tb = json['top_bowler'] as Map<String, dynamic>? ?? {};
    return ScoringRules(
      winnerExactPoints: (w['exactPoints'] as num?)?.toInt() ?? 50,
      teamScoreMaxPoints: (ts['maxPoints'] as num?)?.toInt() ?? 50,
      teamScoreExactBonus: (ts['exactBonus'] as num?)?.toInt() ?? 10,
      teamScoreMaxDiff: (ts['maxDiff'] as num?)?.toInt() ?? 50,
      playerRunsMaxPoints: (pr['maxPoints'] as num?)?.toInt() ?? 40,
      playerRunsExactBonus: (pr['exactBonus'] as num?)?.toInt() ?? 10,
      playerRunsMaxDiff: (pr['maxDiff'] as num?)?.toInt() ?? 40,
      topBowlerTop1Points: (tb['top1Points'] as num?)?.toInt() ?? 50,
      topBowlerTop2Points: (tb['top2Points'] as num?)?.toInt() ?? 35,
      topBowlerTop3Points: (tb['top3Points'] as num?)?.toInt() ?? 20,
    );
  }

  Map<String, dynamic> toJson() => {
        'winner': {'exactPoints': winnerExactPoints},
        'team_score': {
          'maxPoints': teamScoreMaxPoints,
          'exactBonus': teamScoreExactBonus,
          'maxDiff': teamScoreMaxDiff,
        },
        'player_runs': {
          'maxPoints': playerRunsMaxPoints,
          'exactBonus': playerRunsExactBonus,
          'maxDiff': playerRunsMaxDiff,
        },
        'top_bowler': {
          'top1Points': topBowlerTop1Points,
          'top2Points': topBowlerTop2Points,
          'top3Points': topBowlerTop3Points,
        },
      };
}

class LeaderboardEntry {
  const LeaderboardEntry({
    required this.rank,
    required this.userId,
    required this.username,
    required this.country,
    required this.points,
    this.predictionsCount,
  });

  final int rank;
  final int userId;
  final String username;
  final String country;
  final int points;
  final int? predictionsCount;

  factory LeaderboardEntry.fromJson(Map<String, dynamic> json) =>
      LeaderboardEntry(
        rank: (json['rank'] as num).toInt(),
        userId: (json['userId'] as num).toInt(),
        username: json['username'] as String,
        country: json['country'] as String,
        points: (json['points'] as num).toInt(),
        predictionsCount: (json['predictionsCount'] as num?)?.toInt(),
      );
}

class MonthPeriod {
  const MonthPeriod({
    required this.monthKey,
    required this.status,
    this.closedAt,
  });

  final String monthKey;
  final String status;
  final String? closedAt;

  bool get isClosed => status == 'closed';

  factory MonthPeriod.fromJson(Map<String, dynamic> json) => MonthPeriod(
        monthKey: json['monthKey'] as String,
        status: json['status'] as String,
        closedAt: json['closedAt'] as String?,
      );
}

class RewardItem {
  const RewardItem({
    required this.id,
    required this.monthKey,
    required this.userId,
    this.username,
    this.email,
    this.mobileNumber,
    required this.finalRank,
    required this.rewardTier,
    required this.winnerCountry,
    required this.eligibleSeries,
    required this.seriesCountry,
    this.matchVenue,
    required this.status,
    this.fulfillmentNotes,
    this.deliveryReference,
    this.verifiedBy,
    this.verifiedAt,
    required this.updatedAt,
  });

  final int id;
  final String monthKey;
  final int userId;
  final String? username;
  final String? email;
  final String? mobileNumber;
  final int finalRank;
  final String rewardTier;
  final String winnerCountry;
  final String eligibleSeries;
  final String seriesCountry;
  final String? matchVenue;
  final String status;
  final String? fulfillmentNotes;
  final String? deliveryReference;
  final String? verifiedBy;
  final String? verifiedAt;
  final String updatedAt;

  String get statusLabel => switch (status) {
        'pending_verification' => 'Pending Verification',
        'verified' => 'Winner Verified',
        'delivery_arranged' => 'Delivery Arranged',
        'delivered' => 'Delivered',
        'cancelled' => 'Cancelled',
        _ => status,
      };

  factory RewardItem.fromJson(Map<String, dynamic> json) => RewardItem(
        id: (json['id'] as num).toInt(),
        monthKey: json['monthKey'] as String,
        userId: (json['userId'] as num).toInt(),
        username: json['username'] as String?,
        email: json['email'] as String?,
        mobileNumber: json['mobileNumber'] as String?,
        finalRank: (json['finalRank'] as num).toInt(),
        rewardTier: json['rewardTier'] as String,
        winnerCountry: json['winnerCountry'] as String,
        eligibleSeries: json['eligibleSeries'] as String,
        seriesCountry: json['seriesCountry'] as String,
        matchVenue: json['matchVenue'] as String?,
        status: json['status'] as String,
        fulfillmentNotes: json['fulfillmentNotes'] as String?,
        deliveryReference: json['deliveryReference'] as String?,
        verifiedBy: json['verifiedBy'] as String?,
        verifiedAt: json['verifiedAt'] as String?,
        updatedAt: json['updatedAt'] as String? ?? '',
      );
}

class LeaderboardData {
  const LeaderboardData({
    required this.monthKey,
    required this.status,
    required this.entries,
    required this.availableMonths,
    required this.rewards,
  });

  final String monthKey;
  final String status;
  final List<LeaderboardEntry> entries;
  final List<MonthPeriod> availableMonths;
  final List<RewardItem> rewards;

  bool get isClosed => status == 'closed';

  factory LeaderboardData.fromJson(Map<String, dynamic> json) =>
      LeaderboardData(
        monthKey: json['monthKey'] as String,
        status: json['status'] as String? ?? 'active',
        entries: (json['entries'] as List<dynamic>? ?? [])
            .map((e) => LeaderboardEntry.fromJson(e as Map<String, dynamic>))
            .toList(),
        availableMonths: (json['availableMonths'] as List<dynamic>? ?? [])
            .map((e) => MonthPeriod.fromJson(e as Map<String, dynamic>))
            .toList(),
        rewards: (json['rewards'] as List<dynamic>? ?? [])
            .map((e) => RewardItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}

class UserProfileData {
  const UserProfileData({
    required this.user,
    required this.activeMonth,
    required this.monthlyPoints,
    this.monthlyRank,
    required this.predictionHistory,
    required this.rewards,
  });

  final AppUser user;
  final String activeMonth;
  final int monthlyPoints;
  final int? monthlyRank;
  final List<PredictionRecord> predictionHistory;
  final List<RewardItem> rewards;

  factory UserProfileData.fromJson(Map<String, dynamic> json) =>
      UserProfileData(
        user: AppUser.fromJson(json['user'] as Map<String, dynamic>),
        activeMonth: json['activeMonth'] as String? ?? '',
        monthlyPoints: (json['monthlyPoints'] as num?)?.toInt() ?? 0,
        monthlyRank: (json['monthlyRank'] as num?)?.toInt(),
        predictionHistory: (json['predictionHistory'] as List<dynamic>? ?? [])
            .map((e) => PredictionRecord.fromJson(e as Map<String, dynamic>))
            .toList(),
        rewards: (json['rewards'] as List<dynamic>? ?? [])
            .map((e) => RewardItem.fromJson(e as Map<String, dynamic>))
            .toList(),
      );
}
