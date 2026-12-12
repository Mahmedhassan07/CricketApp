import 'backend_service.dart';
import 'match_service.dart';

/// Very small service locator. Set once in main() and read from screens:
///
///   AppServices.matches.getMatches()
///   AppServices.backend.getLeaderboard()
class AppServices {
  AppServices._();

  static late MatchService matches;
  static late BackendService backend;
}
