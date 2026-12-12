import '../models/match.dart';
import 'api_client.dart';
import 'match_service.dart';

class ApiMatchService implements MatchService {
  ApiMatchService(this._client);

  final ApiClient _client;

  @override
  Future<List<Match>> getMatches() async {
    final res = await _client.get('/api/cricket/matches');
    final list = res['matches'] as List<dynamic>? ?? [];
    return list
        .map((e) => Match.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<Match?> getMatchById(String id) async {
    try {
      final res = await _client.get('/api/cricket/matches/$id');
      final raw = res['match'] as Map<String, dynamic>?;
      return raw == null ? null : Match.fromJson(raw);
    } on ApiException catch (e) {
      if (e.statusCode == 404) return null;
      rethrow;
    }
  }
}
