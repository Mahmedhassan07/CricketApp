import 'package:flutter/foundation.dart';

import '../models/app_models.dart';
import 'api_client.dart';

abstract class BackendService {
  ValueListenable<AppUser?> get userNotifier;
  AppUser? get currentUser;
  bool get isLoggedIn => currentUser != null;

  Future<AppUser> login({required String email, required String password});

  Future<AppUser> register({
    required String username,
    required String email,
    required String mobileNumber,
    required String country,
    required String password,
  });

  void logout();

  Future<UserProfileData> getProfile();

  Future<ScoringRules> getScoringRules();

  Future<List<PredictionRecord>> getMyPredictions();

  Future<List<PredictionRecord>> getMatchPredictions(String matchId);

  Future<PredictionRecord> submitPrediction({
    required String matchId,
    required PredictionType type,
    required String predictedValue,
    String? targetTeamId,
    String? targetPlayerName,
  });

  Future<LeaderboardData> getLeaderboard({String? monthKey});

  Future<List<RewardItem>> getMyRewards();

  // Admin operations
  Future<ScoringRules> updateScoringRules(ScoringRules rules);

  Future<int> completeMockMatch(String matchId);

  Future<Map<String, dynamic>> closeMonth({String? monthKey});

  Future<List<RewardItem>> getAdminRewards();

  Future<RewardItem> updateAdminReward({
    required int rewardId,
    required String status,
    String? deliveryReference,
    String? fulfillmentNotes,
  });
}

class ApiBackendService implements BackendService {
  ApiBackendService(this._client);

  final ApiClient _client;
  final ValueNotifier<AppUser?> _user = ValueNotifier<AppUser?>(null);

  @override
  ValueListenable<AppUser?> get userNotifier => _user;

  @override
  AppUser? get currentUser => _user.value;

  @override
  bool get isLoggedIn => _user.value != null;

  @override
  Future<AppUser> login({
    required String email,
    required String password,
  }) async {
    final res = await _client.post('/api/auth/login', {
      'email': email,
      'password': password,
    });
    _client.token = res['token'] as String?;
    final user = AppUser.fromJson(res['user'] as Map<String, dynamic>);
    _user.value = user;
    return user;
  }

  @override
  Future<AppUser> register({
    required String username,
    required String email,
    required String mobileNumber,
    required String country,
    required String password,
  }) async {
    final res = await _client.post('/api/auth/register', {
      'username': username,
      'email': email,
      'mobileNumber': mobileNumber,
      'country': country,
      'password': password,
    });
    _client.token = res['token'] as String?;
    final user = AppUser.fromJson(res['user'] as Map<String, dynamic>);
    _user.value = user;
    return user;
  }

  @override
  void logout() {
    _client.token = null;
    _user.value = null;
  }

  @override
  Future<UserProfileData> getProfile() async {
    final res = await _client.get('/api/profile');
    final profile = UserProfileData.fromJson(res);
    _user.value = profile.user;
    return profile;
  }

  @override
  Future<ScoringRules> getScoringRules() async {
    final res = await _client.get('/api/scoring-rules');
    return ScoringRules.fromJson(res['rules'] as Map<String, dynamic>);
  }

  @override
  Future<List<PredictionRecord>> getMyPredictions() async {
    final res = await _client.get('/api/predictions/my');
    final list = res['predictions'] as List<dynamic>? ?? [];
    return list
        .map((e) => PredictionRecord.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<List<PredictionRecord>> getMatchPredictions(String matchId) async {
    final res = await _client.get('/api/predictions/match/$matchId');
    final list = res['predictions'] as List<dynamic>? ?? [];
    return list
        .map((e) => PredictionRecord.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<PredictionRecord> submitPrediction({
    required String matchId,
    required PredictionType type,
    required String predictedValue,
    String? targetTeamId,
    String? targetPlayerName,
  }) async {
    final res = await _client.post('/api/predictions', {
      'matchId': matchId,
      'predictionType': type.apiValue,
      'predictedValue': predictedValue,
      'targetTeamId': ?targetTeamId,
      'targetPlayerName': ?targetPlayerName,
    });
    return PredictionRecord.fromJson(res['prediction'] as Map<String, dynamic>);
  }

  @override
  Future<LeaderboardData> getLeaderboard({String? monthKey}) async {
    final query = monthKey != null ? '?month=${Uri.encodeComponent(monthKey)}' : '';
    final res = await _client.get('/api/leaderboard$query');
    return LeaderboardData.fromJson(res);
  }

  @override
  Future<List<RewardItem>> getMyRewards() async {
    final res = await _client.get('/api/rewards/my');
    final list = res['rewards'] as List<dynamic>? ?? [];
    return list
        .map((e) => RewardItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<ScoringRules> updateScoringRules(ScoringRules rules) async {
    final res = await _client.put('/api/admin/scoring-rules', rules.toJson());
    return ScoringRules.fromJson(res['rules'] as Map<String, dynamic>);
  }

  @override
  Future<int> completeMockMatch(String matchId) async {
    final res = await _client.post('/api/admin/matches/$matchId/complete');
    final eval = res['evaluation'] as Map<String, dynamic>? ?? {};
    return (eval['evaluatedCount'] as num?)?.toInt() ?? 0;
  }

  @override
  Future<Map<String, dynamic>> closeMonth({String? monthKey}) async {
    return _client.post('/api/admin/leaderboard/close-month', {
      'monthKey': ?monthKey,
    });
  }

  @override
  Future<List<RewardItem>> getAdminRewards() async {
    final res = await _client.get('/api/admin/rewards');
    final list = res['rewards'] as List<dynamic>? ?? [];
    return list
        .map((e) => RewardItem.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<RewardItem> updateAdminReward({
    required int rewardId,
    required String status,
    String? deliveryReference,
    String? fulfillmentNotes,
  }) async {
    final res = await _client.patch('/api/admin/rewards/$rewardId', {
      'status': status,
      'deliveryReference': ?deliveryReference,
      'fulfillmentNotes': ?fulfillmentNotes,
    });
    return RewardItem.fromJson(res['reward'] as Map<String, dynamic>);
  }
}

/// In-memory backend implementation used when running isolated Flutter widget tests
/// or `--dart-define=USE_LOCAL_MOCK=true` without a running Node server.
class MockBackendService implements BackendService {
  final ValueNotifier<AppUser?> _user = ValueNotifier<AppUser?>(null);
  final List<PredictionRecord> _predictions = [];
  ScoringRules _rules = const ScoringRules(
    winnerExactPoints: 50,
    teamScoreMaxPoints: 50,
    teamScoreExactBonus: 10,
    teamScoreMaxDiff: 50,
    playerRunsMaxPoints: 40,
    playerRunsExactBonus: 10,
    playerRunsMaxDiff: 40,
    topBowlerTop1Points: 50,
    topBowlerTop2Points: 35,
    topBowlerTop3Points: 20,
  );
  int _nextId = 1;

  @override
  ValueListenable<AppUser?> get userNotifier => _user;

  @override
  AppUser? get currentUser => _user.value;

  @override
  bool get isLoggedIn => _user.value != null;

  @override
  Future<AppUser> login({required String email, required String password}) async {
    final user = AppUser(
      id: 1,
      username: email.split('@').first,
      email: email,
      mobileNumber: '+91-9876543210',
      country: 'India',
      role: email.contains('admin') ? 'admin' : 'user',
      totalPoints: 120,
    );
    _user.value = user;
    return user;
  }

  @override
  Future<AppUser> register({
    required String username,
    required String email,
    required String mobileNumber,
    required String country,
    required String password,
  }) async {
    final user = AppUser(
      id: 2,
      username: username,
      email: email,
      mobileNumber: mobileNumber,
      country: country,
      role: 'user',
      totalPoints: 0,
    );
    _user.value = user;
    return user;
  }

  @override
  void logout() {
    _user.value = null;
  }

  @override
  Future<UserProfileData> getProfile() async {
    final user = _user.value;
    if (user == null) {
      throw const ApiException('Authentication required', statusCode: 401);
    }
    return UserProfileData(
      user: user,
      activeMonth: '2026-12',
      monthlyPoints: user.totalPoints,
      monthlyRank: 2,
      predictionHistory: List.unmodifiable(_predictions),
      rewards: const [],
    );
  }

  @override
  Future<ScoringRules> getScoringRules() async => _rules;

  @override
  Future<List<PredictionRecord>> getMyPredictions() async =>
      List.unmodifiable(_predictions);

  @override
  Future<List<PredictionRecord>> getMatchPredictions(String matchId) async =>
      _predictions.where((p) => p.matchId == matchId).toList();

  @override
  Future<PredictionRecord> submitPrediction({
    required String matchId,
    required PredictionType type,
    required String predictedValue,
    String? targetTeamId,
    String? targetPlayerName,
  }) async {
    if (_predictions.any((p) => p.matchId == matchId && p.type == type)) {
      throw ApiException('Already predicted ${type.label}', statusCode: 409);
    }
    final record = PredictionRecord(
      id: _nextId++,
      matchId: matchId,
      type: type,
      predictedValue: predictedValue,
      targetTeamId: targetTeamId,
      targetPlayerName: targetPlayerName,
      status: 'pending',
      monthKey: '2026-12',
      createdAt: DateTime.now().toIso8601String(),
      matchTitle: matchId,
    );
    _predictions.add(record);
    return record;
  }

  @override
  Future<LeaderboardData> getLeaderboard({String? monthKey}) async {
    return const LeaderboardData(
      monthKey: '2026-12',
      status: 'active',
      entries: [
        LeaderboardEntry(
          rank: 1,
          userId: 10,
          username: 'AaravSharma',
          country: 'India',
          points: 165,
          predictionsCount: 3,
        ),
        LeaderboardEntry(
          rank: 2,
          userId: 11,
          username: 'LiamAussie',
          country: 'Australia',
          points: 140,
          predictionsCount: 3,
        ),
      ],
      availableMonths: [MonthPeriod(monthKey: '2026-12', status: 'active')],
      rewards: [],
    );
  }

  @override
  Future<List<RewardItem>> getMyRewards() async => const [];

  @override
  Future<ScoringRules> updateScoringRules(ScoringRules rules) async {
    _rules = rules;
    return _rules;
  }

  @override
  Future<int> completeMockMatch(String matchId) async => 0;

  @override
  Future<Map<String, dynamic>> closeMonth({String? monthKey}) async => {};

  @override
  Future<List<RewardItem>> getAdminRewards() async => const [];

  @override
  Future<RewardItem> updateAdminReward({
    required int rewardId,
    required String status,
    String? deliveryReference,
    String? fulfillmentNotes,
  }) async {
    throw const ApiException('Not available in local mock mode');
  }
}
